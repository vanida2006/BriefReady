import React,{useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,Check,ScanLine} from 'lucide-react'
import {examples} from './review.js'
import {templates} from './projectTools.js'
import {audiences,faqs,featureGroups,featureHref,workflow} from './productContent.js'

const sampleOptions=[
  {index:0,category:'Website development',quote:'website for my bakery',decision:'Design references and a launch date',question:'Which sites should inspire the design, and what date should the site be ready?',brief:'Deliver a website for the bakery. Agree visual references, page count and launch date before finalising scope.'},
  {index:2,category:'Website development',quote:'single-page website',decision:'Page structure and colour palette',question:'Should services appear as sections on one page or as separate pages?',brief:'The client requested a website. Page structure and palette need confirmation before implementation.'},
  {index:4,category:'E-commerce',quote:'a shopping cart and online payments',decision:'Payment provider, fulfilment and launch date',question:'Which payment provider and shipping regions should the store support?',brief:'Build a clothing store with categories, a cart and online payments. The client supplies product images.'},
  {index:5,category:'Graphic design',quote:'a modern logo',decision:'Visual direction, asset dimensions and delivery date',question:'Which formats and social channels should the logo and posters cover?',brief:'Design a restaurant logo and social media posters. Confirm format, visual direction and deadline.'},
]
const demoSteps=['Source','Evidence','Classification','Open decisions','Questions','Brief']
const assistantSamples=[
  ['What information is missing?','The launch date is open. The request says “quickly” but does not specify a date.'],
  ['What should I clarify first?','Ask when the site must be ready and which pages are required before estimating the effort.'],
  ['Is my project ready to begin?','The website deliverable is clear. Confirm the scope and deadline before agreeing to start.'],
  ['Explain this contradiction.','The client describes a single-page site and separate service pages. Ask whether services should be sections or separate URLs.'],
  ['Help me draft a client message.','Hi, could you confirm the required pages, preferred launch date and who will supply the copy and images?'],
]
const colourFor=index=>['confirmed','unclear','missing'][index]
function ToggleBar({label,items,value,onChange}) {
  return <div className="editorial-toggle" aria-label={label}>{items.map((item,index)=><button key={item} aria-pressed={value===index} onClick={()=>onChange(index)}>{item}</button>)}</div>
}
export function EvidenceDemo() {
  const [active,setActive]=useState(false)
  return <div className="proof-demo" data-active={active}>
    <p className="sample-label">Illustrative source and requirement</p>
    <div className="proof-demo-grid"><blockquote>Build a modern <mark>website for my bakery</mark> quickly.</blockquote>
      <span className="proof-trace" aria-hidden="true"/>
      <button aria-pressed={active} onClick={()=>setActive(!active)} onPointerEnter={event=>{if(event.pointerType==='mouse')setActive(true)}} onPointerLeave={event=>{if(event.pointerType==='mouse')setActive(false)}}><ScanLine size={18}/> Bakery website</button></div>
    <p aria-live="polite">{active?'The highlighted words appear in the source and support the website deliverable.':'Select the requirement to trace it back to the source.'}</p>
  </div>
}
export function WorkflowSteps() {
  return <ol className="editorial-timeline">{workflow.map(([title,body,example])=><li key={title}><h3>{title}</h3><p>{body}</p><small>{example}</small></li>)}</ol>
}
export function FaqList({items=faqs}) {
  return <div className="editorial-faq">{items.map(([title,answer])=><details key={title}><summary>{title}</summary><p>{answer}</p></details>)}</div>
}

export function HomeSections({start,tryExample}) {
  const [before,setBefore]=useState(0)
  const [scenario,setScenario]=useState(0)
  const [phase,setPhase]=useState(0)
  const [draft,setDraft]=useState(null)
  const [group,setGroup]=useState(0)
  const [prompt,setPrompt]=useState(0)
  const [audience,setAudience]=useState(0)
  const [template,setTemplate]=useState(0)
  const root=useRef(null)
  const sample=sampleOptions[scenario]
  const [name,source]=examples[sample.index]
  const quoteAt=source.indexOf(sample.quote)
  const selectedTemplate=templates[template]
  useEffect(()=>{
    if(!window.IntersectionObserver||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const observer=new IntersectionObserver(entries=>{for(const item of entries)if(item.isIntersecting){item.target.classList.add('section-arrived');observer.unobserve(item.target)}},{threshold:.12})
    root.current.querySelectorAll('.editorial-section').forEach(section=>observer.observe(section))
    return ()=>observer.disconnect()
  },[])
  return <div className="editorial-home" ref={root}>
    <section className="editorial-section container open-split" id="problem"><div><p className="eyebrow">The problem</p><h2>One message. Two expectations.</h2><p className="editorial-lede">Vague scope makes it easy to agree to a project before agreeing what it includes.</p><p>Missing dates, unclear responsibilities and contradictory instructions turn into repeated calls, late approvals and work that has to be redone.</p></div>
      <div className="interpretation-example"><blockquote>“Build a modern website quickly.”</blockquote><dl><div><dt>Client expectation</dt><dd>A launch-ready website by next week.</dd></div><div><dt>Developer expectation</dt><dd>A first design draft after the content arrives.</dd></div></dl><p className="sample-label">Illustrative interpretations</p></div>
    </section>
    <section className="editorial-band"><div className="editorial-section container open-split"><div><p className="eyebrow">The review</p><h2>See what the request actually says.</h2><p>Separate what you can agree to from the decisions you still need to ask about.</p><ToggleBar label="Before and after" items={['Before','After']} value={before} onChange={setBefore}/></div>
      <div className="decision-example" aria-live="polite"><p className="sample-label">Illustrative example</p>{before===0?<blockquote>“Build a modern website quickly.”</blockquote>:<dl>
        {[
          ['Confirmed','Build a website.'],['Unclear','Meaning of “modern” and “quickly”.'],['Missing','Pages, functionality, exact deadline, content responsibilities and acceptance criteria.'],
        ].map(([status,text],index)=><div key={status}><dt><span className={'status '+colourFor(index)}>{status}</span></dt><dd>{text}</dd></div>)}</dl>}</div></div></section>
    <section className="editorial-section container" id="explore"><div className="editorial-heading"><div><p className="eyebrow">Interactive product demo</p><h2>From request to brief</h2></div><button onClick={()=>tryExample(source,sample.category)}>Open in workspace <ArrowRight size={16}/></button></div>
      <div className="demo-studio"><div className="demo-controls"><label>Example request<select value={scenario} onChange={event=>{setScenario(Number(event.target.value));setPhase(0);setDraft(null)}}>{sampleOptions.map(({index},i)=><option key={index} value={i}>{examples[index][0]}</option>)}</select></label><p className="sample-label">Illustrative data · No AI request sent</p></div>
        <ToggleBar label="Example steps" items={demoSteps} value={phase} onChange={setPhase}/>
        <div className="demo-stage" aria-live="polite" key={scenario+'-'+phase}>
          {phase===0&&<><h3>{name}</h3><blockquote>{source}</blockquote></>}
          {phase===1&&<><h3>Highlight supporting wording</h3><blockquote>{source.slice(0,quoteAt)}<mark>{sample.quote}</mark>{source.slice(quoteAt+sample.quote.length)}</blockquote></>}
          {phase===2&&<><h3>Classify the decision</h3><p><span className="status confirmed">Confirmed wording</span> {sample.quote}</p><p><span className="status unclear">Needs clarification</span> {sample.decision}</p></>}
          {phase===3&&<><h3>Record the decisions still open</h3><p>{sample.decision}.</p><p>Keep these in the review until the client answers.</p></>}
          {phase===4&&<><h3>Ask a specific question</h3><blockquote>{sample.question}</blockquote></>}
          {phase===5&&<label>Editable sample brief<textarea rows="4" value={draft??sample.brief} onChange={event=>setDraft(event.target.value)}/></label>}
        </div>
      </div>
    </section>
    <section className="editorial-section container" id="product-features"><p className="eyebrow">The workspace</p><h2>Tools for each project decision</h2><ToggleBar label="Feature groups" items={featureGroups.map(item=>item.name)} value={group} onChange={setGroup}/>
      <div className="editorial-feature-list">{featureGroups[group].items.map(([id,title,description])=><Link key={id} to={featureHref(id)}><strong>{title}</strong><span>{description}</span><ArrowRight size={16}/></Link>)}</div><Link to="/features">Browse the full feature guide <ArrowRight size={15}/></Link></section>
    <section className="editorial-band" id="proof"><div className="editorial-section container open-split"><div><p className="eyebrow">Proof Mode</p><h2>Follow the words back to the source.</h2><p>BriefReady checks that a supporting quotation exists in the right request or reply. The reviewer decides what the quotation actually means.</p><Link to="/review?section=proof">Open Proof Mode <ArrowRight size={15}/></Link></div><EvidenceDemo/></div></section>
    <section className="editorial-section container open-split" id="workflow"><div><p className="eyebrow">How it works</p><h2>Keep the brief connected to the conversation.</h2><Link to="/how">Read the workflow guide <ArrowRight size={15}/></Link></div><WorkflowSteps/></section>
    <section className="editorial-band"><div className="editorial-section container open-split"><div><p className="eyebrow">Contextual AI assistant</p><h2>Ask about the project in front of you.</h2><p>Use the assistant to find open decisions or prepare a question. Verify its suggestions before adding them to the brief.</p><Link to="/review?section=assistant">Open the assistant <ArrowRight size={15}/></Link></div>
      <div className="conversation-preview"><p className="sample-label">Example conversation · Not a live AI response</p><ToggleBar label="Example prompts" items={assistantSamples.map(item=>item[0])} value={prompt} onChange={setPrompt}/><blockquote aria-live="polite">{assistantSamples[prompt][1]}</blockquote></div></div></section>
    <section className="editorial-section container" id="use-cases"><p className="eyebrow">Who it helps</p><h2>Different projects, different decisions</h2><ToggleBar label="Project teams" items={audiences.map(item=>item[0])} value={audience} onChange={setAudience}/>
      <div className="audience-reading" aria-live="polite"><h3>{audiences[audience][1]}</h3><p>{audiences[audience][2]}</p></div></section>
    <section className="editorial-band"><div className="editorial-section container open-split"><div><p className="eyebrow">Project templates</p><h2>Start with the right question.</h2><p>Templates select a category and a clarification question. Paste the real request to build the brief.</p><Link to="/templates">Browse template library <ArrowRight size={15}/></Link></div>
      <div className="template-preview"><label>Preview a template<select value={template} onChange={event=>setTemplate(Number(event.target.value))}>{templates.map((item,index)=><option key={item.name} value={index}>{item.name}</option>)}</select></label><blockquote>{selectedTemplate.question}</blockquote><button onClick={()=>tryExample('',selectedTemplate.name,selectedTemplate.question)}>Use template <ArrowRight size={15}/></button></div></div></section>
    <section className="editorial-section container open-split"><div><p className="eyebrow">Responsible AI</p><h2>Keep human decisions visible.</h2><Link to="/responsible-ai">How BriefReady treats AI output <ArrowRight size={15}/></Link></div><dl className="responsible-list">
      <div><dt>Evidence stays attached</dt><dd>Read the exact client wording and consider whether it supports the suggested requirement.</dd></div>
      <div><dt>Uncertainty stays visible</dt><dd>Open decisions and suggested interpretations remain separate. Edit or approve proposals in the workspace.</dd></div>
      <div><dt>Your project stays in this browser</dt><dd>Using live AI sends relevant context to Gemini. Saved projects are local and can be exported or deleted.</dd></div>
    </dl></section>
    <section className="editorial-band"><div className="editorial-section container open-split" id="faq"><h2>Frequently asked questions</h2><FaqList/></div></section>
    <section className="editorial-section container closing-review"><h2>Start your next project with clarity.</h2><p>Understand what is confirmed, resolve what is unclear and build with better-defined requirements.</p><button className="primary" onClick={start}>Start Reviewing <ArrowRight size={16}/></button></section>
  </div>
}
