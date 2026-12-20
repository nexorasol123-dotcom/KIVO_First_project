# Settings centre

Open Settings from the sidebar or `#settings`.

Studio name, address, contact number, email and default operator use the existing validated `profile` business command and shared business storage. This means billing documents and job defaults use the same profile as the Business Desk. Saving requires the profile to have loaded; read errors cannot overwrite saved data with an empty form. Studio fields are saved explicitly. Input changes show an unsaved indicator, and browser window close/reload uses the native unsaved-change prompt.

Appearance changes apply immediately using the existing persisted `printflow-preferences` store: six palettes, light/dark, readable text, animations and compact sidebar. These are device preferences, not new document fields. Artwork is unaffected. Backup and printer cards link to the existing backup centre and cheque calibration workspace. Currency and deadline timezone are read-only descriptions of current behaviour, not configurable controls.

No schema migration or new IPC method is introduced. The profile follows existing business backups; appearance preferences remain device-local. There is no cloud sync, printer auto-detection or language translation setting in this page.

Validation: TypeScript/ESLint, 92 unit tests, production build, and `node scripts/smoke-settings.mjs` against Vite at localhost:5175. Browser smoke checks shared profile persistence after reload, theme/motion persistence, backup navigation and 390px layout. Screenshots are written to ignored artifacts. No physical printing or production data is used.
