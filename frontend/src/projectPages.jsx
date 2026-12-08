import React,{useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,Files,History,LayoutTemplate} from 'lucide-react'
import {categories,diffBriefs,languages,readiness,snapshot,templates,tones} from './projectTools.js'
import {download} from './storage.js'
import {Connection} from './publicPages.jsx'

export function Readiness({review,onBlocker}) {
  const result=readiness(review)
  return <section className="readiness detail-section" aria-label="Project readiness"><div className="section-heading"><h2>Project readiness</h2><strong>{result.score}%</strong></div>
    <progress max="100" value={result.score} aria-label="Readiness percentage"/>
    <p><strong>{result.level}</strong> · {result.confirmed} of {result.total} decisions confirmed</p>
    {result.blockers.length>0&&<><h3>Next actions</h3><ul>{result.blockers.map((blocker,index)=><li key={index}>{onBlocker?<button onClick={()=>onBlocker(blocker)}>{blocker}</button>:blocker}</li>)}</ul></>}
    <details><summary>How this score is calculated</summary><p>Each confirmed core category contributes one point. Open contradictions add unresolved decisions. The score is confirmed categories divided by applicable core categories and conflicts. Critical blockers prevent a project from being ready to begin.</p></details>
  </section>
}
export function Dashboard({reviews,start,open}) {
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('')
  const [sort,setSort]=useState('Recently updated')
  const active=reviews.filter(row=>!row.archived)
  const reviewed=active.filter(row=>row.analysis)
  const requirements=reviewed.flatMap(row=>row.analysis.requirements)
  const ready=reviewed.filter(row=>readiness(row).ready).length
  const matches=active.filter(row=>row.name.toLowerCase().includes(search.trim().toLowerCase())&&(!category||row.category===category))
    .sort((a,b)=>sort==='Name'?a.name.localeCompare(b.name):b.updatedAt.localeCompare(a.updatedAt))
  return <main className="container info"><div className="section-heading"><div><p className="eyebrow">Your workspace</p><h1>Dashboard</h1></div><button className="primary" onClick={()=>start()}>New Project <ArrowRight size={16}/></button></div>
    <dl className="metrics">{[['Total projects',reviews.length],['Active projects',active.length],['Reviewed projects',reviewed.length],['Confirmed requirements',requirements.filter(row=>row.status==='confirmed').length],['Unresolved requirements',requirements.filter(row=>row.status!=='confirmed').length],['Open contradictions',reviewed.flatMap(row=>row.analysis.conflicts).filter(row=>!row.resolved).length],['Ready to begin',ready],['Requiring clarification',reviewed.length-ready]].map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <div className="section-heading"><h2>Recent projects</h2><Link to="/saved">Manage projects</Link></div>
    {!active.length&&<p>Start a review to see project activity here.</p>}
    {active.length>0&&<div className="project-filters"><label>Find a project<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Category<select value={category} onChange={event=>setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(active.map(row=>row.category).filter(Boolean))].map(value=><option key={value}>{value}</option>)}</select></label><label>Sort<select value={sort} onChange={event=>setSort(event.target.value)}><option>Recently updated</option><option>Name</option></select></label></div>}
    {active.length>0&&!matches.length&&<p>No projects match these filters.</p>}
    {matches.slice(0,10).map(row=><article key={row.id} className="saved-row panel"><div><h3>{row.name}</h3><p>{row.analysis?readiness(row).level+' · '+readiness(row).score+'%':'Draft'} · {row.category || 'Custom project'}</p><small>Updated {new Date(row.updatedAt).toLocaleDateString()}</small></div><button onClick={()=>open(row)}>Continue editing</button></article>)}
  </main>
}
export function Templates({start,custom,setCustom}) {
  const [name,setName]=useState('')
  const [question,setQuestion]=useState('')
  const [editing,setEditing]=useState(null)
  return <main className="container info"><h1>Project templates</h1><p>Start with a category and a clarification question. Paste the client’s request in the workspace.</p>
    <form className="panel tool-panel" onSubmit={event=>{event.preventDefault();if(name.trim()&&question.trim()){const template={name:name.trim(),question:question.trim()};setCustom(editing===null?[...custom,template]:custom.map((row,index)=>index===editing?template:row));setEditing(null);setName('');setQuestion('')}}}>
      <h2>{editing===null?'Create a template':'Edit template'}</h2><label>Template name<input maxLength={80} value={name} required onChange={event=>setName(event.target.value)}/></label>
      <label>Clarification question<input maxLength={250} value={question} required onChange={event=>setQuestion(event.target.value)}/></label><button className="primary">Save template</button>
    </form>
    <div className="template-grid">{[...templates,...custom].map((row,index)=><section className="panel tool-panel" key={index}><LayoutTemplate size={20} aria-hidden="true"/><h2>{row.name}</h2><p>{row.question}</p>
      <details><summary>Planning checklist</summary><ul><li>Confirm the goal and target audience.</li><li>Agree deliverables and who supplies materials.</li><li>Set the review and acceptance process.</li></ul><p>Suggested brief sections include scope, deliverables, timing and acceptance criteria.</p></details>
      <div className="actions"><button onClick={()=>start('',row.name,row.question)}>Use template</button><button onClick={()=>setCustom([...custom,{...row,name:row.name+' (copy)'}])}>Duplicate</button>
      {index>=templates.length&&<><button onClick={()=>{setEditing(index-templates.length);setName(row.name);setQuestion(row.question);document.querySelector('form')?.scrollIntoView({block:'center'})}}>Edit</button><button className="danger" onClick={()=>{if(confirm('Delete this custom template?')){setCustom(custom.filter((_,i)=>i!==index-templates.length));setEditing(null)}}}>Delete</button></>}</div></section>)}</div>
  </main>
}
export function Compare({reviews,write,notify}) {
  const choices=reviews.flatMap(project=>[...(project.analysis?[{id:project.id,label:project.name+' · Current',data:project,project}]:[]),
    ...(project.versions || []).map(version=>({...version,label:project.name+' · '+version.label,project}))])
  const [left,setLeft]=useState('')
  const [right,setRight]=useState('')
  const [note,setNote]=useState('')
  const [decisions,setDecisions]=useState({})
  const a=choices.find(row=>row.id===left)
  const b=choices.find(row=>row.id===right)
  const saved=b?.project.comparison
  useEffect(()=>{
    const match=saved?.baselineId===left&&saved?.versionId===right
    setDecisions(match?saved.decisions:{})
    setNote(match?saved.note:'')
  },[left,right,saved])
  const rows=a&&b?diffBriefs(a.data,b.data):[]
  const selected=Object.keys(decisions).length
  function restore(choice) {
    if (!confirm('Restore this version? The current version will be kept in history.')) return
    const owner=choice.project
    const project={...choice.data,id:owner.id,name:owner.name,archived:owner.archived,updatedAt:new Date().toISOString(),
      versions:[...(owner.versions || []),snapshot(owner,'Before restoration')]}
    if(write(reviews.map(row=>row.id===owner.id?project:row))) notify('Version restored.')
  }
  function report() {
    const summary=rows.map(row=>[row.type,row.previous?.description || '—',row.next?.description || '—',decisions[row.id] || 'Open'].join(' | '))
    download('briefready-comparison.txt',['BriefReady · Project comparison',new Date().toLocaleDateString(),a.label+' → '+b.label,...summary,note].join('\n'))
  }
  return <main className="container info"><h1>Compare briefs</h1><p>Choose two project versions. Save a baseline from the Versions tab before making changes.</p>
    {choices.length<2&&<p><Link to="/review">Open the review workspace</Link> to create and capture a version.</p>}
    <div className="compare-grid">{[['Baseline',left,setLeft],['Updated version',right,setRight]].map(([label,value,set],index)=><div key={label}><label htmlFor={'compare-version-'+index}>{label}</label><select id={'compare-version-'+index} value={value} onChange={event=>set(event.target.value)}><option value="">Choose a version</option>{choices.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></div>)}</div>
    {a&&b&&<><div className="actions"><button onClick={report}><Files size={16}/> Download report</button>{a.id!==a.project.id&&<button onClick={()=>restore(a)}><History size={16}/> Restore baseline</button>}</div>
      {rows.length===0&&<p>No requirement differences in these versions.</p>}
      {rows.map(row=><article className="detail-section" key={row.id}><h2><span className={'status '+(row.type==='Added'?'confirmed':row.type==='Modified'?'unclear':'missing')}>{row.type}</span> {row.next?.title || row.previous?.title}</h2>
        <div className="compare-grid"><p>{row.previous?.description || '—'}</p><p>{row.next?.description || '—'}</p></div>
        <label>Decision<select value={decisions[row.id] || ''} onChange={event=>setDecisions({...decisions,[row.id]:event.target.value})}><option value="">Open</option><option>Accept</option><option>Reject</option><option>Request clarification</option></select></label>
      </article>)}
      <label>Comparison notes<textarea value={note} onChange={event=>setNote(event.target.value)} rows="4"/></label>
      <button disabled={!selected&&!note.trim()} onClick={()=>{
        const project={...b.project,comparison:{baselineId:a.id,versionId:b.id,decisions,note,date:new Date().toISOString()}}
        if(write(reviews.map(row=>row.id===project.id?project:row))) notify('Comparison decisions saved with the project.')
      }}>Save comparison decisions</button>
    </>}
  </main>
}
export function Settings({settings,settingsUpdate,health,checkAI,aiReason,clearBrowserData}) {
  const fields=[['theme','Appearance',['light','dark','system']],['language','Output language',languages],['tone','Default question tone',tones],['category','Default category',categories],['exportFormat','Default export',['TXT','Markdown','JSON','PDF','DOCX','CSV']]]
  return <main className="container info"><h1>Settings</h1><section className="panel tool-panel settings">{fields.map(([key,label,options])=><label key={key}>{label}<select value={settings[key]} onChange={event=>settingsUpdate({[key]:event.target.value})}>{options.map(option=><option key={option}>{option}</option>)}{!options.includes(settings[key])&&<option>{settings[key]}</option>}</select></label>)}
    <label className="checkbox-label"><input type="checkbox" checked={settings.autosave} onChange={event=>settingsUpdate({autosave:event.target.checked})}/> Save project edits automatically</label>
    <div className="actions"><Connection status={health}/><button disabled={health==='waking'} onClick={checkAI}>Check connection</button></div>
    {health!=='ready'&&aiReason==='billing_required'&&<p>Google requested billing before allowing generation for the configured project. Local analysis is available.</p>}
    <p><Link to="/saved">Back up, restore or clear browser projects</Link></p>
    <button className="danger" onClick={clearBrowserData}>Clear all browser data</button>
  </section></main>
}
