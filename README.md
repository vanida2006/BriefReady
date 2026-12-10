# BriefReady — Project Brief Review

**Clear briefs. Clear expectations.**

Freelancers, small teams, agencies and independent developers often receive client messages that omit decisions needed to estimate or start work. BriefReady turns those messages into editable project briefs. It classifies requirements as Confirmed, Unclear or Missing, links evidence to the original words, and turns open decisions into client questions. No login is required.

[User guide](docs/user-guide.md) · [Implementation status](docs/implementation-status.md)

## Live links

| Service | Status |
| --- | --- |
| Vercel frontend | Pending deployment |
| Render API | Pending deployment |

## Screenshots

| View | Before | After |
| --- | --- | --- |
| Desktop home | [Earlier design](docs/screenshots/premium-after-home.png) | [Dark-first landing page](docs/screenshots/cinematic-home.png) |
| Desktop workspace | [Earlier workspace](docs/screenshots/premium-after-workspace.png) | [Current review workspace](docs/screenshots/cinematic-workspace.png) |

[Gemini troubleshooting](docs/screenshots/cinematic-connection.png) · [Mobile home](docs/screenshots/cinematic-mobile.png)

The home demonstration is illustrative. The reviewed workspace screenshots come from a real run of the rule-based fallback. All eight workspace examples use the same review logic as custom input.

## Run locally

Use Node.js 20.19 or newer. The Render blueprint selects Node.js 24. On Windows PowerShell, run these commands in separate terminals.

```powershell
cd backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

```powershell
cd frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Open `http://localhost:5173`. Keep `GEMINI_API_KEY` in `backend/.env` and restart the backend after changing environment values. The configured `gemini-3.1-flash-lite` is listed for generation, but Google denied a structured generation request with HTTP 403. The response requested billing because free-tier generation is unavailable to the project. The local API returns a sanitized `billing_required` result. In Google AI Studio, select the project associated with the key and set up billing if you want paid access, or use a credential from a project that already has generation access. Then use **Workspace → Gemini connection issue → Check connection**. [Google billing setup](https://ai.google.dev/gemini-api/docs/billing#setup-billing)

| Variable | Used by | Value |
| --- | --- | --- |
| `GEMINI_API_KEY` | Backend | Gemini API key |
| `GEMINI_MODEL` | Backend | Model ID available in your Gemini account |
| `FRONTEND_ORIGIN` | Backend | Exact frontend origin, with no trailing slash |
| `PORT` | Backend | Local default is `3001`. Render supplies its own port |
| `TRUST_PROXY` | Backend | `1` behind a single trusted proxy, as configured for Render |
| `VITE_API_URL` | Frontend | API base URL, without `/api` |

Open [Workspace](http://localhost:5173/review). Paste a request or load an example. When Gemini is unavailable, choose **Analyse Locally**. English-language local rules recognize some direct requirements, check quotes, flag common contradictions and leave unsupported decisions open. Local review and limited reply and scope analysis run in the browser. If an online request fails, use the offline option in the error banner.

## Architecture

```mermaid
flowchart LR
  User[Browser workspace] -->|Validated JSON request| API[Express API]
  API -->|System instruction and structured data| Gemini[Gemini]
  Gemini -->|Schema-bound response| API
  API -->|Validated results and source offsets| User
  User --> Store[(Browser localStorage)]
  User --> Fallback[Local pattern analysis]
```

The server checks browser origins, request size and rate limits. It validates inputs and model responses with Zod. Gemini supplies classifications, explanations and candidate quotes. The server normalizes Unicode, quotation marks, case and whitespace for matching, then returns the exact source slice and its UTF-16 offsets. Quotes are checked against their original request or the specific reply. Proof Mode uses those offsets to highlight the text. A verified quote proves the words exist. The reviewer still decides whether the interpretation is correct.

The API writes no request or reply bodies to disk and logs only HTTP statuses and error types. Online features send text to Gemini. Users should avoid entering credentials and confidential data. Reviews and backups contain the original text and replies, so handle exported files accordingly.

Frontend views and browser document tools live in `frontend/src`. Static branding lives in `frontend/public`. Express routes, Zod schemas and the Gemini client live in `backend/src`. Pure review and fallback logic is shared from `backend/src/services`. Automated tests are in `backend/src/tests`.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Reports service health and whether both Gemini variables are configured |
| `GET /api/ai-status` | Reports the result of a cached model generation check |
| `POST /api/analyze` | Classifies requirements, flags vague terms and conflicts, and generates questions |
| `POST /api/resolve` | Checks the latest reply for explicit answers and proposes changes |
| `POST /api/scope` | Checks a new client message against the selected baseline |
| `POST /api/assist/{ask,chat,compose,choices,phrases,criteria,rephrase,preview}` | Generates project-specific answers and suggestions, verifying citations against their source where applicable |

## Implemented features

- Review workspace with grouped sidebar, adjustable source pane, editor focus, project switching, command search, contextual assistant, category-aware missing decisions, evidence filters and local fallback.
- Editable brief, formatting markers, deliverables checklist, priority questions and clipboard actions.
- Browser autosave, project management and full JSON backup with merge or replace.
- Dashboard derived from saved data, project search, sorting, filters, duplication and archiving.
- Proof Mode, verified two-sided conflict evidence and reply history. Changes to already Confirmed items need user approval.
- Deterministic readiness scoring, hypothetical examples for vague terms, scope proposals, version snapshots, side-by-side comparison and restoration.
- Starter and custom templates, light/dark/system themes, and defaults for language, tone, category, autosave and export.
- Drag-and-drop local PDF and DOCX text extraction, optional browser dictation, report preview and direct PDF, DOCX, TXT, Markdown, CSV and JSON downloads.
- Project chat, selected-question rewriting, Message Composer, Answer Choices, Open-Ended Phrases, Suggested Acceptance Criteria and hypothetical misunderstandings.
- Responsive public pages, searchable Help, privacy, terms and responsible AI information, and compact workspace navigation on small screens.

## Test results — 8 December 2026

| Check | Actual result |
| --- | --- |
| Vite production build | Passed. PDF extraction and report generators load on demand |
| Vitest and Supertest | 40 passed across 2 files |
| Edge workflow smoke test | Passed using an Express Gemini fixture for online analysis and an unavailable-service fixture for local analysis. Checked the interactive demo, command palette, drag-and-drop, requirement layouts, proof, editing, replies, chat, scope, dashboard, templates, themes, backup, version restoration, and PDF/DOCX download and text extraction |
| Responsive smoke test | Checked 14 pages at 360, 768 and 1440 pixels. Mobile menu, keyboard shortcut, Enter activation and Escape dismissal passed |
| Lighthouse accessibility | Home and the review entry page both scored 100 on the local dev server. These automated checks do not cover every workspace state |
| Gemini credential pattern scan | No matches in tracked source or the production bundle |
| Live Gemini connectivity | The configured key loaded, model discovery advertised generation, and a real structured generation call returned HTTP 403 requesting billing. The configured frontend origin was allowed; a foreign origin was blocked |
| Deployment and deployed incognito visit | Pending. No linked Render or Vercel project |

The automated suite covers Unicode and whitespace offsets, invented and wrong-source quotes, multilingual evidence, missing categories, brief and question generation, invalid inputs, foreign origins, JSON body size, malformed Gemini output, 429 retries, timeout, missing configuration, explicit replies, conflicting replies and unverified Ask AI evidence. The prompt-injection test verifies delimiter escaping and the returned structure using a mocked SDK. Live-model behavior against the same injection remains untested.

The evidence guard also tests omitted optional qualifiers, conditional requests, and lost negations. It looks around the exact quotation before allowing a confirmation. The English-language checks are conservative and do not establish semantic correctness. Separate deadlines and accurately phrased exclusions remain eligible for confirmation.

```powershell
npm --prefix backend test
npm --prefix frontend run build
```

The optional browser smoke script lives at `backend/src/tests/browser-smoke.mjs`. It uses Playwright Core and an installed Chromium browser. Start both development servers, set `PLAYWRIGHT_MODULE` to the Playwright Core `index.mjs` path and `EDGE_PATH` to the browser executable, then run `node backend/src/tests/browser-smoke.mjs` from the repository root.

## Deploy

1. Push the repository to a Git provider connected to Render and Vercel.
2. Create the Render backend from `render.yaml`, or create a Node web service with **Root Directory** set to `backend`, build command `npm ci`, start command `npm start`, and health check path `/api/health`. Configure `GEMINI_API_KEY`, `GEMINI_MODEL` and `FRONTEND_ORIGIN`. Render supplies `PORT`. The free service may sleep. The frontend calls health when it opens and displays a waking message while waiting. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
3. Create the Vercel project with **Root Directory** set to `frontend` and enable including source files outside the root directory. Vite uses the pure shared review logic under `backend/src/services`. Set `VITE_API_URL` to the Render service origin. The build command is `npm run build` and the output directory is `dist`. `frontend/vercel.json` rewrites SPA routes to `index.html`. [Vercel monorepo documentation](https://vercel.com/docs/monorepos/monorepo-faq)
4. Set the final Vercel origin as `FRONTEND_ORIGIN` on Render and redeploy if needed. Open the Vercel URL in an incognito window and run the examples and a client reply before sharing the link.

## Known limitations and changes from the plan

- Live Gemini results, including multilingual explanations and live prompt-injection behavior, remain unverified because Google denied generation. Deployment, deployed incognito testing and public links remain pending.
- Dark is the default for fresh browser profiles. A previously chosen light or system preference continues to apply.
- The assistant validates the complete structured result before displaying it. Token-by-token streaming is unavailable. Compact requirement rows keep the same inspection drawer as the detailed layout.
- The implemented structured output uses the SDK's JSON Schema option `responseJsonSchema`, plus independent Zod validation at the API boundary.
- Edits to extracted requirements are attributed as manual because the previous evidence may no longer support the edited wording. Reply changes to any already Confirmed item require approval.
- PDF upload needs extractable text. Scanned PDFs require external OCR. Complex-script lines use browser shaping in PDF exports and may be nonselectable. Dictation requires browser and microphone support.
- The offline phrase rules focus on English. The language selector controls online explanations and retains evidence in its source language.
- Scope review can propose explicitly quoted removals. Local removal rules require a matching baseline title. Items absent from a comparison remain labelled as absent unless an approved removal is recorded.
- Browser storage is specific to one browser profile and can be cleared. Export JSON to keep a backup.

## Libraries and AI disclosure

React 18, React Router, Vite, Lucide, Inter via Fontsource, docx, jsPDF, PDF.js, Mammoth, Express, Helmet, CORS, express-rate-limit, Zod, Google GenAI, Vitest and Supertest. Dependency licenses are distributed with the npm packages. The self-hosted Inter license is included in `frontend/public/inter-license.txt`. Gemini handles online extraction and suggestions. Codex provided AI coding assistance during development.

## Team codeGeners

- **Carol Vanida Quadras** — Contribution to be completed by the team.
- **Ashlin Mischel Fernandes** — Contribution to be completed by the team.

## Try the workflow

Open **Workspace** and load **Conflicting website request**. Analyse it and open **Conflicts**. Select a quote to see its source. Check the readiness score and copy a clarification. Lock a baseline, enter a new request in **Scope changes**, and review the proposal before accepting it. Compare the updated brief and download the report. The same workflow works with the labelled local rules.
