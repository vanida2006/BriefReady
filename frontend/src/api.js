const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '')).replace(/\/$/,'')
const failureCodes=new Set(['billing_required','permission_denied','invalid_key','missing_config','model_unavailable','timeout','bad_response','ai_error','ai_rate_limit'])
const publish=(state,code=null)=>window.dispatchEvent(new CustomEvent('briefready:ai',{detail:{state,code}}))
export async function request(path,data,signal) {
  let response
  try {
    response = await fetch(base+'/api/'+path,{
      ...(data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {}),
      signal:signal?AbortSignal.any([signal,AbortSignal.timeout(70000)]):AbortSignal.timeout(70000),
    })
  } catch (error) {
    if(signal?.aborted)throw error
    throw new Error(error.name==='TimeoutError' ? 'The server took too long to respond.' : 'Could not reach the server. Check your connection and retry.')
  }
  const json = await response.json().catch(()=>null)
  if (!response.ok || !json) {
    if(failureCodes.has(json?.code))publish(json.code==='ai_rate_limit'?'rate_limited':'unavailable',json.code)
    throw Object.assign(new Error(json?.message || 'The server returned an unexpected response. Please retry.'),{code:json?.code})
  }
  if(data)publish('ready')
  return json
}
