# BriefReady — Project Brief Review

**Clear briefs. Clear expectations.**

BriefReady turns a client message into an editable project brief for freelancers, small teams, agencies and independent developers. It classifies requirements as Confirmed, Unclear or Missing, links evidence to the original words, and turns open decisions into client questions. No login is required.

## Live links

| Service | Status |
| --- | --- |
| Vercel frontend | Pending deployment |
| Render API | Pending deployment |

## Screenshots

![BriefReady home and interactive preview](docs/screenshots/home.png)

![Proof Mode highlighting one side of a contradiction in a local test fixture](docs/screenshots/review.png)

The screenshots show the initial interface. The review screenshot uses a deterministic Gemini test fixture. The sample preview on the home page is interactive and uses demonstration content. All six workspace examples use the same review logic as custom input.

## Run locally

Use Node.js 20.19 or newer. The Render blueprint selects Node.js 24. On Windows PowerShell, run these commands in separate terminals.

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Set `GEMINI_API_KEY` in `backend/.env` to enable online review. The example uses `gemini-3.1-flash-lite`, a fast model with a free tier for the standard Gemini API. Account and region availability may vary. Set the deployment model through `GEMINI_MODEL`. [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite)

| Variable | Used by | Value |
| --- | --- | --- |
| `GEMINI_API_KEY` | Backend | Gemini API key |
| `GEMINI_MODEL` | Backend | Model ID available in your Gemini account |
| `FRONTEND_ORIGIN` | Backend | Exact frontend origin, with no trailing slash |
| `PORT` | Backend | Local default is `3001`. Render supplies its own port |
| `TRUST_PROXY` | Backend | `1` behind a single trusted proxy, as configured for Render |
| `VITE_API_URL` | Frontend | API base URL, without `/api` |

Open [New Review](http://localhost:5173/review). Paste a request or load an example. If there is no Gemini key, choose **Analyse Locally**. English-language local rules recognize some direct requirements, check quotes, flag common contradictions and leave unsupported decisions open. Local review and limited reply and scope analysis run in the browser. If an online request fails, use the offline option in the error banner.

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

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Reports service health and whether both Gemini variables are configured |
| `POST /api/analyze` | Classifies requirements, flags vague terms and conflicts, and generates questions |
| `POST /api/resolve` | Checks the latest reply for explicit answers and proposes changes |
| `POST /api/scope` | Checks a new client message against the selected baseline |
| `POST /api/assist/{ask,compose,choices,phrases,criteria}` | Generates isolated suggestions and checks source quotes where applicable |

## Implemented features

- Split review workspace with 13 canonical requirement categories, evidence filters, editable requirements and a local fallback.
- Editable brief, deliverables checklist, priority questions, clipboard actions, TXT export and print-to-PDF.
- Browser autosave, saved review management, and JSON backup export and import.
- Dashboard derived from saved data, project search, sorting, filters, duplication and archiving.
- Proof Mode, verified two-sided conflict evidence and reply history. Changes to already Confirmed items need user approval.
- Deterministic readiness scoring, hypothetical examples for vague terms, scope proposals, version snapshots, side-by-side comparison and restoration.
- Starter and custom templates, persistent dark mode and defaults for language, tone, category, autosave and export.
- Report downloads as DOCX, TXT, Markdown, CSV and JSON, plus browser print-to-PDF.
- Ask About This Request, Message Composer, Answer Choices, Open-Ended Phrases and Suggested Acceptance Criteria. Accepted criteria retain an explicit unverified suggestion label.
- Responsive Home, Dashboard, New Review, My Projects, Compare Briefs, Templates, Settings, How It Works and About pages.

## Test results — 8 December 2026

| Check | Actual result |
| --- | --- |
| Clean install and Vite production build | Passed from a fresh copy of the committed source using `npm ci` in both folders |
| Vitest and Supertest | 29 passed across 2 files |
| Edge workflow smoke test | Passed using the Express API with a Gemini fixture, plus the unconfigured local API for the fallback path. Checked request analysis, unsupported upload, Proof Mode, conflicts, reply approval, scope proposals, editing, copying, TXT/PDF/DOCX downloads, backups, version restoration and theme persistence |
| Responsive smoke test | Checked nine pages for horizontal overflow at 360, 768 and 1440 pixels. Keyboard shortcut, Enter activation and Escape dismissal passed |
| Lighthouse production preview | Initial five-page build scored 100 for Accessibility and Best Practices. The expanded build has a fresh responsive and keyboard smoke test |
| Gemini credential pattern scan | No matches in tracked source or the production bundle |
| Manual live Gemini matrix | Pending. No Gemini key was configured |
| Deployment and deployed incognito visit | Pending. No linked Render or Vercel project |

The automated suite covers Unicode and whitespace offsets, invented and wrong-source quotes, multilingual evidence, missing categories, brief and question generation, invalid inputs, foreign origins, JSON body size, malformed Gemini output, 429 retries, timeout, missing configuration, explicit replies, conflicting replies and unverified Ask AI evidence. The prompt-injection test verifies delimiter escaping and the returned structure using a mocked SDK. Live-model behavior against the same injection remains untested.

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

- Live Gemini results, including multilingual explanations, prompt injection behavior and the six examples, remain unverified without an API key. Deployment, deployed incognito testing and public links remain pending.
- The implemented structured output uses the SDK's JSON Schema option `responseJsonSchema`, plus independent Zod validation at the API boundary.
- Edits to extracted requirements are attributed as manual because the previous evidence may no longer support the edited wording. Reply changes to any already Confirmed item require approval.
- PDF export uses the browser's print dialog. Upload accepts TXT and Markdown. The JSON backup covers projects and version history. Appearance preferences and custom templates stay in the browser profile.
- Online explanations support the selected output language and retain evidence in its source language. The offline phrase rules focus on English. Voice input is outside this build.
- Scope review handles additions and proposed changes. Record removals by explicitly deleting requirements after confirmation, then compare saved versions. A requirement absent from a compared version is labelled as absent.
- Browser storage is specific to one browser profile and can be cleared. Export JSON to keep a backup.

## Libraries and AI disclosure

React 18, React Router, Vite, Lucide, Inter via Fontsource, docx, Express, Helmet, CORS, express-rate-limit, Zod, Google GenAI, Vitest and Supertest. Gemini handles online extraction and suggestions. Codex provided AI coding assistance during development.

## Team codeGeners

- **Carol Vanida Quadras** — Contribution to be completed by the team.
- **Ashlin Mischel Fernandes** — Contribution to be completed by the team.

## Hackathon demo

BriefReady helps project teams turn a client message into decisions they can check before starting work. Start in **New Review** and load **Conflicting website request**. Analyse it and open **Conflicts**. Click a quote to see the source, check the readiness score in **Overview**, and copy a clarification from **Questions**. Save a baseline in **Versions**, enter a new request in **Scope changes**, and approve a proposal. Use **Compare Briefs** to review the update, then export the brief. The same demo works with the labelled local rules when Gemini is unconfigured.
