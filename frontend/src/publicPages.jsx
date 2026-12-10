import React,{useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,ClipboardCheck,GitCompareArrows,Layers3,MessagesSquare,ScanText} from 'lucide-react'
import {workflow} from './productContent.js'

export function Brand({link=true}) {
  const content=<><span className="brand-icon"><img src="/briefready-mark.svg" alt=""/></span><span>BriefReady</span></>
  return link?<Link to="/" className="logo">{content}</Link>:<span className="logo">{content}</span>
}

const featureList=[
  ['review','AI Brief Review',ClipboardCheck,'Turn an informal request into editable requirements, client questions and a brief.'],
  ['proof','Proof Mode',ScanText,'Follow a requirement back to the original words or a client reply.'],
  ['contradictions','Contradiction Detector',GitCompareArrows,'See conflicts side by side and ask the client which instruction applies.'],
  ['replies','Reply Resolver',MessagesSquare,'Incorporate explicit answers and review proposals to change confirmed requirements.'],
  ['readiness','Readiness Meter',Layers3,'See the decisions still blocking a review, calculated from project data.'],
  ['scope','Scope Change Tracker',GitCompareArrows,'Compare a new message with a saved baseline and approve changes individually.'],
]
const topics=[
  ['guide','Getting started','Open Workspace, paste the client request, or load an example. Review the evidence before sharing your brief.'],
  ['ai','AI analysis','Gemini receives the text and project context needed for the action you request. If the AI service is unavailable, use the labelled local analysis.'],
  ['editing','Editing requirements','Select a requirement to inspect its evidence, change its status, or record a manual note. User edits carry their own provenance.'],
  ['exports','Exporting','Use Download in Workspace. Choose a report and format. PDF and DOCX files download directly.'],
  ['backup','Saving and restoring data','Projects live in this browser. Use a JSON backup in My Projects to move them or restore them.'],
  ['troubleshooting','Troubleshooting','If analysis fails, your input stays in the workspace. Check the status in Settings, retry Gemini, or run local analysis.'],
]
const faqs=[
  ['Is BriefReady free to use?','The application requires no login or in-app payment. Online Gemini usage depends on the deployment owner’s Google API access and billing.'],
  ['Does BriefReady make assumptions?','The app separates explicit requirements from unclear wording, missing decisions and AI suggestions. Review the wording and confirm the meaning with your client.'],
  ['How does Proof Mode work?','BriefReady checks whether the quote appears in the source, then highlights its location. Quote matching does not verify the interpretation.'],
  ['Where are projects saved?','Projects stay in this browser. Export a JSON backup before switching devices or clearing browser storage.'],
  ['What happens if AI is unavailable?','Use the limited rules-based review. Saved projects, editing, checklists, and exports remain available.'],
  ['Can I edit or export results?','Yes. Edit requirements and the brief directly. Download the current project as a PDF, DOCX, or other available report formats.'],
]
export function Features() {
  return <main className="container info"><h1>Features</h1><p className="lede">From the first message to an agreed scope.</p>
    <div className="feature-directory">{featureList.map(([id,title,Icon,body])=><section key={id} id={id}><Icon size={22} aria-hidden="true"/><div><h2>{title}</h2><p>{body}</p></div><Link to={'/review?section='+id} aria-label={'Open '+title}><ArrowUpRight size={18}/></Link></section>)}</div>
  </main>
}
export function How() {
  return <main className="container info"><h1>How BriefReady works</h1><p className="lede">Keep every requirement connected to the request, the decisions and the client’s replies.</p>
    <ol className="editorial-timeline">{workflow.map(([title,body,example],index)=><li key={title}><span className="eyebrow">Step {index+1}</span><h2>{title}</h2><p>{body}</p><small>{example}</small></li>)}</ol>
    <section className="detail-section"><h2>Keep the final decisions yours</h2><p>AI output is a draft for review. Check the source, resolve open questions with your client, and approve proposed changes before they become part of the brief.</p><Link to="/review">Open the workspace <ArrowUpRight size={16}/></Link></section>
  </main>
}
export function About() {
  return <main className="container info"><h1>About BriefReady</h1><p className="lede">A clearer way to turn a project request into shared expectations.</p>
    <section className="detail-section"><h2>Why it exists</h2><p>Project requests often leave important details unstated. BriefReady helps freelancers, developers, designers and teams separate what the client said from what still needs a decision.</p></section>
    <section className="detail-section"><h2>How it helps</h2><p>Review requirements with their source evidence, surface contradictions and missing details, prepare questions, and shape an editable brief and deliverables checklist.</p></section>
    <section className="detail-section"><h2>Designed for review</h2><p>Projects are saved in your browser. When you choose online AI analysis, relevant request context is sent to Gemini. Verify the results with your client before relying on them.</p><Link to="/responsible-ai">Read about responsible AI use <ArrowUpRight size={16}/></Link></section>
  </main>
}
export function Help() {
  const [search,setSearch]=useState('')
  const match=entry=>entry.join(' ').toLowerCase().includes(search.trim().toLowerCase())
  return <main className="container info"><h1>Help centre</h1><label className="help-search">Search help<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Try evidence, PDF or backup"/></label>
    {topics.filter(match).map(([id,title,body])=><section className="detail-section" id={id} key={id}><h2>{title}</h2><p>{body}</p></section>)}
    <section className="home-faq" id="faq"><h2>Frequently asked questions</h2>{faqs.filter(match).map(([title,body])=><details key={title}><summary>{title}</summary><p>{body}</p></details>)}</section>
    {!topics.some(match)&&!faqs.some(match)&&<p>No help topics match this search.</p>}
  </main>
}
const policies={
  privacy:['Privacy policy',[
    ['Project storage','Project text, reviews, replies, settings and templates are stored in your browser. The application API does not persist project requests. Browser data is not automatically synchronized.'],
    ['AI processing','When you request an online AI action, BriefReady sends the text and relevant project context to Google Gemini. Google processes that data under its applicable service terms. Avoid submitting confidential information, passwords or sensitive personal data.'],
    ['Files, voice and exports','File text extraction runs in your browser. If you choose online analysis, the extracted text is sent to Gemini. Browser voice recognition may use your browser provider’s speech service. Downloaded reports and backups are stored where you choose.'],
    ['Deleting information','Delete individual projects or clear browser data in Settings. Delete any downloaded copies separately.'],
  ]],
  terms:['Terms of use',[
    ['Use information you may share','Upload and submit materials you have permission to use and share. You are responsible for the contents of your request and any messages or documents you send.'],
    ['Review before relying on results','Review quotations, suggested requirements and project decisions before starting work or sharing a brief. Confirm uncertain details with the client.'],
    ['Keep a backup','Save a backup before clearing browser data or switching devices. Keep confidential exports in an appropriate location.'],
  ]],
  responsible:['Responsible AI',[
    ['Evidence and judgment','Verified quotes match source text. A verified quote alone cannot establish that an interpretation is correct. You can edit requirements and review changes against the source.'],
    ['Uncertainty and approval','Unclear language, missing decisions and hypothetical interpretations stay visible. Review suggested changes before accepting them into your project.'],
    ['When Gemini is unavailable','Local analysis uses limited rules. The workspace identifies which analysis mode produced each review.'],
  ]],
}
export function Policy({kind}) {
  const [title,sections]=policies[kind]
  return <main className="container info"><h1>{title}</h1>{sections.map(([heading,body])=><section className="detail-section" key={heading}><h2>{heading}</h2><p>{body}</p></section>)}</main>
}
export function Footer({compact}) {
  const columns=[
    ['Product',[['AI Review','/review'],['Proof Mode','/features#proof'],['Reply Resolver','/features#replies'],['Scope Tracker','/features#scope'],['My Projects','/saved']]],
    ['Resources',[['How It Works','/how'],['Templates','/templates'],['User Guide','/help#guide'],['FAQ','/help#faq']]],
    ['Information',[['About','/about'],['Privacy Policy','/privacy'],['Terms of Use','/terms'],['Responsible AI','/responsible-ai']]],
  ]
  return <footer className={'public-footer'+(compact?' compact':'')}><div className="container">
    {!compact&&<div className="footer-grid"><section><Brand/><p>Clear briefs. Clear expectations.</p><p>Evidence-backed project briefs, from first request to agreed scope.</p></section>
      {columns.map(([title,links])=><nav aria-label={title} key={title}><h2>{title}</h2>{links.map(([label,to])=><Link key={label} to={to}>{label}</Link>)}</nav>)}</div>}
    <div className="footer-bottom"><p>© 2026 BriefReady. Developed by codeGeners.<br/>Carol Vanida Quadras and Ashlin Mischel Fernandes.</p><p>{compact?<Link to="/privacy">Privacy</Link>:'Review AI-assisted results with your client.'}</p></div>
  </div></footer>
}
