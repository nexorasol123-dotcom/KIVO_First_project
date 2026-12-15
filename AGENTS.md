# PrintFlow AI development rules

- Current scope: dashboard, Numbering Studio, Label Studio, Ticket Studio, Certificate Studio, Promotion & Discount Studio and Calendar Design Studio with local projects and print-ready exports.
- Keep feature work in separate branches; open pull requests into main. Do not force push main.
- Keep dashboard UI in apps/desktop/src and persistence in apps/desktop/electron.
- Never commit credentials, customer records, local databases, build output or node_modules.
- Renderer must have context isolation and no Node integration. Expose only validated, narrow IPC methods.
- Production dashboard metrics come from SQLite records. Demo records must be explicitly identified and opt-in.
- Do not send production print jobs from dashboard code or tests.
- Before a pull request run npm run check, npm test and npm run build.
- Update docs when changing data contracts. Coordinate shared package edits with teammates.
- Preserve saved certificate drafts when adding document fields. Bundle Sinhala/script font assets and their licenses; preview and PDF export must agree on fonts and paper orientation.
