import React,{useEffect,useRef,useState} from 'react'
import {MessagesSquare,Send} from 'lucide-react'
import {request} from './api.js'
import {briefText} from './review.js'
import {readiness} from './projectTools.js'

const prompts=['Summarise this project','What information is missing?','What should I ask my client?','What conflicts are still open?','Explain this vague requirement','Suggest acceptance criteria','Is the project ready to begin?','Identify project risks','Draft a clarification message','Review the current brief','Explain a technical requirement']
function MessageText({text}) {
  const inline=value=>value.split(/(\*\*[^*]+\*\*|`[^`]+`)/u).map((part,index)=>
    part.startsWith('**')&&part.endsWith('**')?<strong key={index}>{part.slice(2,-2)}</strong>:
      part.startsWith('`')&&part.endsWith('`')?<code key={index}>{part.slice(1,-1)}</code>:part)
  return text.split('\n').map((line,index)=>line.trim()&&<p key={index}>
    {/^#{1,4}\s/u.test(line)?<strong>{inline(line.replace(/^#{1,4}\s+/u,''))}</strong>:inline(line.replace(/^[-*]\s/u,'• '))}
  </p>)
}
export function Assistant({review,change,copy,language,onAIResult,onCitation}) {
  const [question,setQuestion]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const controller=useRef(null)
  const history=review.conversation || []
  const lastQuestion=[...history].reverse().find(item=>item.role==='user')?.text
  useEffect(()=>()=>controller.current?.abort(),[])
  async function run(text,retry=false) {
    if(!text.trim()||controller.current)return
    const abort=new AbortController()
    controller.current=abort
    setBusy(true);setError('')
    const previous=retry?history.slice(0,-2):history
    try {
      const result=await request('assist/chat',{text:review.originalText,analysis:review.analysis,question:text.trim().slice(0,500),language,context:{
        brief:briefText(review.brief).slice(0,4500),
        replies:review.replies.slice(-4).map(({id,text})=>({id,text})),
        history:previous.slice(-8).map(({role,text})=>({role,text:text.slice(0,1500)})),
        checklist:review.checklist.slice(0,20).map(row=>row.text.trim().slice(0,450)).filter(Boolean),
        readiness:readiness(review).score,
      }},abort.signal)
      if(abort.signal.aborted)return
      const date=new Date().toISOString()
      change({conversation:[...previous,{id:crypto.randomUUID(),role:'user',text,date},
        {id:crypto.randomUUID(),role:'assistant',text:result.answer,date,evidence:result.evidence,suggestion:result.suggestion,evidenceIncomplete:result.evidenceIncomplete}].slice(-100)})
      onAIResult?.('ready')
      setQuestion('')
    } catch(failure) {
      if(!abort.signal.aborted)setError(failure.message)
    } finally {
      controller.current=null
      if(!abort.signal.aborted)setBusy(false)
    }
  }
  return <section className="assistant-chat"><div className="section-heading"><h2><MessagesSquare size={19} aria-hidden="true"/> Project assistant</h2>{history.length>0&&<button disabled={busy} onClick={()=>{if(confirm('Clear this project’s AI conversation?'))change({conversation:[]})}}>Clear chat</button>}</div>
    <p className="muted">AI suggestions stay separate from your confirmed brief.</p>
    {!history.length&&<div className="prompt-list">{prompts.map(prompt=><button key={prompt} disabled={busy} onClick={()=>{setQuestion(prompt);run(prompt)}}>{prompt}</button>)}</div>}
    <div className="chat-history" aria-live="polite">{history.map(item=><article key={item.id} className={'message '+item.role}>
      <strong>{item.role==='user'?'You':item.suggestion?'AI suggestion':'AI assistant'}</strong>{item.role==='assistant'?<MessageText text={item.text}/>:<p>{item.text}</p>}
      {item.evidence?.map((quote,index)=><blockquote key={index}>{quote.quote}<small>Verified in {quote.source==='original'?'the original request':'a client reply'}</small>{onCitation&&<button onClick={()=>onCitation(quote)}>Show source quote</button>}</blockquote>)}
      {item.evidenceIncomplete&&<p>Some proposed citations could not be verified. Check this response against the source.</p>}
      {item.role==='assistant'&&<button onClick={()=>copy(item.text)}>Copy response</button>}
    </article>)}</div>
    <form onSubmit={event=>{event.preventDefault();run(question)}}><label htmlFor="project-chat-question">Ask about this project</label><textarea id="project-chat-question" maxLength={500} rows="3" value={question} onChange={event=>setQuestion(event.target.value)}/>
      <div className="actions">{busy?<button type="button" onClick={()=>{controller.current?.abort();setBusy(false)}}>Stop generation</button>:<button className="primary" disabled={!question.trim()}><Send size={15}/> Send</button>}
      {lastQuestion&&<button type="button" disabled={busy} onClick={()=>run(lastQuestion,true)}>Regenerate response</button>}</div></form>
    {busy&&<p role="status">Gemini is preparing a response…</p>}{error&&<p className="error" role="alert">{error}</p>}
  </section>
}

export function Misunderstanding({review,language}) {
  const [selected,setSelected]=useState('0')
  const [report,setReport]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const items=review.analysis.vagueTerms
  const item=items[Number(selected)]
  async function generate() {
    if(!item||busy)return
    setBusy(true);setError('')
    try {setReport(await request('assist/preview',{text:review.originalText,analysis:review.analysis,language,question:item.quote}))}
    catch(failure){setError(failure.message)}
    finally{setBusy(false)}
  }
  return <section><h2>Misunderstanding preview</h2>{!item?<p>No vague phrases are available in this review.</p>:<>
    <label>Unclear phrase<select value={selected} disabled={busy} onChange={event=>{setSelected(event.target.value);setReport(null);setError('')}}>{items.map((entry,index)=><option value={index} key={index}>{entry.quote}</option>)}</select></label>
    <p>{item.explanation}</p><button className="primary" disabled={busy} onClick={generate}>{busy?'Generating alternatives…':'Generate AI preview'}</button>
    {error&&<p className="error" role="alert">{error}</p>}
    <h3>Hypothetical interpretations</h3>
    <div className="compare-grid">{(report?.options || item.possibilities.map(title=>({title}))).map((option,index)=><article key={index} className="detail-section"><h3>{option.title}</h3>
      {option.features&&<><p>Functionality · {option.features}</p><p>Deliverables · {option.deliverables}</p><p>Workload · {option.workload}</p></>}</article>)}</div>
    <p><strong>Clarify with the client</strong> {report?.question || item.question}</p></>}</section>
}
