import {projectCategories,nontechnicalCategories} from '../../backend/src/services/canonicalFields.js'
const essential = ['project objective','deliverables','required features','deadline/timeline',
  'content responsibility','technical constraints','definition of done/acceptance criteria']
const levels = ['Needs clarification','Partially ready','Almost ready','Ready for review']

export function readiness(review) {
  const {analysis}=review
  if (!analysis) return {score:0,level:'Needs clarification',blockers:[],confirmed:0,total:0,ready:false}
  const confirmed = new Set()
  const blockers = []
  const open = [...analysis.conflicts.filter(item=>!item.resolved),...(review.changeHistory || [])
    .filter(item=>item.state==='pending'&&item.candidate?.conflictsWithPrevious)
    .map(item=>({question:'Review the client’s conflicting change to '+item.before}))]
  const creative=nontechnicalCategories.includes(review.category)
  const applicable=essential.filter(category=>!creative || !['required features','technical constraints'].includes(category)
    || analysis.requirements.some(row=>row.category===category&&row.status!=='missing'))
  for (const category of applicable) {
    const items=analysis.requirements.filter(item=>item.category===category)
    if (items.length && items.every(item=>item.status==='confirmed')) confirmed.add(category)
    else if (['project objective','deliverables','deadline/timeline'].includes(category)) blockers.push('Confirm '+category)
  }
  blockers.push(...open.map(item=>item.question))
  const decisions=applicable.length+open.length
  const score=Math.round(confirmed.size/decisions*100)
  const ready=score>=90&&!blockers.length
  return {score,level:levels[score<40?0:score<70?1:score<90?2:3],blockers,confirmed:confirmed.size,total:decisions,ready}
}
export function snapshot(project,label) {
  const {versions,...data}=project
  return {id:crypto.randomUUID(),label,date:new Date().toISOString(),data:structuredClone(data)}
}
export function diffBriefs(before,after) {
  const key=item=>before.id===after.id?item.id:item.category+'|'+item.title.trim().toLowerCase()
  const old=new Map((before.analysis?.requirements || []).filter(item=>item.status!=='missing').map(item=>[key(item),item]))
  const current=new Map((after.analysis?.requirements || []).filter(item=>item.status!=='missing').map(item=>[key(item),item]))
  return [...new Set([...old.keys(),...current.keys()])].flatMap(id=>{
    const previous=old.get(id)
    const next=current.get(id)
    if (!previous) return [{id,type:'Added',next}]
    if (!next) return [{id,type:before.id===after.id && after.changeHistory?.some(item=>item.targetId===previous.id&&item.operation==='remove'&&item.state==='accepted')?'Removed':'Absent in selected version',previous}]
    if (previous.title!==next.title || previous.description!==next.description || previous.status!==next.status) {
      return [{id,type:'Modified',previous,next}]
    }
    return []
  })
}
export function textDiff(before,after) {
  const parts=value=>value.match(/\s+|[^\s]+/gu)||[]
  const left=parts(before),right=parts(after)
  let first=0,last=0
  const limit=Math.min(left.length,right.length)
  while(first<limit&&left[first]===right[first])first++
  while(last<limit-first&&left.at(-1-last)===right.at(-1-last))last++
  return {prefix:left.slice(0,first).join(''),suffix:last?left.slice(-last).join(''):'',
    removed:left.slice(first,left.length-last).join(''),added:right.slice(first,right.length-last).join('')}
}
export const categories=projectCategories
const prompts=[
  'Which pages should the site include?','Which platforms and devices should the app support?',
  'Which payments, product and shipping workflows are needed?','Which user flows and prototype fidelity are expected?',
  'Which dimensions and file formats should be delivered?','Which environments and integrations are required?',
  'What format, audience and editorial approval process should we use?','Which channels and success metrics matter?',
  'What coverage, shot list and usage rights are needed?','What does the assignment rubric require?',
  'What outcome and deliverables should the project produce?',
]
export const templates=categories.map((name,index)=>({name,question:prompts[index]}))
export const defaults={theme:'dark',language:'English',tone:'Friendly email',category:'Custom project',autosave:true,exportFormat:'TXT'}
export const languages=['English','Hindi','Kannada','Tamil','Malayalam','Telugu']
export const tones=['Professional','Formal email','Friendly email','Casual','Short WhatsApp/chat']
