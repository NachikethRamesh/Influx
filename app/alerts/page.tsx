/**
 * Alerts center page.
 */

import { AppShell } from "@/components/app-shell";
import { AlertsClient } from "@/features/alerts/alerts-client";

// Render operational alert stream.
export default function AlertsPage() {
  return (
    <AppShell title="Alerts" description="Monitor low-stock, expiry, held-order, and dispatch failure alerts.">
      <AlertsClient />
    </AppShell>
  );
}
