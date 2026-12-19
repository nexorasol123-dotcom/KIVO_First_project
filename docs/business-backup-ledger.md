# Business desk, cheque register and portable backup

Routes: `#business` (calculator/documents), `#quotations`, `#payments`, `#cheque-register`, `#backup`. New business records use the validated `business:read` / `business:command` IPC methods in Electron. The renderer has no Node integration or arbitrary filesystem access. `electron/business-domain.mjs` shares calculation/validation logic between renderer and main process. Desktop persistence is `business-records.json` in Electron userData, written to a temporary file and renamed before the in-memory state is advanced. Failed validation/write does not advance the live record. Browser preview uses a separate IndexedDB store for its own browser/origin.

## Print costing and documents

The calculator accepts finished quantity, copies per sheet, printed sides, paper/ink cost, wastage, job-level design/finishing/labour totals and target gross margin. Sheets are rounded up after adding wastage. Ink is per printed sheet-side, not per finished copy. Costs are integer LKR cents; target margin is profit divided by selling price. The estimated unit price is rounded up; Use this price in a quotation creates a single job line at the exact estimated selling total. Taxes are not calculated automatically.

Quotation/invoice documents have unique numbered IDs, issue/date terms, customer/contact, 1–100 line items, flat LKR discount, notes and payments. Totals are recomputed, never accepted from supplied total fields. Conversion creates one linked invoice per quotation. Issued/cancelled documents cannot be edited; create another draft. Recording an invoice payment marks it Issued, supports Cash/Card/Bank and advance/balance entries, and rejects overpayment. Quotes cannot receive payments. Documents with recorded payments cannot be cancelled by this version; refund/reconciliation is not implemented. No bank account is debited and no external payment is processed.

Branded A4 PDFs use business name/contact and the same SVG artwork as the on-screen preview, with 10 items per page. Bundled Sinhala font data is embedded during rasterisation; pages are rendered into PDF images to preserve scripts. These PDFs are printable but are not searchable/editable text forms or digitally signed tax invoices. They do not automatically apply tax law or transmit to customers. Document details, calculated amounts, page fit and payment records must be reviewed by the operator. Business records remain separate from the existing dashboard SQLite schema; dashboard metrics are not silently populated with fabricated orders/payments from these documents.

## Cheque register and history

Before final cheque PDF/desktop print-preview preparation, enter the leaf's cheque number, an account label, and an operator name. Test/alignment PDFs do not create register entries. Final output creates a Draft cheque entry and a timestamped preparation event. Record numbers do not print on the leaf; original MICR and preprinted serial remain untouched.

Duplicates are checked within normalised bank + account label + number, ignoring case, repeated whitespace and leading zeros on fully numeric cheque numbers. Re-preparing an existing number requires a reason and identical payee, amount, date and stored crossing choice. Cancelled numbers cannot be reused. An account label is user-entered: changing it or representing the same bank/account under a different alias can defeat identity matching, so keep labels consistent. This is not bank-verified account identification.

The register supports Draft -> Issued / Cancelled and Issued -> Cancelled, with operator/reason events. Mark Issued only after the operator confirms the actual issuance. A preparation event does not prove a printer produced a cheque. Operator names are entered text, not authenticated accounts; this local history is not a tamper-proof audit service. Commands append events and expose no delete-history action. Prepare another copy loads the original details into Cheque Studio; a fresh reviewed preview/alignment and reason are still required. Payee favourites are shared with the register and included in backup.

## Backup & Restore Centre

Workspace JSON backups contain:

- Saved promotion/calendar design projects and embedded images from IndexedDB.
- Certificate designs, certificate autosave/favourites, cheque layouts, brand kit and appearance settings from an explicit localStorage allowlist.
- Business profile, documents/payments, cheque register/events and payee favourites from desktop business storage (or browser-preview business storage).

Built-in templates/fonts ship with the app. Unsaved session edits/scans, printer drivers, AI runtime/models, credentials and the separate existing dashboard SQLite database are not included. Files are plaintext and can contain customer/financial details; store them privately. Maximum portable backup size is 100 MB. Large individual design exports remain available. Future/invalid backup versions, malformed records, duplicate identities and checksum mismatches are rejected before writes. SHA256 detects accidental changes; it does not authenticate the sender or encrypt the file.

Restore first stages a verified source and shows its contents. It requires a downloaded recovery snapshot and explicit review. The destination must still match that recovery snapshot at restore time. Missing design IDs, document numbers and cheque identities are merged; destination conflicts are retained, not overwritten. Certificate and cheque profile collections merge; cheque profile identity includes printer/tray, paper mode and feed rotation. Existing business identity/brand/autosave remain if set. Appearance replacement is optional. The current certificate library has a 30-design limit; a merge exceeding it is rejected, never silently truncated.

Project writes are one IndexedDB transaction. Settings changes are staged/validated; a business-state commit is validated and atomically persisted by its backend. If a later step fails, the implementation attempts to restore pre-restore project/settings snapshots. This is not a single distributed transaction across all storage engines. If rollback itself fails, the UI explicitly instructs use of the recovery file. Reload after a successful restore so all studio caches/preferences refresh. Browser and Electron are separate storage contexts; move data between them using the backup file, not by assuming they share records.

## Validation

`npm run check`, `npm test`, `npm run build`. Additional checks: `node scripts/business-store-smoke.mjs`, `node scripts/smoke-business-backup.mjs` (dev server on 5174, or set `PRINTFLOW_TEST_URL`), and `node scripts/smoke-business-desktop.mjs` after building. Tests use explicitly synthetic customers/cheques and isolated browser/temp desktop data. No physical printer jobs, customer messages or payment transfers are sent. PDF output is rendered and visually inspected separately; browser checks assert actual downloads and a fresh-workspace backup restore, not just button clicks.
