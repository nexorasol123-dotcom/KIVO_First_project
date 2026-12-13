# Validation record

## Dashboard foundation

Validated on Windows with Node.js 22.18.0 on 13 December 2026.

- TypeScript and ESLint: passed.
- Vitest: four tests passed, covering empty metrics, calendar/payment calculations, real SQLite persistence, renderer data mapping and database constraints.
- Vite production build: passed.
- Browser smoke check: passed for empty/demo states, order dialog, date/status filtering, theme, search, CSV download, sidebar and a 390px viewport. A locally cached Chromium executable was supplied via PRINTFLOW_BROWSER. No browser page errors occurred. A mobile table overflow found during validation was fixed.
- Electron 45.3.0 smoke check: passed for startup, real SQLite reads through IPC, empty records, sandbox/context isolation and disabled renderer Node access. Test ran with a hidden window and a temporary database.
- npm audit: zero reported vulnerabilities after updating test tooling.

Printer hardware, Ollama, authentication, order creation, other studios and installer distribution were outside this dashboard-only delivery and were not tested or claimed as implemented. Browser sample records are never written into the production desktop database.

## Certificate Studio extension

Validated on the same Windows/Node environment on 13 December 2026:

- TypeScript, ESLint and production build passed. Eight unit/integration tests now cover the dashboard plus certificate data validation and CSV parsing (BOM, quotes, escaped quotes, missing fields, duplicate recipients, column counts and batch limits).
- Dashboard browser regression checks passed.
- Certificate browser smoke checks passed for all eight original templates, search, occasion/favorite filters, required export fields, logo uploads, accent editing, saved-design persistence after reload, CSV recipient preview and single/bulk PDF exports.
- Exported PDFs were opened with pdf-lib to confirm one/two pages and 841.8898 × 595.2756 point A4 landscape dimensions. A generated PDF was independently rendered with PyMuPDF and visually inspected; the logo, certificate details and borders matched the live preview. Artwork resolution is 3508 × 2480 pixels.
- Responsive library/editor checks passed at a 390px viewport, including dark mode. No browser page/console errors remained. Screenshots and sample PDFs are in the ignored artifacts directory.
- Electron smoke check passed for lazy certificate navigation, template loading, continued SQLite IPC access after hash navigation and renderer isolation. Hidden-window screenshots are omitted because Windows capture support varies; visible layouts are covered by headless browser screenshots.
- npm audit reported zero vulnerabilities after the pdf-lib addition.

Drafts are local browser storage, PDFs use rasterized text, and advanced Fabric editing, Excel import, signature-image import, native printing and cross-device draft synchronization remain outside this feature.
