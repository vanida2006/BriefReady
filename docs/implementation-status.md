# BriefReady implementation status

Updated 8 December 2026.

| Area | Previous status | Upgrade and current status | Verification and remaining work |
| --- | --- | --- | --- |
| Gemini configuration | The configured key was in the tracked example file. The server read an ignored environment file that did not exist | Preserved the configured values in the ignored backend environment file, sanitized the example, and added a cached generation check | Google accepted model discovery and rejected generation on the configured model and two alternatives with HTTP 403 and an instruction to enable billing. Live generation remains blocked at the Google project |
| Analysis and classification | Structured analysis and checked quotes with generic missing categories | Preserved source matching and added category-aware missing decisions and AI-suggested categories | Tested with structured fixtures, invalid input, fake evidence and the local fallback. Live multilingual output remains unverified |
| Workspace and evidence | Split request and results with a horizontal section list | Added a collapsible sidebar, project switcher, optional assistant panel, search, dedicated missing decisions and Proof Mode, and editor focus | Browser verification covered the core review flow, desktop and mobile layouts, and keyboard evidence navigation |
| Questions and assistant | A single AI question and separate drafting tools | Added contextual project conversation, verified request and reply citations, regeneration, clear, copy, cancellation, selected question rewriting and email subjects | Fixture tests verified chat and source-specific citations. Provider responses and speech permission handling were not live-tested |
| Contradictions and reply resolver | Original-request conflicts, manual resolutions and proposed reply changes | Pending conflicting changes affect readiness. Original and reply quotes remain accessible. New replies preserve versions before applying explicit changes | Fixture tests verified approved changes and protected confirmed information. The app shows cross-message conflicts as pending changes |
| Scope and versioning | Baseline selection and additions or modifications | Added locked baselines, explicit removals requiring approval, dated changes and prior snapshots | Verified structured removals, rejection of omission-based removals and browser scope proposals and restoration. Local removal matching is intentionally narrow |
| Document tools | TXT and Markdown uploads. PDF used the print dialog | Added local text extraction from PDF and DOCX, browser dictation where supported, and direct PDF and DOCX files | Browser round-trip verified PDF and DOCX download and text extraction. No OCR. Complex-script PDF lines use browser shaping and can be nonselectable |
| Projects and backup | Local review backup, basic project statistics and theme toggle | Added fuller project stats and filters, template duplication/editing, system theme, debounced autosave and full backup merge/replace | Browser tests covered project features and backup import. Existing review backups still load. Data remains browser-local |
| Public website | Landing, About and How It Works with a short footer | Added product features, searchable Help, privacy, terms, responsible AI, mobile navigation, a public footer and compact app footer | Browser checks covered 14 pages at 360, 768 and 1440 CSS pixels |
| Hosting | Render and Vercel settings without linked projects | Local workflow and production build verified. Deployment configuration documented | Public deployment and deployed incognito checks are pending. A linked repository and hosting projects are needed |

## Future candidates

AI Brief Auditor, requirement dependency mapping and a client approval workspace remain future candidates.
