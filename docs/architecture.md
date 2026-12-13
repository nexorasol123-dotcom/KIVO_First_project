# Dashboard foundation

React + TypeScript + Vite render the dashboard inside Electron. Tailwind supplies styling utilities; local UI primitives live in src/components. Zustand persists only display preferences. Lucide supplies icons. No external font or runtime network dependency is needed.

Electron main owns a SQLite database via sql.js and Drizzle. The database file resides in the OS application data directory, never the repository. Writes use a temporary file and atomic rename. The preload exposes only dashboard.read; renderer cannot execute SQL or access arbitrary files. Main validates IPC origin, blocks navigation and denies permissions.

Dashboard service computes metrics from persisted orders, payments, jobs and inquiries. Empty databases show honest zero states. Browser preview uses an explicitly labelled opt-in fixture, never production sample data. Printer and AI connections report unconfigured, because their integrations are outside this scope.

Certificate Studio lives in src/features/certificates. One SVG renderer powers original template thumbnails, live previews and 300 DPI PDF artwork. A dynamic pdf-lib import handles PDF creation. Drafts and favorites use validated, device-local browser storage; dashboard business records remain separate in SQLite. Hash navigation preserves editor state when switching to the dashboard, and the IPC origin check accepts same-document hashes without allowing a different file or query string. Branding belongs to Kivo Technologies.

The premium/Sinhala extension adds template-specific orientation and document language/wording fields. A shared decoration component supplies original premium frames. Measured text layout uses bundled local fonts, while export embeds those fonts in its intermediate SVG. Old drafts receive defaults for the new fields without overwriting entered content. No business-database migration is required.

Direct editing uses stable element IDs and validated document layout overrides. InteractivePreview translates pointer coordinates into SVG design units and keeps editor selection overlays outside exported SVGs. applyLayout applies the same positions/font sizes/image scales in preview and PDF. Signature image normalization runs on local browser canvas; JPEG uploads become PNG and may remove light paper backgrounds. Existing PNG alpha is retained. This feature adds no runtime dependency or backend endpoint.

Decorative components now apply the same layout engine internally, exposing independently editable panels/ribbons/seals/frames/ornaments/lines. Rotation and visibility are stored alongside finite position/scale values. Preview discovers present element IDs from rendered SVGs, so selectors do not offer absent design parts. Sinhala rendering uses updated local font assets, full matching measurement/fallback chains, preserved Unicode joiners and per-text zero tracking. Five additional Sinhala-first template definitions bring the library to 18.

Signature photographs now use a pure local pixel-processing module for adaptive paper/shadow removal and connected handwriting selection. Cropping occurs before final image downscaling. The existing PNG fields remain the persistence/export contract, so no database/document migration or new dependency is needed. Transparent PNGs retain alpha; failed extraction leaves the previous signature intact.

Future teammates can add modules under apps and packages without changing the dashboard contract. No Express server, authentication, native printing engine or customer portal is included in this delivery. See certificate-studio.md for the certificate data contract and limits.
