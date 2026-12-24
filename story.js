// A compact, independently readable explanation for the graphic.
export function validStory(value){
  if(!value||typeof value!=='object'||!['flow','comparison','cause'].includes(value.kind)||
    typeof value.title!=='string'||!value.title.trim()||value.title.length>55||
    !Array.isArray(value.steps)||value.steps.length<2||value.steps.length>3)return null;
  const clean=s=>typeof s==='string'&&s.trim()&&!/[\x00-\x1f<>]/.test(s)?s.trim():null;
  const title=clean(value.title);
  const steps=value.steps.map(s=>({label:clean(s?.label),detail:clean(s?.detail)}));
  if(!title||steps.some(s=>!s.label||s.label.length>24||!s.detail||s.detail.length>72))return null;
  return {kind:value.kind,title,steps};
}
export function readStory(value){
  if(typeof value==='string'){try{return validStory(JSON.parse(value))}catch{return null}}
  return validStory(value);
}

export async function writeStory(complete,env,prompt,material){
  const result=await complete(env,prompt+
    ' Return a JSON object with "body" and "visual". The body is the plain-text post. '+
    'The visual is a separate concise explanation for a graphic, with "kind" of "flow", "comparison" or "cause", '+
    '"title" under 55 characters, and "steps" containing 2 or 3 objects with "label" under 24 characters and '+
    '"detail" under 72 characters. Show the mechanism, contrast or cause and effect. '+
    'Use only supported facts. Summarize concepts in fresh short phrases instead of copying sentences from the body. '+
    'Return SKIP if the source cannot support a useful post.',
    material);
  if(result==='SKIP')return {body:'SKIP',visual:null};
  try{
    const parsed=JSON.parse(result.replace(/^```(?:json)?\s*|\s*```$/gi,''));
    if(typeof parsed.body!=='string')throw Error();
    return {body:parsed.body,visual:validStory(parsed.visual)};
  }catch{
    // Older models can return plain text. Never treat malformed JSON as a post.
    if(/^[`{]/.test(result.trim()))throw Error('Invalid draft response');
    return {body:result,visual:null};
  }
}
