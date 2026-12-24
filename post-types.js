// Shared with the portfolio email review page. Keys are stored with the draft.
const types={
  knowledge:['Lesson','What did you learn? Give a concrete example and when it applies.','Explain one useful idea with a practical example. Make the lesson relevant to the supplied audience.'],
  howto:['How-to guide','What goal should readers reach? Add the steps and any prerequisites.','Start with the goal, walk through the steps in order and explain how to check the result.'],
  career:['Career advice','Who needs this advice? What could they try next?','Address a specific career decision and give practical advice with a realistic next step.'],
  opinion:['Opinion','What is your position? Give a reason and a counterpoint.','State the writer’s view, distinguish opinions from facts and acknowledge a fair objection.'],
  story:['Personal story','What happened, what did you do and what changed for you?','Tell a short first-person story using only events the author supplied. End with their reflection. Never invent a scene.'],
  discussion:['Discussion','What question do you want to ask? Why does it matter?','Frame a genuine dilemma and invite readers to share their experiences with one focused open question.'],
  project:['Project showcase','What did you build, for whom and what problem does it solve?','Show the problem, the author’s contribution and a concrete result or next step supported by the notes.'],
  milestone:['Milestone','What did you achieve? Who helped and what did you learn?','Lead with the achievement, share why it matters and credit only people named in the notes.'],
  announcement:['Announcement','What is changing, who is affected and what should they do?','Announce the change plainly. Give the audience the next step if provided.'],
  news:['Tech news','Paste the announcement, source link and what changed for readers.','Open with the specific change named in the source. Explain who is affected. Do not infer release details. Return SKIP if the announcement is missing.'],
  custom:['Custom post','Describe the format, audience and point you want to make. Add the facts to include.','Adapt the structure and voice to the described format and audience. Keep the author’s main point central.']
};
export const validType=t=>typeof t==='string'&&Object.hasOwn(types,t);
const info=t=>validType(t)?types[t]:types.knowledge;
export const typeName=t=>info(t)[0];
export const typeHint=t=>info(t)[1];
export const typePrompt=t=>info(t)[2];
export function typeOptions(){
  const groups=[
    ['Teach',['knowledge','howto','career']],
    ['Share a perspective',['opinion','story','discussion']],
    ['Share an update',['project','milestone','announcement','news']],
    ['Other',['custom']]
  ];
  return groups.map(([label,keys])=>'<optgroup label="'+label+'">'+keys.map(key=>
    '<option value="'+key+'">'+typeName(key)+'</option>').join('')+'</optgroup>').join('');
}
