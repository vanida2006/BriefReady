import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,Route,Routes,useLocation,useNavigate} from 'react-router-dom'
import {CheckCircle2,CircleHelp,CircleMinus,Moon,Sun,Menu,Settings as SettingsIcon} from 'lucide-react'
import {Workspace} from './workspace.jsx'
import {CinematicHome} from './CinematicHome.jsx'
import {CommandPalette} from './CommandPalette.jsx'
import {newReview} from './review.js'
import {backupText,cleanSettings,download,parseFullBackup,readReviews,writeReviews} from './storage.js'
import {request} from './api.js'
import {Compare,Dashboard,Settings,Templates} from './projectPages.jsx'
import {defaults,readiness} from './projectTools.js'
import {About,Brand,Features,Footer,Help,How,Policy} from './publicPages.jsx'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './style.css'
import './project-style.css'
import './upgrade.css'
import './premium.css'
import './cinematic.css'
import './editorial.css'

export const labels = {confirmed:'Confirmed',unclear:'Unclear',missing:'Missing'}
export function Status({status,children}) {
  const Icon = {confirmed:CheckCircle2,unclear:CircleHelp,missing:CircleMinus}[status] || CircleHelp
  return <span className={'status '+status}><Icon size={15} aria-hidden="true"/>{labels[status] || 'Needs your review'}{children}</span>
}
function Saved({reviews,start,open,write,remove,notify,settings,custom,restorePreferences}) {
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('Active')
  const [sort,setSort]=useState('Recently updated')
  const [importMode,setImportMode]=useState('Merge')
  const [category,setCategory]=useState('')
  const [grid,setGrid]=useState(false)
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
    {visible.length>0&&<button aria-pressed={grid} onClick={()=>setGrid(!grid)}>{grid?'List view':'Grid view'}</button>}
    <div className={grid?'project-grid':''}>{visible.map(review=><article key={review.id} className="panel saved-row"><div><h2>{review.name}</h2><p>Created {new Date(review.createdAt).toLocaleDateString()} · Updated {new Date(review.updatedAt).toLocaleDateString()}</p>
      <p>{review.analysis?readiness(review).level:'Draft'} · {review.analysis?.requirements.filter(item=>item.status==='confirmed').length || 0} confirmed · {review.analysis?.requirements.filter(item=>item.status!=='confirmed').length || 0} unresolved</p></div>
      <div className="actions"><button onClick={()=>open(review)}>Open</button><button onClick={()=>{const name=prompt('Project name',review.name)?.trim().slice(0,100);if(name)patch(review,{name})}}>Rename</button>
      <button onClick={()=>{const now=new Date().toISOString();write([...reviews,{...structuredClone(review),name:review.name+' (copy)',id:crypto.randomUUID(),createdAt:now,updatedAt:now,archived:false,versions:[]}])}}>Duplicate</button>
      <button onClick={()=>patch(review,{archived:!review.archived})}>{review.archived?'Restore':'Archive'}</button>
      <button className="danger" onClick={()=>{if(confirm('Delete “'+review.name+'” and its reply history?')) remove(review.id)}}>Delete</button></div></article>)}</div></main>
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
  const [saving,setSaving]=useState(false)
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
  async function checkAI(refresh=false) {
    setHealth('waking')
    try {
      const data=await request(refresh?'ai-status?refresh=1':'ai-status')
      setAIReason(data.code)
      setHealth(data.state==='connected'?'ready':data.code==='missing_config'?'unconfigured':data.state==='rate_limited'?'rate_limited':'unavailable')
    } catch {setHealth('unreachable')}
  }
  useEffect(()=>{
    try {setReviews(readReviews())} catch {setStorageError('Saved briefs could not be loaded.')}
    checkAI()
    const updateAI=event=>{setHealth(event.detail.state);setAIReason(event.detail.code)}
    window.addEventListener('briefready:ai',updateAI)
    const flush=()=>{if(queued.current)try{writeReviews(queued.current)}catch{/* Keep the last stored copy. */}}
    window.addEventListener('pagehide',flush)
    return ()=>{window.removeEventListener('pagehide',flush);window.removeEventListener('briefready:ai',updateAI)}
  },[])
  useEffect(()=>{if(notice){const id=setTimeout(()=>setNotice(null),2800);return ()=>clearTimeout(id)}},[notice])
  function write(rows) {
    clearTimeout(timer.current);queued.current=null
    setSaving(false)
    try {writeReviews(rows);setReviews(rows);setStorageError('');return true}
    catch {setStorageError('Browser storage is unavailable or full. Export a backup from Saved Briefs before leaving.');setReviews(rows);return false}
  }
  function save(review,explicit=false) {
    if(!settings.autosave&&!explicit)return
    const rows=[review,...reviews.filter(row=>row.id!==review.id)]
    if(explicit){if(write(rows))notify('Brief saved.');return}
    setReviews(rows)
    setSaving(true)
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
  const savedProject=reviews.some(row=>row.id===active.id&&row.updatedAt===active.updatedAt)
  const saveStatus=storageError?'Save unavailable':saving?'Saving…':savedProject?'Saved on this device':settings.autosave?'Unsaved draft':'Autosave off'
  const commands=[['Home','/'],['Workspace','/review'],['Dashboard','/dashboard'],['My Projects','/saved'],['Compare briefs','/compare'],['Templates','/templates'],['Help','/help'],['Settings','/settings']]
    .map(([label,id])=>({label,id,run:()=>navigate(id)}))
    .concat(reviews.filter(project=>!project.archived).map(project=>({id:project.id,label:'Open '+project.name,run:()=>open(project)})))
  return <>
    <a href="#main-view" className="skip">Skip to content</a>
    <header className={'site-header'+(location.pathname==='/'?' landing-header':'')}><div className="header-inner container"><Brand/>
      <nav id="site-nav" aria-label="Main navigation" data-open={menu}>{[['/','Home'],['/features','Features'],['/how','How It Works'],['/review','Workspace'],['/saved','My Projects'],['/templates','Templates']].map(([path,label])=><NavLink end key={path} to={path}>{label}</NavLink>)}
        <details className="resources-menu" key={location.key}><summary>Resources</summary><div><Link to="/help">Help centre</Link><Link to="/help#faq">FAQ</Link><Link to="/about">About BriefReady</Link><Link to="/responsible-ai">Responsible AI</Link></div></details></nav>
      <div className="header-actions"><button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="site-nav" onClick={()=>setMenu(!menu)}><Menu size={19}/></button><CommandPalette commands={commands}/><Link to="/settings" aria-label="Settings" title="Settings"><SettingsIcon size={19}/></Link><button aria-label={settings.theme==='dark'?'Use light theme':'Use dark theme'} onClick={()=>settingsUpdate({theme:settings.theme==='dark'?'light':'dark'})}>{settings.theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button><button className="primary new-project" onClick={()=>start()}>Get Started</button></div></div></header>
    {storageError && <div className="container error" role="alert">{storageError}</div>}
    <div id="main-view" tabIndex={-1}><Routes><Route path="/" element={<CinematicHome start={()=>start()} tryExample={start}/>}/><Route path="/review" element={<Workspace key={active.id} review={active} update={setActive} save={save} health={health} aiReason={aiReason} checkAI={checkAI} notify={notify} settings={settings} projects={reviews} openProject={open} saveStatus={saveStatus} section={new URLSearchParams(location.search).get('section')}/>}/>
      <Route path="/dashboard" element={<Dashboard {...{reviews,start,open}}/>}/><Route path="/saved" element={<Saved {...{reviews,start,open,write,remove,notify,settings,custom,restorePreferences}}/>}/>
      <Route path="/compare" element={<Compare {...{reviews,write,notify}}/>}/><Route path="/templates" element={<Templates start={start} custom={custom} setCustom={value=>{setCustom(value);preference('templates',value)}}/>}/>
      <Route path="/settings" element={<Settings {...{settings,settingsUpdate,clearBrowserData}}/>}/><Route path="/how" element={<How/>}/><Route path="/about" element={<About/>}/>
      <Route path="/features" element={<Features/>}/><Route path="/help" element={<Help/>}/><Route path="/privacy" element={<Policy kind="privacy"/>}/><Route path="/terms" element={<Policy kind="terms"/>}/><Route path="/responsible-ai" element={<Policy kind="responsible"/>}/>
      <Route path="*" element={<main className="container info"><h1>Page not found</h1><Link to="/">Return home</Link></main>}/></Routes></div>
    <Footer compact={location.pathname==='/review'}/>
    <div className="toast-region" aria-live="polite">{notice&&<div className="toast"><CheckCircle2 aria-hidden="true" size={18}/>{notice.message}</div>}</div>
  </>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>)
