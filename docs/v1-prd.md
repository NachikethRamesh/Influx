# Influx v1 Product Requirements Document

## 1. Document Meta
- Product: Influx
- Version: v1
- Audience: Founders and Engineering
- Status: Draft for implementation

## 2. Problem Statement
Small and medium businesses often track inventory through spreadsheets or disconnected tools.
This causes stockouts, over-ordering, expiry waste, and poor consumption visibility.
Procurement actions are reactive and inconsistent because demand forecasting is absent.

Influx solves this by combining structured inventory operations with explainable automated replenishment.

## 3. Goals and Non-Goals

### Goals
- Provide accurate SKU-level inventory visibility.
- Track receiving, consumption, and expiry events reliably.
- Prevent use of expired stock.
- Generate and place replenishment orders with guardrails.
- Provide explainable recommendation rationale for trust and auditability.
- Keep architecture modular and secure-by-default.

### Non-Goals (v1)
- Native mobile apps.
- Advanced supplier API integrations.
- Multi-warehouse transfer optimization.
- Fully LLM-driven reorder quantity decisions.

## 4. Target Users

### Primary Personas
- Inventory Manager: operates stock workflows daily.
- Operations Admin: configures policies, suppliers, and approvals.
- Business Owner/Viewer: monitors stock health and spend.

### User Outcomes
- Know current stock by SKU.
- Detect low stock and expiry risks early.
- Log usage quickly with minimal errors.
- Trust automated recommendations while retaining control for risky cases.

## 5. v1 Scope

### In Scope
- SKU and supplier management.
- Batch receiving with expiry and cost.
- Manual and CSV consumption logging.
- Expiry alerts and expired-stock consumption blocking.
- Replenishment recommendation generation.
- Auto-ordering with safety policies and hold workflow.
- Purchase order generation and supplier email dispatch.
- Role-based access and tenant isolation.

### Out of Scope
- Marketplace supplier bidding.
- Dynamic supplier API catalog ingestion.
- IoT device-based stock sensing.

## 6. Functional Requirements

## FR-1 SKU and Catalog Management
- Users can create/edit SKUs with:
  - SKU code (unique per tenant)
  - item name and description
  - unit of measure
  - default cost and sell price
  - supplier assignment
  - reorder policy configuration
- System validates unique SKU constraints and required fields.

## FR-2 Inventory Receiving
- Users can receive stock into inventory batches with:
  - quantity
  - unit cost
  - received timestamp
  - optional expiry date
- Receiving event updates stock ledger and current stock snapshot.

## FR-3 Consumption Logging
- Users can log consumption events manually.
- Users can upload CSV for bulk consumption ingestion.
- CSV import returns row-level validation and processing summary.
- Stock decrements are idempotent per event key.

## FR-4 Expiry Control
- System tracks batch expiry and surfaces near-expiry alerts.
- System blocks consumption when selected stock is expired.
- System logs blocked attempts as auditable events.

## FR-5 Replenishment Recommendations
- System computes reorder quantities from deterministic policy engine:
  - historical consumption
  - lead time
  - safety stock
- Output includes recommendation quantity, preferred supplier, and reasoning metadata.

## FR-6 Auto-Ordering with Guardrails
- Auto-order mode can submit orders if all checks pass.
- Mandatory guardrails:
  - budget cap
  - quantity cap
  - anomaly hold
- Held recommendations require human approval.

## FR-7 Purchase Order Lifecycle
- PO states:
  - draft
  - held
  - approved
  - sent
  - acknowledged
  - received/closed
- System generates PO attachments:
  - PDF summary
  - CSV line items
- System dispatches PO by email and tracks send status.

## FR-8 Alerts and Notification
- In-app and email alerts for:
  - low stock
  - near expiry
  - held recommendations
  - PO send failures

## FR-9 Access Control and Audit
- Roles: `Admin`, `Inventory Manager`, `Viewer`.
- Server-side authorization on every protected action.
- Audit logging for configuration and inventory/procurement mutations.

## 7. Non-Functional Requirements

## NFR-1 Security
- Supabase RLS enforced on tenant tables.
- Runtime input validation on all mutation endpoints.
- Idempotency key support for state-changing operations.
- Secrets remain server-side and never exposed in public env variables.

## NFR-2 Reliability
- Idempotent job and mutation execution.
- Retry with backoff for external email dispatch failures.
- Dead-letter tracking for failed jobs.

## NFR-3 Performance
- Core inventory reads should remain interactive under SMB load.
- Recommendation runs should complete within acceptable batch windows.

## NFR-4 Maintainability
- Modular boundaries enforced by architecture and lint rules.
- Core domain logic isolated from UI and transport layers.
- Commenting and JSDoc policy enforced in CI.

## 8. Technical Architecture

### Platform
- Next.js (TypeScript) on Vercel.
- Supabase Postgres + Auth + Storage.

### Layering
- Presentation: pages, route handlers, UI composition.
- Application: use-case orchestration and workflow coordination.
- Domain: business entities and policies.
- Infrastructure: DB repositories, email provider, file generation.

### Data Boundaries
- Every tenant-scoped record carries `tenant_id`.
- Cross-tenant access denied by RLS and service-level auth checks.

## 9. Data Model (High-Level)
- `tenants`
- `users`
- `user_roles`
- `suppliers`
- `products`
- `inventory_batches`
- `stock_movements`
- `consumption_events`
- `reorder_policies`
- `recommendation_runs`
- `order_recommendations`
- `purchase_orders`
- `purchase_order_lines`
- `alerts`
- `audit_logs`

## 10. API and Interface Contracts

### Core Endpoints
- `POST /api/products`
- `POST /api/inventory/receive`
- `POST /api/inventory/consume`
- `POST /api/consumption/import`
- `GET /api/replenishment/recommendations`
- `POST /api/replenishment/run`
- `POST /api/replenishment/{id}/approve`
- `POST /api/purchase-orders/{id}/send`
- `GET /api/alerts`

### Contract Rules
- Mutation endpoints require `Idempotency-Key`.
- Standardized error responses with machine-readable codes.
- Recommendation response includes:
  - `reason_codes`
  - `policy_checks`
  - `risk_level`
  - `requires_approval`

## 11. AI Agent Design Boundaries
- Deterministic engine remains source of truth for quantity and eligibility.
- LLM is used to generate human-readable explanation summary.
- LLM output cannot bypass hold conditions or policy limits.
- All recommendations include deterministic evidence fields.

## 12. Security Requirements
- Strict server-side RBAC.
- Tenant RLS default deny.
- CSRF/origin checks for cookie-authenticated state-changing requests.
- Rate limits on auth, import, run, and send endpoints.
- Security headers with CSP, clickjacking protection, and MIME sniff prevention.
- Immutable audit entries for sensitive actions.

## 13. Analytics and Success Metrics
- Inventory accuracy (measured by reconciliation variance).
- Stockout rate reduction.
- Expired inventory usage incidents (target: zero).
- Recommendation acceptance rate.
- PO dispatch success rate.
- Time from low-stock detection to supplier order dispatch.

## 14. Risks and Mitigations
- Risk: incorrect reorder sizing under sparse data.
  - Mitigation: conservative defaults and hold thresholds.
- Risk: supplier email failures.
  - Mitigation: retries, alerts, and manual resend flow.
- Risk: tenancy misconfiguration.
  - Mitigation: RLS integration tests and policy audits.
- Risk: over-commenting maintenance burden.
  - Mitigation: enforce concise intent comments, avoid redundant comments.

## 15. Test and Acceptance Plan

### Unit Tests
- reorder calculations
- guardrail checks
- expiry blocking rules
- reason code generation

### Integration Tests
- API validation + service orchestration + DB writes
- tenant isolation and RBAC behavior
- CSV import processing
- PO document generation and send retries

### End-to-End Tests
- create SKU -> receive stock -> consume stock -> generate recommendation -> hold/approve -> send PO
- alert visibility for low stock, expiry, and send failures

### Acceptance Criteria
- Expired stock cannot be consumed.
- Held/high-risk recommendations never auto-send.
- Auto-sent orders always stay within configured caps.
- Cross-tenant reads and writes are blocked.
- Audit logs are generated for all critical mutations.

## 16. Post-v1 Deferred Items
- Supplier API integrations.
- Multi-location inventory and transfer workflows.
- Advanced forecasting models with seasonality and promotions.
- Native mobile application support.
