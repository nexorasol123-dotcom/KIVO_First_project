# Dependency notes

The lockfile pins exact installed versions. React, Vite, Tailwind, Zustand, sql.js, Electron, TypeScript, ESLint and Vitest publish MIT licenses; Lucide React publishes ISC; Drizzle and Playwright publish Apache-2.0. sql.js bundles SQLite (public domain). No mandatory commercial API or remote runtime asset is included. Preserve dependency notices when distributing an installer; review Electron/Chromium bundled third-party notices during packaging. This dashboard delivery does not package an installer.

References: https://www.electronjs.org/docs/latest/tutorial/security and https://tailwindcss.com/docs/installation/using-vite .

Certificate Studio adds pdf-lib 1.17.1 (MIT), dynamically loaded only when exporting a PDF. All certificate artwork is generated locally from original SVG designs. API reference: https://pdf-lib.js.org/docs/api/classes/pdfdocument .

Premium/Sinhala templates bundle unmodified Noto Sans Sinhala Regular and Great Vibes Regular (SIL Open Font License 1.1). Sources: https://github.com/notofonts/noto-fonts/tree/main/hinted/ttf/NotoSansSinhala and https://github.com/google/fonts/tree/main/ofl/greatvibes . Original license/copyright notices are retained beside the font files in src/assets/fonts and copied to public/legal, which Vite includes in built output. No remote font API or recurring fee is required.
