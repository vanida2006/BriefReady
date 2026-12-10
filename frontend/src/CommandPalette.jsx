import React,{useEffect,useRef,useState} from 'react'
import {Search,X} from 'lucide-react'

export function CommandPalette({commands}) {
  const dialog=useRef(null)
  const field=useRef(null)
  const [query,setQuery]=useState('')
  const matches=commands.filter(command=>command.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0,10)
  function open() {
    if(dialog.current.open)return
    setQuery('')
    dialog.current.showModal()
    field.current.focus()
  }
  useEffect(()=>{
    const shortcut=event=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();open()}
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[])
  function run(command) {dialog.current.close();command.run()}
  return <><button title="Search commands · Ctrl+K / ⌘K" aria-label="Search commands" onClick={open}><Search size={18}/></button>
    <dialog ref={dialog} className="command-dialog" aria-labelledby="command-title">
      <div className="section-heading"><h2 id="command-title">Go to</h2><button aria-label="Close commands" onClick={()=>dialog.current.close()}><X size={18}/></button></div>
      <input ref={field} type="search" aria-label="Filter commands" placeholder="Search pages or projects" value={query} onChange={event=>setQuery(event.target.value)}
        onKeyDown={event=>{if(event.key==='Enter'&&matches.length){event.preventDefault();run(matches[0])}}}/>
      <div className="command-results">{matches.length?matches.map(command=><button key={command.id} onClick={()=>run(command)}>{command.label}</button>):<p>No matching commands.</p>}</div>
    </dialog></>
}
