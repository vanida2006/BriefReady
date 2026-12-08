import {z} from 'zod'
import {replySchema,reviewInput,textInput,outputLanguage} from '../ai/schemas.js'
import {resolvePrompt} from '../ai/prompts.js'
import {verifyQuote,verifyRequirement} from '../services/verifyQuotes.js'
import {hasBudgetAmount} from '../services/normalise.js'
import {questionsFor} from '../services/questions.js'

const input = z.object({originalText:textInput(6000),analysis:reviewInput,reply:textInput(3000),language:outputLanguage.default('English')}).strict()
export const resolve = (ai,scope=false) => async (req,res) => {
  const {originalText,analysis,reply,language} = input.parse(req.body)
  const removalRule=scope?' For an explicit cancellation, use operation "remove", the existing target ID, status "confirmed", and a quote from the new message that states the cancellation. An omitted item is never a cancellation.':' Mark ordinary proposals with operation "update".'
  const raw = await ai.generate(resolvePrompt+removalRule+' Write explanations, titles, descriptions and questions in '+language+'. Keep quotes in the source language.',{request:originalText,review:analysis,reply},replySchema)
  const requirements = [...analysis.requirements]
  const seen = new Set()
  let unverifiedCount = 0
  const changes = raw.changes.flatMap((item,index)=>{
    const previous = requirements.find(row=>row.id===item.targetId)
    const removing=item.operation==='remove'
    if(removing&&(!scope||!previous||previous.status==='missing'))return []
    if ((item.targetId && (!previous || previous.category!==item.category)) || seen.has(item.targetId) || item.status==='missing') return []
    const candidate = verifyRequirement({...item,id:previous?.id || `reply-${index}`,origin:'reply',needsReview:false},{reply})
    if (!candidate.verified) {unverifiedCount++;return []}
    if(removing&&!/\b(?:remove|drop|cancel|omit|exclude|no longer|do not need|don’t need|don't need|leave out|out of scope)\b/iu.test(candidate.quote))return []
    if (!removing && candidate.category==='budget' && (!hasBudgetAmount(candidate.quote) || candidate.status!=='confirmed')) return []
    if (item.targetId) seen.add(item.targetId)
    const requiresReview = scope || item.conflictsWithPrevious || previous?.status==='confirmed'
    const next = {...candidate,needsReview:requiresReview}
    if (!requiresReview) {
      if (previous) requirements[requirements.indexOf(previous)] = next
      else requirements.push(next)
    }
    return [{targetId:previous?.id || null,previous:previous || null,next,requiresReview,operation:removing?'remove':'update'}]
  })
  const resolvedConflicts = raw.resolvedConflicts.flatMap(item=>{
    const evidence=verifyQuote(item.quote,reply)
    return evidence && analysis.conflicts.some(conflict=>conflict.id===item.id && !conflict.resolved) ?
      [{...item,...evidence}] : []
  })
  const conflicts=analysis.conflicts.map(item=>resolvedConflicts.some(change=>change.id===item.id)?{...item,resolved:true}:item)
  res.json({changes, resolvedConflicts, unverifiedCount, questions:questionsFor(requirements,conflicts)})
}
