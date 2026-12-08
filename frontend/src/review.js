import {pending} from '../../backend/src/services/canonicalFields.js'

export const examples = [
  ['Bakery website','Build a modern website for my bakery quickly. It should look professional and be easy to use.'],
  ['Five-page website','Create a five-page website with Home, About, Services, Gallery and Contact pages. Use blue and white colours. I will provide the images and text. Complete it by December 20.'],
  ['Conflicting website request','Build a single-page website with separate pages for each of our five services. Use only black and white, but make the design colourful.'],
  ['Student marketplace','Create a student marketplace where students can buy and sell books. Include messaging and product search. Make it simple and affordable.'],
]
export const sections = [
  ['Overview'],['Objective','project objective'],['Confirmed requirements'],
  ['Deliverables','deliverables'],['Features','required features'],
  ['Technical requirements','technical constraints','hosting/maintenance'],
  ['Design requirements','design preferences'],['Timeline','deadline/timeline'],
  ['Content responsibilities','content responsibility'],['Client responsibilities','client responsibilities'],
  ['Acceptance criteria','definition of done/acceptance criteria'],['Open decisions'],
]
export function makeBrief(analysis, title='Project brief') {
  const rows = analysis.requirements
  const confirmed = rows.filter(item=>item.status==='confirmed' && (item.verified || item.origin==='manual'))
  const text = items => items.map(item=>item.description +
    (item.origin==='manual' ? ' (Added manually)' : item.origin==='reply' ? ' (From client reply)' : '')).join('\n') || pending
  return {Title:title,...Object.fromEntries(sections.map(([name,...categories])=>[name,
    name==='Overview' ? text(confirmed.filter(item=>item.category==='project objective')) :
    name==='Confirmed requirements' ? text(confirmed) :
    name==='Open decisions' ? rows.filter(item=>item.status!=='confirmed').map(item=>item.title + ' — ' + pending)
      .concat(analysis.conflicts.filter(item=>!item.resolved).map(item=>item.question)).join('\n') || 'None' :
      text(confirmed.filter(item=>categories.includes(item.category))),
  ]))}
}
export function makeChecklist(analysis) {
  return analysis.requirements.filter(item=>item.category==='deliverables' && item.status==='confirmed' &&
    (item.verified || item.origin==='manual')).map(item=>({id:item.id,text:item.description,done:false}))
}
export function mergeBrief(current, before, after) {
  return Object.fromEntries(Object.entries(after).map(([key,value])=>[key,current[key]===before[key]?value:current[key]]))
}
export const briefText = brief => Object.entries(brief).map(([key,value])=>key+'\n'+value).join('\n\n')
export const newReview = () => ({id:crypto.randomUUID(),name:'Project brief',createdAt:new Date().toISOString(),
  updatedAt:new Date().toISOString(),originalText:'',analysis:null,brief:null,checklist:[],questions:[],replies:[],changeHistory:[],suggestions:[],schemaVersion:1})
