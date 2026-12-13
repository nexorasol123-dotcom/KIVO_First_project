# Dashboard foundation

React + TypeScript + Vite render the dashboard inside Electron. Tailwind supplies styling utilities; local UI primitives live in src/components. Zustand persists only display preferences. Lucide supplies icons. No external font or runtime network dependency is needed.

Electron main owns a SQLite database via sql.js and Drizzle. The database file resides in the OS application data directory, never the repository. Writes use a temporary file and atomic rename. The preload exposes only dashboard.read; renderer cannot execute SQL or access arbitrary files. Main validates IPC origin, blocks navigation and denies permissions.

Dashboard service computes metrics from persisted orders, payments, jobs and inquiries. Empty databases show honest zero states. Browser preview uses an explicitly labelled opt-in fixture, never production sample data. Printer and AI connections report unconfigured, because their integrations are outside this scope.

Future teammates can add modules under apps and packages without changing the dashboard contract. No Express server, authentication, printing engine or customer portal is included in this dashboard-only delivery.
