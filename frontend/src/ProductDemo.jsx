import React,{useEffect,useState} from 'react'
import {ArrowRight,Check,FileText,Play,RotateCcw,ScanLine} from 'lucide-react'

const stages=['Request','Interpret','Evidence','Classify','Decisions','Brief']
const details={
  modern:['Design direction','Are there any websites whose visual style you like?'],
  quickly:['Launch date','What date should the site be ready?'],
}

export function ProductDemo() {
  const [step,setStep]=useState(3)
  const [playing,setPlaying]=useState(false)
  const [phrase,setPhrase]=useState('modern')
  useEffect(()=>{
    if(!playing||step===stages.length-1)return
    const id=setTimeout(()=>setStep(step+1),850)
    return ()=>clearTimeout(id)
  },[playing,step])
  function replay() {setStep(0);setPlaying(true)}
  const active=playing&&step<stages.length-1
  return <section className="product-demo" aria-label="Interactive example">
    <div className="demo-window"><ScanLine size={16}/><strong>Request review</strong><span>Illustrative example</span></div>
    <div className="demo-layout">
      <div className="demo-source">
        <span className="demo-caption"><FileText size={14}/> Client message</span>
        <p>Build a <button onClick={()=>setPhrase('modern')} onFocus={()=>setPhrase('modern')} aria-pressed={phrase==='modern'}>modern</button> website for my bakery <button onClick={()=>setPhrase('quickly')} onFocus={()=>setPhrase('quickly')} aria-pressed={phrase==='quickly'}>quickly</button>.</p>
        <div className="demo-evidence"><strong>{details[phrase][0]}</strong><span>{details[phrase][1]}</span></div>
      </div>
      <div className="demo-output" key={step}>
        <span className="demo-caption"><span className="demo-dot"/> {step===5?'Project brief':'Review preview'}</span>
        {step===0?<p>Start with the client’s own words.</p>:step===1?<p>Identify the requested website and the wording that needs an answer.</p>:step===2?<><h3>Supporting quote</h3><blockquote>“website for my bakery”</blockquote><p>Check this against the source before confirming the deliverable.</p></>:step===5?<><h3>Bakery website</h3><p>A website for the bakery. Confirm the design, launch date and page count before agreeing scope.</p></>:<>
          <div className="demo-line"><Check size={16}/><div><strong>Bakery website</strong><small>Confirmed deliverable</small></div></div>
          <div className="demo-line"><span className="demo-indicator unclear"/><div><strong>{step===4?'Launch date':'Design direction'}</strong><small>Needs clarification</small></div></div>
          <div className="demo-line"><span className="demo-indicator missing"/><div><strong>Page count</strong><small>To be confirmed</small></div></div>
        </>}
      </div>
    </div>
    <div className="demo-stages" aria-label="Example stages">{stages.map((label,index)=><button key={label} aria-current={step===index?'step':undefined} onClick={()=>{setStep(index);setPlaying(false)}}>{label}</button>)}</div>
    <div className="demo-footer"><button onClick={replay}>{active?<RotateCcw size={15}/>:<Play size={15}/>} {playing?'Replay demo':'Try Interactive Demo'}</button><span aria-live={active?'off':'polite'}>{stages[step]} <ArrowRight size={13}/></span></div>
  </section>
}
