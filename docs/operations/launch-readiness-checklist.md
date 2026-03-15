# Influx v1 Launch Readiness Checklist

## Engineering Quality
- [x] Type-check passes (`npm run typecheck`)
- [x] Lint passes (`npm run lint`)
- [x] Production build passes (`npm run build`)
- [x] Unit tests pass (`npm run test`)

## Security
- [x] Input validation on all mutation routes
- [x] Idempotency required for mutation routes
- [x] RBAC guard on protected routes
- [x] Trusted-origin checks for state-changing endpoints
- [x] Security headers via proxy
- [x] Supabase RLS schema and policies defined

## Inventory and Procurement Workflow
- [x] SKU creation and policy configuration
- [x] Inventory receiving and consumption
- [x] Expiry-aware consumption blocking
- [x] Replenishment recommendation generation
- [x] Recommendation approval flow
- [x] Purchase-order generation
- [x] PO PDF/CSV generation
- [x] Supplier email dispatch with retries

## Scheduled Automation
- [x] Daily replenishment cron endpoint
- [x] Urgent low-stock cron endpoint
- [x] PO retry cron endpoint
- [x] Vercel cron schedule file present

## Operations
- [x] Runbook documented
- [x] Incident playbooks documented
- [x] Backup/restore drill procedure documented

## Manual Smoke Test Before Go-Live
1. Create SKU and supplier mapping.
2. Receive stock with expiry date.
3. Consume stock manually and via CSV.
4. Run replenishment and review recommendation explanation.
5. Approve held recommendation.
6. Send purchase order and confirm supplier dispatch path.
