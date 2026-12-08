import { z } from 'zod'
import { analysisSchema,textInput,outputLanguage } from '../ai/schemas.js'
import { analyzePrompt } from '../ai/prompts.js'
import { analysisFrom } from '../services/normalise.js'

const input = z.object({text:textInput(6000),language:outputLanguage.default('English')}).strict()
export const analyze = ai => async (req,res) => {
  const {text,language} = input.parse(req.body)
  const raw = await ai.generate(analyzePrompt+' Write explanations, titles, descriptions and questions in '+language+'. Keep quotes in the source language.',{request:text},analysisSchema)
  res.json({...analysisFrom(raw,text),language})
}
