import React,{useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Clipboard,Download,FileText,Save,ScanText,X,Upload,Layers,MessageSquare,ListChecks,GitCompare,PanelLeft} from 'lucide-react'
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
import {Assistant,Misunderstanding} from './Assistant.jsx'
import {AIConnection} from './AIConnection.jsx'
import {VoiceInput} from './VoiceInput.jsx'
import {extractDocument} from './documents.js'

const tabs=['Overview','Requirements','Missing decisions','Proof Mode','Vague terms','Conflicts','Readiness','Brief','Checklist','Questions','Reply & History','Scope changes','Misunderstanding preview','Versions','Ask AI']
const sidebar=[
  ['Review',ScanText,[['Project overview','Overview'],['Original request','Request'],['Requirements','Requirements'],['Proof Mode','Proof Mode'],['Missing decisions','Missing decisions'],['Contradictions','Conflicts'],['Vague terms','Vague terms']]],
  ['Clarify',MessageSquare,[['Client questions','Questions'],['Client replies','Reply & History'],['Misunderstanding preview','Misunderstanding preview'],['AI assistant','Ask AI']]],
  ['Plan',ListChecks,[['Project brief','Brief'],['Deliverables','Checklist'],['Readiness','Readiness']]],
  ['Manage',GitCompare,[['Scope changes','Scope changes'],['Version history','Versions'],['Export','Export']]],
]
const reportKinds=['Complete brief','Confirmed requirements','Unclear requirements','Missing decisions','Checklist','Client questions','Contradictions','Scope changes','Project summary']
const clock = () => new Date().toISOString()
const explicit = item => item.verified ? item.quoteSource==='reply'?'From client reply':'Verified from request' : item.origin==='manual'?'Added manually':'Not verified'

function TextEvidence({text,items,selected,onVague}) {
  const points=[...new Set([0,text.length,...items.flatMap(item=>[item.quoteStart,item.quoteEnd])])].sort((a,b)=>a-b)
  return <div className="source-text">{points.slice(0,-1).map((start,index)=>{
    const end=points[index+1]
    const matches=items.filter(item=>start>=item.quoteStart && end<=item.quoteEnd)
    const active=matches.find(item=>item.id===selected)
    const item=active || matches.find(item=>item.vagueIndex!==undefined) || matches.find(item=>item.status==='unclear') || matches[0]
    const highlighted=text.slice(start,end)
    return item?<mark key={start} data-selected={active?.id===selected && Boolean(active)} className={item.status}>{onVague&&item.vagueIndex!==undefined
      ?<button className="vague-phrase" title="Explain this phrase" onClick={()=>onVague(item.vagueIndex)}>{highlighted}</button>:highlighted}</mark>:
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
  const dragTask=useRef(null)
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
  function dropTask(target) {
    const source=checklist.findIndex(item=>item.id===dragTask.current)
    dragTask.current=null
    if(source<0||source===target)return
    const rows=[...checklist]
    rows.splice(target,0,...rows.splice(source,1))
    change({checklist:rows})
  }
  return <><h2>Deliverables checklist</h2><p>{done} of {checklist.length} complete</p><progress aria-label="Checklist progress" max={checklist.length || 1} value={done}/>
    {checklist.length===0&&<p>No confirmed deliverables yet.</p>}
    <label>Status filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option>All tasks</option><option>Open</option><option>Completed</option></select></label>
    {checklist.map((item,index)=>filter==='All tasks'||item.done===(filter==='Completed')?<article className="detail-section" key={item.id} onDragOver={event=>{if(dragTask.current)event.preventDefault()}} onDrop={event=>{if(dragTask.current){event.preventDefault();dropTask(index)}}}><div className="editor-row"><span draggable onDragStart={event=>{dragTask.current=item.id;event.dataTransfer.setData('text/plain',item.id);event.dataTransfer.effectAllowed='move'}} onDragEnd={()=>{dragTask.current=null}} title="Drag to reorder" aria-hidden="true" className="task-grip">⠿</span><input type="checkbox" aria-label={'Complete deliverable '+(index+1)} checked={item.done} onChange={e=>edit(item.id,{done:e.target.checked})}/>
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
function Questions({review,change,copy,settings,health}) {
  const text=review.questions.filter(item=>!item.answered).map(item=>item.text).join('\n')
  const [newQuestion,setNewQuestion]=useState('')
  const [rewrite,setRewrite]=useState(null)
  const [rewriting,setRewriting]=useState(false)
  const [questionFilter,setQuestionFilter]=useState('All')
  const [tone,setTone]=useState(settings.tone)
  const [preview,setPreview]=useState('Email')
  const greetings={Professional:'Could you clarify these points?',Formal:'Could you please confirm the following decisions?',Friendly:'Thanks for sharing the brief! Could you clarify a few things?',Casual:'Quick questions before we start:',Direct:'Please confirm:'}
  const toneStyle=tone.startsWith('Formal')?'Formal':tone.startsWith('Friendly')?'Friendly':tone.startsWith('Short')?'Direct':tone
  const draft=text?(preview==='Email'?'Subject: Questions about '+review.name+'\n\nHi,\n\n':'')+(greetings[toneStyle]||greetings.Professional)+'\n\n'+text.split('\n').map(line=>'• '+line).join('\n'):''
  async function regenerate(item) {
    if(rewriting)return
    setRewrite(null);setRewriting(true)
    try {
      const result=await request('assist/rephrase',{text:review.originalText,analysis:review.analysis,question:item.text,tone,language:settings.language})
      setRewrite({id:item.id,text:result.question})
    } catch(failure){setRewrite({id:item.id,error:failure.message})}
    finally{setRewriting(false)}
  }
  function edit(id,patch) {change({questions:review.questions.map(row=>row.id===id?{...row,...patch}:row)})}
  return <><h2>Client questions</h2><div className="actions"><Copy text={text} copy={copy}>Copy all questions</Copy><button onClick={()=>download('briefready-questions.txt',text)}>Download questions</button></div>
    <div className="question-controls"><label>Show questions<select value={questionFilter} onChange={event=>setQuestionFilter(event.target.value)}><option>All</option><option>Unanswered</option><option>Answered</option><option>High priority</option></select></label>
    <label>Message tone<select value={tone} onChange={event=>setTone(event.target.value)}>{tones.map(item=><option key={item}>{item}</option>)}</select></label></div>
    {draft&&<details className="message-preview"><summary>Preview a client message</summary><label>Message format<select value={preview} onChange={event=>setPreview(event.target.value)}><option>Email</option><option>Chat</option></select></label>
      <pre>{draft}</pre><Copy text={draft} copy={copy}>Copy message</Copy></details>}
    <form className="editor-row" onSubmit={event=>{event.preventDefault();const text=newQuestion.trim();if(text&&!review.questions.some(row=>row.text.toLowerCase()===text.toLowerCase())){change({questions:[...review.questions,{id:crypto.randomUUID(),text,priority:'Medium',source:'manual'}]});setNewQuestion('')}}}>
      <input aria-label="New question" placeholder="Add a clarification question" maxLength={450} value={newQuestion} onChange={event=>setNewQuestion(event.target.value)}/><button disabled={!newQuestion.trim()}>Add question</button>
    </form>
    {review.questions.length===0&&<p>No open questions.</p>}
    {['High','Medium','Low'].map(priority=>{
      const rows=review.questions.filter(item=>item.priority===priority&&(questionFilter==='All'||
        (questionFilter==='Unanswered'&&!item.answered)||(questionFilter==='Answered'&&item.answered)||(questionFilter==='High priority'&&priority==='High')))
      return rows.length>0&&<section key={priority}><h3>{priority} priority</h3>{rows.map(item=><div className="question" key={item.id}><div className="editor-row">
        <textarea rows="2" aria-label={priority+' priority question'} value={item.text} onChange={event=>edit(item.id,{text:event.target.value})}/><Copy text={item.text} copy={copy}/></div>
        <small>Source · {review.analysis.requirements.find(row=>row.id===item.source)?.title || ({manual:'Added manually',template:'Project template'}[item.source] || 'Contradiction')}</small>
        {review.analysis.requirements.find(row=>row.id===item.source)?.explanation&&<p className="muted">{review.analysis.requirements.find(row=>row.id===item.source).explanation}</p>}
        <div className="actions"><button onClick={()=>edit(item.id,{answered:!item.answered})}>{item.answered?'Reopen question':'Mark answered'}</button>
          <button onClick={()=>{if(confirm('Delete this question?'))change({questions:review.questions.filter(row=>row.id!==item.id),hiddenQuestions:[...(review.hiddenQuestions || []),item.id]})}}>Delete question</button>
          {health==='ready'&&!item.answered&&<button disabled={rewriting||!item.text.trim()} onClick={()=>regenerate(item)}>{rewriting?'Regenerating…':'Regenerate question'}</button>}</div>
        {rewrite?.id===item.id&&(rewrite.error?<p role="alert">{rewrite.error}</p>:<div><p>AI draft · {rewrite.text}</p><button onClick={()=>{edit(item.id,{text:rewrite.text});setRewrite(null)}}>Use wording</button><button onClick={()=>setRewrite(null)}>Discard</button></div>)}</div>)}</section>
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
    {kind==='compose'&&result&&<>{result.subject&&<label>Subject<input value={result.subject} onChange={event=>setState({result:{...result,subject:event.target.value}})}/></label>}
      <label>Draft message<textarea rows="9" value={result.message} onChange={event=>setState({result:{...result,message:event.target.value}})}/></label><Copy text={result.subject?'Subject: '+result.subject+'\n\n'+result.message:result.message} copy={copy}>Copy message</Copy></>}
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

export function Workspace({review,update,save,health,aiReason,checkAI,notify,settings=defaults,projects=[],openProject,section,saveStatus}) {
  const [draft,setDraft]=useState(review.originalText)
  const [editing,setEditing]=useState(!review.analysis)
  const [tab,setTab]=useState('Overview')
  const [pane,setPane]=useState('Request')
  const [filter,setFilter]=useState('')
  const [selected,setSelected]=useState(null)
  const [citation,setCitation]=useState(null)
  const [vagueDetail,setVagueDetail]=useState(null)
  const [drawer,setDrawer]=useState(null)
  const [busy,setBusy]=useState(false)
  const [elapsed,setElapsed]=useState(0)
  const [error,setError]=useState('')
  const [reply,setReply]=useState('')
  const [scopeMessage,setScopeMessage]=useState('')
  const [baselineId,setBaselineId]=useState(review.lockedBaseline || '')
  const [replyBusy,setReplyBusy]=useState(false)
  const [replyError,setReplyError]=useState('')
  const [downloadOpen,setDownloadOpen]=useState(false)
  const [reportKind,setReportKind]=useState('Complete brief')
  const [format,setFormat]=useState(settings.exportFormat)
  const [versionName,setVersionName]=useState('')
  const [briefPast,setBriefPast]=useState([])
  const [briefFuture,setBriefFuture]=useState([])
  const briefField=useRef(null)
  const [uploading,setUploading]=useState(false)
  const [dragging,setDragging]=useState(false)
  const [uploaded,setUploaded]=useState(null)
  const [table,setTable]=useState(false)
  const [exporting,setExporting]=useState(false)
  const [search,setSearch]=useState('')
  const [sidebarOpen,setSidebarOpen]=useState(true)
  const [assistantOpen,setAssistantOpen]=useState(false)
  const [focus,setFocus]=useState(false)
  const [sourceWidth,setSourceWidth]=useState(40)
  const localMode=['unconfigured','unavailable','rate_limited','unreachable'].includes(health)
  const proof=useRef(null)
  const dialog=useRef(null)
  const vagueDialog=useRef(null)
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
    const manualSections=[...new Set([...(review.manualSections || []),...Object.keys(next).filter(key=>next[key]!==brief[key])])]
    change({brief:next,name:next.Title || review.name,manualSections})
  }
  function formatBrief(kind) {
    const selected=briefField.current
    if(!selected||!brief[selected.key]&&brief[selected.key]!==''||!selected.input.isConnected)return
    const {input,key}=selected
    const value=brief[key]
    let {selectionStart:start,selectionEnd:end}=input
    if(kind!=='bold'&&kind!=='italic'){
      start=value.lastIndexOf('\n',Math.max(-1,start-1))+1
      const lineEnd=value.indexOf('\n',end)
      if(lineEnd>=0)end=lineEnd
      else end=value.length
    }
    const selection=value.slice(start,end)
    const marker=kind==='bold'?'**':kind==='italic'?'*':''
    const replacement=marker?marker+(selection||'text')+marker:
      selection.split('\n').map((line,index)=>(kind==='numbered'?(index+1)+'. ':'- ')+line).join('\n')
    editBrief({...brief,[key]:value.slice(0,start)+replacement+value.slice(end)})
    requestAnimationFrame(()=>{input.focus();input.setSelectionRange(start,start+replacement.length)})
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
    return loadFile(file)
  }
  async function loadFile(file) {
    if(!file||uploading||busy)return
    setUploading(true);setError('')
    try {
      const content=await extractDocument(file)
      if(alive.current){
        setRequest(content);setUploaded(file.name);setError(content.length>6000?'The extracted text exceeds 6,000 characters. Trim it before analysis.':'')
        notify('Document text is ready to review.')
      }
    } catch(failure){setError(failure.message || 'The text file could not be read.')}
    finally {if(alive.current)setUploading(false)}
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
    if (busy || replyBusy || uploading) return
    const text=draft
    setError('')
    if (text.trim().length<15 || (text.trim().split(/\s+/u).length<3 && !/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))) return setError('Enter at least 15 characters and three words.')
    if (text.length>6000) return setError('Enter no more than 6,000 characters.')
    const sameSource=analysis && text===review.originalText
    if (analysis && !sameSource && !confirm('Start a new review of the edited source? Current edits and replies will be kept in a version.')) return
    setBusy(true);setElapsed(0);setPane('Results')
    try {
      const projectCategory=categories.includes(review.category)?review.category:settings.category
      const result=offline?fallbackAnalyzer(text,projectCategory):await request('analyze',{text,language:settings.language,projectCategory})
      if (!alive.current) return
      if(review.templateQuestion) result.questions=[...result.questions,{id:'template',text:review.templateQuestion,priority:'Medium',source:'template'}]
      const next={originalText:text,analysis:result,brief:makeBrief(result,review.name),checklist:makeChecklist(result),questions:result.questions,replies:[],changeHistory:[],suggestions:[],hiddenQuestions:[]}
      const versions=review.versions || []
      if(sameSource){
        const retained=analysis.requirements.filter(row=>row.origin!=='ai')
        result.requirements=[...result.requirements.filter(row=>row.status!=='missing'||!retained.some(item=>item.category===row.category)),...retained]
        updateAnalysis(result,{versions:[...versions,snapshot(review,'Before re-analysis')]})
      } else {
      const category=result.projectCategory && (!review.category||review.category==='Custom project')?result.projectCategory:review.category
        const current={...review,...next,category}
        change({...next,category,categoryInferred:!!result.projectCategory&&category===result.projectCategory,
          versions:[...versions,...(analysis?[snapshot(review,'Before source edit')]:[]),snapshot(current,analysis?'New analysis':'Initial review')]})
      }
      setEditing(false);setFilter('');setTab('Overview');setSelected(null)
      setReply('');setReplyError('')
      setBriefPast([]);setBriefFuture([])
    } catch(failure) {if(alive.current){setError(failure.message);setPane('Request')}}
    finally {if(alive.current)setBusy(false)}
  }
  function goto(label) {if(!replyBusy)setTab(label==='Results'?'Overview':label);setPane('Results')}
  function activate(label) {
    if(label==='Request'){setFocus(false);setPane('Request');document.querySelector('.request-pane')?.scrollIntoView({block:'nearest'});return}
    if(label==='Export'){setDownloadOpen(true);goto('Brief');requestAnimationFrame(()=>document.querySelector('.result-actions')?.scrollIntoView({block:'nearest'}));return}
    if(label==='Requirements')setFilter('')
    if(label==='Ask AI')setAssistantOpen(false)
    goto(label)
  }
  useEffect(()=>{
    const sections={proof:'Proof Mode',contradictions:'Conflicts',replies:'Reply & History',readiness:'Readiness',scope:'Scope changes'}
    if(analysis&&sections[section])goto(sections[section])
  },[section,Boolean(analysis)])
  function showProof(item) {
    setDrawer(null);setEditing(false);setFocus(false);setSelected(item.id);setPane('Request')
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
    const merged=mergeBrief(brief,previous,updated)
    for(const heading of review.hiddenSections || [])delete merged[heading]
    change({...patch,analysis:{...next,summary:next.summary||updated.Overview,questions},brief:merged,checklist:[...kept,...freshItems.filter(item=>!previousIds.has(item.id))],questions})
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
      const offline=localMode
      const result=offline?fallbackReply(baseline.analysis,text,scope):await request(scope?'scope':'resolve',{originalText:baseline.originalText,analysis:baseline.analysis,reply:text,language:settings.language})
      if (!alive.current) return
      const replyId=crypto.randomUUID()
      const rows=[...analysis.requirements]
      const entries=result.changes.map(({targetId,previous,next,requiresReview,operation='update'})=>{
        const pending=scope||requiresReview
        const candidate={...next,id:targetId || crypto.randomUUID(),replyId,needsReview:pending}
        if (!pending) {
          const index=rows.findIndex(item=>item.id===targetId)
          if (index>=0) rows[index]=candidate
          else rows.push(candidate)
        }
        const oldQuote=baseline.analysis.requirements.find(row=>row.id===targetId)?.quote
        return {id:crypto.randomUUID(),replyId,targetId,candidate,before:previous?.description || 'To be confirmed',after:operation==='remove'?'Remove from scope':next.description,
          oldStatus:previous?.status || 'missing',newStatus:operation==='remove'?'missing':next.status,oldQuote,quote:next.quote,state:pending?'pending':'applied',scope,operation,date:clock()}
      })
      const conflicts=scope?analysis.conflicts:analysis.conflicts.map(conflict=>{
        const match=result.resolvedConflicts.find(item=>item.id===conflict.id)
        if (!match) return conflict
        entries.push({id:crypto.randomUUID(),replyId,before:conflict.question,after:match.explanation,oldStatus:'unclear',newStatus:'confirmed',quote:match.quote,state:'applied'})
        return {...conflict,resolved:true}
      })
      updateAnalysis({...analysis,requirements:rows,conflicts},{replies:[...review.replies,{id:replyId,text,date:clock()}],changeHistory:[...review.changeHistory,...entries],
        versions:entries.some(row=>row.state==='applied')?[...(review.versions||[]),snapshot(review,'Before client reply')]:review.versions})
      if(scope)setScopeMessage('')
      else setReply('')
      notify(result.unverifiedCount?'Reply reviewed. A proposed change was skipped because its quote could not be verified.':entries.length?'Reply reviewed.':offline?'Reply saved. Local rules found no explicit answers.':'Reply saved. No explicit answers were found.')
    } catch(failure) {if(alive.current)setReplyError(failure.message)}
    finally {if(alive.current)setReplyBusy(false)}
  }
  function decide(entry,accepted) {
    const edited=entry.proposedEdit?.trim()
    const changeHistory=review.changeHistory.map(item=>item.id===entry.id?{...item,state:accepted?'accepted':'rejected',...(accepted&&edited?{after:edited}:{} )}:item)
    if(!accepted){change({changeHistory});return}
    const old=analysis.requirements.find(item=>item.id===entry.targetId)
    if (old && old.description!==entry.before && !confirm('This requirement has changed since the reply. Apply the proposed value?')) return
    const candidate=edited?{...entry.candidate,description:edited,origin:'manual',verified:false,quote:null,quoteSource:null,quoteStart:null,quoteEnd:null,replyId:null,needsReview:false}:
      {...entry.candidate,needsReview:false}
    if(entry.operation==='remove'&&!old){notify('This requirement has already been removed.');return}
    const requirements=entry.operation==='remove'?analysis.requirements.filter(item=>item.id!==old.id):
      old?analysis.requirements.map(item=>item.id===old.id?candidate:item):[...analysis.requirements,candidate]
    updateAnalysis({...analysis,requirements},
      {changeHistory,versions:[...(review.versions||[]),snapshot(review,'Before approved change')]})
  }
  function editProposal(entry) {
    const wording=prompt('Edit the proposed requirement before approving it. An edited requirement is recorded as a manual decision.',entry.proposedEdit||entry.after)?.trim()
    if(!wording)return
    change({changeHistory:review.changeHistory.map(item=>item.id===entry.id?{...item,proposedEdit:wording.slice(0,500)}:item)})
  }
  const evidence=analysis?.requirements.filter(item=>item.verified && item.quoteSource==='original') || []
  const vagueEvidence=analysis?.vagueTerms.map((item,index)=>({...item,id:'vague-'+index,status:'unclear',vagueIndex:index})) || []
  if(citation?.quoteSource==='original')evidence.push(citation)
  const conflictEvidence=analysis?.conflicts.flatMap(item=>['first','second'].map(key=>({...item[key],id:item.id+'-'+key,status:'unclear'}))) || []
  const selectedReply=citation?.id===selected&&citation?.quoteSource==='reply'?citation:
    analysis?.requirements.find(item=>item.id===selected && item.quoteSource==='reply')
  function openCitation(quote) {
    const original=quote.source==='original'
    const source=original?review.originalText:review.replies.find(reply=>reply.id===quote.source)?.text
    if(!source || source.slice(quote.quoteStart,quote.quoteEnd)!==quote.quote){notify('This citation is not available in the current source.');return}
    setCitation({...quote,id:'assistant-citation',status:'unclear',quoteSource:original?'original':'reply',replyId:original?null:quote.source})
    showProof({id:'assistant-citation'})
  }
  const proofRows=analysis?.requirements.filter(item=>item.verified) || []
  const proofIndex=proofRows.findIndex(item=>item.id===drawer?.id)
  const pendingConflicts=review.changeHistory.filter(item=>item.state==='pending'&&item.candidate?.conflictsWithPrevious)
  const originalVisible=!editing && analysis
  return <main className={'workspace container'+(focus?' full-editor':'')} onKeyDown={event=>{
    if ((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&editing) {event.preventDefault();analyze(localMode)}
  }}>
    <div className="workspace-heading"><div><p className="eyebrow">Project brief review</p><h1>Review workspace</h1></div><ol className="stepper" aria-label="Review progress">{['Paste','Review','Resolve','Export'].map((step,index)=><li key={step} className={index===(tab==='Reply & History'?2:tab==='Brief'?3:analysis?1:0)?'current':''}>{step}</li>)}</ol></div>
    <div className="workspace-controls"><div className="actions"><AIConnection status={health} reason={aiReason} check={checkAI} initialOpen={section==='connection'}/><small role="status">{saveStatus}</small></div><div className="actions">
      <label className="workspace-project-select">Switch project<select value={review.id} disabled={busy||replyBusy} onChange={event=>openProject?.(projects.find(row=>row.id===event.target.value))}>
        {!projects.some(row=>row.id===review.id)&&<option value={review.id}>{review.name || 'Current draft'}</option>}{projects.filter(row=>!row.archived||row.id===review.id).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      {analysis&&<><button aria-pressed={focus} onClick={()=>{setFocus(!focus);setPane('Results')}}>{focus?'Exit editor focus':'Focus editor'}</button>
      <button aria-pressed={assistantOpen} onClick={()=>{setAssistantOpen(!assistantOpen);if(tab==='Ask AI')goto('Overview')}}>Assistant panel</button>
      {!focus&&<details className="panel-layout"><summary>Panel layout</summary><label>Source width<input type="range" min="26" max="55" value={sourceWidth} onChange={event=>setSourceWidth(Number(event.target.value))}/></label></details>}</>}
    </div></div>
    <div className="pane-switch" aria-label="Workspace pane"><button aria-pressed={pane==='Request'} onClick={()=>{setFocus(false);setPane('Request')}}>Request</button><button aria-pressed={pane==='Results'} onClick={()=>setPane('Results')}>Results</button></div>
    <div className={['workbench-shell',!sidebarOpen?'collapsed':'',assistantOpen&&analysis?'assistant-open':'',focus?'focus':''].filter(Boolean).join(' ')}>
    <nav className="workbench-nav" aria-label="Workspace navigation"><button aria-label={sidebarOpen?'Collapse workspace sidebar':'Expand workspace sidebar'} aria-expanded={sidebarOpen} onClick={()=>setSidebarOpen(!sidebarOpen)}><PanelLeft size={16}/>{sidebarOpen?'Workspace menu':''}</button>
      {sidebarOpen&&sidebar.map(([group,Icon,items])=><section className="nav-group" key={group}><h3>{group}</h3>{items.map(([label,target])=><button key={label} title={label} disabled={(target!=='Request'&&!analysis)||busy||replyBusy} aria-current={tab===target?'page':undefined} onClick={()=>activate(target)}><Icon size={14} aria-hidden="true"/>{label}</button>)}</section>)}
    </nav>
    <div className="workbench-content">
    <div className="workspace-grid" data-pane={pane} style={{'--source-width':sourceWidth+'%'}}>
      <section className="panel request-pane" aria-label="Client request">
        <div className="section-heading"><h2>Client request</h2>{originalVisible&&<button disabled={replyBusy} onClick={()=>setEditing(true)}>Edit</button>}</div>
        <div className="project-filters review-fields"><label>Project name<input value={review.name} maxLength={100} disabled={busy||replyBusy} onChange={event=>change({name:event.target.value})}/></label>
          <label>Project category<select value={review.category || settings.category} disabled={busy||replyBusy} onChange={event=>change({category:event.target.value,categoryInferred:false})}>{[...new Set([...categories,review.category || settings.category])].map(category=><option key={category}>{category}</option>)}</select>{review.categoryInferred&&<small>AI-inferred category</small>}</label></div>
        {editing&&<><label htmlFor="client-request">Paste the project request</label><textarea id="client-request" rows="10" value={draft} disabled={busy} onChange={event=>setRequest(event.target.value)} placeholder="Paste a message, email or project description…"/>
          <div className="request-meta"><span>{draft.length.toLocaleString()} / 6,000 characters · {draft.trim().split(/\s+/u).filter(Boolean).length} words</span><button className="subtle" disabled={!draft || busy} onClick={()=>{if(confirm('Clear the current request draft?')){setRequest('');setError('')}}}>Clear</button></div>
          <div className="actions"><button disabled={busy||uploading} onClick={paste}>Paste from clipboard</button><VoiceInput disabled={busy||uploading} append={text=>{if(text)setRequest([draft,text].filter(Boolean).join(' '))}}/></div>
          <div className="upload-zone" data-drag={dragging} onDragOver={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();if(!busy&&!uploading)setDragging(true)}}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);if(event.dataTransfer.files.length>1){setError('Drop one document at a time.');return}loadFile(event.dataTransfer.files[0])}}>
            <Upload size={20} aria-hidden="true"/><label className="button import-label">Upload document<input type="file" accept=".txt,.md,.pdf,.docx" disabled={busy||uploading} onChange={upload}/></label>
            <small>{uploaded||'Drop a PDF, DOCX, TXT or Markdown file · 8 MB maximum'}</small>{uploaded&&<button disabled={busy||uploading} onClick={()=>{if(confirm('Remove the uploaded document and clear its draft text?')){setRequest('');setUploaded(null);setError('')}}}>Remove file</button>}
          </div>
          {uploading&&<p role="status">Extracting document text…</p>}
          <label>Load Example<select value="" disabled={busy} onChange={event=>{setRequest(examples[Number(event.target.value)][1]);setError('')}}><option value="" disabled>Choose a project request</option>{examples.map(([name],index)=><option value={index} key={name}>{name}</option>)}</select></label>
          <div className="actions"><button className="primary" disabled={busy||replyBusy||uploading} onClick={()=>analyze(localMode)}>{localMode?'Analyse Locally':'Review Request'} <ArrowRight size={17}/></button>{analysis&&<button onClick={()=>{setDraft(review.originalText);setEditing(false);setError('')}}>Cancel edit</button>}</div>
          <small>Ctrl/Cmd + Enter to review</small>
          {health==='waking'&&!error&&<button onClick={()=>analyze(true)} disabled={busy||uploading}>Use limited offline analysis</button>}
          <ErrorBanner error={error} onRetry={()=>analyze(localMode)} offline={localMode?undefined:()=>analyze(true)}/></>}
        {originalVisible&&<><p className="muted">Proof Mode checks that the words exist. Review what each quote means in context.</p>
          <div className="legend"><Status status="confirmed"/><Status status="unclear"/></div>
          <div ref={proof} tabIndex={0} aria-label="Highlighted source evidence">
            <TextEvidence text={review.originalText} items={[...evidence,...conflictEvidence,...vagueEvidence]} selected={selected} onVague={index=>{setVagueDetail(analysis.vagueTerms[index]);vagueDialog.current.showModal()}}/>
            {selectedReply&&<><h3>Client reply evidence</h3><TextEvidence text={review.replies.find(item=>item.id===selectedReply.replyId)?.text || ''} items={[selectedReply]} selected={selected}/></>}
          </div></>}
      </section>
      <section className="panel result-pane" aria-label="Review results">
        {busy?<div className="empty" role="status"><div className="analysis-orbit" aria-hidden="true"><ScanText size={24}/></div><h2>Analysing your request… ({elapsed}s)</h2><p>BriefReady is preparing the requirements and checking their quotations.</p><div className="skeleton"/><div className="skeleton short"/></div>:
          !analysis?<div className="empty"><FileText size={46} aria-hidden="true"/><h2>Your review starts here</h2><p>Paste a client request or load an example.</p><button onClick={()=>{setPane('Request');setRequest(examples[0][1]);document.getElementById('client-request')?.focus()}}>Load bakery example</button></div>:<>
          <div className="result-header"><h2>Review results</h2>{analysis.offline?<><p className="offline-label">Limited local analysis</p><button disabled={busy||replyBusy} onClick={()=>analyze(false)}>Retry with Gemini</button>{!editing&&<ErrorBanner error={error} onRetry={()=>analyze(false)}/>}</>:<p className="muted">Gemini AI analysis</p>}
            {analysis.language&&analysis.language!=='English'&&<p className="muted">Explanations in {analysis.language} · Evidence in the original language</p>}
            <div className="counts">{Object.keys(labels).map(status=><button key={status} aria-pressed={tab==='Requirements'&&filter===status} onClick={()=>{setFilter(filter===status&&tab==='Requirements'?'':status);goto('Requirements')}}><Status status={status}/><strong>{analysis.requirements.filter(item=>item.status===status).length}</strong></button>)}</div>
          </div>
          <nav className="result-tabs" aria-label="Result sections">{tabs.map(label=><button key={label} aria-current={tab===label?'page':undefined} onClick={()=>goto(label)}>{label}{label==='Conflicts'&&analysis.conflicts.some(item=>!item.resolved)?' · '+analysis.conflicts.filter(item=>!item.resolved).length:''}</button>)}</nav>
          <div className="result-content">
            {tab==='Overview'&&<><h2>Project summary</h2><p>{analysis.summary}</p><Readiness review={review}/><div className="actions"><button onClick={()=>goto('Requirements')}><ScanText size={17}/> Inspect requirements</button><button onClick={()=>goto('Questions')}>Review client questions</button></div></>}
            {['Requirements','Missing decisions','Proof Mode'].includes(tab)&&<><div className="section-heading"><h2>{tab}</h2>{tab==='Requirements'&&<button disabled={replyBusy} onClick={()=>setDrawer({id:crypto.randomUUID(),category:fields[0],title:'',description:'',status:'unclear',origin:'manual',explanation:'Added manually.',verified:false})}>Add requirement</button>}</div>
              <div className="requirement-tools"><label>Search requirements<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label>{tab==='Requirements'&&<label>Filter by status<select value={filter} onChange={event=>setFilter(event.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}<button aria-pressed={table} onClick={()=>setTable(!table)}><Layers size={14}/>{table?'Detailed view':'Compact view'}</button></div>
              {analysis.requirements.filter(item=>(tab==='Missing decisions'?item.status==='missing':tab==='Proof Mode'?item.verified:!filter||item.status===filter)&&[item.title,item.category,item.description,item.quote].join(' ').toLowerCase().includes(search.toLowerCase())).map(item=><button className={'requirement'+(table?' compact-requirement':'')} key={item.id} onFocus={()=>{if(tab==='Proof Mode'&&item.verified)setSelected(item.id)}} onPointerEnter={()=>{if(tab==='Proof Mode'&&item.verified)setSelected(item.id)}} onClick={()=>{setDrawer(item);if(item.verified){setSelected(item.id);setFocus(false)}}}>
                <Status status={item.status}/><strong>{item.title}</strong><span>{item.status==='missing'?pending:item.description}</span>
                {tab==='Missing decisions'&&<small>{item.explanation} · {review.questions.find(row=>row.source===item.id)?.priority||'Medium'} priority</small>}{item.quote&&<code>{item.quote}</code>}{item.status!=='missing'&&<span className="pill">{explicit(item)}</span>}</button>)}</>}
            {tab==='Readiness'&&<Readiness review={review} onBlocker={()=>goto('Missing decisions')}/>}
            {tab==='Misunderstanding preview'&&<Misunderstanding review={review} language={settings.language}/>}
            {tab==='Vague terms'&&<><h2>Vague terms</h2>{!analysis.vagueTerms.length&&<p>No vague terms were found.</p>}{analysis.vagueTerms.map((item,index)=><article className="detail-section" id={'vague-term-'+index} key={index}><h3>{item.quote}</h3><p>{item.explanation}</p>{item.possibilities.length>0&&<details><summary>Misunderstanding preview</summary><p>Hypothetical outcomes</p><ul>{item.possibilities.map((value,i)=><li key={i}>{value}</li>)}</ul><p>The choice can change the work and deliverables. Confirm which option the client means.</p></details>}<p>{item.question}</p></article>)}</>}
            {tab==='Conflicts'&&<><h2>Contradictions</h2>{!analysis.conflicts.length&&!pendingConflicts.length&&<p>No contradictions were found.</p>}
              {pendingConflicts.map(item=><article key={item.id} className="detail-section diff-modified"><h3>Conflicting client reply</h3><div className="compare-grid"><div><strong>Previous evidence</strong><blockquote>{item.oldQuote || item.before}</blockquote></div><div><strong>Client reply</strong><blockquote>{item.quote}</blockquote></div></div><p>Impact priority · High</p><button onClick={()=>goto(item.scope?'Scope changes':'Reply & History')}>Review proposed change</button></article>)}
              {analysis.conflicts.map(item=><article className="detail-section" key={item.id}><h3>{item.resolved?'Resolved contradiction':'Conflicting instructions'}</h3>
                <div className="compare-grid conflict-columns">{['first','second'].map(key=><button className="quote-button" key={key} onClick={()=>showProof({id:item.id+'-'+key})}><code>{item[key].quote}</code> <span className="pill">Verified</span></button>)}</div>
                <p>{item.explanation}</p><p><strong>{item.question}</strong></p><p>Impact priority · {item.severity || 'High'}</p>{item.impact&&<p>{item.impact}</p>}{!item.resolved&&<button onClick={()=>{const decision=prompt('Record the client-approved decision for this conflict.')?.trim();if(decision)updateAnalysis({...analysis,conflicts:analysis.conflicts.map(row=>row.id===item.id?{...row,resolved:true,decision}:row)})}}>Record resolution</button>}{item.decision&&<p>Manual resolution · {item.decision}</p>}</article>)}</>}
            {tab==='Brief'&&<><div className="section-heading"><h2>Editable brief</h2><button onClick={()=>{if(confirm('Replace text edits in all brief sections with the generated version?')){
              setBriefPast([...briefPast,brief]);setBriefFuture([]);change({brief:makeBrief(analysis,review.name),manualSections:[],hiddenSections:[]})
            }}}>Reset brief</button></div>
              <div className="actions"><button disabled={!briefPast.length} onClick={()=>{const previous=briefPast.at(-1);setBriefPast(briefPast.slice(0,-1));setBriefFuture([...briefFuture,brief]);change({brief:previous,name:previous.Title || review.name})}}>Undo</button>
                <button disabled={!briefFuture.length} onClick={()=>{const next=briefFuture.at(-1);setBriefFuture(briefFuture.slice(0,-1));setBriefPast([...briefPast,brief]);change({brief:next,name:next.Title || review.name})}}>Redo</button>
                <button onClick={()=>{const name=prompt('Add a section heading')?.trim().slice(0,80);if(name&&!Object.hasOwn(brief,name)){
                  setBriefPast([...briefPast,brief]);change({brief:{...brief,[name]:''},hiddenSections:(review.hiddenSections || []).filter(key=>key!==name)})
                }}}>Add heading</button>
                <button onClick={()=>formatBrief('bold')}>Bold</button><button onClick={()=>formatBrief('italic')}>Italic</button><button onClick={()=>formatBrief('bullets')}>Bullet list</button><button onClick={()=>formatBrief('numbered')}>Numbered list</button></div>
              <details className="brief-outline"><summary>Document outline</summary><div className="actions">{Object.keys(brief).map((heading,index)=><button key={heading} onClick={()=>document.getElementById('brief-section-'+index)?.focus()}>{heading}</button>)}</div></details>
              {Object.entries(brief).map(([label,value],index)=><div key={label} className="brief-section"><div className="section-heading"><label htmlFor={'brief-section-'+index}>{label}</label>
                {index>0&&<div className="section-tools">{review.manualSections?.includes(label)&&<small>Edited by you</small>}<button disabled={index===1} aria-label={'Move '+label+' up'} onClick={()=>moveSection(index,-1)}>↑</button><button disabled={index===Object.keys(brief).length-1} aria-label={'Move '+label+' down'} onClick={()=>moveSection(index,1)}>↓</button>
                  <button aria-label={'Delete '+label+' section'} onClick={()=>{if(confirm('Delete the '+label+' section?')){setBriefPast([...briefPast,brief]);setBriefFuture([]);change({brief:Object.fromEntries(Object.entries(brief).filter(([key])=>key!==label)),hiddenSections:[...(review.hiddenSections||[]),label]})}}}><X size={14}/></button></div>}</div>
                {label==='Title'?<input id={'brief-section-'+index} value={value} onChange={event=>editBrief({...brief,Title:event.target.value})}/>:<textarea id={'brief-section-'+index} onFocus={event=>{briefField.current={key:label,input:event.target}}} rows={Math.min(8,Math.max(2,value.split('\n').length+1))} value={value} onChange={event=>editBrief({...brief,[label]:event.target.value})}/>}</div>)}</>}
            {tab==='Checklist'&&<Checklist review={review} change={change} copy={copy}/>}
            {tab==='Questions'&&<Questions review={review} change={change} copy={copy} health={health} settings={settings}/>}
            {tab==='Reply & History'&&<><h2>Reply & history</h2><label htmlFor="client-reply">Client Reply</label><textarea id="client-reply" rows="5" value={reply} disabled={replyBusy} onChange={event=>setReply(event.target.value)} placeholder="Paste the client’s answer…"/>
              <p className="muted">{reply.length.toLocaleString()} / 3,000 characters{localMode?' · Limited rule-based reply analysis':''}</p><button className="primary" disabled={replyBusy || editing || !reply.trim()} onClick={()=>submitReply()}>Update Brief</button>
              {editing&&<p>Finish editing the original request before applying a reply.</p>}{replyBusy&&<p role="status">Checking the client reply…</p>}<ErrorBanner error={replyError} onRetry={()=>submitReply()}/>
              {[...review.changeHistory].reverse().map(item=><article className="detail-section" key={item.id}><h3>{item.state==='pending'?'Needs your review':item.state==='rejected'?'Rejected change':item.newStatus==='confirmed'&&item.oldStatus!=='confirmed'?'Newly confirmed':'Updated requirement'}</h3>
                <p>{item.before} → {item.after}</p><p>{labels[item.oldStatus]} → {labels[item.newStatus]}</p>{item.oldQuote&&<blockquote>{item.oldQuote}</blockquote>}<blockquote>{item.quote}</blockquote><span className="pill">From client reply</span>
                {item.state==='pending'&&<>{item.proposedEdit&&<p>Manual proposal · {item.proposedEdit}</p>}<div className="actions"><button disabled={replyBusy} onClick={()=>decide(item,true)}>Accept change</button><button disabled={replyBusy} onClick={()=>decide(item,false)}>Reject change</button>
                {item.operation!=='remove'&&<button disabled={replyBusy} onClick={()=>editProposal(item)}>Edit proposal</button>}</div></>}</article>)}
              {review.replies.length>0&&<details><summary>Saved client replies ({review.replies.length})</summary><ol className="reply-timeline">{review.replies.map(item=><li key={item.id}>{item.date&&<small>{new Date(item.date).toLocaleString()}</small>}<blockquote>{item.text}</blockquote></li>)}</ol></details>}</>}
            {tab==='Scope changes'&&<><h2>Scope changes</h2><p>Compare a baseline with a new client message. Every proposed scope change requires approval.</p>
              <label>Agreed baseline<select value={baselineId} disabled={replyBusy||!!review.lockedBaseline} onChange={event=>setBaselineId(event.target.value)}><option value="">Current brief</option>{(review.versions || []).filter(row=>row.data.analysis).map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
              <button disabled={replyBusy} onClick={()=>{if(review.lockedBaseline){change({lockedBaseline:null},true);return}const version=baselineId?null:snapshot(review,'Agreed baseline');const id=version?.id || baselineId;setBaselineId(id);change({lockedBaseline:id,...(version?{versions:[...(review.versions || []),version]}:{})},true)}}>{review.lockedBaseline?'Unlock baseline':'Lock baseline'}</button>
              <label htmlFor="scope-message">New client message</label><textarea id="scope-message" rows="4" disabled={replyBusy} value={scopeMessage} onChange={event=>setScopeMessage(event.target.value)}/>
              {localMode&&<p className="muted">Limited rule-based comparison</p>}
              <div className="actions"><button className="primary" disabled={replyBusy||editing||!scopeMessage.trim()} onClick={()=>submitReply(true)}>{replyBusy?'Checking changes…':'Compare scope'}</button><button disabled={replyBusy} onClick={()=>goto('Versions')}>Save a baseline</button></div>
              <ErrorBanner error={replyError} onRetry={()=>submitReply(true)}/>
              {review.changeHistory.filter(item=>item.scope).map(item=><article key={item.id} className={'detail-section '+(item.operation==='remove'?'diff-removed':item.targetId?'diff-modified':'diff-added')}>
              <h3>{item.operation==='remove'?'Removal':item.targetId?'Modification':'Addition'} · {item.state==='pending'?'Pending approval':item.state}</h3>{item.date&&<small>{new Date(item.date).toLocaleString()}</small>}<div className="compare-grid"><p>{item.before}</p><p>{item.after}</p></div><blockquote>{item.quote}</blockquote>{item.state==='pending'&&<div className="actions"><button onClick={()=>decide(item,true)}>Accept change</button><button onClick={()=>decide(item,false)}>Reject change</button><button onClick={()=>{
                if(!review.questions.some(row=>row.id===item.id))change({questions:[...review.questions,{id:item.id,priority:'High',source:'manual',text:'Could you confirm this proposed change: '+item.after+'?'}]})
                goto('Questions')
              }}>Request clarification</button></div>}
              <label>Change note<input value={item.note || ''} onChange={event=>change({changeHistory:review.changeHistory.map(row=>row.id===item.id?{...row,note:event.target.value}:row)})}/></label></article>)}</>}
            {tab==='Versions'&&<><h2>Version history</h2><p>Save a baseline before editing. Compare versions from Compare Briefs.</p>
              <label>Version name<input maxLength={80} value={versionName} onChange={event=>setVersionName(event.target.value)}/></label>
              <button onClick={()=>{change({versions:[...(review.versions || []),snapshot(review,versionName.trim()||'Version '+((review.versions?.length || 0)+1))]},true);setVersionName('')}}>Save version</button>
              {(review.versions || []).map((item,index)=><details className="detail-section" key={item.id}><summary>Version {index+1} · {item.label} · {new Date(item.date).toLocaleString()}</summary>
                <ul>{item.data.analysis?.requirements.map(row=><li key={row.id}>{row.title} · {labels[row.status]}</li>)}</ul></details>)}</>}
            {tab==='Ask AI'&&<><Assistant review={review} change={change} copy={copy} language={settings.language} onCitation={openCitation}/><details><summary>AI drafting tools</summary><Assist review={review} change={change} copy={copy} defaultTone={settings.tone}/></details></>}
          </div>
          <div className="result-actions actions"><Copy text={briefText(brief)} copy={copy}>Copy brief</Copy>
            <div className="export-control"><button disabled={exporting} aria-expanded={downloadOpen} onClick={()=>setDownloadOpen(!downloadOpen)}><Download size={17}/> {exporting?'Preparing export…':'Download'}</button>
              {downloadOpen&&<div className="export-menu"><label htmlFor="report-kind">Report</label><select id="report-kind" value={reportKind} onChange={event=>setReportKind(event.target.value)}>{reportKinds.map(kind=><option key={kind}>{kind}</option>)}</select><label htmlFor="report-format">Format</label><select id="report-format" value={format} onChange={event=>setFormat(event.target.value)}>{['TXT','Markdown','JSON','CSV','DOCX','PDF'].map(value=><option key={value}>{value}</option>)}</select>
                <details className="export-preview"><summary>Preview report</summary>{reportSections(review,reportKind).slice(0,4).map(([heading,body],index)=><p key={index}><strong>{heading}</strong><br/>{String(body).slice(0,150)}</p>)}</details>
                <button onClick={async()=>{setDownloadOpen(false);setExporting(true);try{await exportReport(review,reportKind,format);notify(format+' report downloaded.')}catch{notify('Export failed. Try another format.')}finally{setExporting(false)}}}>Export report</button></div>}</div>
            <button className="primary" onClick={()=>save(review,true)}><Save size={17}/> Save</button></div>
        </>}
      </section>
    </div>
    </div>
    {assistantOpen&&analysis&&<aside className="workbench-extra" aria-label="Project assistant panel"><Readiness review={review} onBlocker={()=>goto('Missing decisions')}/><Assistant review={review} change={change} copy={copy} language={settings.language} onCitation={openCitation}/></aside>}
    </div>
    <nav className="mobile-tabs" aria-label="Mobile workspace">{['Request','Results','Brief','Questions'].map(label=><button key={label} aria-current={(label==='Request'?pane==='Request':pane==='Results'&&(label==='Results'?!['Brief','Questions'].includes(tab):tab===label))?'page':undefined}
      onClick={()=>label==='Request'?setPane('Request'):goto(label)}>{label}</button>)}</nav>
    <dialog ref={dialog} className="drawer" aria-labelledby="requirement-details" onCancel={event=>{event.preventDefault();setDrawer(null)}}>
      {drawer&&<><div className="section-heading"><h2 id="requirement-details">Requirement details</h2><button aria-label="Close requirement details" onClick={()=>setDrawer(null)}><X size={20}/></button></div>
        <Status status={drawer.status}/><p>{drawer.explanation}</p>
        {drawer.verified?<><blockquote>{drawer.quote}</blockquote><p className="pill">{explicit(drawer)}</p><div className="actions"><button onClick={()=>showProof(drawer)}>Show source highlight</button>
          <button disabled={proofIndex<=0} onClick={()=>{const row=proofRows[proofIndex-1];setDrawer(row);setSelected(row.id)}}>Previous quote</button>
          <button disabled={proofIndex<0||proofIndex>=proofRows.length-1} onClick={()=>{const row=proofRows[proofIndex+1];setDrawer(row);setSelected(row.id)}}>Next quote</button></div></>:
          drawer.status!=='missing'&&drawer.origin!=='manual'&&<p className="error">Supporting quote could not be verified.</p>}
        <label>Category<select value={drawer.category} disabled={analysis?.requirements.some(item=>item.id===drawer.id)} onChange={event=>setDrawer({...drawer,category:event.target.value})}>{fields.map(category=><option key={category}>{category}</option>)}</select></label>
        <label>Title<input maxLength={500} value={drawer.title} onChange={event=>setDrawer({...drawer,title:event.target.value})}/></label>
        <label>Description<textarea maxLength={500} rows="4" value={drawer.description} onChange={event=>setDrawer({...drawer,description:event.target.value})}/></label>
        <label>Manual note<textarea maxLength={500} rows="2" value={drawer.note || ''} onChange={event=>setDrawer({...drawer,note:event.target.value})}/></label>
        <label>Change status<select value={drawer.status} onChange={event=>setDrawer({...drawer,status:event.target.value})}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <div className="actions"><button className="primary" disabled={replyBusy} onClick={()=>editItem(drawer)}>Save requirement</button>{analysis?.requirements.some(item=>item.id===drawer.id)&&<button className="danger" disabled={replyBusy} onClick={()=>deleteItem(drawer)}>Remove</button>}</div></>}
    </dialog>
    <dialog ref={vagueDialog} className="drawer ai-diagnostics" aria-labelledby="vague-detail-title"><div className="section-heading"><h2 id="vague-detail-title">{vagueDetail?.quote || 'Vague wording'}</h2><button aria-label="Close wording details" onClick={()=>vagueDialog.current.close()}><X size={18}/></button></div>
      {vagueDetail&&<><p>{vagueDetail.explanation}</p>{vagueDetail.possibilities.length>0&&<><h3>Possible interpretations</h3><ul>{vagueDetail.possibilities.map(value=><li key={value}>{value}</li>)}</ul></>}<h3>Ask the client</h3><p>{vagueDetail.question}</p></>}
    </dialog>
    {brief&&<div className="print-brief"><p>BriefReady</p><h1>{brief.Title} · {reportKind}</h1><p>{new Date().toLocaleDateString()} · Review before use</p>{reportSections(review,reportKind).filter(([key])=>key!=='Title').map(([key,value],index)=><section key={index}><h2>{key}</h2><p>{value}</p></section>)}</div>}
  </main>
}
