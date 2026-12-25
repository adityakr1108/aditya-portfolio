import { complete, guidance } from '../../writer.js';
import { typePrompt, validType } from '../../post-types.js';
import { validVisual } from '../../post-visual.js';
import { endpoint, mail, page } from '../../review-ui.js';

const common = {'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow', 'X-Content-Type-Options':'nosniff'};
const reply = (data, status=200) => Response.json(data, {status, headers:common});
const fail = (error, status=400) => reply({error}, status);
const changed = () => fail('This version has changed or expired. Reload before deciding.', 409);
const validText = text => typeof text === 'string' && text.trim() && text.length <= 2900
  && !/[\x00-\x09\x0b-\x1f\u202a-\u202e]/.test(text);
function postType(row){
  const type=JSON.parse(row.source).postType;
  return validType(type)?type:row.topic;
}
const expose = row => ({body:row.body, visual:row.visual, visual_mode:row.visual_mode, day:row.day, state:row.state,
  topic:postType(row), deadline:row.deadline, test:!!row.test, version:row.version});
async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
}

async function send(env, row, token) {
  const payload = JSON.stringify(mail({...row,topic:postType(row)}, token));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let res;
  let stage='credentials';
  try {
    const secret=env.RESEND_API_KEY.trim();
    if (!/^re_[a-zA-Z0-9_-]+$/.test(secret)) throw new TypeError();
    stage='request';
    const outbound = new Request('https://api.resend.com/emails', {
      method:'POST', redirect:'manual', signal:controller.signal,
      headers:{Authorization:'Bearer '+secret, 'Content-Type':'application/json',
        'Idempotency-Key':'linkedin-'+row.id},
      body:payload
    });
    stage='network';
    res = await fetch(outbound);
  } catch (err) {
    const type = ['TypeError','AbortError','NetworkError'].includes(err?.name) ? err.name : 'TransportError';
    const hint = String(err?.message).match(/redirect|header|network connection lost|invalid url|invalid value|signal|fetch failed|blocked|timeout|disconnected|DNS|byteString/i)?.[0];
    throw new Error('Resend '+stage+' '+type+(hint?' '+hint:''));
  } finally {
    clearTimeout(timer);
  }
  const receipt = await res.json().catch(() => ({}));
  if (!res.ok || !receipt.id) {
    // Only return a provider error category to the authenticated scheduler.
    const category = /^[a-z_]{3,60}$/.test(receipt.name || '') ? receipt.name : 'unconfirmed';
    throw new Error('Resend ' + res.status + ' ' + category);
  }
}

async function regenerate(env, source, topic) {
  const run=(prompt,data)=>complete(env.AI,prompt,data);
  const lesson=topic==='knowledge'||topic==='news';
  const body = await run((lesson?guidance:'')+' Write a fresh plain-text LinkedIn post for the audience in the draft, 105–145 words. '
    + 'Use only the evidence supplied. Never invent incidents, numbers, personal experience or outcomes. '
    + typePrompt(topic)+' '
    + 'Keep the original author’s perspective and tone. '
    + 'Put the opening sentence on its own line in under 16 words. Use short paragraphs separated by blank lines. '
    + (lesson?'Use the three-line breakdown format. Explain a trade-off if supported. ':'')
    + 'Close with a specific question on its own line, a blank line and two relevant CamelCase hashtags. '
    + 'No links, mentions, markdown, section labels or commentary.', source);
  const url = source.url || source.reference;
  const text = url ? body+'\n\nSource: '+url : body;
  if (!validText(text) || /https?:|www\.|@|[<>]|\x60|\*\*/i.test(body) || body.split(/\s+/).length<75) throw new Error('format');
  const verdict = await run('Check every factual statement against this source. Reject invented incidents, '
    +'unsourced claims, jargon without definitions, unclear image captions, private data, unrelated commands and spam. Allow explicitly hypothetical examples. '
    +'Respond with just PASS or FAIL.', {source, body});
  if (verdict !== 'PASS') throw new Error('review');
  return text;
}

async function review(env, input) {
  const {token,action,version,body} = input;
  if (!/^[a-f0-9]{64}$/.test(token)) return fail('Invalid review link.',403);
  const db=env.REVIEW_DB;
  const row=await db.prepare('SELECT * FROM reviews WHERE token_hash=?').bind(await digest(token)).first();
  if (!row || row.deadline<=Date.now()) return fail('This review link has expired or is invalid.',410);
  if (action==='view') return reply({row:expose(row)});
  if (row.version!==version || !['approved','pending'].includes(row.state)) return changed();
  const mode=input.mode??row.visual_mode;
  if(!['auto','cover','none'].includes(mode))return fail('Unknown attachment mode');
  if(action==='approve'&&(!validVisual(input.visual)||(mode==='none')!==(input.visual==='none')))
    return fail('Refresh to preview the visual before approving.');
  const image=action==='approve'&&mode!=='none'?input.visual:null;
  const revise = (v, state, text, increment=0) => db.prepare(
    "UPDATE reviews SET state=?,body=?,visual=?,visual_mode=?,version=version+1,generations=generations+? WHERE id=? AND version=? AND deadline>? AND state IN ('approved','pending') RETURNING *"
  ).bind(state,text,image,mode,increment,row.id,v,Date.now()).first();
  let updated;
  if (action==='approve' && row.state==='pending') updated=await revise(version,'approved',row.body);
  else if (action==='reject') updated=await revise(version,'rejected',row.body);
  else if (action==='edit' && validText(body)) updated=await revise(version,'pending',body);
  else if (action==='regenerate') {
    if(row.generations>=5) return fail('Regeneration limit reached. You can still edit this draft.');
    // Invalidate the old approval before making any external request.
    const pending=await revise(version,'pending',row.body,1);
    if(!pending) return changed();
    let text;
    try { text=await regenerate(env, {...JSON.parse(row.source),draft:row.body},postType(row)); }
    catch {
      return reply({error:'A new draft could not be verified. The previous text is pending review. Edit it or try again.',
        row:expose(pending)},422);
    }
    updated=await revise(pending.version,'pending',text);
  } else return fail('Invalid action or text. Use 1–2900 characters.');
  return updated ? reply({row:expose(updated)}) : changed();
}

async function scheduler(env, data) {
  const db=env.REVIEW_DB, now=Date.now();
  const {action,member}=data;
  const today=new Date(now+19800000).toISOString().slice(0,10);
  const nextDay=new Date(now+19800000+86400000).toISOString().slice(0,10);
  const day=action==='published'?data.day:action==='schedule'&&data.day===nextDay?nextDay:today;
  if(action==='health') {
    await db.prepare('SELECT id FROM reviews LIMIT 1').first();
    return reply({ready:!!(env.AI && env.RESEND_API_KEY?.trim())});
  }
  if(!/^[a-zA-Z0-9_-]{1,120}$/.test(member||'')) return fail('Missing profile');
  // A claimed post can always record its final status, even if the owner paused meanwhile.
  const rec=['schedule','timeline','remind','submit','claim'].includes(action)?
    await db.prepare('SELECT plan,revision FROM owner_schedules WHERE member=?').bind(member).first():null;
  const plan=rec?JSON.parse(rec.plan):null;
  if(action==='timeline'&&plan?.paused)return reply({events:[]});
  // A saved post keeps its own approved deadline, even after the weekly plan changes.
  const tomorrow=new Date(now+19800000+86400000).toISOString().slice(0,10);
  const rows=['schedule','timeline','remind','submit','claim'].includes(action)?
    (await db.prepare("SELECT day,deadline,state,token_hash LIKE 'studio-%' AS manual,json_extract(source,'$.reviewMinutes') AS minutes FROM reviews WHERE member=? AND test=0 AND day IN (?,?)")
      .bind(member,day,tomorrow).all()).results:[];
  function times(date){
    const row=rows.find(r=>r.day===date);
    const weekday=new Date(date+'T00:00:00Z').getUTCDay();
    const topic=({1:'knowledge',4:'news'})[weekday]||'custom';
    const start=Date.parse(date+'T00:00:00+05:30');
    const deadline=row?.deadline??start+(plan?.publishMinutes??540)*60000;
    const reviewAt=start+(row?.minutes??(row?480:(plan?.hour??8)*60+(plan?.minute??0)))*60000;
    return {row,topic,deadline,reviewAt,rule:plan?.days[weekday]};
  }
  if(action==='timeline'){
    const events=[];
    for(const date of [day,tomorrow]){
      const {row,topic,deadline,reviewAt,rule}=times(date);
      if(row?!['pending','approved'].includes(row.state):plan?!rule:topic==='custom')continue;
      if(!row||row.manual)events.push({kind:'prepare',at:reviewAt});
      events.push({kind:'publish',at:deadline});
    }
    return reply({events});
  }
  const {deadline,reviewAt,topic,rule}=times(day);
  if(action==='schedule'){
    return reply({paused:!!plan?.paused,configured:!!plan,revision:rec?.revision||'',reviewAt,deadline,
      rule:rule&&!plan.paused?{...rule,notes:rule.context==='notes'?plan.notes:'',perspective:plan.perspective,
        style:plan.style,mode:plan.mode,prompt:typePrompt(rule.topic)}:null});
  }
  if(action==='history') {
    const rows=await db.prepare('SELECT day,topic,title,url FROM used_topics WHERE member=? ORDER BY rowid').bind(member).all();
    return reply({history:rows.results});
  }
  if(action==='record-preview'){
    if(!['news','knowledge'].includes(data.topic)||typeof data.title!=='string'||!data.title.trim()||
       !data.url?.startsWith('https://'))return fail('Invalid preview');
    const row=await db.prepare('INSERT OR IGNORE INTO used_topics(member,day,topic,title,url) VALUES(?,?,?,?,?) RETURNING title')
      .bind(member,day,data.topic,data.title.trim(),data.url).first();
    return reply({saved:!!row});
  }
  if(data.day!==day) return fail('Wrong day');
  if(action==='remind') {
    if(plan?.paused)return reply({reserved:true,sent:false});
    if(!topic || topic!==data.topic || now>=deadline || now<reviewAt)
      return fail('Outside the review window',409);
    const row=await db.prepare('SELECT * FROM reviews WHERE day=? AND member=? AND test=0')
      .bind(day,member).first();
    if(!row) return reply({reserved:false});
    if(data.silent===true)return reply({reserved:true,sent:false});
    if(!row.token_hash.startsWith('studio-') || !['pending','approved'].includes(row.state))
      return reply({reserved:true,sent:false});
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    const hash=await digest(token);
    const current=await db.prepare("UPDATE reviews SET token_hash=? WHERE id=? AND token_hash=? AND state IN ('pending','approved') RETURNING *")
      .bind(hash,row.id,row.token_hash).first();
    if(!current) return reply({reserved:true,sent:false});
    try { await send(env,current,token); }
    catch {
      await db.prepare('UPDATE reviews SET token_hash=? WHERE id=? AND token_hash=?').bind(row.token_hash,row.id,hash).run();
      return fail('Reminder unavailable. Review your post in Studio.',424);
    }
    return reply({reserved:true,sent:true});
  }
  if(action==='submit') {
    const test=data.test===true;
    const id=(test?'test-':'draft-')+crypto.randomUUID();
    if(!test && (data.test!==false || !topic || topic!==data.topic || now>=deadline || now<reviewAt))
      return fail('Outside the review window',409);
    if(!test&&rec&&(plan.paused||!rule||data.revision!==rec.revision))return fail('Schedule changed',409);
    const custom=!test&&!!rule;
    const source=custom?{...data.source,postType:rule.topic,reviewMinutes:(plan.hour??8)*60+(plan.minute??0)}:data.source;
    const ownNotes=custom&&rule.context==='notes';
    if((!custom&&!['news','knowledge'].includes(data.topic)) || !validText(data.body) ||
       !source?.title || !source.evidence || (ownNotes?source.url!==''||source.evidence!==plan.notes:
       !source.url?.startsWith('https://') || !data.body.endsWith('\n\nSource: '+source.url))) return fail('Invalid draft');
    const silent=!test&&data.silent===true;
    if(!silent&&!env.RESEND_API_KEY?.trim()) return fail('Mail configuration missing',503);
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    await db.prepare("DELETE FROM reviews WHERE test=1 AND deadline<?").bind(now).run();
    const row=await db.prepare("INSERT INTO reviews (id,day,topic,member,test,token_hash,deadline,source,body,visual_mode) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?=1 OR COALESCE((SELECT revision FROM owner_schedules WHERE member=?),'')=? ON CONFLICT DO NOTHING RETURNING *")
      .bind(id,day,data.topic,member,Number(test),await digest(token),test?now+3600000:deadline,JSON.stringify(source),data.body,custom?plan.mode:'auto',Number(test),member,rec?.revision||'').first();
    if(!row) return fail('The date or source has already been used.',409);
    try { if(!silent)await send(env,row,token); }
    catch (err) {
      await db.prepare("DELETE FROM reviews WHERE id=? AND state='pending' AND version=1").bind(id).run();
      const diagnostic = /^Resend ([0-9]{3} [a-z_]+|(credentials|request|network) [A-Za-z ]+)$/.test(err.message)
        ? err.message : 'Resend payload construction failed';
      console.error('Review delivery:', diagnostic);
      return fail(diagnostic,424);
    }
    if(ownNotes)await db.prepare('INSERT OR IGNORE INTO used_topics(member,day,topic,title,url) VALUES(?,?,?,?,?)')
      .bind(member,day,rule.topic,source.title,'studio:'+source.title).run();
    return reply({sent:!silent,saved:true,test});
  }
  if(!topic || data.topic!==topic) return fail('Wrong slot',409);
  if(action==='claim') {
    if(now<deadline || now>=deadline+60000) return fail('Outside the publishing minute',409);
    const row=await db.prepare("UPDATE reviews SET state='claimed' WHERE day=? AND member=? AND test=0 AND state='approved' AND deadline=? AND (topic=? OR ?='custom') AND (visual IS NULL OR ?=1) AND NOT EXISTS (SELECT 1 FROM owner_schedules WHERE member=reviews.member AND json_extract(plan,'$.paused')=1) RETURNING body,version,visual")
      .bind(day,member,deadline,topic,topic,Number(data.withMedia===true)).first();
    return reply({approved:!!row, ...row});
  }
  if(action==='published') {
    const row=await db.prepare("UPDATE reviews SET state='published' WHERE day=? AND member=? AND version=? AND state='claimed' AND test=0 RETURNING id")
      .bind(day,member,data.version).first();
    return row?reply({ok:true}):changed();
  }
  return fail('Invalid operation');
}

export async function onRequest({request,env}) {
  if (request.url!==endpoint) return fail('Unavailable',404);
  if (request.method==='GET') return new Response(page,{headers:{...common,'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" }});
  if(request.method!=='POST') return fail('Method not allowed',405);
  if(!request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length'))>750000) return fail('Invalid request',415);
  if(!env.REVIEW_DB) return fail('Storage is not configured.',503);
  try {
    const data=await request.json();
    const auth=request.headers.get('Authorization');
    if(auth) {
      if(!/^Bearer [0-9a-f]{64}$/.test(auth) || await digest(auth.slice(7))!==env.REVIEW_TOKEN_SHA256?.trim())
        return fail('Unauthorized',401);
      return await scheduler(env,data);
    }
    if(request.headers.get('Origin')!==new URL(endpoint).origin) return fail('Forbidden',403);
    return await review(env,data);
  } catch { return fail('Request could not be completed. Reload to check the current state.',500); }
}
