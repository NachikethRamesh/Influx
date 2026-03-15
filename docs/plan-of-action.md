# Influx Plan of Action (Event-Driven Delivery)

## Document Intent
This document defines the event sequence required to deliver Influx v1.
It is event-based, not date-based.
Each event has clear entry criteria, required activities, deliverables, and exit criteria.

## Delivery Governance Rules
- No event can be closed without documented exit criteria evidence.
- Security and modularity checks are mandatory in every event.
- Core logic, reusable components, and integration adapters must remain separated.
- Every non-trivial implementation block must be commented as per coding policy.

## Event 1 - Foundation and Engineering Guardrails

### Objective
Establish baseline engineering standards, repository structure, and quality gates.

### Entry Criteria
- Product direction and v1 architecture approved.
- Tech stack confirmed (Next.js, Supabase, Vercel).

### Required Activities
- Scaffold repository structure for modular monolith boundaries.
- Configure linting, formatting, type checking, and test runner.
- Add code standards:
  - module boundary conventions
  - comment/JSDoc conventions
  - error model conventions
- Configure CI checks for lint, typecheck, unit tests, and secret scanning.

### Deliverables
- Working scaffold with modular folder layout.
- CI pipeline with blocking checks.
- Engineering handbook snippet for coding and commenting standards.

### Exit Criteria
- CI runs green on default branch.
- Module boundary and commenting standards documented and enforced.

## Event 2 - Identity, Authorization, and Tenant Isolation

### Objective
Implement secure identity and data isolation foundations before inventory logic.

### Entry Criteria
- Event 1 completed and merged.

### Required Activities
- Integrate Supabase Auth session flow in Next.js.
- Implement role model: `Admin`, `Inventory Manager`, `Viewer`.
- Add tenant membership model and tenant bootstrap flow.
- Create RLS policies for all tenant-scoped tables.
- Implement server-side authorization middleware/helpers.
- Add audit trail for auth-sensitive and role-sensitive actions.

### Deliverables
- Auth flow working in web app.
- RBAC enforcement helpers in API/service layer.
- RLS policy migration set with tests.

### Exit Criteria
- Cross-tenant access tests fail as expected (blocked).
- Role-based access test matrix passes.

## Event 3 - Inventory Core and Consumption Workflows

### Objective
Deliver complete inventory lifecycle for SKU tracking and material usage.

### Entry Criteria
- Event 2 completed and security baseline active.

### Required Activities
- Build SKU creation/editing with price and supplier mapping.
- Implement inventory receiving into batches (qty, cost, expiry).
- Implement stock ledger and current stock projections.
- Implement manual consumption entry with validation.
- Implement CSV consumption import pipeline with validation report.
- Implement expiry enforcement:
  - pre-expiry alerts
  - block consumption of expired stock
- Add audit events for inventory mutations.

### Deliverables
- SKU management UI and APIs.
- Receive/consume/import workflows.
- Stock and expiry alerting.

### Exit Criteria
- End-to-end flow from receive to consume passes.
- Expired consumption attempts are blocked consistently.

## Event 4 - Replenishment Engine and AI Explanation Layer

### Objective
Implement deterministic reorder logic with explainable AI output.

### Entry Criteria
- Event 3 complete with reliable historical consumption data.

### Required Activities
- Implement reorder policy model per SKU.
- Build deterministic demand/reorder computations using:
  - historical usage
  - lead time
  - safety stock
- Implement guardrails:
  - budget caps
  - quantity caps
  - anomaly hold
- Generate recommendation records with reason codes.
- Integrate LLM explanation generator for operator-readable summaries.
- Implement daily and urgent replenishment job triggers.

### Deliverables
- Reorder computation service.
- Recommendation queue with risk classification.
- Explanation payload per recommendation.

### Exit Criteria
- Reorder computations are reproducible for identical inputs.
- High-risk recommendations are held and not auto-sent.

## Event 5 - Procurement Automation and Supplier Dispatch

### Objective
Complete purchase-order lifecycle and supplier email dispatch.

### Entry Criteria
- Event 4 recommendations available.

### Required Activities
- Implement PO draft generation from approved recommendations.
- Implement PO state transitions:
  - draft
  - held
  - approved
  - sent
  - acknowledged
  - received/closed
- Generate PDF + CSV purchase order attachments.
- Implement supplier dispatch by email with retry logic.
- Add idempotency protection for PO send operations.
- Add alerting for send failure and delivery confirmation gaps.

### Deliverables
- Procurement UI and API endpoints.
- PDF/CSV document generation and email dispatch flow.
- Retry and error queue handling.

### Exit Criteria
- PO send flow succeeds with idempotent behavior.
- Failed sends trigger alerts and retry tracking.

## Event 6 - Security Verification, Readiness, and Launch Gate

### Objective
Validate production readiness, security posture, and operational controls.

### Entry Criteria
- Events 1 through 5 complete.

### Required Activities
- Execute full test suite:
  - unit
  - integration
  - e2e
  - access control
  - tenant isolation
- Run dependency and secret scanning.
- Verify security headers and cookie policy.
- Run operational drills:
  - backup restore
  - job retry
  - incident alert simulation
- Finalize runbook and support handoff documentation.

### Deliverables
- Release readiness report.
- Security and QA sign-off artifacts.
- Production runbook and escalation matrix.

### Exit Criteria
- All P0/P1 defects closed or accepted with explicit waiver.
- Launch gate checklist approved by product and engineering owners.

## Cross-Event Controls
- All API mutations require validation and authorization.
- All critical mutations require audit log emission.
- All domain logic changes require unit test updates.
- Every event includes a rollback approach for newly introduced flows.

## Definition of Done for v1
- End-to-end operation from SKU creation to automated supplier ordering works.
- Guardrails prevent unsafe automated procurement behavior.
- Tenant security boundaries are verifiably enforced.
- Documentation and operational readiness assets are complete and reviewable.
