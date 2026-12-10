import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import { ZodError } from 'zod'
import { pathToFileURL } from 'node:url'
import { loadEnvFile } from 'node:process'
import { ApiError,createGemini } from './ai/geminiClient.js'
import { analyze } from './routes/analyze.js'
import { resolve } from './routes/resolve.js'
import { assist } from './routes/assist.js'
import { health } from './routes/health.js'

export function createApp({env=process.env,ai=createGemini(env),log=console.info}={}) {
  const app = express()
  const origin = env.FRONTEND_ORIGIN || 'http://localhost:5173'
  if (env.TRUST_PROXY === '1') app.set('trust proxy',1)
  app.disable('x-powered-by')
  app.use(helmet())
  app.use((req,res,next)=>{
    res.on('finish',()=>log(res.statusCode,res.locals.errorCode || 'ok'))
    if (req.headers.origin && req.headers.origin !== origin) return next(new ApiError(403,'origin','This browser origin is not allowed.'))
    next()
  })
  app.use(cors({origin,methods:['GET','POST'],allowedHeaders:['Content-Type']}))
  app.get('/api/health',health(ai))
  app.use('/api',rateLimit({windowMs:60000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,
    handler:(_req,_res,next)=>next(new ApiError(429,'rate_limit','Too many requests. Wait a minute and retry.'))}))
  app.use(express.json({limit:'50kb'}))
  app.get('/api/ai-status',async (req,res)=>res.json(ai.status?await ai.status({refresh:req.query.refresh==='1'}):{state:'unavailable',code:'missing_config',checkedAt:null}))
  app.post('/api/analyze',analyze(ai))
  app.post('/api/resolve',resolve(ai))
  app.post('/api/scope',resolve(ai,true))
  app.post('/api/assist/:kind',assist(ai))
  app.use((_req,_res,next)=>next(new ApiError(404,'not_found','This API endpoint does not exist.')))
  app.use((error,_req,res,_next)=>{
    let failure = error
    if (error instanceof ZodError) failure = new ApiError(400,'validation',
      error.issues[0]?.code==='invalid_type' ? 'Provide all required fields as valid text or review data.' : error.issues[0]?.message || 'Invalid input.')
    else if (error.type==='entity.too.large') failure = new ApiError(413,'body_limit','The JSON request exceeds 50 KB.')
    else if (error.type==='entity.parse.failed') failure = new ApiError(400,'invalid_json','Send valid JSON.')
    else if (!(error instanceof ApiError)) failure = new ApiError(500,'server_error','An unexpected error occurred. Please retry.')
    res.locals.errorCode = failure.code
    res.status(failure.status).json({code:failure.code,message:failure.message})
  })
  return app
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { loadEnvFile() } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  createApp().listen(process.env.PORT || 3001,()=>console.info('BriefReady API listening'))
}
