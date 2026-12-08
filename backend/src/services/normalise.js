import { coreFields, fields, pending,nontechnicalCategories } from './canonicalFields.js'
import { questionsFor } from './questions.js'
import { verifyQuote, verifyRequirement } from './verifyQuotes.js'

export function emptyField(category) {
  return {category,title:category,description:pending,status:'missing',quote:null,question:'',explanation:'The request leaves this decision open.',origin:'ai',needsReview:false}
}
export function hasBudgetAmount(quote) {
  return /(?:[$€£₹¥]\s*\d|\d[\d.,]*\s*(?:USD|EUR|INR|GBP|AUD|CAD|dollars?|rupees?|euros?)\b|\b(?:budget|cost)\s*(?:is\s+|of\s+|up to\s+|[:=]\s*)?\d)/iu.test(quote || '')
}
export function analysisFrom(raw, original, offline = false, projectCategory) {
  const requirements = fields.flatMap((category, index) => {
    const entries = raw.requirements.filter(item=>item.category===category)
    const concrete = entries.filter(item=>item.status!=='missing')
    if (!concrete.length && (!coreFields.includes(category) ||
      (nontechnicalCategories.includes(projectCategory) && ['number of pages/screens','required features','technical constraints','hosting/maintenance'].includes(category)))) return []
    return (concrete.length ? concrete : [emptyField(category)]).map((entry, position)=>{
      const item = verifyRequirement({...entry,id:`r-${index}-${position}`,origin:'ai',needsReview:false},{original})
      return category==='budget' && (!item.verified || !hasBudgetAmount(item.quote) || item.status !== 'confirmed')
        ? verifyRequirement({...item,...emptyField(category)},{original}) : item
    })
  })
  const conflicts = raw.conflicts.flatMap((item,index)=>{
    const first = verifyQuote(item.first,original)
    const second = verifyQuote(item.second,original)
    return first && second && first.quoteStart !== second.quoteStart
      ? [{...item,id:`c-${index}`,first,second}] : []
  })
  const vagueTerms = raw.vagueTerms.flatMap(item=>{
    const evidence = verifyQuote(item.quote,original)
    return evidence ? [{...item,...evidence}] : []
  })
  const confirmed=requirements.filter(item=>item.status==='confirmed')
  return {requirements,conflicts,vagueTerms,offline,questions:questionsFor(requirements,conflicts),
    summary:confirmed.find(item=>item.category==='project objective')?.description ||
      confirmed.find(item=>item.category==='deliverables')?.description || pending}
}
