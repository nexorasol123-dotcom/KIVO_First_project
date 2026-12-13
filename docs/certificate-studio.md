# Certificate Studio

Build under Kivo Technologies. Add a template library with original SVG certificate designs, category/search/favorite filters, a responsive personalization workspace, local saved drafts, validated CSV recipient import and actual A4 PDF export. Reuse a single certificate renderer for thumbnails, live previews and exported pages.

The renderer produces template-specific A4 landscape or portrait certificates. Export rasterizes the SVG at 3508 × 2480 or 2480 × 3508 pixels (300 DPI), then embeds it on an accurately sized PDF page with pdf-lib (MIT). PDF text is rasterized, not editable/searchable vector text. Native printing is not exposed; operators review the exported PDF before production printing.

The 13-template library includes five premium sample-inspired designs: Onyx Prestige, Royal Azure, Crimson Laureate, Siyapatha and The Chancellor. Artwork is original; book/laurel emblems and award seals are decorative, not official institutional logos or verified signatures. Users can supply their own logo through the existing upload flow.

Document fields now include language, editable heading, presentation line, date caption, footer and an optional second signatory. Sinhala defaults localize all certificate wording and the content editor. Language changes preserve names, institution and course details. Saved v1 drafts merge language/wording defaults with their existing fields, then undergo full validation. Text uses measured line wrapping and grapheme-aware splitting; Sinhala does not receive English tracking/letter spacing. Sinhala month names are deterministic and do not depend on OS locale support.

Noto Sans Sinhala and Great Vibes are bundled locally under SIL OFL 1.1. Preview uses local TTF assets; export embeds font data inside the intermediate SVG before rasterizing it, so standalone SVG image rendering does not depend on an OS font install. Font data loads on demand during export; its roughly 1 MB minified chunk is reported by Vite's size advisory, separate from the dashboard bundle. License notices are also copied to public/legal for inclusion in built output.

Drafts and favorites are device-local browser storage, separate from the business database. Persist only validated application fields; handle storage errors visibly. PNG/JPEG logo uploads are limited to 2 MB and 20 megapixels. CSV supports name and optional course headers (or නම / පාඨමාලාව), quoted fields and up to 100 recipients. Duplicate English/Sinhala aliases are rejected. Excel import, arbitrary object creation/layers and database-synced templates remain future work. A future shared Fabric editor can consume this document model without changing the dashboard contract.

## Direct editing and signature images

CertificateFields adds validated layout overrides keyed by stable element IDs plus signature/signature2 PNG data. Defaults are an empty layout and empty images; legacy drafts receive these defaults through the existing migration path. Layout values contain finite x/y offsets in SVG design units, fontSize (6–180 design units) or image scale (20–300%). Controls convert text sizing to physical PDF points for each A4 viewBox.

applyLayout is shared by preview, thumbnails and PDF rendering. Text and attached underlines use the same translation; logo and signature scaling preserves their centers. Manual body font sizes reflow text without automatic shrinking. SVG coordinates derive from the rendered screen transformation matrix, supporting scaled landscape/portrait previews. Dragging and keyboard nudges constrain the selected item's bounds to the page. Reset operations clear overrides without discarding content/images. Selection boxes are HTML overlays, so they are never included in PDF artwork.

Signature import accepts PNG/JPEG up to 2 MB and 20 megapixels and normalizes them to PNG within a 1200 × 400 bounding box. JPEG white-paper removal is optional and preserves dark/colored ink with softened transparency at light edges. PNG input alpha is retained; the white-paper option only affects JPEG uploads. Normalized PNG data is size-checked before storage. Primary and secondary signature images remain independent movable/scalable elements and render above their corresponding name lines. Nothing submits a production print job.

Validate navigation, editing, persistence, search/favorites, bulk parsing, export page count/physical size, desktop isolation and dashboard regressions before handoff.
