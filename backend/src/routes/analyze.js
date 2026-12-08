import { z } from 'zod'
import { analysisSchema,textInput,outputLanguage,projectCategory } from '../ai/schemas.js'
import { analyzePrompt } from '../ai/prompts.js'
import { analysisFrom } from '../services/normalise.js'

const input = z.object({text:textInput(6000),language:outputLanguage.default('English'),projectCategory:projectCategory.optional()}).strict()
export const analyze = ai => async (req,res) => {
  const {text,language,projectCategory:chosen} = input.parse(req.body)
  const raw = await ai.generate(analyzePrompt+' Write explanations, titles, descriptions and questions in '+language+'. Keep quotes in the source language. Suggest a projectCategory only from the allowed values when the request clearly indicates the project type.',{request:text,projectCategory:chosen},analysisSchema)
  const category=chosen&&chosen!=='Custom project'?chosen:raw.projectCategory
  res.json({...analysisFrom(raw,text,false,category),language,projectCategory:category})
}
