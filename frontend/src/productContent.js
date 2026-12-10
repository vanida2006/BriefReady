export const featureGroups=[
  {name:'Review',items:[
    ['review','Smart AI extraction','Read requirements, constraints and deliverables from the request.','Paste the client’s actual wording under Original request and run analysis.'],
    ['classification','Three-way classification','Separate commitments, ambiguous wording and unanswered decisions.','“Maybe add a blog” belongs in Unclear, where it can be confirmed later.'],
    ['proof','Proof Mode','Follow the supporting text to its exact place in the request or a later reply.','Open Proof Mode and select a requirement to highlight its quotation.'],
    ['contradictions','Contradiction detector','Compare incompatible instructions and decide what to clarify.','A single-page website and a separate page for every service need reconciliation.'],
    ['vague','Vague-word explainer','Compare possible meanings of unclear wording.','Select “modern” in the source to review interpretations and questions.'],
  ]},
  {name:'Clarify',items:[
    ['questions','Client question generator','Prepare prioritized questions tied to open decisions.','Filter unanswered questions, then preview an email or chat message.'],
    ['replies','Reply resolver','Review what a new reply confirms or changes.','Paste a client response, inspect the proposal and accept, reject or edit it.'],
    ['misunderstanding','Misunderstanding preview','Compare possible outcomes before assuming what a phrase means.','A catalogue may only list products. A store may also need cart, payment and fulfilment.'],
    ['assistant','Contextual AI assistant','Ask questions about the active project and inspect supporting references.','Ask which decision blocks review and follow the evidence back to the request.'],
  ]},
  {name:'Plan',items:[
    ['brief','Editable project brief','Gather confirmed details and leave unresolved sections open for confirmation.','Review the outline, edit a section and export the current version.'],
    ['deliverables','Deliverables checklist','Track confirmed deliverables and distinguish manually added tasks.','Set responsibility and priority, then check off completed work.'],
    ['readiness','Readiness meter','Measure confirmed decisions and surface unresolved blockers.','A critical contradiction keeps the project from being marked ready.'],
    ['scope','Scope change tracker','Compare a later request against a saved baseline.','Review a proposal to change a deadline while retaining the original baseline.'],
  ]},
  {name:'Work with files',items:[
    ['languages','Multilingual analysis','Request explanations in a selected language while preserving source quotations.','Choose the output language in Settings. Online availability depends on Gemini.'],
    ['documents','Document upload','Extract text from PDF, DOCX, TXT and Markdown in the browser.','Review the extracted request before running analysis. Scanned PDFs need prior OCR.'],
    ['exports','Professional exports','Download the current brief, checklist or another report.','Choose a report and export as PDF, DOCX, TXT, Markdown, JSON or CSV.'],
  ]},
]
export const featureHref=id=>id==='languages'?'/settings':'/review?section='+id
export const workflow=[
  ['Bring the request','Paste an email, load an example or upload a readable project document.','Use the client’s own words so later decisions have a source.'],
  ['Review the extraction','Run Gemini when connected or choose the clearly labelled local review.','A phrase such as “quickly” does not set a delivery date.'],
  ['Check the evidence','Review Confirmed, Unclear and Missing. Select a verified quotation in Proof Mode.','Confirm that a matching quotation actually supports the interpretation.'],
  ['Resolve questions','Compare contradictions and prioritize questions that block the scope.','Copy the open questions to your email or chat.'],
  ['Apply client replies','Paste the client’s answer and compare it to the previous brief.','Accept, reject or edit proposed changes before they affect the project.'],
  ['Edit and hand off','Review the outline and checklist, then export the agreed brief.','Keep a version and the source text for future scope comparisons.'],
]
export const faqs=[
  ['What is BriefReady?','A workspace that turns client messages into a reviewable brief, a deliverables checklist and clarification questions.'],
  ['How does BriefReady analyse client requests?','The online workflow sends the request to Gemini, validates the structured response and checks quoted words against their source.'],
  ['Can it work with incomplete requirements?','Yes. Confirmed information stays separate from vague wording and decisions the client has not supplied.'],
  ['How does Proof Mode verify information?','It matches supporting words against the original request or the specific reply, then highlights the matched position. Review what those words mean in context.'],
  ['Can I edit the generated brief?','Yes. Edit and rearrange the sections in Project brief, and save a version before making major changes.'],
  ['Can I analyse client replies?','Yes. Paste replies into Client replies and review proposed amendments before applying them.'],
  ['Where are my projects stored?','Projects are stored in this browser. Download a JSON backup before switching devices or clearing site data.'],
  ['Can I download my brief?','Yes. The workspace can export PDF, DOCX, TXT, Markdown, JSON and CSV reports.'],
  ['What happens if the AI service is unavailable?','The workspace shows connection details and offers limited local analysis. Editing, saved projects and exports remain usable.'],
  ['Does BriefReady send messages to clients automatically?','No. You can copy the prepared questions or message and send it through your own tools.'],
  ['Does it support multiple languages?','Settings lets you request online explanations in English, Hindi, Kannada, Tamil, Malayalam or Telugu. Source quotations remain in their original language. Live accuracy depends on Gemini access.'],
]
export const audiences=[
  ['Freelancers','Agree scope before quoting','Set aside “quickly” and ask for an actual launch date and acceptance criteria.'],
  ['Web developers','Plan pages and integrations','Separate a confirmed catalogue from unresolved checkout or CMS needs.'],
  ['Software developers','Capture functional boundaries','Keep explicit exclusions next to deliverables and constraints.'],
  ['UI/UX designers','Align on visual direction','Turn “clean and modern” into design references the client can approve.'],
  ['Creative agencies','Protect an agreed baseline','Compare a later campaign request with the approved deliverables.'],
  ['Small businesses','Hand off decisions clearly','Record who provides copy and images before the work starts.'],
  ['Student teams','Divide the work','Turn an assignment into deliverables and clarify the rubric.'],
  ['Marketing teams','Define campaign outputs','Agree on channels, publishing cadence and the reports the client expects.'],
]
