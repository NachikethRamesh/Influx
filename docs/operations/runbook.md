# Influx v1 Operations Runbook

## Runtime Modes
- Local development: `USE_IN_MEMORY_DB=true`
- Production: `USE_IN_MEMORY_DB=false` with Supabase + SMTP configured

## Required Environment Variables
- `NEXT_PUBLIC_APP_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `PO_SENDER_EMAIL`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `CRON_SECRET`
- `PO_SEND_MAX_RETRIES`

## Deployment Checklist
1. Apply Supabase schema from `supabase/schema.sql`.
2. Add Vercel environment variables for all required keys.
3. Deploy app to Vercel.
4. Configure cron schedules from `vercel.json`.
5. Verify `/api/auth/me` returns expected role/tenant context.

## Health Checks
- App availability:
  - `GET /`
  - `GET /products`
- API checks:
  - `GET /api/dashboard/summary`
  - `GET /api/replenishment/recommendations`
  - `GET /api/alerts`

## Scheduled Jobs
- Daily replenishment:
  - `POST /api/cron/replenishment/daily`
- Urgent low-stock run:
  - `POST /api/cron/replenishment/urgent`
- Retry purchase-order send:
  - `POST /api/cron/purchase-orders/retry-send`

All cron endpoints require `Authorization: Bearer <CRON_SECRET>`.

## Incident Playbooks

### PO Dispatch Failures
1. Check alerts page for `PO_SEND_FAILURE`.
2. Validate SMTP credentials and provider status.
3. Trigger retry endpoint:
   - `POST /api/cron/purchase-orders/retry-send`
4. Confirm order status transitions to `SENT`.

### Replenishment Not Creating Orders
1. Confirm products and consumption history exist.
2. Run:
   - `POST /api/replenishment/run` with idempotency header.
3. Inspect recommendation queue for `HELD` items requiring approval.

### Tenant Access Issues
1. Verify user has `tenant_memberships` row.
2. Check role value is one of: `Admin`, `Inventory Manager`, `Viewer`.
3. Confirm RLS policies are applied and enabled.

## Backup and Restore Drill
1. Take Supabase backup/snapshot.
2. Restore into staging.
3. Validate:
   - product count
   - inventory batch count
   - purchase order count
   - audit log count
4. Confirm app can read restored dataset.
