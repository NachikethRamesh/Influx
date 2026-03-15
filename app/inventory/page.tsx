/**
 * Inventory operations page.
 */

import { AppShell } from "@/components/app-shell";
import { InventoryClient } from "@/features/inventory/inventory-client";

// Render inventory receive and consume workflows.
export default function InventoryPage() {
  return (
    <AppShell title="Inventory" description="Receive stock batches, consume materials, and import usage CSV files.">
      <InventoryClient />
    </AppShell>
  );
}
