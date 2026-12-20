# Dependency notes

Job Workspace adds qrcode 1.5.4 (MIT, https://github.com/soldair/node-qrcode) and jsqr 1.4.0 (Apache-2.0, https://github.com/cozmo/jsQR). QR rendering and image decoding run locally. Unmodified upstream licence files are bundled in public/legal. @types/qrcode is development-only. Preserve installed dependencies' notices when packaging.

The studio expansion adds **onnxruntime-web 1.24.3 (MIT)** and bundles unchanged **U²-Net small weights (Apache-2.0)** from rembg's distribution. Runtime WASM/MJS and MIT/third-party notices ship in public/runtime; the model, Apache license and origin/hash notice ship in public/models. Source/license references: https://github.com/microsoft/onnxruntime/tree/v1.24.3 , https://github.com/xuebinqin/U-2-Net and https://github.com/danielgatis/rembg . The model hash is pinned in docs/design-studios.md. Runtime files must be updated together with the npm version if upgrading.

Noto Sans Tamil variable font is unmodified from https://github.com/google/fonts/tree/main/ofl/notosanstamil (SIL OFL 1.1). Its copyright/license accompanies the source font and ships in public/legal. No mandatory Ollama model is distributed; operators choose/install a locally licensed model themselves. All template artwork is original SVG code. AGPL background-removal packages and restricted commercial-use model weights are not dependencies.

The lockfile pins exact installed versions. React, Vite, Tailwind, Zustand, sql.js, Electron, TypeScript, ESLint and Vitest publish MIT licenses; Lucide React publishes ISC; Drizzle and Playwright publish Apache-2.0. sql.js bundles SQLite (public domain). No mandatory commercial API or remote runtime asset is included. Preserve dependency notices when distributing an installer; review Electron/Chromium bundled third-party notices during packaging. This dashboard delivery does not package an installer.

References: https://www.electronjs.org/docs/latest/tutorial/security and https://tailwindcss.com/docs/installation/using-vite .

Certificate Studio adds pdf-lib 1.17.1 (MIT), dynamically loaded only when exporting a PDF. All certificate artwork is generated locally from original SVG designs. API reference: https://pdf-lib.js.org/docs/api/classes/pdfdocument .

Premium/Sinhala templates bundle unmodified Google Fonts Noto Sans Sinhala v2.006 (variable face at its default regular weight/width), Abhaya Libre Regular and Great Vibes Regular (SIL Open Font License 1.1). Sources: https://github.com/google/fonts/tree/main/ofl/notosanssinhala , https://github.com/google/fonts/tree/main/ofl/abhayalibre and https://github.com/google/fonts/tree/main/ofl/greatvibes . Original license/copyright notices are retained beside the font files in src/assets/fonts and copied to public/legal, which Vite includes in built output. No remote font API or recurring fee is required. Font version metadata is checked in automated tests. Context for older Sinhala spacing defects: https://github.com/notofonts/sinhala/issues/1 .

Keyboard guidance: https://facts.helakuru.lk/keyboard/online describes Helakuru Phonetic/Wijesekara input and Unicode font selection. This application accepts Unicode output using its own bundled fonts; it does not bundle Helakuru software or a legacy font converter.
