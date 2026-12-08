const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '')).replace(/\/$/,'')
export async function request(path,data) {
  let response
  try {
    response = await fetch(base+'/api/'+path,{
      ...(data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {}),
      signal:AbortSignal.timeout(70000),
    })
  } catch (error) {
    throw new Error(error.name==='TimeoutError' ? 'The server took too long to respond.' : 'Could not reach the server. Check your connection and retry.')
  }
  const json = await response.json().catch(()=>null)
  if (!response.ok || !json) throw new Error(json?.message || 'The server returned an unexpected response. Please retry.')
  return json
}
