# Certificate Studio

Build under Kivo Technologies. Add a template library with original SVG certificate designs, category/search/favorite filters, a responsive personalization workspace, local saved drafts, validated CSV recipient import and actual A4 PDF export. Reuse a single certificate renderer for thumbnails, live previews and exported pages.

The renderer produces A4 landscape certificates. Export rasterizes the SVG at 300 DPI, then embeds it on an accurately sized PDF page with pdf-lib (MIT). PDF text is rasterized, not editable/searchable vector text. Native printing is not exposed; operators review the exported PDF before production printing. Fonts use the local system; language rendering depends on installed fonts.

Drafts and favorites are device-local browser storage, separate from the business database. Persist only validated application fields; handle storage errors visibly. PNG/JPEG logo uploads are limited to 2 MB and 20 megapixels. CSV supports name and optional course headers, quoted fields and up to 100 recipients. Do not claim Excel import, arbitrary drag-and-drop editing, signature import or database-synced templates in this release. A future shared Fabric editor can consume this document model without changing the dashboard contract.

Validate navigation, editing, persistence, search/favorites, bulk parsing, export page count/physical size, desktop isolation and dashboard regressions before handoff.
