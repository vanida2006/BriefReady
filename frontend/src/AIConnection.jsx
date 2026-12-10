import React,{useEffect,useRef} from 'react'
import {ArrowUpRight,Radio,RefreshCw,X} from 'lucide-react'

const labels={ready:'Gemini connected',waking:'Checking Gemini',rate_limited:'Gemini rate limited',unconfigured:'Gemini setup needed',unreachable:'Backend unreachable',unavailable:'Gemini connection issue'}
const guidance={
  billing_required:['Google is asking for billing','The configured key can read model metadata, but Google declined generation. In Google AI Studio, open Projects, select the project associated with your key, and check its billing setup. Use a project that already has generation access if you prefer.'],
  permission_denied:['Google denied this request','Check the project and key permissions in Google AI Studio and confirm the Gemini API is available to that project.'],
  invalid_key:['Gemini rejected the key','Check GEMINI_API_KEY in backend/.env and restart the backend after changing it. Keep the key in that file.'],
  missing_config:['The backend is missing Gemini configuration','Check GEMINI_API_KEY and GEMINI_MODEL in backend/.env, then restart the backend.'],
  model_unavailable:['The configured model is unavailable','Check which models your Google project can use and update GEMINI_MODEL only after you verify generation access.'],
  ai_rate_limit:['Google reported a limit','Check usage and model limits in Google AI Studio. Wait for the limit to reset before trying again.'],
  timeout:['Gemini took too long','Wait a moment and check the connection again. The request remains in your workspace.'],
  bad_response:['Gemini returned an unexpected response','The server could not validate the response. Retry the review.'],
  unreachable:['The backend could not be reached','Confirm the backend is running and that the frontend API address and allowed origin match your setup.'],
}

export function AIConnection({status,reason,check,initialOpen}) {
  const dialog=useRef(null)
  useEffect(()=>{if(initialOpen&&!dialog.current.open)dialog.current.showModal()},[initialOpen])
  const label=labels[status]||labels.unavailable
  const [title,body]=status==='ready'?['Gemini connected','The backend received and validated a generation response.']:
    status==='waking'?['Checking the connection','Waiting for the backend to report Gemini’s generation status.']:
    guidance[status==='unreachable'?'unreachable':reason]||['Gemini could not finish the request','Check the backend and try again. You can continue with the limited local review.']
  return <><button className={'ai-connection '+status} onClick={()=>dialog.current.showModal()} aria-haspopup="dialog"><Radio size={15}/>{label}</button>
    <dialog ref={dialog} className="drawer ai-diagnostics" aria-labelledby="ai-diagnostics-title">
      <div className="section-heading"><h2 id="ai-diagnostics-title">AI connection</h2><button aria-label="Close AI connection" onClick={()=>dialog.current.close()}><X size={18}/></button></div>
      <div className="diagnostics-body" aria-live="polite"><h3>{title}</h3><p>{body}</p>{status!=='ready'&&status!=='waking'&&<p>Limited local review is available in the workspace.</p>}</div>
      <div className="actions"><button className="primary" disabled={status==='waking'} onClick={()=>check(true)}><RefreshCw size={15}/> Check connection</button>
        <a href="https://aistudio.google.com/projects" target="_blank" rel="noreferrer">Google AI Studio projects <ArrowUpRight size={14}/></a></div>
    </dialog></>
}
