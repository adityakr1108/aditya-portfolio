// Source for both review clients. Sync to portfolio/post-visual.js before releasing.
const patterns=[
  [/if-none-match|304 not modified/i,'HTTP revalidation','Cached ETag','Conditional GET','304 or body'],
  [/if-match|lost update/i,'Optimistic concurrency','Read version','If-Match','Write or retry'],
  [/outbox/i,'Transactional outbox','DB transaction','Outbox relay','Consumer'],
  [/jitter|backoff/i,'Retry strategy','Safe request','Backoff + jitter','Bounded retry'],
  [/idempoten|request id|duplicate request/i,'Safe retries','Request key','Atomic check','One outcome'],
  [/serialization failure/i,'Transaction retry','Conflict','Roll back','Retry all'],
  [/connection pool|sql\.DB|SetMaxOpenConns/i,'Connection pool','Request','Pool','Database'],
  [/rows\.close|rows\.err|scan error/i,'Reading rows','Query','Scan rows','Check errors'],
  [/QueryContext|WithTimeout|Go cancellation/i,'Go context','Request','Timeout','QueryContext'],
  [/go test -race|race detector/i,'Race detection','Go tests','Run with -race','Inspect report'],
  [/taskgroup|asyncio/i,'Python concurrency','Task group','Concurrent tasks','Join tasks'],
  [/vector search|pgvector|nearest.neighbou?r|retrieval recall|approximate retrieval/i,'Search quality','Same query','Exact vs ANN','Compare recall'],
  [/\bRAG\b|retrieval.augmented/i,'Retrieval-augmented generation','Query','Retrieve context','Generate'],
  [/partial index/i,'Partial index','Predicate','Matching rows','Index'],
  [/composite index|multicolumn|multi.column index/i,'Composite index','Query filters','Column order','Inspect plan'],
  [/\bexplain\b.*analy[sz]e|query plan/i,'Query planning','SQL query','Query plan','Inspect costs'],
  [/pipelining/i,'Redis pipeline','Batch commands','Redis','Read replies'],
  [/\bttl\b|key expi|cache invalidation/i,'Key expiration','Write key','Set expiry','Key expires'],
  [/(?=.*\bredis\b)(?=.*\b(restarts?|recovery|persistence)\b)/is,'Redis recovery','Restart','Check saved data','Verify keys'],
  [/\bsessions?\b/i,'Session lookup','Session ID','Session store','Session data'],
  [/redis|cach(e|ing)\b/i,'Cache lookup','Read request','Cache check','Hit or miss'],
  [/airflow|upsert|data pipeline|\betl\b/i,'Data pipeline','Source','Transform','Load'],
  [/streaming.*file|large file|line.oriented/i,'Streaming files','Open file','Read chunk','Process'],
  [/kafka|message queue|message broker/i,'Message delivery','Producer','Broker','Consumer'],
  [/load balanc/i,'Load balancing','Clients','Balancer','Servers'],
  [/rate limit/i,'Rate limiting','Request','Limit check','Allow or deny'],
  [/oauth|access token/i,'Access tokens','Client','Access token','Resource API'],
  [/kubernetes/i,'Kubernetes networking','Ingress','Service','Pods'],
  [/\b(llms?|inference|language model)\b/i,'Model inference','Input','Model','Output'],
  [/postgres|mysql|\bsql\b/i,'Database access','Application','SQL query','Database'],
  [/\brest api|http request/i,'Request lifecycle','Client','API','Response']
];

export function describe(text,topic,mode){
  const copy=text.replace(/https?:\/\/\S+/gi,'').trim();
  const headline=copy.split('\n').find(line=>line.trim()&&!/^Source:/i.test(line))?.trim()||'Engineering notes';
  const flow=mode==='auto'&&topic!=='news'&&patterns.find(([pattern])=>pattern.test(copy));
  return {headline:headline.replace(/^Imagine this\.$/i,copy.split('\n').filter(Boolean)[1]||headline),
    title:flow?flow[1]:topic==='news'?'Tech news':'Engineering notes',nodes:flow?flow.slice(2):[]};
}

export function drawVisual(canvas,text,topic,mode='auto'){
  const {headline,title,nodes}=describe(text,topic,mode);
  canvas.width=1200;canvas.height=760;
  const c=canvas.getContext('2d'),accent=topic==='news'?'#79d8fb':'#ff7140',white='#fcf9f4';
  const rect=(x,y,w,h,r,fill,border)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(border){c.strokeStyle=border;c.lineWidth=2;c.stroke()}
  };
  const font=(size,weight=700)=>{c.font=weight+' '+size+'px Arial, sans-serif'};
  const label=(str,x,y,size,color=white,align='left',weight=700,max=1100)=>{
    font(size,weight);c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y,max);
  };
  const path=(points,color,width=3)=>{
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  rect(0,0,1200,760,0,'#101319');
  for(let y=22;y<740;y+=30)for(let x=20;x<1200;x+=30){
    c.fillStyle='#24282e';c.fillRect(x,y,2,2);
  }
  c.lineJoin='round';c.lineCap='round';
  const stack=(x,y,w)=>{
    for(let i=2;i>=0;i--){
      const dy=y+i*w*.24;
      c.beginPath();c.moveTo(x-w,dy);c.lineTo(x,dy-w*.42);c.lineTo(x+w,dy);c.lineTo(x,dy+w*.42);c.closePath();
      c.fillStyle=i===0?accent:'#15191f';c.fill();c.strokeStyle=accent;c.lineWidth=3;c.stroke();
    }
  };
  stack(86,65,21);label(title.toUpperCase(),130,80,25,accent);
  label('ADITYA KUMAR',1136,80,23,white,'right');
  path([[64,117],[1136,117]],'#343941',2);
  const maxWidth=nodes.length?1072:725, maxLines=nodes.length?3:5;
  let size=nodes.length?68:71,lines;
  for(;size>=40;size-=2){
    font(size);
    lines=[''];
    for(const word of headline.split(/\s+/)){
      const old=lines.at(-1),next=(old+' '+word).trim();
      if(old&&c.measureText(next).width>maxWidth)lines.push(word);
      else lines[lines.length-1]=next;
    }
    if(lines.length<=maxLines)break;
  }
  if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]+='…'}
  lines.forEach((line,i)=>label(line,64,(nodes.length?271:399)+(i-(lines.length-1)/2)*size*1.1+size*.32,size,white,'left',700,maxWidth));
  if(nodes.length){
    for(const [i,x] of [214,600,986].entries()){
      const col=i===1?accent:white;
      rect(x-150,424,300,178,24,i===1?'#262124':'#191e26',i===1?accent:'#3a424c');
      if(i===0){
        rect(x-34,461,68,45,6,'#191e26',col);
        path([[x-19,475],[x-11,483],[x-19,491]],col,4);path([[x-2,493],[x+15,493]],col,4);
      }else if(i===1)stack(x,478,34);
      else{
        for(const y of [460,489]){
          rect(x-34,y,68,22,6,'#191e26',col);
          rect(x-24,y+8,6,6,3,accent);rect(x-8,y+9,29,4,2,col);
        }
      }
      label(nodes[i],x,561,31,col,'center',700,267);
      if(i!==2){
        path([[x+163,513],[x+222,513]],accent,4);
        path([[x+208,499],[x+222,513],[x+208,527]],accent,4);
      }
    }
  }else{
    for(let i=0;i<13;i++){
      c.beginPath();c.ellipse(981,390,84,202,(i-6)*.106,0,Math.PI*2);
      c.strokeStyle=accent;c.globalAlpha=.25+i*.048;c.lineWidth=2;c.stroke();
    }
    c.globalAlpha=1;rect(913,323,135,135,34,'#101319',accent);stack(981,380,43);
  }
  path([[64,666],[1136,666]],'#343941',2);
  label('adityakr1108.tech',64,719,27,white);
  label(nodes.length?'ILLUSTRATIVE FLOW':topic==='news'?'TECHNOLOGY UPDATE':'DEVELOPER NOTES',1136,718,20,'#b0b9c5','right');
  canvas.setAttribute('aria-label',[title,...lines,...nodes].join(' · '));
}

export function snapshot(canvas,mode){
  if(mode==='none')return 'none';
  if(canvas.width!==1200||canvas.height!==760)throw Error('Preview unavailable. Refresh before approving.');
  return canvas.toDataURL('image/png').split(',')[1];
}

// Only the approved PNG bytes are stored. An absent image must never silently opt out.
export function validVisual(value){
  if(value==='none')return true;
  if(typeof value!=='string'||value.length<200||value.length>720000||value.length%4||
     !/^[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  const png=atob(value);
  return png.startsWith('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x04\xb0\x00\x00\x02\xf8')&&
    png.endsWith('\x00\x00\x00\x00IEND\xaeB\x60\x82');
}
