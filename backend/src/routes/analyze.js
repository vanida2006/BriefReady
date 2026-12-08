import { z } from 'zod'
import { analysisSchema,textInput } from '../ai/schemas.js'
import { analyzePrompt } from '../ai/prompts.js'
import { analysisFrom } from '../services/normalise.js'

const input = z.object({text:textInput(6000)}).strict()
export const analyze = ai => async (req,res) => {
  const {text} = input.parse(req.body)
  const raw = await ai.generate(analyzePrompt,{request:text},analysisSchema)
  res.json(analysisFrom(raw,text))
}
