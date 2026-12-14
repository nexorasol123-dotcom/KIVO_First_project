# Design studios

Built by Kivo Technologies. Open Promotion & Discount Studio (`#promotions`) or Calendar Design Studio (`#calendars`) from the sidebar. Promotion ships twenty original editable SVG templates and Calendar ships ten; uploaded photos are the only raster layers. Reference stock images, logos and watermarks are not included.

## Shared editing and persistence

All three studios use `design/DesignViewport.tsx` for pointer/keyboard movement, selection and corner resizing, and `design/export.tsx` for local SVG rasterization. Certificates retain their stable named-element adapter and legacy localStorage records. Promotion/calendar documents use `DesignDocument` version 1: dimensions in 96 design pixels/inch, physical settings in mm, export DPI, pages, editable node arrays, promotion facts/captions, calendar settings and imported events. Native IndexedDB `printflow-designs/projects` stores validated JSON, including image data URLs; no business SQLite schema migration occurs. JSON backup/import allows transfer between devices. Existing certificate storage is never cleared.

The shared new-studio workspace provides undo/redo (40 checkpoints), automatic local saves, a saved/recent gallery, editable text/shapes/images/month blocks, rotation, colors, borders, opacity, shadow/glow, z-order, locks, visibility, duplicate/delete, movement groups, grid snapping, center/safe guides, pages and zoom. Check multiple layers then Group; dragging one moves unlocked group members. Ungroup restores independent movement. Individual properties still edit the selected member. Unicode Sinhala and Tamil use bundled OFL fonts. Helakuru/Wijesekara are input methods; select Unicode output rather than legacy FM/DL encodings.

## Promotions

The library now contains **20** templates: the original ten offer types plus food/dining, beauty/wellness, electronics, fashion, travel/stays, fitness, interiors, kids/gifts, events and Sinhala festive campaigns. Each new layout uses independently editable shapes and text, not a background screenshot.

Promotion pro tools add multi-layer edge/center alignment and equal-gap distribution; single-layer alignment targets canvas bounds. Locked/hidden layers are excluded. Select all, duplicate and delete selection buttons accompany Ctrl+A, Ctrl+D and Delete shortcuts when focus is outside input controls. Text supports left/center/right alignment, line spacing, underline and Latin letter spacing; Sinhala/Tamil tracking remains zero. Photos support contain/cover framing, rounded clipping, horizontal/vertical flips and non-destructive brightness/contrast/saturation in both preview and export.

Brand kits store colors, font, business and contact details locally (`printflow-brand-kit-v1`). Built-in colorways can be customized and applied to all pages; image layers and locked artwork remain intact. Campaign size packs create independent editable projects for square, portrait, story/status and cover sizes. Review and rearrange each resized layout before publishing. Preflight reports empty photos, small text and elements crossing canvas bounds without blocking intentional crops.

These properties are optional additions to version 1 nodes (`imageFit`, `flipX/Y`, `brightness`, `contrast`, `saturation`, `textAlign`, `lineHeight`, `tracking`, `underline`). Older JSON designs retain their previous defaults; no database migration or new dependency is required. Photo treatment is included in design PNG/JPG/PDF exports; standalone cutout downloads retain the original processed PNG pixels.

Templates cover flash, percentage, special, launch, seasonal, BOGO, clearance, limited-time, premium and social campaigns. Their offer wording is starter copy; operators must enter their own terms. Presets include square/cover/portrait/story/status, A3/A4 and custom px/mm/cm/in. Resizing can scale content or retain its coordinates.

Product JPG/PNG/WebP uploads (12 MB, 24 MP input limit) run **U²-Net small** using bundled ONNX Runtime WASM, without network requests or API fees. Images normalize to at most 2400 px on the longest side; model inference uses 320 × 320 and a soft mask restored at image resolution. Transparent PNG results insert into the selected image layer or a new layer. Refine displays the original and cutout and offers erase/restore brushes, plus separate PNG download. Complex transparent/reflective objects, thin edges and similarly colored backgrounds may need manual correction; the small model trades some detail for local speed and size. Inference has no paid fallback.

Enter structured product facts and choose Apply facts & generate captions to populate business/contact/discount layers and create bilingual copy. Percentages are deterministic and reject invalid/increasing prices. The desktop bridge contacts only `127.0.0.1:11434/api/generate`, with bounded facts/model settings and a 45-second timeout. Install/start Ollama and an appropriately licensed local model separately if desired; `qwen2.5:3b` is an editable default name, not a bundled or downloaded model. Browser preview and unavailable local models use an explicitly labeled deterministic bilingual fallback. No mandatory LLM install is required. Generated numeric claims are checked against facts; operators should review wording before publication. Caption text remains editable, copyable and saved with the design.

## Calendars

Ten categories include wall, desk, monthly, yearly, corporate, promotional, photo, personalized, minimal and premium. Monthly layouts start with twelve independently editable pages. Yearly layouts have twelve separate movable month blocks. Each block exposes month, custom heading, heading/date font sizes, color and cell spacing.

Years 1600–9999 follow Gregorian UTC date calculations, including century leap rules. Sunday/Monday starts and English/Sinhala/Tamil labels are deterministic. Changing year updates dates and year labels while preserving page/layer positions.

No public/Poya holiday dates are guessed or silently bundled. Import a verified list from the operator's official source as CSV with `date,name,type` header, or JSON objects with those keys. Dates must be real `YYYY-MM-DD` dates; type is `public`, `poya`, `event`, `birthday` or `reminder`. CSV names containing commas must be quoted. Manual verified-event entry and removal are available. Imports replace the current event list, while manual entries append. Events match full dates, so changing year does not incorrectly carry a holiday into another year. Poya entries display a small marker and holiday color.

## Export and production printing

PNG/JPG export the selected page; PDF exports the selected page or all pages sequentially. Image resolution uses export DPI (72–600); a 40 MP per-page limit prevents excessive canvas allocation. A3/A4/A5/A6 presets retain exact mm dimensions; PDFs include explicit trim/bleed boxes and optional crop marks. Bleed extends edge artwork outside trim; keep important content inside the visible safe/binding guide and review edge crops. PDFs embed raster artwork at the selected DPI; exported text is not searchable/editable, while saved JSON remains editable.

Operator approval gates desktop print preview. The approved PDF opens in Electron's PDF viewer; its Print control opens the system printer dialog. Choose the intended device, actual-size/100%, pages and copies there. Nothing prints silently. Browser mode exports PDF for manual printing. Tests generate PDFs and exercise the approval gate; they never submit hardware jobs.

Certificates additionally offer an optional red/gold seal with custom color, existing position/size/rotation/hide controls, refreshed geometric ornaments, custom paper dimensions, PNG/JPG/PDF, undo/redo, recovery autosave and approved desktop PDF preview. The original editable layout fits proportionally on custom sheets. Explicit saved designs retain their existing format.

## Validation and distribution

Run `npm run check`, `npm test`, `npm run build`, `npm run test:studios` and `npm run test:studios-desktop`. Existing certificate/dashboard smoke suites remain available. Studio browser checks cover real model upload, alpha, correction tools, captions, editor actions, JSON, exact 12-page A4 PDF trim/bleed, event imports, languages, mobile and dark mode. Desktop checks use isolated temporary userData and validate file-protocol model/runtime loading and local-model fallback. Tests never need customer assets.

Bundled model: rembg's unchanged U²-Net small `u2netp.onnx`, SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`, Apache-2.0. Runtime: ONNX Runtime Web 1.24.3, MIT; fixed WASM/MJS files live in public/runtime, matching the lockfile. Preserve model/runtime/font license notices when packaging. Heavy model/font/runtime chunks are local, lazily used and intentionally exceed Vite's generic chunk-size advisory.
