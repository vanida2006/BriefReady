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
  let status={state:configured?'connecting':'unavailable',code:configured?null:'missing_config',checkedAt:null}
  let probe
  const report=(state,code=null)=>{status={state,code,checkedAt:new Date().toISOString()}}
  const ai={configured, async status({refresh=false}={}) {
    const cacheTime=refresh?45000:300000
    if (!configured || (status.checkedAt && Date.now()-Date.parse(status.checkedAt)<cacheTime)) return status
    probe ??= ai.generate('Return ready=true. This is a service connectivity check.',{},z.object({ready:z.boolean()}))
      .catch(()=>null).finally(()=>{probe=null})
    await probe
    return status
  }, async generate(systemInstruction, data, schema, signal) {
    if (!configured) throw new ApiError(503,'missing_config','Gemini configuration is missing. Use limited offline analysis or retry after configuration.')
    for (let attempt=0; attempt<2; attempt++) {
      try {
        const response = await client.models.generateContent({
          model:env.GEMINI_MODEL, contents:wrapData(data), config:{systemInstruction, temperature:0.2,
            responseMimeType:'application/json',
            responseJsonSchema:z.toJSONSchema(schema,{target:'draft-07',io:'input',unrepresentable:'any'}),
            httpOptions:{timeout:options.timeout || 22000},
            abortSignal:signal?AbortSignal.any([signal,AbortSignal.timeout(options.timeout || 22000)]):AbortSignal.timeout(options.timeout || 22000),
          },
        })
        try {
          const value=schema.parse(JSON.parse(response.text))
          report('connected')
          return value
        } catch {
          throw new ApiError(502,'bad_response','Gemini returned an invalid response. Please retry.')
        }
      } catch (error) {
        const code=Number(error.status)
        if (!(error instanceof ApiError) && (code===429 || code===503) && attempt===0 && !signal?.aborted) {
          await new Promise(resolve=>setTimeout(resolve,options.retryDelay ?? 700))
          continue
        }
        const failure=error instanceof ApiError ? error :
          code===429 ? new ApiError(429,'ai_rate_limit','Gemini quota or rate limit was reached. Wait or check the limits for the selected model.') :
          code===404 ? new ApiError(503,'model_unavailable','The configured Gemini model is unavailable for this account.') :
          code===403 && /enable billing|billing.*(?:not enabled|not configured|not active)|set up billing|activate billing/i.test(error.message) ?
            new ApiError(503,'billing_required','Google declined generation and requested billing for this Gemini project. You can continue with local analysis.') :
          code===401 || /API_KEY_INVALID|API key not valid/i.test(error.message) ?
            new ApiError(503,'invalid_key','Gemini rejected the backend credential.') :
          code===403 ? new ApiError(503,'permission_denied','Google denied Gemini generation for this project or key.') :
          code===408 || code===504 || /abort|timeout/i.test(error.name) || /timed? ?out|abort/i.test(error.message) ?
            new ApiError(504,'timeout','Gemini took too long. Please retry.') :
            new ApiError(502,'ai_error','Gemini is unavailable or its configuration needs attention. Please retry.')
        if (!signal?.aborted) report(failure.code==='ai_rate_limit'?'rate_limited':'unavailable',failure.code)
        throw failure
      }
    }
  }}
  return ai
}
