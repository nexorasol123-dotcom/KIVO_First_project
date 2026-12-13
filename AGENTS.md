# PrintFlow AI development rules

- Scope of this delivery: dashboard and desktop foundation only.
- Keep feature work in separate branches; open pull requests into main. Do not force push main.
- Keep dashboard UI in apps/desktop/src and persistence in apps/desktop/electron.
- Never commit credentials, customer records, local databases, build output or node_modules.
- Renderer must have context isolation and no Node integration. Expose only validated, narrow IPC methods.
- Production dashboard metrics come from SQLite records. Demo records must be explicitly identified and opt-in.
- Do not send production print jobs from dashboard code or tests.
- Before a pull request run npm run check, npm test and npm run build.
- Update docs when changing data contracts. Coordinate shared package edits with teammates.
