/**
 * Dashboard entry page.
 */

import { AppShell } from "@/components/app-shell";
import { DashboardClient } from "@/features/dashboard/dashboard-client";

// Render dashboard module inside shared app shell.
export default function Page() {
  return (
    <AppShell
      title="Operations Dashboard"
      description="Monitor inventory health, recommendations, purchase orders, and alerts."
    >
      <DashboardClient />
    </AppShell>
  );
}
