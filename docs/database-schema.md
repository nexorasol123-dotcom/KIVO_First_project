# Dashboard, POS and workspace schema v3

SQLite migration version is tracked with PRAGMA user_version. Schema is created transactionally on startup.

- orders: id primary key, customer_name, service, quantity (positive), total_lkr (nonnegative), status (checked enum), created_at ISO UTC.
- payments: id primary key, order_id foreign key, amount_lkr (nonnegative), paid_at ISO UTC. Revenue means recorded payments, not order totals.
- print_jobs: id primary key, order_id foreign key, status (queued/printing/submitted/completed/failed).
- inquiries: id primary key, customer_name, message, created_at ISO UTC.

Indexes cover order dates and payment dates. All order states are shared TypeScript values. Counts use local calendar boundaries; charts show the last seven local days. Monthly revenue uses the current local month. SQLite is main-process-owned; no renderer SQL endpoint exists. Drizzle definitions are the future integration point for teammates. Later phases own full normalized customer/template/approval schemas and migrations; do not assume this dashboard foundation implements them.

## Point of sale

Version 2 adds POS tables while preserving all version 1 records.

- `pos_products` stores unique case-insensitive SKUs, category, selling price, cost, inventory tracking, on-hand quantity, reorder threshold and active state. Services do not adjust stock.
- `pos_sales` stores completed transactions, sequential receipt numbers, unique checkout IDs, customer names, date, totals, payment method, tendered amount and change. A matching retry returns the original receipt.
- `pos_sale_lines` snapshots the product name, SKU, quantity, selling price and cost at checkout, so later catalog edits preserve historical receipts and margins.
- `pos_stock_movements` records opening quantities, manual adjustments and inventory deductions associated with sales.

POS monetary amounts use integer LKR cents. The main process validates product prices and availability, computes sale totals and records the sale, inventory movement, completed dashboard order and dashboard payment in one transaction. Dashboard payment amounts remain LKR. Writes persist the SQLite image using a temporary file and replacement. Card and bank transfer are recorded external payments. POS provides narrow, trusted IPC endpoints for reading, saving products, adjusting stock and completing checkout.

The desktop application uses a single-instance lock to prevent independent processes from overwriting the local database.

To use the register, launch the desktop application with `npm run desktop` and open **Point of Sale**. Add catalog items in Register or Inventory, enable stock tracking for physical goods, and use the SKU field for keyboard-wedge barcode scanners. Enter quantities, payment and any discount in Register, then complete the sale. The receipt supports an 80 mm PDF download and an operator-approved print preview. Sales and Reports provide date filters and CSV exports.

## Orders, customers and production queue

Version 3 adds `customers` (contact profiles), `order_details` (optional customer reference, due date, priority and job instructions), and `job_details` (operator notes and last status update). Existing orders, POS sales, payments and print jobs remain in the original tables. Orders created in the workspace begin as drafts, can be submitted for approval, and create a queued job after explicit operator approval. Production transitions are stored in SQLite and update the related order status. Recorded payments are limited to the outstanding order balance. POS transactions remain viewable through the order register and retain their original receipt records.

The workspace state is exposed through narrow validated IPC methods for reading, saving customers and orders, recording payments and transitioning order or job status. The Print Queue records operator-managed production activity. Physical printing is performed through the operator's print workflow.

## ID Card Studio

Editable ID card projects are stored in the renderer's dedicated IndexedDB database `printflow-id-cards`. A project contains template, orientation, colors, organization, logo, cardholder records, photos and print options. Exports render the same card artwork as the live preview at 300 DPI. Individual PDFs use 85.6 × 54 mm or 54 × 85.6 mm pages. A4 sheet PDFs use centered grids, optional cut marks and horizontally mirrored back-page cells for long-edge duplex printing.
