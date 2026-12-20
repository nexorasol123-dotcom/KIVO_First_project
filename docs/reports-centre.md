# Reports centre

Open `#reports` or Reports in the sidebar. This is a read-only view of the saved Business Desk ledger, Job Workspace and Cheque Register. It does not read demonstration dashboard records or combine the separate SQLite order ledger with business invoices, which could double-count income. No persistence schema or IPC API was added.

## Date and amount rules

- Inclusive from/to dates; initial month and quick presets use Asia/Colombo calendar dates.
- Collections use payment dates on issued invoices, including invoices dated before the selected period. Cash/Card/Bank and the daily chart use exactly the same payment set.
- Issued invoice value uses document dates and excludes drafts, cancellations and quotations.
- Outstanding is the current balance on issued invoices dated in the selected range, including payments outside that range. It is not a historical balance as of the end date. Documents show all statuses and explicitly identify paid-to-date/current-balance columns.
- Issued quotation values are estimates, shown separately from income.
- Jobs use delivery dates and current deadline labels. Cheques use cheque dates and are not treated as received income.
- Expense and profit reports are unavailable without a recorded expense ledger; no estimates are presented as actual profit.
- Calculations use integer cents; CSV money values are in LKR.

Each tab exports its filtered records; overview exports summary and daily collections. CSV is UTF-8 with BOM, quoted fields and spreadsheet formula protection on text. Invalid date ranges disable exports and suppress report results. Loading and read errors are visible; errors do not silently display zero-valued reports. Data changes in this window refresh the report via the shared business update event; reopening Reports reloads storage.

Validation: 96 unit tests, TypeScript/ESLint, production build and `node scripts/smoke-reports.mjs` against Vite port 5175. Coverage includes discount arithmetic, date endpoints, old-invoice/new-payment attribution, current balances, draft/cancelled exclusion, safe CSV, saved-record reload, jobs, invalid ranges, empty states and mobile layout. Tests use isolated browser storage; no physical print jobs or customer messages.
