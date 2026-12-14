# Validation record

## Promotion pro tools — 15 December 2026

37 unit tests cover complete template libraries, optional legacy-compatible node fields, alignment/distribution with locks, brand application, campaign size variants and preflight. `test:promotion-pro` verifies all 20 promotion templates, legacy JSON import, alignment, batch keyboard actions, text/photo properties, local brand persistence, independently saved campaign sizes, PDF export and mobile layout. No extra runtime dependency or remote asset was introduced.

After integrating main's Numbering/Label Studio changes, `check`, all **46** unit tests and the production build pass together. Promotion pro/browser integration, existing complete studio export workflows and isolated desktop model/signature regressions also pass. The PR targets main from `feature/promotion-pro-tools`; teammate modules are retained without modification.

## Studio expansion — 14 December 2026

- `npm run check`, `npm test` (31 tests) and production build pass. Calendar tests cover all 4,800 months of a full Gregorian 400-year cycle, century leap rules and invalid imported dates. Template/schema/physical resize and deterministic caption/discount checks pass.
- `npm run test:studios`: ten templates per new studio; shared drag/history/locking/duplicate/delete; actual local U²-Net upload and alpha, original/correction controls; bilingual fallback and percent; local saved projects; PNG/JPG/PDF; 12-page Tamil calendar PDF with exact A4 trim, bleed/crop marks; manual events/year-preserved layout; mobile/dark and print approval gate.
- `npm run test:studios-desktop`: isolated hidden Electron verifies bundled ONNX/WASM inference over file protocol, transparent output, actual Ollama-unavailable fallback, Sinhala calendar and trusted dashboard IPC after hash navigation. The test host has no installed Ollama executable/model, so live LLM generation is not claimed. No hardware print jobs are submitted.
- `npm run test:certificate-expansion`: one optional red seal with editable color/size, exact custom A3 PDF, undo/redo, PNG and recovery on reload. Existing editing/design smoke suites pass after extracting the shared viewport.
- Model/license/font notices are bundled; model SHA-256 matches rembg's published asset. Output artifacts remain ignored and contain generated fixtures only. Large font/runtime build chunk advisories are expected for offline bundling.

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

## Premium templates and Sinhala extension

- TypeScript/ESLint, production build and all 12 unit/integration tests passed. New tests cover Sinhala defaults, Sinhala CSV header aliases, deterministic Sinhala month names and migration of older saved designs.
- Dashboard and existing certificate browser regression checks passed with the expanded 13-template library.
- New browser smoke checks passed for the five premium designs, language filtering, Sinhala content editing, second signatories, multi-line Sinhala text, bundled fonts, saved-design restoration and Sinhala-header recipient CSVs. Portrait single/bulk PDFs had correct A4 dimensions and page counts; the Sinhala editor also passed the 390px viewport overflow check.
- A generated Sinhala PDF was independently rendered with PyMuPDF and inspected for Sinhala glyphs, line wrapping, signatures and paper borders. Intermediate SVGs contain their font data; no external font requests are needed.
- The native Electron smoke test also exported a Sinhala portrait PDF using built file assets, saving only into the isolated temporary test directory. Desktop isolation and SQLite IPC checks continue to pass. No production printer was used.
- Build includes OFL font notices from public/legal. Vite reports a size advisory for the on-demand inline font-data chunk; the dashboard bundle remains separate.

## Font/image sizing, signatures and direct positioning

- TypeScript/ESLint, production build and all 16 unit/integration tests passed. Editing tests cover bounded/finite layout values, physical font-size conversion, page-constrained drag deltas, normalized PNG signature data and white-paper/ink transparency.
- The editing browser check exercised normal character-by-character font-size entry, pointer movement in both axes, keyboard nudges, logo scaling, JPG-to-PNG conversion with transparent paper, two signatures, signature scaling, saved-layout restoration and selected-element reset. It verified an edited PDF export and a 390px layout without browser errors.
- Sinhala/premium certificate, existing certificate and dashboard browser regression suites passed. The native hidden Electron smoke check also continued to export a valid Sinhala portrait PDF with renderer isolation and local SQLite access intact.
- An edited certificate PDF was independently rendered with PyMuPDF and visually inspected. Font changes, moved text, resized logo and both signature images appeared in exported artwork; selection UI was absent from the PDF. Manual positions/sizes remain operator-controlled, including potential content overlaps.

## Decorative parts, five more Sinhala templates and font correction

- TypeScript/ESLint, production build and all 21 unit/integration tests passed. Additional tests verify decorative rotation/visibility values, edge-bleed bounds, 18 templates/six Sinhala-first designs, the bundled Noto v2.006 version, Abhaya Libre and zero Sinhala tracking with preserved joiners.
- The new design browser suite passed for five new Sinhala designs, unique editable IDs, Abhaya/Noto selection, conjunct sample input, actual font-specific PDF exports, independent ribbon dragging/scaling/rotation, seal corner-handle resizing and hide/show, edge-bleed movement, saved-layout restore and a 390px viewport.
- Existing editing, Sinhala, certificate and dashboard browser regression suites passed. The native hidden Electron test also exported a valid Sinhala portrait PDF with local bundled fonts and retained renderer isolation/SQLite access.
- Generated Abhaya/Sans Sinhala PDFs and an edited Royal Azure PDF were independently rendered with PyMuPDF and visually inspected. Sinhala marks/conjunct spacing, ribbon transforms and removed seal matched the preview. No production printer or external keyboard service was invoked.
- Updated font license notices are included in built output. The larger on-demand font-data chunk remains separate from the dashboard and is documented as a Vite size advisory.

## Signature phone-photo extraction

- TypeScript/ESLint, build and all 24 unit/integration tests passed. New pixel tests cover blue/black handwriting on uneven gray/warm gradients, distant speck exclusion, automatic cropping, white ink in already-transparent PNGs, blank-paper rejection and the opt-out background path.
- A browser smoke check used the privately supplied paper photograph through the actual upload UI. It produced a 462 × 291 PNG with approximately 89% fully transparent pixels; over 98% of the visible opaque-ink pixels retained a blue-ink color. The transparent crop was downloaded through the app and visually inspected against the source. The original photo and its signature output are excluded from Git.
- The same check verified certificate PDF output, already-transparent PNG preservation, opaque shadowed PNG extraction and mobile layout. Existing editing and certificate browser regressions passed.
- A native hidden Electron check also loaded the private photo, normalized it to a transparent PNG and exported a valid Sinhala portrait PDF inside an isolated temporary directory. Renderer isolation and local SQLite access remained intact. No production printer or external image service was used.
- The generated PNG and certificate PDF remain in the ignored artifacts directory for local review. The processing code stores source ink pixels and does not synthesize new handwriting.
