# BriefReady build plan

The Vite frontend renders reviews and saves them in browser storage. The Express API validates input, requests structured Gemini output, and verifies evidence before returning a review. A pure review engine handles evidence, questions and the optional local fallback.

1. Scaffold both apps and check health and routing.
2. Build the analysis API and test evidence matching.
3. Implement the workspace, editing, exports and browser persistence.
4. Add Proof Mode, conflicts, replies and optional AI assistance.
5. Finish fallback, supporting pages and responsive design. Run automated and browser checks, then document deployment.

Backend code lives in backend/src. Frontend pages and styles live in frontend/src. Backend review logic shared with Vite has no Node dependencies.
