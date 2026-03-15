/**
 * Product management page.
 */

import { AppShell } from "@/components/app-shell";
import { ProductsClient } from "@/features/products/products-client";

// Render product management feature.
export default function ProductsPage() {
  return (
    <AppShell title="Products" description="Create SKUs and define reorder policies by supplier.">
      <ProductsClient />
    </AppShell>
  );
}
