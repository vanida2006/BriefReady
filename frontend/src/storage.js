import {fields,statuses} from '../../backend/src/services/canonicalFields.js'
import {categories,defaults,languages,tones} from './projectTools.js'
const key = 'briefready.reviews.v1'
const object = value => value && typeof value==='object' && !Array.isArray(value)
const strings = (value,...keys) => object(value) && keys.every(key=>typeof value[key]==='string')
const array = (value,test) => Array.isArray(value) && value.every(test)
function evidence(value,source) {
  return strings(value,'quote') && typeof source==='string' && Number.isInteger(value.quoteStart) &&
    Number.isInteger(value.quoteEnd) && value.quoteStart>=0 && value.quoteEnd>value.quoteStart &&
    source.slice(value.quoteStart,value.quoteEnd)===value.quote
}
function validReview(r,history=true) {
  if (!strings(r,'id','name','createdAt','updatedAt','originalText') || r.schemaVersion!==1 ||
    !array(r.replies,item=>strings(item,'id','text')) || !array(r.changeHistory,item=>{
      if (!strings(item,'id','before','after','oldStatus','newStatus','quote','state','replyId')) return false
      const source=r.replies.find(reply=>reply.id===item.replyId)?.text
      if (!source?.includes(item.quote) || !item.quote) return false
      return item.state!=='pending' || (strings(item.candidate,'id','category','title','description','status','explanation') &&
        fields.includes(item.candidate.category) && statuses.includes(item.candidate.status) &&
        item.candidate.verified===true && item.candidate.origin==='reply' && item.candidate.quoteSource==='reply' &&
        item.candidate.replyId===item.replyId && item.candidate.quote===item.quote && evidence(item.candidate,source))
    }) ||
    !array(r.checklist,item=>strings(item,'id','text') && typeof item.done==='boolean') ||
    !array(r.questions,item=>strings(item,'id','text','priority','source')) ||
    !(r.brief===null || (object(r.brief) && Object.values(r.brief).every(value=>typeof value==='string')))) return false
  if(r.versions!==undefined && (!history || !array(r.versions,item=>strings(item,'id','label','date') && validReview(item.data,false)))) return false
  if(r.conversation!==undefined && (!array(r.conversation,entry=>strings(entry,'id','text','role','date') &&
    ['user','assistant'].includes(entry.role) && (entry.evidence===undefined || array(entry.evidence,quote=>
      strings(quote,'source') && evidence(quote,quote.source==='original'?r.originalText:r.replies.find(row=>row.id===quote.source)?.text)))) ||
    r.conversation.length>100)) return false
  if (r.analysis===null) return true
  const a = r.analysis
  return strings(a,'summary') && array(a.requirements,item=>{
    if (!strings(item,'id','title','description','explanation','category','status','origin') || !fields.includes(item.category) || !statuses.includes(item.status)) return false
    if (item.verified!==true) return item.verified===false && (item.status!=='confirmed' || item.origin==='manual')
    return item.status!=='missing' && (item.origin==='reply' ? item.quoteSource==='reply' &&
      evidence(item,r.replies.find(reply=>reply.id===item.replyId)?.text) :
      item.origin==='ai' && item.quoteSource==='original' && evidence(item,r.originalText))
  }) && array(a.vagueTerms,item=>strings(item,'quote','explanation','question') && array(item.possibilities,value=>typeof value==='string') && evidence(item,r.originalText)) &&
    array(a.conflicts,item=>strings(item,'id','explanation','question') && evidence(item.first,r.originalText) && evidence(item.second,r.originalText)) &&
    r.brief!==null
}
export function parseBackup(data) {
  return parseFullBackup(data).reviews
}
export function parseFullBackup(data) {
  if (data.length>5000000) throw new Error('The backup exceeds 5 MB.')
  const parsed = JSON.parse(data)
  if (parsed?.schemaVersion!==1 || !array(parsed.reviews,review=>validReview(review))) throw new Error('This file is not a valid BriefReady backup.')
  const preferences=parsed.preferences
  if(preferences!==undefined&&(!object(preferences)||!array(preferences.templates,row=>strings(row,'name','question'))||!object(preferences.settings))) {
    throw new Error('This backup has invalid templates or preferences.')
  }
  return {reviews:parsed.reviews,...(preferences?{
    templates:preferences.templates.map(({name,question})=>({name:name.slice(0,80),question:question.slice(0,250)})),
    settings:cleanSettings(preferences.settings),
  }:{})}
}
export function cleanSettings(data) {
  const options={theme:['light','dark','system'],language:languages,tone:tones,category:categories,exportFormat:['TXT','Markdown','JSON','DOCX','PDF','CSV']}
  return {...Object.fromEntries(Object.entries(options).map(([key,values])=>[key,values.includes(data[key])?data[key]:defaults[key]])),
    autosave:typeof data.autosave==='boolean'?data.autosave:defaults.autosave}
}
export function readReviews() {
  const raw = localStorage.getItem(key)
  return raw ? parseBackup(raw) : []
}
export function writeReviews(reviews) {
  localStorage.setItem(key,backupText(reviews))
}
export const backupText = (reviews,preferences) => JSON.stringify({schemaVersion:1,reviews,...(preferences?{preferences:{
  settings:cleanSettings(preferences.settings),templates:preferences.templates.map(({name,question})=>({name,question})),
}}:{})},(key,value)=>/^(?:gemini_)?api[_-]?key$/i.test(key)?undefined:value,2)
export function download(name, content, type='text/plain') {
  const url = URL.createObjectURL(new Blob([content],{type}))
  const link = document.createElement('a')
  link.href=url
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
