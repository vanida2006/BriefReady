import {fields,statuses} from '../../backend/src/services/canonicalFields.js'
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
  if (data.length>5000000) throw new Error('The backup exceeds 5 MB.')
  const parsed = JSON.parse(data)
  if (parsed?.schemaVersion!==1 || !array(parsed.reviews,review=>validReview(review))) throw new Error('This file is not a valid BriefReady backup.')
  return parsed.reviews
}
export function readReviews() {
  const raw = localStorage.getItem(key)
  return raw ? parseBackup(raw) : []
}
export function writeReviews(reviews) {
  localStorage.setItem(key,backupText(reviews))
}
export const backupText = reviews => JSON.stringify({schemaVersion:1,reviews},null,2)
export function download(name, content, type='text/plain') {
  const url = URL.createObjectURL(new Blob([content],{type}))
  const link = document.createElement('a')
  link.href=url
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
