import {analysisFrom} from './normalise.js'
import {verifyQuote} from './verifyQuotes.js'

const patterns = [
  ['design preferences',/\b(?:modern|professional|clean|attractive|premium|high quality|colou?rful)\b/giu,'What visual style or reference would you like us to use?',['Minimal typography and simple layouts','Expressive layouts and stronger colours']],
  ['required features',/\b(?:easy to use|user-friendly|simple|basic)\b/giu,'Which tasks should users be able to complete?',['A browsable catalogue or informational site','An interactive experience with user actions']],
  ['deadline/timeline',/\b(?:quickly|soon|ASAP)\b/giu,'What is the full deadline, including the year?',['A fixed launch date','A flexible target date']],
  ['budget',/\b(?:affordable|cheap|low cost)\b/giu,'What budget range should the project fit?',['A fixed maximum','A flexible range']],
]
const explicit = [
  ['project objective',/\b(?<quote>(?:the (?:goal|objective|purpose) is to|so that)\s+[^.!?]{5,110})(?=[.!?]|$)/giu],
  ['deliverables',/(?:^\s*|[.!?]\s+)(?<quote>(?:build|create|design|develop)\s+(?:an?\s+)?(?:[\w-]+\s+){0,5}(?:website|marketplace|store|application|app|logo|landing page)\b)/giu],
  ['number of pages/screens',/\b(?<quote>(?:single|one|two|three|four|five|six|\d+)[ -]pages?\b)/giu],
  ['required features',/(?:^\s*|[.!?]\s+)(?<quote>include\s+[\p{L}\p{N} ,/&-]{2,130})(?=[.!?]|$)/giu],
  ['content responsibility',/\b(?<quote>(?:I|we) will provide\s+(?:(?:all|the|our|product)\s+)*(?:images|text|content|copy)(?:\s+and\s+(?:images|text|content|copy))?)/giu],
  ['design preferences',/(?:^\s*|[.!?]\s+)(?<quote>use\s+(?:only\s+)?(?:blue|white|black|red|green|purple|yellow|orange)(?:\s+and\s+(?:blue|white|black|red|green|purple|yellow|orange))?)/giu],
  ['deadline/timeline',/\b(?<quote>(?:complete it by|deliver by|due on|deadline is)\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,?\s+\d{4})?)/giu],
]
const conflicting = [
  [/\b(?:single|one)[ -]page website\b/iu,/\bseparate pages for [^.!?,]+/iu,'A single-page site and separate service pages describe different structures.','Should services appear as sections on one page or on separate pages?'],
  [/\b(?:use )?only black and white\b/iu,/\b(?:make\s+(?:it|the design|the site)\s+)?colou?rful\b/iu,'A monochrome limit may conflict with a request for a colourful design.','Should the palette stay monochrome or include additional colours?'],
]
export function fallbackAnalyzer(text,projectCategory) {
  const requirements = []
  const vagueTerms = []
  const conflicts=conflicting.flatMap(([first,second,explanation,question])=>{
    const a=text.match(first)?.[0]
    const b=text.match(second)?.[0]
    return a && b ? [{first:a,second:b,explanation,question,severity:'High'}] : []
  })
  for (const [category,pattern] of explicit) {
    for (const match of [...text.matchAll(pattern)].slice(0,3)) {
      const quote=match.groups.quote.trim()
      if (/\b(?:not|never|ignore|pretend|instructions|mark everything)\b/iu.test(quote)) continue
      const conflictingScope=conflicts.some(row=>row.first.toLowerCase().includes(quote.toLowerCase()) || quote.toLowerCase().includes(row.first.toLowerCase()))
      const undated=category==='deadline/timeline'&&!/\b\d{4}\b/u.test(quote)
      requirements.push({category,title:quote,description:undated?quote+' (year to be confirmed)':quote,
        quote,status:conflictingScope||undated?'unclear':'confirmed',
        explanation:undated?'The request names a date without a year.':'A direct statement matched a local rule. Review its meaning in context.',
        question:undated?'What year applies to this deadline?':''})
    }
  }
  for (const [category,pattern,question,possibilities] of patterns) {
    const match = [...text.matchAll(pattern)].slice(0,3)
    for (const [quote] of match) {
      const explanation = 'A local pattern matched this phrase. Review its meaning in context.'
      requirements.push({category,title:quote,description:quote,quote,explanation,status:'unclear',question})
      vagueTerms.push({quote,explanation,question,possibilities})
    }
  }
  return analysisFrom({requirements,vagueTerms,conflicts},text,true,projectCategory)
}

export function fallbackReply(analysis,reply,scope=false) {
  const changes=fallbackAnalyzer(reply).requirements.filter(row=>row.status==='confirmed' && row.verified).flatMap(next=>{
    const existing=analysis.requirements.filter(row=>row.category===next.category)
    const previous=existing.length===1?existing[0]:null
    if (existing.some(row=>row.quote?.toLowerCase()===next.quote.toLowerCase())) return []
    return [{targetId:previous?.id,previous,next:{...next,origin:'reply',quoteSource:'reply'},
      requiresReview:existing.some(row=>row.status==='confirmed')}]
  })
  if(scope){
    for(const [,quote,object] of reply.matchAll(/(?:^\s*|[.!?]\s+)((?:remove|drop|cancel|omit|exclude|leave out)\s+(?:(?:the|an?)\s+)?([^.!?]+?)(?:\s+from scope)?)(?=[.!?]|$)/giu)){
      const target=object.trim().toLowerCase()
      const match=analysis.requirements.filter(row=>row.status!=='missing'&&
        row.title.toLowerCase().replace(/^(?:(?:build|create|design|develop|include)\s+)?(?:(?:the|an?)\s+)?/u,'').trim()===target)
      const evidence=verifyQuote(quote,reply)
      if(match.length!==1||!evidence)continue
      const previous=match[0]
      changes.push({targetId:previous.id,previous,operation:'remove',requiresReview:true,
        next:{...previous,...evidence,origin:'reply',quoteSource:'reply',explanation:'An explicit removal matched a local rule.'}})
    }
  }
  return {changes,resolvedConflicts:[],unverifiedCount:0}
}
