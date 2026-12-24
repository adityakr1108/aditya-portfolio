// Keep approval links out of server logs and referrers. Only a button click can change state.
export const endpoint = 'https://adityakr1108.tech/api/linkedin-review';
import {typeName} from './post-types.js';
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const actions = {approve: 'Approve', edit: 'Edit', regenerate: 'Regenerate', reject: 'Reject'};

export function mail(row, token) {
  const href = key => endpoint + '#' + token + '/' + key;
  const title = (row.test ? 'TEST · ' : '') + typeName(row.topic) + ' · ' + row.day;
  const time = new Date(row.deadline).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
  const timing = row.test ? 'Practice only. This post cannot go live.' : row.state==='approved' ?
    'Already approved for '+time+' IST today. Editing or regenerating will clear approval.' :
    'Review before '+time+' IST today. Without approval this post will be skipped.';
  const options = Object.entries(actions).filter(([key])=>row.state!=='approved'||key!=='approve');
  const buttons = options.map(([key,label]) =>
    '<a href="' + href(key) + '" style="display:inline-block;font-weight:bold;padding:12px 15px;border-radius:8px;margin:0 6px 8px 0;text-decoration:none;background:' +
    (key === 'approve' ? '#ff572b;color:#111' : '#252525;color:' + (key === 'reject' ? '#ffac96' : '#fff')) + '">' + label + '</a>').join('');
  return {
    from: 'Aditya Tech Publisher <contact@adityakr1108.tech>',
    to: ['contact@adityakr1108.tech'],
    subject: (row.test ? '[Test] ' : '') + 'Review your LinkedIn post · ' + row.day,
    text: [title, timing, row.body, ...options.map(([k]) => actions[k] + ' ' + href(k)),
      'Preview the attachment and confirm on the private page. Keep this email private.'].join('\n\n'),
    html: `<div style="background:#ededeb;padding:24px 10px;font:16px/1.55 Arial,sans-serif;color:#171717">
      <div style="max-width:610px;margin:auto;background:white;border-radius:16px;overflow:hidden">
      <div style="background:#111;padding:25px;color:white"><b style="color:#ff7955;font-size:12px;letter-spacing:2px">ADITYA / LINKEDIN</b>
      <h1 style="margin:10px 0 4px;font-size:29px">Ready for review<span style="color:#ff572b">.</span></h1>
      ${title}</div><div style="padding:24px"><strong>${timing}</strong>
      <div style="padding:22px 0;overflow-wrap:anywhere">${escape(row.body).replaceAll('\n','<br>')}</div>
      ${buttons}<p style="font-size:13px;color:#656565">Preview the graphic on the private page before approving. Edits and new versions require fresh approval. Anyone with this link can review the post, so keep this email private.</p></div></div></div>`
  };
}

export const page = `<!doctype html>
<html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8">
<title>Review post · Aditya Kumar</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101010;color:#faf9f6;font:16px/1.55 system-ui,sans-serif}
main{max-width:720px;margin:6vh auto;padding:0 20px 60px}header{border-top:2px solid #fa5931;padding-top:20px;font-size:12px;letter-spacing:2px;color:#ff8865;font-weight:700}
h1{font-size:clamp(36px,7vw,60px);letter-spacing:-.055em;line-height:1.05;margin:20px 0 10px}b{color:#ff572b}
p,small{color:#c4c3bf}article,textarea{background:#1a1a1a;border:1px solid #383838;border-radius:15px;padding:20px;color:inherit;white-space:pre-wrap;overflow-wrap:anywhere;width:100%;font:inherit}
textarea{height:52vh}nav{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}button{background:#2f2f2f;border:1px solid #444;color:inherit;border-radius:30px;padding:12px 20px;font:bold 15px system-ui;cursor:pointer}
button:focus-visible,textarea:focus-visible{outline:3px solid #fb8}button:disabled{opacity:.45;cursor:wait}#approve,#save{background:#ff6139;color:#111;border-color:transparent}#reject{color:#ffac96}#msg{color:#ffd0bf}small{display:block}a{color:#ff906e}
#art,#saved{width:100%;border-radius:12px;margin:15px 0}select{font:inherit;background:#252525;color:white;padding:8px;border-radius:8px}#attachment{margin-top:15px}
</style><main><header>ADITYA / LINKEDIN</header><h1>Review post<b>.</b></h1><p id="meta"></p>
<section id="draft" hidden><article id="copy"></article><textarea id="editor" maxlength="2900" aria-label="Edit post" hidden></textarea>
<small id="count"></small>
<div id="attachment"><label id="pick">Attachment <select id="mode"><option value="auto">Automatic</option><option value="cover">Headline cover</option><option value="none">Text only</option></select></label>
<canvas id="art" hidden></canvas><img id="saved" alt="Approved attachment" hidden></div><nav id="actions"><button id="approve">Approve</button><button id="edit">Edit</button><button id="regenerate">Regenerate</button><button id="reject">Reject</button></nav>
<nav id="editing" hidden style="display:none"><button id="save">Save for review</button><button id="cancel">Cancel</button></nav></section>
<p id="msg" role="status">Loading your draft…</p></main>
<script type="module">
import {drawVisual,snapshot} from '/post-visual.js';
import {typeName} from '/post-types.js';
const el = id => document.getElementById(id);
const [token,choice] = location.hash.slice(1).split('/');
let version, busy=false, current;
const editing = on => {
  el('editor').hidden=!on; el('copy').hidden=on;
  el('actions').style.display=on?'none':'flex';
  el('editing').hidden=!on; el('editing').style.display=on?'flex':'none';
  el('count').textContent='';el('attachment').hidden=on;
  if(on){el('editor').value=current.body;el('editor').focus();el('editor').oninput()}
};
el('editor').oninput=()=>el('count').textContent=el('editor').value.length+' / 2900';
function visual(){
  const pending=current.state==='pending';
  el('pick').hidden=!pending;
  el('saved').hidden=!current.visual;
  if(current.visual)el('saved').src='data:image/png;base64,'+current.visual;
  const art=el('art');
  art.hidden=!pending||el('mode').value==='none';
  if(!art.hidden)drawVisual(art,current.body,current.topic,el('mode').value);
}
el('mode').onchange=visual;
function render(row) {
  current=row; version=row.version;
  el('meta').textContent=(row.test?'TEST · ':'')+row.day+' · '+typeName(row.topic)+' · Version '+version+' · '+row.state;
  el('draft').hidden=false; el('copy').textContent=row.body; editing(false);
  el('mode').value=row.visual_mode;visual();
  if(row.state==='rejected') el('actions').style.display='none';
  el('approve').hidden=row.state==='approved';
  el('msg').textContent=(row.test?'Test only. Nothing will publish. ':'')+
    (row.state==='approved'?'Approved. Any change will cancel this approval.':row.state==='rejected'?'Rejected. Nothing will publish.':'Check the text and attachment before approving.')+
    (!row.test && row.state!=='rejected'?' Review closes at '+new Date(row.deadline).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST.':'');
}
async function request(action){
  if(busy)return;
  busy=true; document.querySelectorAll('button').forEach(b=>b.disabled=true);
  el('msg').textContent=action==='regenerate'?'Writing and checking a new draft…':'Loading…';
  try{
    const res=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action,version,mode:el('mode').value,visual:action==='approve'?snapshot(el('art'),el('mode').value):undefined,body:action==='edit'?el('editor').value:undefined})});
    const data=await res.json();
    if(data.row)render(data.row);
    if(!res.ok){el('msg').textContent=data.error || 'Could not confirm. Reload to check the latest status.';return}
    if(action==='view' && data.row.state!=='rejected'){
      if(choice==='edit') editing(true);
      else if(['approve','regenerate','reject'].includes(choice))el(choice).focus();
    }
  }catch{el('msg').textContent='Could not confirm. Reload this page to check the latest status.'}
  finally{busy=false; document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
el('edit').onclick=()=>editing(true); el('cancel').onclick=()=>render(current);
el('save').onclick=()=>request('edit');
for(const action of ['approve','reject','regenerate']) el(action).onclick=()=>request(action);
if(token)request('view');else el('msg').textContent='Open the private link in your review email.';
</script></html>`;
