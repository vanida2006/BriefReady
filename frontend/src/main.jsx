import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,Route,Routes,useLocation,useNavigate} from 'react-router-dom'
import {CheckCircle2,CircleHelp,CircleMinus,ArrowRight,ScanText,GitCompareArrows,MessagesSquare,Moon,Sun,Menu,Settings as SettingsIcon} from 'lucide-react'
import {Workspace} from './workspace.jsx'
import {examples,newReview} from './review.js'
import {backupText,cleanSettings,download,parseFullBackup,readReviews,writeReviews} from './storage.js'
import {request} from './api.js'
import {Compare,Dashboard,Settings,Templates} from './projectPages.jsx'
import {defaults,readiness} from './projectTools.js'
import {Brand,Connection,Features,Footer,Help,Policy} from './publicPages.jsx'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './style.css'
import './project-style.css'
import './upgrade.css'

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
function Home({start,health}) {
  const [word,setWord] = useState('modern')
  return <main className="home container">
    <div className="hero">
      <section><Connection status={health}/><h1>Turn unclear requests into clear project briefs.</h1>
        <p className="lede">Understand what your client wants, identify missing details and create clear project requirements with AI.</p>
        <div className="actions"><button className="primary" onClick={()=>start()}>Start Reviewing <ArrowRight size={17}/></button><button onClick={()=>start(examples[0][1])}>Try an Example</button></div></section>
      <section className="sample panel" aria-label="Sample preview">
        <div className="sample-heading"><ScanText size={19} aria-hidden="true"/> Sample preview</div>
        <div className="sample-content"><p className="quote">Build a <button className={word==='modern'?'selected':''} onFocus={()=>setWord('modern')} onPointerEnter={()=>setWord('modern')} onClick={()=>setWord('modern')}>modern</button> website for my bakery <button className={word==='quickly'?'selected':''} onFocus={()=>setWord('quickly')} onPointerEnter={()=>setWord('quickly')} onClick={()=>setWord('quickly')}>quickly</button>.</p>
          <div className="sample-result"><Status status="unclear"/><p><strong>{word==='modern'?'Design preferences':'Deadline'}</strong></p><p>{word==='modern'?'Are there any websites whose visual style you like?':'What date should the site be ready?'}</p></div>
          <div className="sample-row"><Status status="confirmed"/><span>Website for a bakery</span></div>
          <div className="sample-row"><Status status="missing"/><span>Page count</span></div></div>
      </section>
    </div>
    <StatusGuide/>
    <section className="home-workflow"><div><p className="eyebrow">From message to brief</p><h2>Find the decisions that affect your work</h2><p>A short client message can leave the design, scope and launch date open. Bring those questions into the brief before estimating the work.</p></div>
      <ol>{['Paste or upload the request','Check the requirement and its quote','Resolve questions with client replies','Export the agreed brief'].map(step=><li key={step}>{step}</li>)}</ol></section>
    <section className="home-features"><h2>How BriefReady helps</h2><div className="status-guide">
      {[[ScanText,'Proof Mode','Jump from each verified quote to its exact location in the source.'],[GitCompareArrows,'Contradiction Detector','See both instructions and ask the client to resolve the conflict.'],[MessagesSquare,'Reply Resolver','Apply explicit answers and review proposed changes to confirmed details.']].map(([Icon,title,body])=><article key={title}><Icon aria-hidden="true"/><h3>{title}</h3><p>{body}</p></article>)}
    </div><Link to="/features">Explore the features <ArrowRight size={16}/></Link></section>
    <section className="home-workflow"><div><h2>For client work of any size</h2><p>Freelancers, developers and small teams can use the workspace for websites, applications, design, content and consulting projects.</p></div><Link to="/templates">Browse project templates <ArrowRight size={16}/></Link></section>
    <section className="home-faq"><h2>Frequently asked questions</h2>
      <details><summary>Can I review a request without a Gemini key?</summary><p>Yes. Rules-based review flags common wording, explicit details and a few contradictions. You can edit and export the results.</p></details>
      <details><summary>Where are my projects saved?</summary><p>Projects stay in this browser. Export a backup from My Projects to move them to another device.</p></details>
      <details><summary>What does a verified quote mean?</summary><p>The wording exists in the request or reply. Check its meaning in context before sharing the brief.</p></details>
    </section>
    <section className="home-end"><h2>Start with your client’s message</h2><button className="primary" onClick={()=>start()}>Open workspace <ArrowRight size={16}/></button></section>
  </main>
}
function How() {
  return <main className="container info"><h1>How it works</h1><ol>{steps.map(step=><li key={step}>{step}</li>)}</ol><StatusGuide/>
    <h2>Limitations</h2><p>Quote verification checks that the words exist in the source. Gemini can still misunderstand their meaning or miss an important detail. Review each result and confirm open decisions with the client.</p><p>Limited offline analysis uses simple phrase patterns and leaves decisions open.</p></main>
}
function About() {
  return <main className="container info"><h1>About BriefReady</h1><p>BriefReady helps freelancers, small teams, agencies and independent developers turn client messages into a project brief they can review together. Connecting requirements to source quotes helps people spot misunderstandings before committing to work.</p>
    <h2 id="team">Team codeGeners</h2><p>Carol Vanida Quadras · Ashlin Mischel Fernandes</p></main>
}
function Saved({reviews,start,open,write,remove,notify,settings,custom,restorePreferences}) {
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('Active')
  const [sort,setSort]=useState('Recently updated')
  const [importMode,setImportMode]=useState('Merge')
  const [category,setCategory]=useState('')
  const categoryChoices=[...new Set(reviews.map(row=>row.category).filter(Boolean))]
  const visible=reviews.filter(row=>row.name.toLowerCase().includes(search.toLowerCase()) &&
    (!category||row.category===category)&&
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
      if(file.size>5000000)throw new Error('The backup exceeds 5 MB.')
      const incoming=parseFullBackup(await file.text())
      if(importMode==='Replace'&&!confirm('Replace this browser’s projects with the imported backup?'))return
      const merged=new Map((importMode==='Replace'?[]:reviews).map(row=>[row.id,row]))
      for (const review of incoming.reviews) {
        if (merged.has(review.id)) {
          const id=crypto.randomUUID()
          const versionIds=new Map((review.versions || []).map(version=>[version.id,crypto.randomUUID()]))
          const copy={...review,id,name:review.name+' (imported)',comparison:undefined,
            lockedBaseline:versionIds.get(review.lockedBaseline),
            versions:(review.versions || []).map(version=>({...version,id:versionIds.get(version.id),data:{...version.data,id}}))}
          merged.set(copy.id,copy)
        } else merged.set(review.id,review)
      }
      if (write([...merged.values()])) {
        restorePreferences(incoming,importMode)
        notify('Backup imported.')
      }
    } catch(error) {notify(error.message)}
  }
  return <main className="container info"><h1>My projects</h1><p>Saved only in this browser. Back up your projects to move them to another device.</p>
    <div className="actions"><button className="primary" onClick={()=>start()}>Create new</button><Link to="/dashboard">Dashboard</Link><Link to="/compare">Compare briefs</Link><button onClick={()=>download('briefready-backup.json',backupText(reviews,{settings,templates:custom}),'application/json')}>Export JSON backup</button>
      <label className="button import-label">Import JSON backup<input type="file" accept=".json,application/json" onChange={importFile}/></label>
      <button className="danger" disabled={!reviews.length} onClick={()=>{if(confirm('Delete all saved briefs and their replies from this browser?')) remove()}}>Clear All Saved Data</button></div>
    <div className="project-filters"><label>Search projects<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{['Active','Reviewed','Drafts','Archived','All'].map(value=><option key={value}>{value}</option>)}</select></label><label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option>Recently updated</option><option>Name</option></select></label>
    <label>Category<select value={category} onChange={event=>setCategory(event.target.value)}><option value="">All categories</option>{categoryChoices.map(value=><option key={value}>{value}</option>)}</select></label>
    <label>Import mode<select value={importMode} onChange={event=>setImportMode(event.target.value)}><option>Merge</option><option>Replace</option></select></label></div>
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
  const [settings,setSettings]=useState(()=>cleanSettings(readPreference('settings',defaults)))
  const [custom,setCustom]=useState(()=>readPreference('templates',[]))
  const [menu,setMenu]=useState(false)
  const [aiReason,setAIReason]=useState(null)
  const queued=useRef(null)
  const timer=useRef(null)
  const navigate=useNavigate()
  const location=useLocation()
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
  function restorePreferences(data,mode) {
    if(mode==='Replace')setActive(newReview())
    if(data.settings)settingsUpdate(data.settings)
    if(data.templates){
      const next=mode==='Replace'?data.templates:[...custom,...data.templates.filter(row=>!custom.some(existing=>existing.name===row.name&&existing.question===row.question))]
      setCustom(next);preference('templates',next)
    }
  }
  useEffect(()=>{
    const media=window.matchMedia('(prefers-color-scheme: dark)')
    const apply=()=>{document.documentElement.dataset.theme=settings.theme==='system'?(media.matches?'dark':'light'):settings.theme}
    apply();media.addEventListener('change',apply)
    return ()=>media.removeEventListener('change',apply)
  },[settings.theme])
  useEffect(()=>{
    setMenu(false)
    if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView())
    else window.scrollTo(0,0)
  },[location.pathname,location.hash])
  async function checkAI() {
    setHealth('waking')
    try {
      const data=await request('ai-status')
      setAIReason(data.code)
      setHealth(data.state==='connected'?'ready':data.code==='missing_config'?'unconfigured':data.state==='rate_limited'?'rate_limited':'unavailable')
    } catch {setHealth('unreachable')}
  }
  useEffect(()=>{
    try {setReviews(readReviews())} catch {setStorageError('Saved briefs could not be loaded.')}
    checkAI()
    const flush=()=>{if(queued.current)try{writeReviews(queued.current)}catch{/* Keep the last stored copy. */}}
    window.addEventListener('pagehide',flush)
    return ()=>window.removeEventListener('pagehide',flush)
  },[])
  useEffect(()=>{if(notice){const id=setTimeout(()=>setNotice(null),2800);return ()=>clearTimeout(id)}},[notice])
  function write(rows) {
    clearTimeout(timer.current);queued.current=null
    try {writeReviews(rows);setReviews(rows);setStorageError('');return true}
    catch {setStorageError('Browser storage is unavailable or full. Export a backup from Saved Briefs before leaving.');setReviews(rows);return false}
  }
  function save(review,explicit=false) {
    if(!settings.autosave&&!explicit)return
    const rows=[review,...reviews.filter(row=>row.id!==review.id)]
    if(explicit){if(write(rows))notify('Brief saved.');return}
    setReviews(rows)
    queued.current=rows
    clearTimeout(timer.current)
    timer.current=setTimeout(()=>write(rows),350)
  }
  function open(review) {setActive(review);navigate('/review')}
  function start(text='',category=settings.category,templateQuestion='') {open({...newReview(),originalText:text,category,templateQuestion})}
  function remove(id) {
    if(write(id?reviews.filter(row=>row.id!==id):[])){if(!id||active.id===id)setActive(newReview());notify(id?'Brief deleted.':'Saved briefs cleared.')}
  }
  function clearBrowserData() {
    if(!confirm('Clear projects, version history, custom templates and preferences in this browser?')||!write([]))return
    setActive(newReview());setSettings(defaults);setCustom([])
    preference('settings',defaults);preference('templates',[])
    notify('Browser data cleared.')
  }
  return <>
    <a href="#main-view" className="skip">Skip to content</a>
    <header className="site-header"><div className="header-inner container"><Brand/>
      <nav id="site-nav" aria-label="Main navigation" data-open={menu}>{[['/','Home'],['/features','Features'],['/review','Workspace'],['/saved','My Projects'],['/templates','Templates'],['/how','How It Works'],['/help','Help']].map(([path,label])=><NavLink end key={path} to={path}>{label}</NavLink>)}</nav>
      <div className="header-actions"><button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="site-nav" onClick={()=>setMenu(!menu)}><Menu size={19}/></button><button className="primary new-project" onClick={()=>start()}>New Project</button><Link to="/settings" aria-label="Settings" title="Settings"><SettingsIcon size={19}/></Link><button aria-label={settings.theme==='dark'?'Use light theme':'Use dark theme'} onClick={()=>settingsUpdate({theme:settings.theme==='dark'?'light':'dark'})}>{settings.theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button></div></div></header>
    {storageError && <div className="container error" role="alert">{storageError}</div>}
    <div id="main-view" tabIndex={-1}><Routes><Route path="/" element={<Home start={start} health={health}/>}/><Route path="/review" element={<Workspace key={active.id} review={active} update={setActive} save={save} health={health} notify={notify} settings={settings} projects={reviews} openProject={open} section={new URLSearchParams(location.search).get('section')}/>}/>
      <Route path="/dashboard" element={<Dashboard {...{reviews,start,open}}/>}/><Route path="/saved" element={<Saved {...{reviews,start,open,write,remove,notify,settings,custom,restorePreferences}}/>}/>
      <Route path="/compare" element={<Compare {...{reviews,write,notify}}/>}/><Route path="/templates" element={<Templates start={start} custom={custom} setCustom={value=>{setCustom(value);preference('templates',value)}}/>}/>
      <Route path="/settings" element={<Settings {...{settings,settingsUpdate,health,checkAI,aiReason,clearBrowserData}}/>}/><Route path="/how" element={<How/>}/><Route path="/about" element={<About/>}/>
      <Route path="/features" element={<Features/>}/><Route path="/help" element={<Help/>}/><Route path="/privacy" element={<Policy kind="privacy"/>}/><Route path="/terms" element={<Policy kind="terms"/>}/><Route path="/responsible-ai" element={<Policy kind="responsible"/>}/>
      <Route path="*" element={<main className="container info"><h1>Page not found</h1><Link to="/">Return home</Link></main>}/></Routes></div>
    <Footer compact={location.pathname==='/review'}/>
    <div className="toast-region" aria-live="polite">{notice&&<div className="toast"><CheckCircle2 aria-hidden="true" size={18}/>{notice.message}</div>}</div>
  </>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>)
