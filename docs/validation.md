# Validation record

Validated on Windows with Node.js 22.18.0 on 13 December 2026.

- TypeScript and ESLint: passed.
- Vitest: four tests passed, covering empty metrics, calendar/payment calculations, real SQLite persistence, renderer data mapping and database constraints.
- Vite production build: passed.
- Browser smoke check: passed for empty/demo states, order dialog, date/status filtering, theme, search, CSV download, sidebar and a 390px viewport. A locally cached Chromium executable was supplied via PRINTFLOW_BROWSER. No browser page errors occurred. A mobile table overflow found during validation was fixed.
- Electron 45.3.0 smoke check: passed for startup, real SQLite reads through IPC, empty records, sandbox/context isolation and disabled renderer Node access. Test ran with a hidden window and a temporary database.
- npm audit: zero reported vulnerabilities after updating test tooling.

Printer hardware, Ollama, authentication, order creation, other studios and installer distribution were outside this dashboard-only delivery and were not tested or claimed as implemented. Browser sample records are never written into the production desktop database.
