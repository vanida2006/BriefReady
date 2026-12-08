import {z} from 'zod'
import {reviewInput,textInput} from '../ai/schemas.js'
import {rules} from '../ai/prompts.js'
import {ApiError} from '../ai/geminiClient.js'
import {verifyQuote} from '../services/verifyQuotes.js'

const line = z.string().trim().min(1).max(450)
const definitions = {
  ask: ['Answer only questions about the original request. If absent set outcome to absent. If unrelated set it to unrelated. For supported answers supply a meaningful exact quote for each statement.',z.object({outcome:z.enum(['supported','absent','unrelated']),entries:z.array(z.object({text:line,quote:line})).max(6)})],
  compose: ['Write a message with a greeting and a closing that contains only the supplied questions. Respect the supplied tone. Do not invent any details.',z.object({message:z.string().min(1).max(6000)})],
  choices: ['For only the unclear requirements, provide 3 to 4 short answer choices with the requirement ID. Do not estimate impact. The UI adds Other.',z.object({entries:z.array(z.object({id:line,options:z.array(line).min(3).max(4)})).max(18)})],
  phrases: ['Find open-ended wording such as etc., and more, unlimited, whatever is needed, and like Amazon. Provide a quote and a clarifying question.',z.object({entries:z.array(z.object({quote:line,question:line})).max(14)})],
  criteria: ['Suggest observable acceptance criteria for confirmed deliverables only. Include their IDs. Label all content as suggestions, never requirements.',z.object({entries:z.array(z.object({id:line,text:line})).max(18)})],
}
const input = z.object({text:textInput(6000),analysis:reviewInput,question:z.string().trim().max(500).optional(),
  tone:z.enum(['Formal email','Friendly email','Short WhatsApp/chat']).optional(),questions:z.array(line).max(40).optional()}).strict()
export const assist = ai => async (req,res) => {
  const kind=req.params.kind
  if (!Object.hasOwn(definitions,kind)) throw new ApiError(404,'not_found','This AI feature does not exist.')
  const data=input.parse(req.body)
  if (kind==='ask' && !data.question) throw new ApiError(400,'question_required','Enter a question about the request.')
  const [instruction,schema]=definitions[kind]
  const result=await ai.generate(rules+' '+instruction,data,schema)
  if (kind==='ask') {
    const entries=result.outcome==='supported'?result.entries.map(item=>({...item,evidence:verifyQuote(item.quote,data.text)})):[]
    if (entries.some(item=>!item.evidence)) throw new ApiError(502,'unverified_answer','The answer contained a quote that could not be verified. Please retry.')
    return res.json({entries,message:entries.length?'':result.outcome==='unrelated'?'Ask about the current project request.':'The request does not say.'})
  }
  if (kind==='phrases') return res.json({entries:result.entries.flatMap(item=>{
    const evidence=verifyQuote(item.quote,data.text)
    return evidence?[{...item,evidence}]:[]
  })})
  if (kind==='choices' || kind==='criteria') return res.json({entries:result.entries.filter(item=>data.analysis.requirements.some(row=>row.id===item.id &&
    (kind==='choices'?row.status==='unclear':row.status==='confirmed' && row.category==='deliverables')))})
  return res.json(result)
}
