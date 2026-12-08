import React,{useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Clipboard,Download,FileText,Save,ScanText,X} from 'lucide-react'
import {Status,labels} from './main.jsx'
import {request} from './api.js'
import {download} from './storage.js'
import {briefText,examples,makeBrief,makeChecklist,mergeBrief} from './review.js'
import {fields,pending} from '../../backend/src/services/canonicalFields.js'
import {questionsFor} from '../../backend/src/services/questions.js'
import {fallbackAnalyzer,fallbackReply} from '../../backend/src/services/fallbackAnalyzer.js'
import {categories,defaults,snapshot,tones} from './projectTools.js'
import {Readiness} from './projectPages.jsx'
import {exportReport,reportSections} from './exports.js'

const tabs=['Overview','Requirements','Vague terms','Conflicts','Brief','Checklist','Questions','Reply & History','Scope changes','Versions','Ask AI']
const reportKinds=['Complete brief','Confirmed requirements','Unclear requirements','Missing decisions','Checklist','Client questions','Contradictions','Scope changes','Project summary']
const clock = () => new Date().toISOString()
const explicit = item => item.verified ? item.quoteSource==='reply'?'From client reply':'Verified from request' : item.origin==='manual'?'Added manually':'Not verified'

function TextEvidence({text,items,selected}) {
  const points=[...new Set([0,text.length,...items.flatMap(item=>[item.quoteStart,item.quoteEnd])])].sort((a,b)=>a-b)
  return <div className="source-text">{points.slice(0,-1).map((start,index)=>{
    const end=points[index+1]
    const matches=items.filter(item=>start>=item.quoteStart && end<=item.quoteEnd)
    const active=matches.find(item=>item.id===selected)
    const item=active || matches.find(item=>item.status==='unclear') || matches[0]
    return item?<mark key={start} data-selected={active?.id===selected && Boolean(active)} className={item.status}>{text.slice(start,end)}</mark>:
      <React.Fragment key={start}>{text.slice(start,end)}</React.Fragment>
  })}</div>
}
function ErrorBanner({error,onRetry,offline}) {
  if (!error) return null
  return <div className="error" role="alert"><p>{error}</p><div className="actions">{onRetry&&<button onClick={onRetry}>Retry</button>}{offline&&<button onClick={offline}>Use limited offline analysis</button>}</div></div>
}
function Copy({text,copy,children='Copy'}) {
  const [copied,setCopied]=useState(false)
  useEffect(()=>{if(copied){const timer=setTimeout(()=>setCopied(false),2000);return ()=>clearTimeout(timer)}},[copied])
  return <button onClick={async()=>{if(await copy(text))setCopied(true)}}>{copied?<Check size={16}/>:<Clipboard size={16}/>} {copied?'Copied':children}</button>
}
function Checklist({review,change,copy}) {
  const [undo,setUndo]=useState(null)
  const [filter,setFilter]=useState('All tasks')
  const {checklist,analysis}=review
  const done=checklist.filter(item=>item.done).length
  const text=checklist.map(item=>(item.done?'[x] ':'[ ] ')+item.text).join('\n')
  const edit=(id,values)=>change({checklist:checklist.map(row=>row.id===id?{...row,...values}:row)})
  function move(index,direction) {
    const rows=[...checklist]
    const next=index+direction
    if(next<0||next>=rows.length)return
    ;[rows[index],rows[next]]=[rows[next],rows[index]]
    change({checklist:rows})
  }
  return <><h2>Deliverables checklist</h2><p>{done} of {checklist.length} complete</p><progress aria-label="Checklist progress" max={checklist.length || 1} value={done}/>
    {checklist.length===0&&<p>No confirmed deliverables yet.</p>}
    <label>Status filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option>All tasks</option><option>Open</option><option>Completed</option></select></label>
    {checklist.map((item,index)=>filter==='All tasks'||item.done===(filter==='Completed')?<article className="detail-section" key={item.id}><div className="editor-row"><input type="checkbox" aria-label={'Complete deliverable '+(index+1)} checked={item.done} onChange={e=>edit(item.id,{done:e.target.checked})}/>
      <input aria-label={'Deliverable '+(index+1)} value={item.text} onChange={e=>edit(item.id,{text:e.target.value})}/>
      <button onClick={()=>{if(confirm('Delete this deliverable from the checklist?')){setUndo({item,index});change({checklist:checklist.filter(row=>row.id!==item.id)})}}}>Delete</button></div>
      <p className="muted">{analysis.requirements.find(row=>row.id===item.id)?.quote || 'Added manually'}</p>
      <div className="actions"><button disabled={index===0} onClick={()=>move(index,-1)}>Move up</button><button disabled={index===checklist.length-1} onClick={()=>move(index,1)}>Move down</button></div>
      <details><summary>Task details</summary><label>Description<textarea value={item.description || ''} onChange={e=>edit(item.id,{description:e.target.value})}/></label>
        <label>Priority<select value={item.priority || ''} onChange={e=>edit(item.id,{priority:e.target.value})}><option value="">Unassigned</option><option>High</option><option>Medium</option><option>Low</option></select></label>
        <label>Responsibility<input value={item.assignee || ''} onChange={e=>edit(item.id,{assignee:e.target.value})}/></label></details>
    </article>:null)}
    <div className="actions"><button onClick={()=>change({checklist:[...checklist,{id:crypto.randomUUID(),text:'New deliverable',done:false}]})}>Add deliverable</button>
      {undo&&<button onClick={()=>{const next=[...checklist];next.splice(undo.index,0,undo.item);change({checklist:next});setUndo(null)}}>Undo delete</button>}
      <Copy text={text} copy={copy}>Copy checklist</Copy><button onClick={()=>download('briefready-checklist.txt',text)}>Download checklist</button></div>
    <h3>Unresolved decisions</h3><ul>{analysis.requirements.filter(item=>item.status!=='confirmed').map(item=><li key={item.id}>{item.title} · {pending}</li>)}</ul></>
}
function Questions({review,change,copy}) {
  const text=review.questions.filter(item=>!item.answered).map(item=>item.text).join('\n')
  const [newQuestion,setNewQuestion]=useState('')
  function edit(id,patch) {change({questions:review.questions.map(row=>row.id===id?{...row,...patch}:row)})}
  return <><h2>Client questions</h2><div className="actions"><Copy text={text} copy={copy}>Copy all questions</Copy><button onClick={()=>download('briefready-questions.txt',text)}>Download questions</button></div>
    <form className="editor-row" onSubmit={event=>{event.preventDefault();const text=newQuestion.trim();if(text&&!review.questions.some(row=>row.text.toLowerCase()===text.toLowerCase())){change({questions:[...review.questions,{id:crypto.randomUUID(),text,priority:'Medium',source:'manual'}]});setNewQuestion('')}}}>
      <input aria-label="New question" placeholder="Add a clarification question" maxLength={450} value={newQuestion} onChange={event=>setNewQuestion(event.target.value)}/><button disabled={!newQuestion.trim()}>Add question</button>
    </form>
    {review.questions.length===0&&<p>No open questions.</p>}
    {['High','Medium','Low'].map(priority=>{
      const rows=review.questions.filter(item=>item.priority===priority)
      return rows.length>0&&<section key={priority}><h3>{priority} priority</h3>{rows.map(item=><div className="question" key={item.id}><div className="editor-row">
        <textarea rows="2" aria-label={priority+' priority question'} value={item.text} onChange={event=>edit(item.id,{text:event.target.value})}/><Copy text={item.text} copy={copy}/></div>
        <small>Source · {review.analysis.requirements.find(row=>row.id===item.source)?.title || ({manual:'Added manually',template:'Project template'}[item.source] || 'Contradiction')}</small>
        <div className="actions"><button onClick={()=>edit(item.id,{answered:!item.answered})}>{item.answered?'Reopen question':'Mark answered'}</button>
          <button onClick={()=>{if(confirm('Delete this question?'))change({questions:review.questions.filter(row=>row.id!==item.id),hiddenQuestions:[...(review.hiddenQuestions || []),item.id]})}}>Delete question</button></div></div>)}</section>
    })}</>
}
function Assist({review,change,copy,defaultTone}) {
  const [kind,setKind]=useState('ask')
  const [question,setQuestion]=useState('')
  const [tone,setTone]=useState(defaultTone)
  const [state,setState]=useState({})
  const features={ask:'Ask About This Request',compose:'Message Composer',choices:'Answer Choices',phrases:'Open-Ended Phrases',criteria:'Suggested Acceptance Criteria'}
  async function run() {
    setState({busy:true})
    try {
      const result=await request('assist/'+kind,{text:review.originalText,analysis:review.analysis,question,tone,questions:review.questions.map(row=>row.text).filter(Boolean).slice(0,40)})
      setState({result})
    } catch(error) {setState({error:error.message})}
  }
  const {result,busy,error}=state
  return <><h2>AI suggestions</h2><p>AI-generated – review before use. Nothing is sent to your client automatically.</p>
    <label>AI feature<select value={kind} disabled={busy} onChange={event=>{setKind(event.target.value);setState({})}}>{Object.entries(features).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
    {kind==='ask'&&<label>Your question<input maxLength={500} value={question} onChange={event=>setQuestion(event.target.value)} placeholder="Who writes the content?"/></label>}
    {kind==='compose'&&<label>Message tone<select value={tone} onChange={event=>setTone(event.target.value)}>{tones.map(value=><option key={value}>{value}</option>)}</select></label>}
    <button className="primary" disabled={busy || (kind==='ask'&&!question.trim())} onClick={run}>{busy?'Generating…':'Generate'}</button>
    <div aria-live="polite">{busy&&<p>Waiting for Gemini…</p>}</div><ErrorBanner error={error} onRetry={run}/>
    {kind==='compose'&&result&&<><label>Draft message<textarea rows="9" value={result.message} onChange={event=>setState({result:{message:event.target.value}})}/></label><Copy text={result.message} copy={copy}>Copy message</Copy></>}
    {kind!=='compose'&&result?.message&&<p>{result.message}</p>}
    {result?.entries?.length===0&&!result.message&&<p>No suggestions for this review.</p>}
    {result?.entries?.map((item,index)=><article className="detail-section" key={index}>
      {kind==='choices'&&<><h3>{review.analysis.requirements.find(row=>row.id===item.id)?.title}</h3><p>Options to offer, not requirements</p><ul>{[...item.options,'Other'].map((option,i)=><li key={i}>{option}</li>)}</ul></>}
      {kind==='criteria'&&<><p>Suggested – needs client approval</p><p>{item.text}</p><button disabled={(review.suggestions || []).includes(item.text)} onClick={()=>{
        const prior=review.brief['Acceptance criteria']
        change({suggestions:[...(review.suggestions || []),item.text],brief:{...review.brief,'Acceptance criteria':[prior===pending?'':prior,item.text+' (Accepted AI suggestion – not verified)'].filter(Boolean).join('\n')}})
      }}>Accept suggestion</button></>}
      {kind==='ask'&&<p>{item.text}</p>}{kind==='phrases'&&<p>{item.question}</p>}
      {item.evidence&&<><blockquote>{item.evidence.quote}</blockquote><span className="pill">Verified source words</span></>}
    </article>)}</>
}

export function Workspace({review,update,save,health,notify,settings=defaults}) {
  const [draft,setDraft]=useState(review.originalText)
  const [editing,setEditing]=useState(!review.analysis)
  const [tab,setTab]=useState('Overview')
  const [pane,setPane]=useState('Request')
  const [filter,setFilter]=useState('')
  const [selected,setSelected]=useState(null)
  const [drawer,setDrawer]=useState(null)
  const [busy,setBusy]=useState(false)
  const [elapsed,setElapsed]=useState(0)
  const [error,setError]=useState('')
  const [reply,setReply]=useState('')
  const [scopeMessage,setScopeMessage]=useState('')
  const [baselineId,setBaselineId]=useState('')
  const [replyBusy,setReplyBusy]=useState(false)
  const [replyError,setReplyError]=useState('')
  const [downloadOpen,setDownloadOpen]=useState(false)
  const [reportKind,setReportKind]=useState('Complete brief')
  const [format,setFormat]=useState(settings.exportFormat)
  const [versionName,setVersionName]=useState('')
  const [briefPast,setBriefPast]=useState([])
  const [briefFuture,setBriefFuture]=useState([])
  const proof=useRef(null)
  const dialog=useRef(null)
  const alive=useRef(true)
  const {analysis,brief}=review
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[])
  function change(patch,explicitSave=false) {
    const next={...review,...patch,updatedAt:clock()}
    update(next)
    save(next,explicitSave)
  }
  function editBrief(next) {
    setBriefPast([...briefPast.slice(-39),brief])
    setBriefFuture([])
    change({brief:next,name:next.Title || review.name})
  }
  function moveSection(index,direction) {
    const entries=Object.entries(brief)
    const target=index+direction
    if(target<1||target>=entries.length)return
    const entry=entries.splice(index,1)[0]
    entries.splice(target,0,entry)
    editBrief(Object.fromEntries(entries))
  }
  function setRequest(text) {
    setDraft(text)
    if(!analysis) change({originalText:text})
  }
  async function paste() {
    try {setRequest(await navigator.clipboard.readText());setError('')}
    catch {setError('Clipboard permission was denied. Paste into the request field using your keyboard.')}
  }
  async function upload(event) {
    const file=event.target.files[0]
    event.target.value=''
    if(!file)return
    if(!/\.(txt|md)$/i.test(file.name) || file.size>24000){setError('Choose a TXT or Markdown file under 24 KB.');return}
    try {
      const content=await file.text()
      if(!content.trim()||content.includes('\0')||content.length>6000) throw new Error('Use a readable text file with 1 to 6,000 characters.')
      setRequest(content);setError('')
    } catch(failure){setError(failure.message || 'The text file could not be read.')}
  }
  async function copy(text) {
    try {await navigator.clipboard.writeText(text);notify('Copied to clipboard.');return true}
    catch {notify('Clipboard access is unavailable.');return false}
  }
  useEffect(()=>{
    if (!busy) return
    const started=Date.now()
    const id=setInterval(()=>setElapsed(Math.floor((Date.now()-started)/1000)),250)
    return ()=>clearInterval(id)
  },[busy])
  useEffect(()=>{
    if (drawer && !dialog.current?.open) dialog.current?.showModal()
    if (!drawer && dialog.current?.open) dialog.current.close()
  },[drawer])
  useEffect(()=>{
    if (selected) proof.current?.querySelector('[data-selected="true"]')?.scrollIntoView({block:'nearest',behavior:'auto'})
  },[selected,pane])
  async function analyze(offline=false) {
    if (busy || replyBusy) return
    const text=draft
    setError('')
    if (text.trim().length<15 || (text.trim().split(/\s+/u).length<3 && !/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))) return setError('Enter at least 15 characters and three words.')
    if (text.length>6000) return setError('Enter no more than 6,000 characters.')
    if (analysis && !confirm('Replace this review, including edited sections, checklist and reply history?')) return
    setBusy(true);setElapsed(0);setPane('Results')
    try {
      const result=offline?fallbackAnalyzer(text):await request('analyze',{text,language:settings.language})
      if (!alive.current) return
      if(review.templateQuestion) result.questions=[...result.questions,{id:'template',text:review.templateQuestion,priority:'Medium',source:'template'}]
      const next={originalText:text,analysis:result,brief:makeBrief(result,review.name),checklist:makeChecklist(result),questions:result.questions,replies:[],changeHistory:[],suggestions:[],hiddenQuestions:[]}
      const versions=review.versions?.length?review.versions:[snapshot({...review,...next},'Initial review')]
      change({...next,versions})
      setEditing(false);setFilter('');setTab('Overview');setSelected(null)
      setReply('');setReplyError('')
      setBriefPast([]);setBriefFuture([])
    } catch(failure) {if(alive.current){setError(failure.message);setPane('Request')}}
    finally {if(alive.current)setBusy(false)}
  }
  function goto(label) {if(!replyBusy)setTab(label==='Results'?'Overview':label);setPane('Results')}
  function showProof(item) {
    setDrawer(null);setEditing(false);setSelected(item.id);setPane('Request')
  }
  function updateAnalysis(next, patch={}) {
    const previous=makeBrief(analysis,review.name)
    const freshItems=makeChecklist(next)
    const previousItems = makeChecklist(analysis)
    const previousIds=new Set(previousItems.map(item=>item.id))
    const freshIds=new Set(freshItems.map(item=>item.id))
    const kept=review.checklist.filter(item=>!previousIds.has(item.id)||freshIds.has(item.id)).map(item=>{
      const natural=previousItems.find(row=>row.id===item.id)
      const replacement=freshItems.find(row=>row.id===item.id)
      return natural && replacement && natural.text===item.text ? {...item,text:replacement.text} : item
    })
    const previousQuestions=questionsFor(analysis.requirements,analysis.conflicts)
    const generated=questionsFor(next.requirements,next.conflicts).filter(item=>!review.hiddenQuestions?.includes(item.id)).map(item=>{
      const old=previousQuestions.find(row=>row.id===item.id)
      const current=review.questions.find(row=>row.id===item.id)
      return current ? {...item,text:old&&current.text!==old.text?current.text:item.text,answered:current.answered} : item
    })
    const questions=[...generated,...review.questions.filter(item=>['manual','template'].includes(item.source))]
    const updated=makeBrief({...next,questions},review.name)
    change({...patch,analysis:{...next,summary:updated.Overview,questions},brief:mergeBrief(brief,previous,updated),checklist:[...kept,...freshItems.filter(item=>!previousIds.has(item.id))],questions})
  }
  function editItem(item) {
    const previous=analysis.requirements.find(row=>row.id===item.id)
    const provenance=!previous || previous.title!==item.title || previous.description!==item.description || previous.status!==item.status ?
      {origin:'manual',verified:false,quote:null,quoteSource:null,quoteStart:null,quoteEnd:null,needsReview:false} : {}
    const next={...item,...provenance,description:item.status==='missing'?pending:item.description.trim(),title:item.title.trim()}
    if (!next.title || !next.description) return notify('Enter a title and a description.')
    updateAnalysis({...analysis,requirements:previous?analysis.requirements.map(row=>row.id===item.id?next:row):[...analysis.requirements,next]})
    setDrawer(null)
  }
  function deleteItem(item) {
    if (!confirm('Remove “'+item.title+'” from this review?')) return
    const requirements=analysis.requirements.filter(row=>row.id!==item.id)
    if (!requirements.some(row=>row.category===item.category)) {
      requirements.push({...item,id:crypto.randomUUID(),title:item.category,description:pending,status:'missing',origin:'manual',verified:false,quote:null,quoteSource:null,quoteStart:null,quoteEnd:null,needsReview:false,question:'',explanation:'This decision is open.'})
    }
    updateAnalysis({...analysis,requirements});setDrawer(null)
  }
  async function submitReply(scope=false) {
    if (replyBusy || busy) return
    const text=scope?scopeMessage:reply
    const baseline=scope?(review.versions || []).find(row=>row.id===baselineId)?.data || review:review
    setReplyError('')
    setReplyBusy(true)
    try {
      if(text.trim().length<15 || text.trim().split(/\s+/u).length<3 || text.length>3000) throw new Error('Enter a reply of 15 to 3,000 characters and at least three words.')
      const offline=health==='unconfigured'
      const result=offline?fallbackReply(baseline.analysis,text):await request(scope?'scope':'resolve',{originalText:baseline.originalText,analysis:baseline.analysis,reply:text,language:settings.language})
      if (!alive.current) return
      const replyId=crypto.randomUUID()
      const rows=[...analysis.requirements]
      const entries=result.changes.map(({targetId,previous,next,requiresReview})=>{
        const pending=scope||requiresReview
        const candidate={...next,id:targetId || crypto.randomUUID(),replyId,needsReview:pending}
        if (!pending) {
          const index=rows.findIndex(item=>item.id===targetId)
          if (index>=0) rows[index]=candidate
          else rows.push(candidate)
        }
        const oldQuote=baseline.analysis.requirements.find(row=>row.id===targetId)?.quote
        return {id:crypto.randomUUID(),replyId,targetId,candidate,before:previous?.description || 'To be confirmed',after:next.description,oldStatus:previous?.status || 'missing',newStatus:next.status,oldQuote,quote:next.quote,state:pending?'pending':'applied',scope}
      })
      const conflicts=scope?analysis.conflicts:analysis.conflicts.map(conflict=>{
        const match=result.resolvedConflicts.find(item=>item.id===conflict.id)
        if (!match) return conflict
        entries.push({id:crypto.randomUUID(),replyId,before:conflict.question,after:match.explanation,oldStatus:'unclear',newStatus:'confirmed',quote:match.quote,state:'applied'})
        return {...conflict,resolved:true}
      })
      updateAnalysis({...analysis,requirements:rows,conflicts},{replies:[...review.replies,{id:replyId,text,date:clock()}],changeHistory:[...review.changeHistory,...entries]})
      if(scope)setScopeMessage('')
      else setReply('')
      notify(result.unverifiedCount?'Reply reviewed. A proposed change was skipped because its quote could not be verified.':entries.length?'Reply reviewed.':offline?'Reply saved. Local rules found no explicit answers.':'Reply saved. No explicit answers were found.')
    } catch(failure) {if(alive.current)setReplyError(failure.message)}
    finally {if(alive.current)setReplyBusy(false)}
  }
  function decide(entry,accepted) {
    const changeHistory=review.changeHistory.map(item=>item.id===entry.id?{...item,state:accepted?'accepted':'rejected'}:item)
    if(!accepted){change({changeHistory});return}
    const old=analysis.requirements.find(item=>item.id===entry.targetId)
    if (old && old.description!==entry.before && !confirm('This requirement has changed since the reply. Apply the proposed value?')) return
    const candidate={...entry.candidate,needsReview:false}
    updateAnalysis({...analysis,requirements:old?analysis.requirements.map(item=>item.id===old.id?candidate:item):[...analysis.requirements,candidate]},{changeHistory})
  }
  const evidence=analysis?.requirements.filter(item=>item.verified && item.quoteSource==='original') || []
  const conflictEvidence=analysis?.conflicts.flatMap(item=>['first','second'].map(key=>({...item[key],id:item.id+'-'+key,status:'unclear'}))) || []
  const selectedReply=analysis?.requirements.find(item=>item.id===selected && item.quoteSource==='reply')
  const originalVisible=!editing && analysis
  return <main className="workspace container" onKeyDown={event=>{
    if ((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&editing) {event.preventDefault();analyze(health==='unconfigured')}
  }}>
    <div className="workspace-heading"><div><p className="eyebrow">Project brief review</p><h1>Review workspace</h1></div><ol className="stepper" aria-label="Review progress">{['Paste','Review','Resolve','Export'].map((step,index)=><li key={step} className={index===(tab==='Reply & History'?2:tab==='Brief'?3:analysis?1:0)?'current':''}>{step}</li>)}</ol></div>
    <div className="pane-switch" aria-label="Workspace pane"><button aria-pressed={pane==='Request'} onClick={()=>setPane('Request')}>Request</button><button aria-pressed={pane==='Results'} onClick={()=>setPane('Results')}>Results</button></div>
    <div className="workspace-grid" data-pane={pane}>
      <section className="panel request-pane" aria-label="Client request">
        <div className="section-heading"><h2>Client request</h2>{originalVisible&&<button disabled={replyBusy} onClick={()=>setEditing(true)}>Edit</button>}</div>
        <div className="project-filters review-fields"><label>Project name<input value={review.name} maxLength={100} disabled={busy||replyBusy} onChange={event=>change({name:event.target.value})}/></label>
          <label>Project category<select value={review.category || settings.category} disabled={busy||replyBusy} onChange={event=>change({category:event.target.value})}>{[...new Set([...categories,review.category || settings.category])].map(category=><option key={category}>{category}</option>)}</select></label></div>
        {editing&&<><label htmlFor="client-request">Paste the project request</label><textarea id="client-request" rows="10" value={draft} disabled={busy} onChange={event=>setRequest(event.target.value)} placeholder="Paste a message, email or project description…"/>
          <div className="request-meta"><span>{draft.length.toLocaleString()} / 6,000 characters · {draft.trim().split(/\s+/u).filter(Boolean).length} words</span><button className="subtle" disabled={!draft || busy} onClick={()=>{if(confirm('Clear the current request draft?')){setRequest('');setError('')}}}>Clear</button></div>
          <div className="actions"><button disabled={busy} onClick={paste}>Paste from clipboard</button><label className="button import-label">Upload text<input type="file" accept=".txt,.md,text/plain,text/markdown" disabled={busy} onChange={upload}/></label></div>
          <label>Load Example<select value="" disabled={busy} onChange={event=>{setRequest(examples[Number(event.target.value)][1]);setError('')}}><option value="" disabled>Choose a project request</option>{examples.map(([name],index)=><option value={index} key={name}>{name}</option>)}</select></label>
          <div className="actions"><button className="primary" disabled={busy||replyBusy} onClick={()=>analyze(health==='unconfigured')}>{health==='unconfigured'?'Analyse Locally':'Review Request'} <ArrowRight size={17}/></button>{analysis&&<button onClick={()=>{setDraft(review.originalText);setEditing(false);setError('')}}>Cancel edit</button>}</div>
          <small>Ctrl/Cmd + Enter to review</small>
          {health!=='ready'&&<p className="muted" role="status">{health==='waking'?'The server may be waking up.':health==='unconfigured'?'Gemini is not configured. Limited offline review is available.':'The server could not be reached.'}</p>}
          {health!=='ready'&&health!=='unconfigured'&&!error&&<button onClick={()=>analyze(true)} disabled={busy}>Use limited offline analysis</button>}
          <ErrorBanner error={error} onRetry={()=>analyze(health==='unconfigured')} offline={health==='unconfigured'?undefined:()=>analyze(true)}/></>}
        {originalVisible&&<><p className="muted">Proof Mode checks that the words exist. Review what each quote means in context.</p>
          <div className="legend"><Status status="confirmed"/><Status status="unclear"/></div>
          <div ref={proof} tabIndex={0} aria-label="Highlighted source evidence">
            <TextEvidence text={review.originalText} items={[...evidence,...conflictEvidence]} selected={selected}/>
            {selectedReply&&<><h3>Client reply evidence</h3><TextEvidence text={review.replies.find(item=>item.id===selectedReply.replyId)?.text || ''} items={[selectedReply]} selected={selected}/></>}
          </div></>}
      </section>
      <section className="panel result-pane" aria-label="Review results">
        {busy?<div className="empty" role="status"><div className="spinner"/><h2>Analysing your request… ({elapsed}s)</h2><p>The server may take up to a minute to wake up.</p><div className="skeleton"/><div className="skeleton short"/></div>:
          !analysis?<div className="empty"><FileText size={46} aria-hidden="true"/><h2>Your review starts here</h2><p>Paste a client request or load an example.</p><button onClick={()=>{setPane('Request');setRequest(examples[0][1]);document.getElementById('client-request')?.focus()}}>Load bakery example</button></div>:<>
          <div className="result-header"><h2>Review results</h2>{analysis.offline&&<p className="offline-label">Limited offline analysis – no AI</p>}
            {analysis.language&&analysis.language!=='English'&&<p className="muted">Explanations in {analysis.language} · Evidence in the original language</p>}
            <div className="counts">{Object.keys(labels).map(status=><button key={status} aria-pressed={tab==='Requirements'&&filter===status} onClick={()=>{setFilter(filter===status&&tab==='Requirements'?'':status);goto('Requirements')}}><Status status={status}/><strong>{analysis.requirements.filter(item=>item.status===status).length}</strong></button>)}</div>
          </div>
          <nav className="result-tabs" aria-label="Result sections">{tabs.map(label=><button key={label} aria-current={tab===label?'page':undefined} onClick={()=>goto(label)}>{label}{label==='Conflicts'&&analysis.conflicts.some(item=>!item.resolved)?' · '+analysis.conflicts.filter(item=>!item.resolved).length:''}</button>)}</nav>
          <div className="result-content">
            {tab==='Overview'&&<><h2>Project summary</h2><p>{analysis.summary}</p><Readiness review={review}/><div className="actions"><button onClick={()=>goto('Requirements')}><ScanText size={17}/> Inspect requirements</button><button onClick={()=>goto('Questions')}>Review client questions</button></div></>}
            {tab==='Requirements'&&<><div className="section-heading"><h2>Requirements</h2><button disabled={replyBusy} onClick={()=>setDrawer({id:crypto.randomUUID(),category:fields[0],title:'',description:'',status:'unclear',origin:'manual',explanation:'Added manually.',verified:false})}>Add requirement</button></div>
              <label className="inline-label">Filter by status<select value={filter} onChange={event=>setFilter(event.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
              {analysis.requirements.filter(item=>!filter||item.status===filter).map(item=><button className="requirement" key={item.id} onClick={()=>{setDrawer(item);if(item.verified)setSelected(item.id)}}>
                <Status status={item.status}/><strong>{item.title}</strong><span>{item.status==='missing'?pending:item.description}</span>
                {item.quote&&<code>{item.quote}</code>}{item.status!=='missing'&&<span className="pill">{explicit(item)}</span>}</button>)}</>}
            {tab==='Vague terms'&&<><h2>Vague terms</h2>{!analysis.vagueTerms.length&&<p>No vague terms were found.</p>}{analysis.vagueTerms.map((item,index)=><article className="detail-section" key={index}><h3>{item.quote}</h3><p>{item.explanation}</p>{item.possibilities.length>0&&<details><summary>Misunderstanding preview</summary><p>Hypothetical outcomes</p><ul>{item.possibilities.map((value,i)=><li key={i}>{value}</li>)}</ul><p>The choice can change the work and deliverables. Confirm which option the client means.</p></details>}<p>{item.question}</p></article>)}</>}
            {tab==='Conflicts'&&<><h2>Contradictions</h2>{!analysis.conflicts.length&&<p>No contradictions were found.</p>}
              {analysis.conflicts.map(item=><article className="detail-section" key={item.id}><h3>{item.resolved?'Resolved contradiction':'Conflicting instructions'}</h3>
                {['first','second'].map(key=><button className="quote-button" key={key} onClick={()=>showProof({id:item.id+'-'+key})}><code>{item[key].quote}</code> <span className="pill">Verified</span></button>)}
                <p>{item.explanation}</p><p><strong>{item.question}</strong></p><p>Impact priority · {item.severity || 'High'}</p>{item.impact&&<p>{item.impact}</p>}{!item.resolved&&<button onClick={()=>{const decision=prompt('Record the client-approved decision for this conflict.')?.trim();if(decision)updateAnalysis({...analysis,conflicts:analysis.conflicts.map(row=>row.id===item.id?{...row,resolved:true,decision}:row)})}}>Record resolution</button>}{item.decision&&<p>Manual resolution · {item.decision}</p>}</article>)}</>}
            {tab==='Brief'&&<><div className="section-heading"><h2>Editable brief</h2><button onClick={()=>{if(confirm('Replace text edits in all brief sections with the generated version?')) editBrief(makeBrief(analysis,review.name))}}>Reset brief</button></div>
              <div className="actions"><button disabled={!briefPast.length} onClick={()=>{const previous=briefPast.at(-1);setBriefPast(briefPast.slice(0,-1));setBriefFuture([...briefFuture,brief]);change({brief:previous,name:previous.Title || review.name})}}>Undo</button>
                <button disabled={!briefFuture.length} onClick={()=>{const next=briefFuture.at(-1);setBriefFuture(briefFuture.slice(0,-1));setBriefPast([...briefPast,brief]);change({brief:next,name:next.Title || review.name})}}>Redo</button>
                <button onClick={()=>{const name=prompt('Add a section heading')?.trim().slice(0,80);if(name&&!Object.hasOwn(brief,name))editBrief({...brief,[name]:''})}}>Add heading</button></div>
              {Object.entries(brief).map(([label,value],index)=><div key={label}><div className="section-heading"><label htmlFor={'brief-section-'+index}>{label}</label>
                {index>0&&<div className="section-tools"><button disabled={index===1} aria-label={'Move '+label+' up'} onClick={()=>moveSection(index,-1)}>↑</button><button disabled={index===Object.keys(brief).length-1} aria-label={'Move '+label+' down'} onClick={()=>moveSection(index,1)}>↓</button></div>}</div>
                {label==='Title'?<input id={'brief-section-'+index} value={value} onChange={event=>editBrief({...brief,Title:event.target.value})}/>:<textarea id={'brief-section-'+index} rows={Math.min(8,Math.max(2,value.split('\n').length+1))} value={value} onChange={event=>editBrief({...brief,[label]:event.target.value})}/>}</div>)}</>}
            {tab==='Checklist'&&<Checklist review={review} change={change} copy={copy}/>}
            {tab==='Questions'&&<Questions review={review} change={change} copy={copy}/>}
            {tab==='Reply & History'&&<><h2>Reply & history</h2><label htmlFor="client-reply">Client Reply</label><textarea id="client-reply" rows="5" value={reply} disabled={replyBusy} onChange={event=>setReply(event.target.value)} placeholder="Paste the client’s answer…"/>
              <p className="muted">{reply.length.toLocaleString()} / 3,000 characters{health==='unconfigured'?' · Limited rule-based reply analysis':''}</p><button className="primary" disabled={replyBusy || editing || !reply.trim()} onClick={()=>submitReply()}>Update Brief</button>
              {editing&&<p>Finish editing the original request before applying a reply.</p>}{replyBusy&&<p role="status">Checking the client reply…</p>}<ErrorBanner error={replyError} onRetry={()=>submitReply()}/>
              {[...review.changeHistory].reverse().map(item=><article className="detail-section" key={item.id}><h3>{item.state==='pending'?'Needs your review':item.state==='rejected'?'Rejected change':item.newStatus==='confirmed'&&item.oldStatus!=='confirmed'?'Newly confirmed':'Updated requirement'}</h3>
                <p>{item.before} → {item.after}</p><p>{labels[item.oldStatus]} → {labels[item.newStatus]}</p>{item.oldQuote&&<blockquote>{item.oldQuote}</blockquote>}<blockquote>{item.quote}</blockquote><span className="pill">From client reply</span>
                {item.state==='pending'&&<div className="actions"><button disabled={replyBusy} onClick={()=>decide(item,true)}>Accept change</button><button disabled={replyBusy} onClick={()=>decide(item,false)}>Reject change</button></div>}</article>)}
              {review.replies.length>0&&<details><summary>Saved client replies ({review.replies.length})</summary>{review.replies.map(item=><blockquote key={item.id}>{item.text}</blockquote>)}</details>}</>}
            {tab==='Scope changes'&&<><h2>Scope changes</h2><p>Compare a baseline with a new client message. Every proposed scope change requires approval.</p>
              <label>Agreed baseline<select value={baselineId} disabled={replyBusy} onChange={event=>setBaselineId(event.target.value)}><option value="">Current brief</option>{(review.versions || []).filter(row=>row.data.analysis).map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
              <label htmlFor="scope-message">New client message</label><textarea id="scope-message" rows="4" disabled={replyBusy} value={scopeMessage} onChange={event=>setScopeMessage(event.target.value)}/>
              {health==='unconfigured'&&<p className="muted">Limited rule-based comparison</p>}
              <div className="actions"><button className="primary" disabled={replyBusy||editing||!scopeMessage.trim()} onClick={()=>submitReply(true)}>{replyBusy?'Checking changes…':'Compare scope'}</button><button disabled={replyBusy} onClick={()=>goto('Versions')}>Save a baseline</button></div>
              <ErrorBanner error={replyError} onRetry={()=>submitReply(true)}/>
              {review.changeHistory.filter(item=>item.scope).map(item=><article key={item.id} className="detail-section"><h3>{item.state==='pending'?'Pending approval':item.state}</h3><div className="compare-grid"><p>{item.before}</p><p>{item.after}</p></div><blockquote>{item.quote}</blockquote>{item.state==='pending'&&<div className="actions"><button onClick={()=>decide(item,true)}>Accept change</button><button onClick={()=>decide(item,false)}>Reject change</button><button onClick={()=>{
                if(!review.questions.some(row=>row.id===item.id))change({questions:[...review.questions,{id:item.id,priority:'High',source:'manual',text:'Could you confirm this proposed change: '+item.after+'?'}]})
                goto('Questions')
              }}>Request clarification</button></div>}
              <label>Change note<input value={item.note || ''} onChange={event=>change({changeHistory:review.changeHistory.map(row=>row.id===item.id?{...row,note:event.target.value}:row)})}/></label></article>)}</>}
            {tab==='Versions'&&<><h2>Version history</h2><p>Save a baseline before editing. Compare versions from Compare Briefs.</p>
              <label>Version name<input maxLength={80} value={versionName} onChange={event=>setVersionName(event.target.value)}/></label>
              <button onClick={()=>{change({versions:[...(review.versions || []),snapshot(review,versionName.trim()||'Version '+((review.versions?.length || 0)+1))]},true);setVersionName('')}}>Save version</button>
              <ul>{(review.versions || []).map(item=><li key={item.id}>{item.label} · {new Date(item.date).toLocaleString()}</li>)}</ul></>}
            {tab==='Ask AI'&&<Assist review={review} change={change} copy={copy} defaultTone={settings.tone}/>}
          </div>
          <div className="result-actions actions"><Copy text={briefText(brief)} copy={copy}>Copy brief</Copy>
            <div className="export-control"><button aria-expanded={downloadOpen} onClick={()=>setDownloadOpen(!downloadOpen)}><Download size={17}/> Download</button>
              {downloadOpen&&<div className="export-menu"><label htmlFor="report-kind">Report</label><select id="report-kind" value={reportKind} onChange={event=>setReportKind(event.target.value)}>{reportKinds.map(kind=><option key={kind}>{kind}</option>)}</select><label htmlFor="report-format">Format</label><select id="report-format" value={format} onChange={event=>setFormat(event.target.value)}>{['TXT','Markdown','JSON','CSV','DOCX','PDF'].map(value=><option key={value}>{value}</option>)}</select>
                <button onClick={async()=>{setDownloadOpen(false);if(format==='PDF'){window.print();return}try{await exportReport(review,reportKind,format)}catch{notify('Export failed. Try another format.')}}}>Export report</button></div>}</div>
            <button className="primary" onClick={()=>save(review,true)}><Save size={17}/> Save</button></div>
        </>}
      </section>
    </div>
    <nav className="mobile-tabs" aria-label="Mobile workspace">{['Request','Results','Brief','Questions'].map(label=><button key={label} aria-current={(label==='Request'?pane==='Request':pane==='Results'&&(label==='Results'?!['Brief','Questions'].includes(tab):tab===label))?'page':undefined}
      onClick={()=>label==='Request'?setPane('Request'):goto(label)}>{label}</button>)}</nav>
    <dialog ref={dialog} className="drawer" aria-labelledby="requirement-details" onClose={()=>setDrawer(null)} onCancel={()=>setDrawer(null)}>
      {drawer&&<><div className="section-heading"><h2 id="requirement-details">Requirement details</h2><button aria-label="Close requirement details" onClick={()=>setDrawer(null)}><X size={20}/></button></div>
        <Status status={drawer.status}/><p>{drawer.explanation}</p>
        {drawer.verified?<><blockquote>{drawer.quote}</blockquote><p className="pill">{explicit(drawer)}</p><button onClick={()=>showProof(drawer)}>Show source highlight</button></>:
          drawer.status!=='missing'&&drawer.origin!=='manual'&&<p className="error">Supporting quote could not be verified.</p>}
        <label>Category<select value={drawer.category} disabled={analysis?.requirements.some(item=>item.id===drawer.id)} onChange={event=>setDrawer({...drawer,category:event.target.value})}>{fields.map(category=><option key={category}>{category}</option>)}</select></label>
        <label>Title<input maxLength={500} value={drawer.title} onChange={event=>setDrawer({...drawer,title:event.target.value})}/></label>
        <label>Description<textarea maxLength={500} rows="4" value={drawer.description} onChange={event=>setDrawer({...drawer,description:event.target.value})}/></label>
        <label>Manual note<textarea maxLength={500} rows="2" value={drawer.note || ''} onChange={event=>setDrawer({...drawer,note:event.target.value})}/></label>
        <label>Change status<select value={drawer.status} onChange={event=>setDrawer({...drawer,status:event.target.value})}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <div className="actions"><button className="primary" disabled={replyBusy} onClick={()=>editItem(drawer)}>Save requirement</button>{analysis?.requirements.some(item=>item.id===drawer.id)&&<button className="danger" disabled={replyBusy} onClick={()=>deleteItem(drawer)}>Remove</button>}</div></>}
    </dialog>
    {brief&&<div className="print-brief"><p>BriefReady</p><h1>{brief.Title} · {reportKind}</h1><p>{new Date().toLocaleDateString()} · Review before use</p>{reportSections(review,reportKind).filter(([key])=>key!=='Title').map(([key,value],index)=><section key={index}><h2>{key}</h2><p>{value}</p></section>)}</div>}
  </main>
}
