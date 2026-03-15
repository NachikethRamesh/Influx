-- Influx v1 Supabase schema.
-- This schema mirrors the in-memory repository model and can be applied to a Supabase Postgres project.

-- Enable extension used for UUID generation in Postgres.
create extension if not exists "pgcrypto";

-- Create tenant registry table.
create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create membership table mapping auth users to tenant and role.
create table if not exists tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('Admin', 'Inventory Manager', 'Viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

-- Create suppliers table.
create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  email text not null,
  lead_time_days int not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create products table with reorder policy fields.
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  sku text not null,
  name text not null,
  description text not null default '',
  unit text not null default 'unit',
  price numeric(12, 2) not null check (price >= 0),
  supplier_id uuid not null references suppliers(id),
  safety_stock int not null default 10 check (safety_stock >= 0),
  reorder_point int not null default 20 check (reorder_point >= 0),
  max_order_quantity int not null default 200 check (max_order_quantity > 0),
  budget_cap_per_order numeric(12, 2) not null default 5000 check (budget_cap_per_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, sku)
);

-- Create inventory batch table for expiry-aware stock handling.
create table if not exists inventory_batches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity_remaining numeric(14, 3) not null check (quantity_remaining >= 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  received_at timestamptz not null default now(),
  expiry_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create stock movement ledger table.
create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  movement_type text not null check (movement_type in ('RECEIVE', 'CONSUME', 'ADJUST')),
  quantity numeric(14, 3) not null,
  reason text not null,
  batch_id uuid references inventory_batches(id),
  reference_id text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create consumption events table for demand estimation.
create table if not exists consumption_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity numeric(14, 3) not null check (quantity > 0),
  reason text not null,
  source text not null check (source in ('MANUAL', 'CSV_IMPORT')),
  occurred_at timestamptz not null default now(),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key)
);

-- Create recommendation queue table.
create table if not exists order_recommendations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  supplier_id uuid not null references suppliers(id),
  recommended_quantity numeric(14, 3) not null check (recommended_quantity >= 0),
  estimated_cost numeric(12, 2) not null check (estimated_cost >= 0),
  demand_rate numeric(10, 3) not null default 0,
  reason_codes jsonb not null default '[]'::jsonb,
  policy_checks jsonb not null default '[]'::jsonb,
  explanation text,
  risk_level text not null check (risk_level in ('LOW', 'MEDIUM', 'HIGH')),
  requires_approval boolean not null default false,
  status text not null check (status in ('PENDING', 'HELD', 'APPROVED', 'AUTO_SENT', 'REJECTED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create idempotency key registry used for mutation replay prevention.
create table if not exists idempotency_keys (
  key text primary key,
  created_at timestamptz not null default now()
);

-- Create purchase order tables.
create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  supplier_id uuid not null references suppliers(id),
  recommendation_id uuid references order_recommendations(id),
  status text not null check (status in ('DRAFT', 'HELD', 'APPROVED', 'SENT', 'ACKNOWLEDGED', 'CLOSED')),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  product_id uuid not null references products(id),
  sku text not null,
  name text not null,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create alerts and audit tables.
create table if not exists alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  category text not null check (category in ('LOW_STOCK', 'EXPIRY', 'ORDER_HELD', 'PO_SEND_FAILURE')),
  severity text not null check (severity in ('INFO', 'WARNING', 'CRITICAL')),
  title text not null,
  message text not null,
  related_entity_id text,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  actor_role text not null check (actor_role in ('Admin', 'Inventory Manager', 'Viewer')),
  action text not null,
  resource_type text not null,
  resource_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable row-level security on tenant-scoped tables.
alter table tenant_memberships enable row level security;
alter table suppliers enable row level security;
alter table products enable row level security;
alter table inventory_batches enable row level security;
alter table stock_movements enable row level security;
alter table consumption_events enable row level security;
alter table order_recommendations enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_lines enable row level security;
alter table alerts enable row level security;
alter table audit_logs enable row level security;

-- Create reusable tenant membership check function.
create or replace function is_tenant_member(check_tenant_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from tenant_memberships
    where tenant_memberships.tenant_id = check_tenant_id
      and tenant_memberships.user_id = auth.uid()
  );
$$;

-- Apply tenant isolation policy to suppliers.
drop policy if exists tenant_access_suppliers on suppliers;
create policy tenant_access_suppliers on suppliers
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to products.
drop policy if exists tenant_access_products on products;
create policy tenant_access_products on products
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to inventory batches.
drop policy if exists tenant_access_inventory_batches on inventory_batches;
create policy tenant_access_inventory_batches on inventory_batches
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to stock movements.
drop policy if exists tenant_access_stock_movements on stock_movements;
create policy tenant_access_stock_movements on stock_movements
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to consumption events.
drop policy if exists tenant_access_consumption_events on consumption_events;
create policy tenant_access_consumption_events on consumption_events
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to recommendations.
drop policy if exists tenant_access_order_recommendations on order_recommendations;
create policy tenant_access_order_recommendations on order_recommendations
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to purchase orders.
drop policy if exists tenant_access_purchase_orders on purchase_orders;
create policy tenant_access_purchase_orders on purchase_orders
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to purchase order lines.
drop policy if exists tenant_access_purchase_order_lines on purchase_order_lines;
create policy tenant_access_purchase_order_lines on purchase_order_lines
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to alerts.
drop policy if exists tenant_access_alerts on alerts;
create policy tenant_access_alerts on alerts
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));

-- Apply tenant isolation policy to audit logs.
drop policy if exists tenant_access_audit_logs on audit_logs;
create policy tenant_access_audit_logs on audit_logs
for all
using (is_tenant_member(tenant_id))
with check (is_tenant_member(tenant_id));
