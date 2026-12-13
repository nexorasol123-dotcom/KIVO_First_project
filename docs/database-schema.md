# Dashboard schema v1

SQLite migration version is tracked with PRAGMA user_version. Schema is created transactionally on startup.

- orders: id primary key, customer_name, service, quantity (positive), total_lkr (nonnegative), status (checked enum), created_at ISO UTC.
- payments: id primary key, order_id foreign key, amount_lkr (nonnegative), paid_at ISO UTC. Revenue means recorded payments, not order totals.
- print_jobs: id primary key, order_id foreign key, status (queued/printing/submitted/completed/failed).
- inquiries: id primary key, customer_name, message, created_at ISO UTC.

Indexes cover order dates and payment dates. All order states are shared TypeScript values. Counts use local calendar boundaries; charts show the last seven local days. Monthly revenue uses the current local month. SQLite is main-process-owned; no renderer SQL endpoint exists. Drizzle definitions are the future integration point for teammates. Later phases own full normalized customer/template/approval schemas and migrations; do not assume this dashboard foundation implements them.
