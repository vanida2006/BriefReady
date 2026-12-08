import {z} from 'zod'
import {replySchema,reviewInput,textInput,outputLanguage} from '../ai/schemas.js'
import {resolvePrompt} from '../ai/prompts.js'
import {verifyQuote,verifyRequirement} from '../services/verifyQuotes.js'
import {hasBudgetAmount} from '../services/normalise.js'
import {questionsFor} from '../services/questions.js'

const input = z.object({originalText:textInput(6000),analysis:reviewInput,reply:textInput(3000),language:outputLanguage.default('English')}).strict()
export const resolve = ai => async (req,res) => {
  const {originalText,analysis,reply,language} = input.parse(req.body)
  const raw = await ai.generate(resolvePrompt+' Write explanations, titles, descriptions and questions in '+language+'. Keep quotes in the source language.',{request:originalText,review:analysis,reply},replySchema)
  const requirements = [...analysis.requirements]
  const seen = new Set()
  let unverifiedCount = 0
  const changes = raw.changes.flatMap((item,index)=>{
    const previous = requirements.find(row=>row.id===item.targetId)
    if ((item.targetId && (!previous || previous.category!==item.category)) || seen.has(item.targetId) || item.status==='missing') return []
    const candidate = verifyRequirement({...item,id:previous?.id || `reply-${index}`,origin:'reply',needsReview:false},{reply})
    if (!candidate.verified) {unverifiedCount++;return []}
    if (candidate.category==='budget' && (!hasBudgetAmount(candidate.quote) || candidate.status!=='confirmed')) return []
    if (item.targetId) seen.add(item.targetId)
    const requiresReview = item.conflictsWithPrevious || previous?.status==='confirmed'
    const next = {...candidate,needsReview:requiresReview}
    if (!requiresReview) {
      if (previous) requirements[requirements.indexOf(previous)] = next
      else requirements.push(next)
    }
    return [{targetId:previous?.id || null,previous:previous || null,next,requiresReview}]
  })
  const resolvedConflicts = raw.resolvedConflicts.flatMap(item=>{
    const evidence=verifyQuote(item.quote,reply)
    return evidence && analysis.conflicts.some(conflict=>conflict.id===item.id && !conflict.resolved) ?
      [{...item,...evidence}] : []
  })
  const conflicts=analysis.conflicts.map(item=>resolvedConflicts.some(change=>change.id===item.id)?{...item,resolved:true}:item)
  res.json({changes, resolvedConflicts, unverifiedCount, questions:questionsFor(requirements,conflicts)})
}
