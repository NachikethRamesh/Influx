# Influx v2 Product Requirements Document

## 1. Document Meta
- Product: Influx
- Version: v2
- Audience: Founders, Engineering, Operations
- Status: Ready for implementation planning
- Depends on: completed v1 baseline

## 2. Context and Problem Statement
v1 solved core inventory tracking and guarded replenishment for a single-location SMB workflow.
v2 extends Influx into a more scalable operations platform for businesses with multiple storage locations, richer supplier integrations, and higher forecasting accuracy requirements.

Primary problems v2 addresses:
- inventory fragmentation across locations
- manual procurement handoff friction
- limited forecasting sensitivity to seasonality and promotions
- lack of advanced control over supplier performance and fulfillment variance

## 3. Product Goals
- Support multi-location inventory with transfer workflows and location-aware replenishment.
- Increase forecast quality through seasonality and event-aware demand modeling.
- Reduce procurement latency through supplier API integration (while preserving email fallback).
- Improve operational trust with stronger explainability, auditability, and forecast backtesting views.
- Maintain modular, secure-by-default architecture and tenant isolation.

## 4. Non-Goals (v2)
- Full ERP replacement.
- Marketplace sourcing or dynamic supplier auctions.
- Native desktop applications.
- Fully autonomous LLM-based ordering authority.

## 5. Personas
- Operations Lead: manages network-wide inventory health across locations.
- Procurement Manager: optimizes supplier performance and ordering outcomes.
- Finance/Owner: tracks carrying cost, stockout impact, and procurement efficiency.
- Warehouse Manager: executes receiving, transfer, and reconciliation workflows.

## 6. v2 Scope

### In Scope
- Multi-location inventory model (`locations`, `transfers`, location stock views).
- Location-aware replenishment recommendations.
- Supplier API connectors (phase-1 connectors + integration framework).
- Seasonality and promotion-aware forecasting enhancements.
- Forecast accuracy dashboard and recommendation backtesting.
- Cycle count workflow and variance adjustments.
- Role expansion (`Procurement Analyst`, `Warehouse Manager`) and permission matrix refinement.

### Out of Scope
- Route optimization for logistics fleets.
- Demand sensing from IoT devices.
- Full multi-currency procurement accounting module.

## 7. Functional Requirements

### FR-1 Multi-Location Inventory
- Users can create and manage storage locations.
- Stock availability is tracked per SKU per location.
- Users can transfer stock between locations with transfer states:
  - draft
  - in_transit
  - received
  - canceled

### FR-2 Location-Aware Replenishment
- Replenishment computes recommendations per location.
- Recommendations can source:
  - local purchase order
  - inter-location transfer
- Guardrails apply per location and global tenant policy.

### FR-3 Supplier Integrations
- Support API-based PO submission for selected suppliers.
- Fall back to email dispatch for non-integrated suppliers.
- Track supplier acknowledgment and fulfillment status updates.
- Normalize supplier response codes/events into a common internal status model.

### FR-4 Enhanced Forecasting
- Include seasonality features from historical usage.
- Support optional promotion/event modifiers.
- Persist forecast run metadata and model version.
- Expose confidence indicators and fallback behavior when data quality is low.

### FR-5 Explainability and Backtesting
- Each recommendation includes:
  - deterministic reason codes
  - guardrail decisions
  - natural-language summary
- Backtesting view compares predicted vs actual consumption and stock outcomes.

### FR-6 Cycle Count and Reconciliation
- Users can schedule cycle counts by location/category.
- Users can submit count results and reconcile variance.
- Variance actions generate audited stock adjustments.

### FR-7 Procurement Performance Tracking
- Track supplier KPIs:
  - on-time delivery rate
  - fill rate
  - price variance
  - dispatch failure rate
- Surface KPI-informed supplier recommendations during PO creation.

## 8. Non-Functional Requirements

### NFR-1 Security
- RLS coverage must include all new location, transfer, and integration tables.
- API connector secrets must be encrypted and managed server-side only.
- All supplier callbacks/webhooks require signature verification.

### NFR-2 Reliability
- Retry + dead-letter behavior for supplier API calls.
- Idempotency on transfer mutations and external PO submissions.
- Forecast job failure isolation by tenant and location.

### NFR-3 Performance
- Dashboard and inventory queries remain interactive under multi-location load.
- Replenishment runs scale to 10x v1 SKU volume without operator-facing timeouts.

### NFR-4 Maintainability
- New v2 capabilities must preserve module boundaries:
  - domain logic in `src/domain`
  - orchestration in `src/application`
  - adapters/integrations in `src/infrastructure`
- Connector SDK pattern required for supplier integrations.

## 9. Data Model Additions (High-Level)
- `locations`
- `location_inventory`
- `stock_transfers`
- `stock_transfer_lines`
- `supplier_integrations`
- `supplier_integration_events`
- `forecast_runs`
- `forecast_points`
- `promotion_events`
- `cycle_count_sessions`
- `cycle_count_items`
- `supplier_performance_metrics`

## 10. API Additions (High-Level)
- `POST /api/locations`
- `GET /api/locations`
- `POST /api/transfers`
- `POST /api/transfers/{id}/dispatch`
- `POST /api/transfers/{id}/receive`
- `POST /api/replenishment/run?scope=location`
- `POST /api/suppliers/{id}/integrations`
- `POST /api/suppliers/{id}/callbacks`
- `GET /api/forecast/backtest`
- `POST /api/cycle-counts`
- `POST /api/cycle-counts/{id}/reconcile`

## 11. AI and Decisioning Boundaries (v2)
- Deterministic policy engine remains final authority for order/transfer eligibility.
- Forecasting can be statistical/ML-enhanced, but guardrails remain deterministic.
- LLM remains explanation-only and cannot override policy constraints.

## 12. Security and Compliance Requirements
- Maintain strict tenant isolation for all new entities.
- Audit logs must include transfer, integration, and reconciliation events.
- Add integration event tamper-detection fields (`source_signature_valid`, `event_hash`).
- Enforce least privilege for connector credentials and service roles.

## 13. Success Metrics
- 20% reduction in stockout rate vs v1 baseline.
- 15% reduction in excess inventory carrying cost.
- 30% reduction in procurement processing time.
- Forecast MAPE improvement vs v1 baseline.
- Supplier on-time delivery KPI visibility for >90% of fulfilled orders.

## 14. Risks and Mitigations
- Risk: integration inconsistency across suppliers.
  - Mitigation: connector abstraction with strict contract tests.
- Risk: location-level data complexity introduces reconciliation errors.
  - Mitigation: cycle count workflows and transfer state controls.
- Risk: overfitting in forecast enhancements.
  - Mitigation: backtesting with model fallback and confidence thresholds.
- Risk: webhook abuse or spoofed callbacks.
  - Mitigation: signature verification and replay protection.

## 15. Test Strategy

### Unit Tests
- transfer allocation rules
- location-aware reorder math
- seasonality feature calculations
- connector mapping/transformation logic

### Integration Tests
- end-to-end transfer lifecycle
- supplier API submission + fallback path
- callback signature verification
- forecast run persistence and retrieval

### End-to-End Scenarios
- location stock transfer + receipt + reconciliation
- location-based recommendation to supplier API order
- supplier API failure to email fallback dispatch
- forecast backtesting workflow

### Acceptance Criteria
- Location inventory is consistent after transfers and reconciliation.
- Replenishment recommendations are location-aware and explainable.
- Supplier API flow and email fallback both operate with audit coverage.
- New entities are protected by RLS and authorization checks.

## 16. Rollout Strategy
- Phase 1: multi-location and transfers.
- Phase 2: supplier API connectors + fallback hardening.
- Phase 3: forecasting enhancements + backtesting.
- Phase 4: performance optimization and broader tenant rollout.

## 17. Deferred Beyond v2
- Native mobile apps.
- Advanced financial accounting integration.
- Dynamic supplier optimization marketplace.
