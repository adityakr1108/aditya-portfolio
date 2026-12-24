import {readStory} from './story.js';
import {typeName} from './post-types.js';

function shorten(text,max){
  const s=text.replace(/\s+/g,' ').trim();
  if(s.length<=max)return s;
  return s.slice(0,max-1).replace(/\s+\S*$/,'')+'…';
}
// Existing and manually written drafts have no generated visual plan.
export function fallbackStory(text,topic){
  const copy=text.replace(/^Source:.*$/gim,'').replace(/https?:\/\/\S+/gi,'').trim();
  if(/\b(redis|cache|caching)\b/i.test(copy)&&/\b(ttl|expir\w*|time.to.live)\b/i.test(copy)){
    return {kind:'comparison',title:'Cache freshness vs. database load',steps:[
      {label:'Long expiry',detail:'Fewer refreshes, with more time for stale values.'},
      {label:'Short expiry',detail:'Fresher values, with more frequent database reads.'}
    ]};
  }
  const bullets=[...copy.matchAll(/^(?:[•→]|\d+[.)])\s+(.+)$/gmu)].map(m=>m[1]);
  const paragraphs=copy.split(/\n+/).map(s=>s.trim()).filter(s=>s&&!/^#|^Imagine this\.$/.test(s));
  const parts=(bullets.length>=2?bullets:paragraphs).slice(0,3);
  const title=shorten(paragraphs[0]||typeName(topic),55);
  if(parts.length<2)return null;
  return {kind:'flow',title,steps:parts.map((part,i)=>{
    const split=part.split(/\s+—\s+/);
    return {label:split.length>1?shorten(split[0],24):['Context','Mechanism','Impact'][i],
      detail:shorten(split.length>1?split.slice(1).join(' — '):part,72)};
  })};
}

export function drawStory(canvas,story,topic,author){
  canvas.width=1200;canvas.height=760;
  const c=canvas.getContext('2d'),bg='#10151c',panel='#1b242e',line='#33414e',
    white='#f6f4ef',muted='#bfccd8',accent=topic==='news'?'#76d9f5':'#ff7548';
  const box=(x,y,w,h,r,fill,stroke)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}
  };
  const stroke=(points,color,width=4)=>{
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  const text=(s,x,y,size,color,weight=600,align='left')=>{
    c.font=weight+' '+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y);
  };
  const wrap=(s,x,y,w,size,color,weight=500,max=3)=>{
    c.font=weight+' '+size+'px Arial, sans-serif';
    const rows=[''];
    for(const word of s.split(/\s+/)){
      const next=(rows.at(-1)+' '+word).trim();
      if(rows.at(-1)&&c.measureText(next).width>w)rows.push(word);
      else rows[rows.length-1]=next;
    }
    if(rows.length>max){rows.length=max;rows[max-1]=shorten(rows[max-1],Math.max(5,rows[max-1].length-2))}
    rows.forEach((r,i)=>text(r,x,y+i*size*1.22,size,color,weight));
    return rows.length;
  };
  c.lineCap='round';c.lineJoin='round';box(0,0,1200,760,0,bg);
  for(let y=18;y<750;y+=28)for(let x=18;x<1200;x+=28){c.fillStyle='#202b35';c.fillRect(x,y,2,2)}
  box(60,43,38,38,11,accent);
  stroke([[70,62],[79,53],[88,62],[79,71],[70,62]],bg,3);
  text(topic==='news'?'TECH NEWS':'STUDIO NOTES',113,71,22,accent,700);
  text((author||'Aditya Kumar').toUpperCase(),1138,71,21,white,700,'right');
  stroke([[60,105],[1140,105]],line,2);
  wrap(story.title,60,174,1080,49,white,700,2);
  const n=story.steps.length, gap=story.kind==='comparison'?24:48;
  const w=(1080-gap*(n-1))/n, y=310, h=315;
  const glyph=(label,x,cy,index)=>{
    // Small diagrams use familiar symbols and the step's own language.
    const clock=/time|expir|ttl|fresh|long|short|delay|wait/i.test(label);
    const db=/data|store|database|cache|redis|read|write|persist/i.test(label);
    if(clock){
      c.beginPath();c.arc(x,cy,28,0,Math.PI*2);c.strokeStyle=accent;c.lineWidth=4;c.stroke();
      stroke([[x,cy-17],[x,cy],[x+14,cy+9]],accent);
    }else if(db){
      for(let i=0;i<3;i++)box(x-28,cy-25+i*18,56,13,5,i===0?accent:'#273542',accent);
    }else{
      for(let i=0;i<3;i++)box(x-27+i*19,cy-20+i*7,14,40-i*7,4,i===index%3?accent:'#405161');
    }
  };
  for(let i=0;i<n;i++){
    const x=60+i*(w+gap), step=story.steps[i];
    box(x,y,w,h,22,panel,line);
    const expiry=story.kind==='comparison'&&/cache|freshness|expiry|ttl/i.test(story.title+' '+step.label);
    if(expiry){
      // Illustrative timelines show one long lifetime or frequent refreshes.
      const short=/short|frequent|low|brief/i.test(step.label);
      const width=w-48,segments=short?4:1,gapSize=5,segment=(width-gapSize*(segments-1))/segments;
      for(let j=0;j<segments;j++){
        box(x+24+j*(segment+gapSize),y+40,segment,18,6,'#394956');
        box(x+24+j*(segment+gapSize),y+40,segment*(short ? .76 : .62),18,6,accent);
      }
      text(short?'Frequent refresh':'Longer lifetime',x+24,y+84,19,muted,600);
    }else{
      box(x+23,y+23,64,64,18,'#263541');
      glyph(step.label,x+55,y+55,i);
    }
    if(!expiry)text('0'+(i+1),x+w-24,y+49,19,accent,700,'right');
    wrap(step.label,x+24,y+133,w-48,31,white,700,2);
    stroke([[x+24,y+176],[x+w-24,y+176]],line,2);
    wrap(step.detail,x+24,y+211,w-48,23,muted,500,4);
    if(i<n-1&&story.kind!=='comparison'){
      const mid=x+w+gap/2;
      stroke([[mid-14,y+152],[mid+12,y+152],[mid+4,y+144]],accent,3);
    }
  }
  stroke([[60,667],[1140,667]],line,2);
  text('Studio',60,716,25,white,700);
  text(story.kind==='comparison'?'SIDE BY SIDE':story.kind==='cause'?'CAUSE & EFFECT':'HOW IT WORKS',1140,716,20,muted,700,'right');
  canvas.setAttribute('aria-label',[story.title,...story.steps.map(s=>s.label+': '+s.detail)].join('. '));
}
export function storyFor(text,topic,plan){return readStory(plan)||fallbackStory(text,topic)}
