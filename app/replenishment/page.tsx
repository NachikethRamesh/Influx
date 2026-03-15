/**
 * Replenishment queue page.
 */

import { AppShell } from "@/components/app-shell";
import { ReplenishmentClient } from "@/features/replenishment/replenishment-client";

// Render recommendation run and approval queue.
export default function ReplenishmentPage() {
  return (
    <AppShell
      title="Replenishment"
      description="Run deterministic demand assessment and manage approval holds."
    >
      <ReplenishmentClient />
    </AppShell>
  );
}
