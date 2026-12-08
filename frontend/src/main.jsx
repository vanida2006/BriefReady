import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,Route,Routes,useNavigate} from 'react-router-dom'
import {FileCheck2,CheckCircle2,CircleHelp,CircleMinus,ArrowRight,ScanText,GitCompareArrows,MessagesSquare,Moon,Sun,Settings as SettingsIcon} from 'lucide-react'
import {Workspace} from './workspace.jsx'
import {examples,newReview} from './review.js'
import {backupText,download,parseBackup,readReviews,writeReviews} from './storage.js'
import {request} from './api.js'
import {Compare,Dashboard,Settings,Templates} from './projectPages.jsx'
import {defaults,readiness} from './projectTools.js'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './style.css'
import './project-style.css'

export const labels = {confirmed:'Confirmed',unclear:'Unclear',missing:'Missing'}
export function Status({status,children}) {
  const Icon = {confirmed:CheckCircle2,unclear:CircleHelp,missing:CircleMinus}[status] || CircleHelp
  return <span className={'status '+status}><Icon size={15} aria-hidden="true"/>{labels[status] || 'Needs your review'}{children}</span>
}
const descriptions = {confirmed:'Explicit in the request, with a checked quote.',unclear:'Mentioned, but needs clarification before work starts.',missing:'An open decision. To be confirmed.'}
const steps = ['Paste the client request','Extract requirements','Verify the supporting quotes','Review and edit the brief','Resolve open decisions with a reply','Copy or export the brief']
function StatusGuide() {
  return <div className="status-guide">{Object.keys(labels).map(status=><section className="panel" key={status}><Status status={status}/><p>{descriptions[status]}</p></section>)}</div>
}
function Home({start}) {
  const [word,setWord] = useState('modern')
  return <main className="home container">
    <div className="hero">
      <section><p className="eyebrow">Clear briefs. Clear expectations.</p><h1>Turn unclear requests into clear project briefs.</h1>
        <p className="lede">Understand what your client wants, identify missing details and ask the right questions before starting work.</p>
        <div className="actions"><button className="primary" onClick={()=>start()}>Start Reviewing <ArrowRight size={17}/></button><button onClick={()=>start(examples[0][1])}>Try Demo</button></div></section>
      <section className="sample panel" aria-label="Sample preview">
        <div className="sample-heading"><ScanText size={19} aria-hidden="true"/> Sample preview</div>
        <div className="sample-content"><p className="quote">Build a <button className={word==='modern'?'selected':''} onFocus={()=>setWord('modern')} onPointerEnter={()=>setWord('modern')} onClick={()=>setWord('modern')}>modern</button> website for my bakery <button className={word==='quickly'?'selected':''} onFocus={()=>setWord('quickly')} onPointerEnter={()=>setWord('quickly')} onClick={()=>setWord('quickly')}>quickly</button>.</p>
          <div className="sample-result"><Status status="unclear"/><p><strong>{word==='modern'?'Design preferences':'Deadline'}</strong></p><p>{word==='modern'?'Are there any websites whose visual style you like?':'What date should the site be ready?'}</p></div>
          <div className="sample-row"><Status status="confirmed"/><span>Website for a bakery</span></div>
          <div className="sample-row"><Status status="missing"/><span>Page count</span></div></div>
      </section>
    </div>
    <StatusGuide/>
    <section className="quick"><h2>Judge quick start</h2><ol>{['Load an example','Review the request','Click a quote','Paste a reply'].map(step=><li key={step}>{step}</li>)}</ol></section>
    <section className="home-features"><h2>How BriefReady helps</h2><div className="status-guide">
      {[[ScanText,'Proof Mode','Jump from each verified quote to its exact location in the source.'],[GitCompareArrows,'Contradiction Detector','See both instructions and ask the client to resolve the conflict.'],[MessagesSquare,'Reply Resolver','Apply explicit answers and review proposed changes to confirmed details.']].map(([Icon,title,body])=><article key={title}><Icon aria-hidden="true"/><h3>{title}</h3><p>{body}</p></article>)}
    </div><Link to="/how">See how it works <ArrowRight size={16}/></Link></section>
    <section className="home-faq"><h2>Frequently asked questions</h2>
      <details><summary>Can I review a request without a Gemini key?</summary><p>Yes. Rules-based review flags common wording, explicit details and a few contradictions. You can edit and export the results.</p></details>
      <details><summary>Where are my projects saved?</summary><p>Projects stay in this browser. Export a backup from My Projects to move them to another device.</p></details>
      <details><summary>What does a verified quote mean?</summary><p>The wording exists in the request or reply. Check its meaning in context before sharing the brief.</p></details>
    </section>
  </main>
}
function How() {
  return <main className="container info"><h1>How it works</h1><ol>{steps.map(step=><li key={step}>{step}</li>)}</ol><StatusGuide/>
    <h2>Limitations</h2><p>Quote verification checks that the words exist in the source. Gemini can still misunderstand their meaning or miss an important detail. Review each result and confirm open decisions with the client.</p><p>Limited offline analysis uses simple phrase patterns and leaves decisions open.</p></main>
}
function About() {
  return <main className="container info"><h1>About BriefReady</h1><p>BriefReady helps freelancers, small teams, agencies and independent developers turn client messages into a project brief they can review together. Connecting requirements to source quotes helps people spot misunderstandings before committing to work.</p>
    <h2>Team codeGeners</h2><p>Carol Vanida Quadras · Ashlin Mischel Fernandes</p></main>
}
function Saved({reviews,start,open,write,remove,notify}) {
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('Active')
  const [sort,setSort]=useState('Recently updated')
  const visible=reviews.filter(row=>row.name.toLowerCase().includes(search.toLowerCase()) &&
    (filter==='Archived'?row.archived:filter==='All'||(!row.archived&&(filter==='Active'||(filter==='Reviewed'?row.analysis:!row.analysis)))))
    .sort((a,b)=>sort==='Name'?a.name.localeCompare(b.name):b.updatedAt.localeCompare(a.updatedAt))
  function patch(review,changes) {
    write(reviews.map(row=>row.id===review.id?{...row,...changes,updatedAt:new Date().toISOString()}:row))
  }
  async function importFile(event) {
    const file = event.target.files[0]
    event.target.value=''
    if (!file) return
    try {
      const incoming=parseBackup(await file.text())
      const merged=new Map(reviews.map(row=>[row.id,row]))
      for (const review of incoming) {
        if (merged.has(review.id)) {
          const id=crypto.randomUUID()
          const copy={...review,id,name:review.name+' (imported)',comparison:undefined,
            versions:(review.versions || []).map(version=>({...version,id:crypto.randomUUID(),data:{...version.data,id}}))}
          merged.set(copy.id,copy)
        } else merged.set(review.id,review)
      }
      if (write([...merged.values()])) notify('Backup imported.')
    } catch(error) {notify(error.message)}
  }
  return <main className="container info"><h1>My projects</h1><p>Saved only in this browser. Back up your projects to move them to another device.</p>
    <div className="actions"><button className="primary" onClick={()=>start()}>Create new</button><button onClick={()=>download('briefready-backup.json',backupText(reviews),'application/json')}>Export JSON backup</button>
      <label className="button import-label">Import JSON backup<input type="file" accept=".json,application/json" onChange={importFile}/></label>
      <button className="danger" disabled={!reviews.length} onClick={()=>{if(confirm('Delete all saved briefs and their replies from this browser?')) remove()}}>Clear All Saved Data</button></div>
    <div className="project-filters"><label>Search projects<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{['Active','Reviewed','Drafts','Archived','All'].map(value=><option key={value}>{value}</option>)}</select></label><label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option>Recently updated</option><option>Name</option></select></label></div>
    {visible.length===0 && <p className="panel empty">No projects match this view.</p>}
    {visible.map(review=><article key={review.id} className="panel saved-row"><div><h2>{review.name}</h2><p>Created {new Date(review.createdAt).toLocaleDateString()} · Updated {new Date(review.updatedAt).toLocaleDateString()}</p>
      <p>{review.analysis?readiness(review).level:'Draft'} · {review.analysis?.requirements.filter(item=>item.status==='confirmed').length || 0} confirmed · {review.analysis?.requirements.filter(item=>item.status!=='confirmed').length || 0} unresolved</p></div>
      <div className="actions"><button onClick={()=>open(review)}>Open</button><button onClick={()=>{const name=prompt('Project name',review.name)?.trim().slice(0,100);if(name)patch(review,{name})}}>Rename</button>
      <button onClick={()=>{const now=new Date().toISOString();write([...reviews,{...structuredClone(review),name:review.name+' (copy)',id:crypto.randomUUID(),createdAt:now,updatedAt:now,archived:false,versions:[]}])}}>Duplicate</button>
      <button onClick={()=>patch(review,{archived:!review.archived})}>{review.archived?'Restore':'Archive'}</button>
      <button className="danger" onClick={()=>{if(confirm('Delete “'+review.name+'” and its reply history?')) remove(review.id)}}>Delete</button></div></article>)}</main>
}
function App() {
  const [reviews,setReviews] = useState([])
  const [active,setActive] = useState(newReview)
  const [health,setHealth] = useState('waking')
  const [notice,setNotice] = useState(null)
  const [storageError,setStorageError] = useState('')
  const [settings,setSettings]=useState(()=>readPreference('settings',defaults))
  const [custom,setCustom]=useState(()=>readPreference('templates',[]))
  const navigate=useNavigate()
  const notify=message=>setNotice({message})
  function readPreference(name,fallback) {
    try {
      const value=JSON.parse(localStorage.getItem('briefready.'+name))
      return Array.isArray(fallback)?(Array.isArray(value)?value:fallback):{...fallback,...value}
    } catch {return fallback}
  }
  function preference(name,value) {
    try {localStorage.setItem('briefready.'+name,JSON.stringify(value))}
    catch {notify('Browser preferences could not be saved.')}
  }
  function settingsUpdate(patch) {
    const next={...settings,...patch}
    setSettings(next);preference('settings',next)
  }
  useEffect(()=>{document.documentElement.dataset.theme=settings.theme},[settings.theme])
  useEffect(()=>{
    try {setReviews(readReviews())} catch {setStorageError('Saved briefs could not be loaded.')}
    request('health').then(data=>setHealth(data.aiConfigured?'ready':'unconfigured')).catch(()=>setHealth('unreachable'))
  },[])
  useEffect(()=>{if(notice){const id=setTimeout(()=>setNotice(null),2800);return ()=>clearTimeout(id)}},[notice])
  function write(rows) {
    try {writeReviews(rows);setReviews(rows);setStorageError('');return true}
    catch {setStorageError('Browser storage is unavailable or full. Export a backup from Saved Briefs before leaving.');setReviews(rows);return false}
  }
  function save(review,explicit=false) {
    if(!settings.autosave&&!explicit)return
    const result=write([review,...reviews.filter(row=>row.id!==review.id)])
    if(explicit && result) notify('Brief saved.')
  }
  function open(review) {setActive(review);navigate('/review')}
  function start(text='',category=settings.category,templateQuestion='') {open({...newReview(),originalText:text,category,templateQuestion})}
  function remove(id) {
    if(write(id?reviews.filter(row=>row.id!==id):[])){if(!id||active.id===id)setActive(newReview());notify(id?'Brief deleted.':'Saved briefs cleared.')}
  }
  return <>
    <a href="#main-view" className="skip">Skip to content</a>
    <header className="site-header"><div className="header-inner container"><Link className="logo" to="/"><span className="brand-icon"><FileCheck2 size={21} aria-hidden="true"/></span>BriefReady</Link>
      <nav aria-label="Main navigation">{[['/','Home'],['/dashboard','Dashboard'],['/review','New Review'],['/saved','My Projects'],['/compare','Compare Briefs'],['/templates','Templates'],['/how','How It Works'],['/about','About']].map(([path,label])=><NavLink end key={path} to={path}>{label}</NavLink>)}</nav>
      <div className="header-actions"><button className="primary new-project" onClick={()=>start()}>New Project</button><Link to="/how" aria-label="Help" title="Help"><CircleHelp size={19}/></Link><Link to="/settings" aria-label="Settings" title="Settings"><SettingsIcon size={19}/></Link><button aria-label={settings.theme==='dark'?'Use light theme':'Use dark theme'} onClick={()=>settingsUpdate({theme:settings.theme==='dark'?'light':'dark'})}>{settings.theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button></div></div></header>
    {storageError && <div className="container error" role="alert">{storageError}</div>}
    <div id="main-view" tabIndex={-1}><Routes><Route path="/" element={<Home start={start}/>}/><Route path="/review" element={<Workspace key={active.id} review={active} update={setActive} save={save} health={health} notify={notify} settings={settings}/>}/>
      <Route path="/dashboard" element={<Dashboard {...{reviews,start,open}}/>}/><Route path="/saved" element={<Saved {...{reviews,start,open,write,remove,notify}}/>}/>
      <Route path="/compare" element={<Compare {...{reviews,write,notify}}/>}/><Route path="/templates" element={<Templates start={start} custom={custom} setCustom={value=>{setCustom(value);preference('templates',value)}}/>}/>
      <Route path="/settings" element={<Settings {...{settings,settingsUpdate}}/>}/><Route path="/how" element={<How/>}/><Route path="/about" element={<About/>}/><Route path="*" element={<main className="container info"><h1>Page not found</h1><Link to="/">Return home</Link></main>}/></Routes></div>
    <footer className="site-footer"><div className="container"><strong>BriefReady</strong><p>AI-generated – review before use. Online analysis sends your text to Gemini. Avoid passwords and confidential data. Saved briefs stay in this browser.</p></div></footer>
    <div className="toast-region" aria-live="polite">{notice&&<div className="toast"><CheckCircle2 aria-hidden="true" size={18}/>{notice.message}</div>}</div>
  </>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>)
