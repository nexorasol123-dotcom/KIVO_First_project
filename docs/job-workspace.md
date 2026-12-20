# Job Workspace: QR envelopes, artwork approval, deadlines and repeat quotations

Routes: `#jobs`, `#jobs/<job-id>`. Open from the sidebar, Dashboard Delivery Radar, or Create job from this document in the quotation/invoice preview. Jobs are optional `BusinessState.jobs` records persisted by the existing atomic desktop business store; browser-preview jobs live in that browser/origin's IndexedDB. Old business files/backups without jobs remain compatible.

## Specifications and repeat orders

A job has a unique internal UUID and local human number, title/customer/contact, delivery date, paper/finished-size/finishing/notes, line-item pricing and discount snapshot, stage, history and artwork versions. Creating from a document snapshots its current specs/prices; subsequent document edits do not change the saved job. Save validates quantity, exact LKR cents, dates, limits and operator name through main-process domain commands. No actual payment or print operation is implied.

Repeat order creates a new Quotation Draft with a fresh number, customer/contact, complete `jobSpecs` and historical line prices/discount, and a sourceJob reference. No payments, approval or job stage are copied. Review current costs, quantities and validity before issuing. Business Desk opens the new quotation automatically; Create job from this document uses its retained paper/size/finishing/notes. New jobs, deliveries and approval happen explicitly.

## Artwork version lock

Attach an exported PDF/PNG/JPEG/WebP (up to 3 MB), or capture an existing saved Promotion/Calendar design as a PDF at 150 DPI. For certificate/other tools, export then attach the file. Each version stores a distinct ID, monotonically numbered version, entered label, filename, MIME, timestamp and immutable data-URL copy in the job. Editing the source project does not change a captured version. The API exposes append-version commands, not version-overwrite commands. All versions count toward the existing 12 MB total business-state limit; oversized attachments/workspaces fail with a message instead of dropping earlier history.

Select and inspect the exact version, enter the customer/approver name and optional reference, and explicitly confirm review. Images preview inline; PDFs must be downloaded and reviewed in a PDF viewer. Approval records that version ID and approver/recording-operator names. Production-stage changes and Download locked artwork require that exact approved version. Files cannot be silently replaced after locking. To change artwork/specs, revoke approval with a reason; this resets the job to Designing and requires reapproval. Delivered/cancelled jobs cannot be unlocked. Earlier version bytes and timeline entries remain.

Approval is an operator-entered record of customer approval, not a customer e-signature or an authenticated identity claim. Local backups/files are not tamper-proof audit storage. “Artwork prepared” records a download preparation event; it does not prove physical printing. No OS printer is invoked by job stage changes, scanning or downloading artwork.

Stages: Designing → Awaiting approval → Printing → Ready → Delivered. Cancellation needs a reason. Printing/Ready/Delivered require an approved version; closed jobs are excluded from active deadline alerts. An approved job must be explicitly unlocked before returning to design.

## Envelope QR and opening jobs

Download a 360-pixel QR PNG or a 100 × 60 mm PDF label. The encoded payload is `PRINTFLOW:JOB:<UUID>`; the label contains the job number and due date, not customer financial information. Use the Scan/Open field with a keyboard-emulating USB/Bluetooth QR scanner, paste the code, enter the local JOB number, or upload a clear QR photo. Uploaded QR images decode locally with jsQR; no remote QR service is called. Malformed/arbitrary URLs are rejected rather than navigated to.

The app opens only a matching job in the current workspace. Another computer needs the same workspace backup restored first. This local QR is not a public customer tracking URL; scanning it with a phone alone does not expose this PC's records. Live webcam scanning is supported: Webcam scan > Start camera. Frames are decoded locally and never uploaded or recorded. Stop, close, success, hidden tab and unmount release the stream. Browser use requires HTTPS or localhost. Cross-device hosting and network sync are not included. Physical scanners/print stock have not been tested; exported real QR PNGs are decoded in browser tests.

## Deadline alerts and dashboard

Delivery dates and “today” use Asia/Colombo explicitly, matching the Sri Lanka studio workflow. Refresh at least once per minute while the view is mounted. Both Job Workspace and Dashboard Delivery Radar show due-today/overdue counts and links, based on saved jobs; Delivered and Cancelled are closed. These are in-app indicators, not OS push notifications or automatic customer messages. No sample jobs are injected into customer data. Existing dashboard SQLite metrics remain separate; Delivery Radar reads actual business-store jobs.

## Backup and dependencies

Workspace Backup includes jobs, their embedded artwork versions, approvals, events and repeat-document specs. Existing destination job IDs or local JOB numbers win during merge; imported conflicts are skipped. Exact artwork bytes are retained for imported jobs. PDF/PNG downloads themselves remain outside backup unless explicitly attached as job versions.

QR generation: qrcode 1.5.4 (MIT). Image decoding: jsqr 1.4.0 (Apache-2.0). Notices are copied to `public/legal` and ship with Vite output. `@types/qrcode` is a development-only typing package. The existing pdf-lib is used for the envelope-label PDF. No paid API, remote font or automatic print job was added. Desktop camera permission is explicitly armed and restricted to video in the local main-frame Job Workspace; audio and other routes are denied.

## Verification

Domain tests cover source snapshot isolation, approval/version locks, stage guards, explicit unlock/reapproval, closed-job rejection, repeat quotation identity/specs/payments, deadline boundaries, old-file compatibility, job backup merges, invalid file/command rejection and real QR encode/decode interoperability. `node scripts/smoke-jobs.mjs` uses isolated synthetic data to exercise the visible workflow, generated QR photo scanning, approved-file byte identity, label PDF dimensions, job-specific routing/reload, due alerts, new repeat quotation and restored-job approvals. Set `PRINTFLOW_TEST_URL` if the development server differs from port 5175. Tests never submit a physical print job.

Recorded completion checks: TypeScript/ESLint passed; 89 unit tests passed with two workers; the full Job Workspace browser workflow passed including a 390-pixel mobile overflow assertion. The built Electron app accepted job/artwork/approval commands through its existing isolated bridge and retained the locked approval after reload. The 100 × 60 mm QR PDF was rendered and visually inspected. Production Vite build completed; the pre-existing large font-bundle warning remains. Tests used no customer records or physical printer jobs.

## Simplified job cards and webcam checks

Optional paper, size, finishing, pricing, quantity, contact and notes are collapsed beneath the essential job fields. Source quotations and existing print specs are preserved. Typed lookup accepts `1`, `00001`, `job 1` and `JOB-00001`.

Validation: 92 unit tests, TypeScript/ESLint, production build, full job browser workflow, synthetic webcam QR decoding and track cleanup, short-number lookup and mobile layout. Electron native fake-camera permission and video-only track cleanup passed. Real webcam hardware remains untested. Camera smoke scripts: `scripts/smoke-job-camera.mjs` (Vite port 5175) and `scripts/smoke-job-camera-desktop.mjs` (built Electron).
