# Influx - Inventory Management and Auto-Replenishment Platform

## Overview
Influx is a web-based inventory management system for small and medium businesses.
It tracks physical inventory, SKU details, pricing, expiry, and material consumption.
It also includes an automated replenishment agent that recommends and places supplier orders using deterministic demand logic plus AI explanations.

## v1 Scope
- Manage SKUs with pricing, supplier mapping, reorder policies, and metadata.
- Receive stock into inventory batches with quantity, unit cost, and expiry.
- Log material consumption through manual entry and CSV upload.
- Block consumption of expired inventory and generate expiry alerts.
- Run automated replenishment with guardrails.
- Generate and send supplier purchase orders by email (PDF + CSV attachments).
- Provide role-based access (`Admin`, `Inventory Manager`, `Viewer`).
- Enforce tenant isolation using Supabase Row Level Security (RLS).

## Product Principles
- Modular codebase with clear domain boundaries.
- Core business logic in separate application/domain files.
- Reusable UI components isolated from feature workflows.
- Strict security-by-default implementation.
- Full auditability for inventory and procurement actions.

## Technical Architecture

### Runtime and Platform
- Frontend + API: Next.js (TypeScript) deployed on Vercel.
- Database + Auth: Supabase Postgres + Supabase Auth.
- Storage: Supabase Storage for generated documents and import files.
- Scheduled tasks: Vercel Cron endpoints backed by idempotent DB jobs.

### Application Layers
- `app/` and `src/presentation/`: UI routes, pages, and presentational composition.
- `src/features/`: Feature workflows (forms, views, orchestration hooks).
- `src/components/`: Reusable UI components, primitives, and shared patterns.
- `src/application/`: Use cases and service orchestration.
- `src/domain/`: Core entities, value objects, domain rules, and policies.
- `src/infrastructure/`: DB repositories, email adapters, file adapters, and external integrations.
- `src/shared/`: Cross-cutting utilities, schema contracts, constants, and error model.

### Domain Modules
- Inventory: SKU, batches, stock movements, adjustments, expiry checks.
- Consumption: manual usage entries, CSV import, validation, idempotent writes.
- Replenishment: reorder computations, policy checks, budget/cap enforcement.
- Procurement: purchase order lifecycle, approval flow, dispatch tracking.
- Alerts: low stock, expiry windows, held recommendations, send failures.
- Identity and Access: role checks, tenant membership, audit trail.

## Modularity and Code Standards

### Separation Rules
- UI components do not contain business logic.
- Route handlers do not implement business rules directly.
- Business rules live in `src/domain/*`.
- Workflow orchestration lives in `src/application/*`.
- Data access and external service calls live in `src/infrastructure/*`.

### Reusability Rules
- Shared controls (tables, forms, badges, dialogs) live under `src/components/`.
- Feature-specific UI stays in `src/features/<feature>/components`.
- Any duplicated logic in two or more places must be extracted to a shared module.

### Commenting Rules
- Every module starts with a file header comment describing intent and boundaries.
- Every exported function/class has JSDoc for purpose, input, output, and failures.
- Every non-trivial block (`if`, `switch`, loops, retries, parsing, policy checks) has an intent comment above it.
- Comments explain "why" and business intent, not obvious syntax.

## Security Baseline
- Supabase RLS on all tenant-scoped tables (default deny).
- Server-side RBAC enforcement for all state-changing operations.
- Runtime schema validation on all API inputs (Zod).
- Idempotency key required for mutation endpoints.
- Rate limiting on auth, imports, replenishment runs, and PO send endpoints.
- Deterministic ordering logic with guardrails:
  - Budget caps
  - Quantity caps
  - Anomaly hold
- Immutable audit logs for inventory and procurement actions.
- Secrets stored in Vercel/Supabase environment variables only.

## Suggested Project Structure
```text
Influx/
  app/
  docs/
    plan-of-action.md
    v1-prd.md
  output/
    pdf/
  scripts/
    generate_docs_pdf.py
  src/
    application/
    components/
    domain/
    features/
    infrastructure/
    presentation/
    shared/
```

## Local Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Local Data Mode
- The current implementation ships with an in-memory repository for fast development.
- Data persists during dev session/hot reload, then resets when server restarts.
- Supabase production schema is provided at `supabase/schema.sql`.

## Quality Checks
```bash
npm run typecheck
npm run lint
npm run build
```

## Environment Variables (planned)
```bash
NEXT_PUBLIC_APP_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
PO_SENDER_EMAIL=
OPENAI_API_KEY=
OPENAI_MODEL=
CRON_SECRET=
PO_SEND_MAX_RETRIES=
USE_IN_MEMORY_DB=
```

## Documentation Artifacts
- Plan of Action source: `docs/plan-of-action.md`
- PRD source: `docs/v1-prd.md`
- Generated plan PDF: `docs/output/pdf/Influx-Plan-of-Action.pdf`
- Generated PRD PDF: `docs/output/pdf/Influx-v1-PRD.pdf`
- Runbook: `docs/operations/runbook.md`
- Launch checklist: `docs/operations/launch-readiness-checklist.md`
- Security verification: `docs/security/security-verification-report.md`

## Status
This repository contains a working v1 implementation (web UI + APIs + scheduled jobs + Supabase schema + tests).
