import { GoogleGenAI } from '@google/genai'
import { z } from 'zod'
import { wrapData } from './prompts.js'

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function createGemini(env = process.env, options = {}) {
  const configured = Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL)
  const client = options.client || (configured && new GoogleGenAI({apiKey:env.GEMINI_API_KEY}))
  return {configured, async generate(systemInstruction, data, schema) {
    if (!configured) throw new ApiError(503,'missing_config','Gemini configuration is missing. Use limited offline analysis or retry after configuration.')
    for (let attempt=0; attempt<2; attempt++) {
      try {
        const response = await client.models.generateContent({
          model:env.GEMINI_MODEL, contents:wrapData(data), config:{systemInstruction, temperature:0.2,
            responseMimeType:'application/json',
            responseJsonSchema:z.toJSONSchema(schema,{target:'draft-07',io:'input',unrepresentable:'any'}),
            httpOptions:{timeout:options.timeout || 22000},
            abortSignal:AbortSignal.timeout(options.timeout || 22000),
          },
        })
        try {
          return schema.parse(JSON.parse(response.text))
        } catch {
          throw new ApiError(502,'bad_response','Gemini returned an invalid response. Please retry.')
        }
      } catch (error) {
        if (error instanceof ApiError) throw error
        const status = Number(error.status)
        if ((status===429 || status===503) && attempt===0) {
          await new Promise(resolve=>setTimeout(resolve,options.retryDelay ?? 700))
          continue
        }
        if (status===429) throw new ApiError(429,'ai_rate_limit','Gemini is rate limited. Wait a moment and retry.')
        if (status===408 || status===504 || /abort|timeout/i.test(error.name) || /timed? ?out|abort/i.test(error.message)) {
          throw new ApiError(504,'timeout','Gemini took too long. Please retry.')
        }
        throw new ApiError(502,'ai_error','Gemini is unavailable or its configuration needs attention. Please retry.')
      }
    }
  }}
}
