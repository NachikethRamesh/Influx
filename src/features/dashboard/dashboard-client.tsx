"use client";

/**
 * Client dashboard module that fetches KPI summary and recent queue items.
 */

import { useCallback, useEffect, useState } from "react";
import { KpiGrid } from "@/components/kpi-grid";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { apiGet } from "@/shared/http/client";

interface DashboardSummary {
  productCount: number;
  totalUnitsOnHand: number;
  openRecommendations: number;
  openPurchaseOrders: number;
  activeAlerts: number;
}

interface Recommendation {
  id: string;
  riskLevel: string;
  status: string;
  recommendedQuantity: number;
  estimatedCost: number;
}

interface PurchaseOrder {
  id: string;
  status: string;
  totalAmount: number;
}

// Render live dashboard cards and queue snapshots.
export function DashboardClient() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [error, setError] = useState<string>("");

  // Load dashboard and queue data in one flow for first paint.
  const load = useCallback(async () => {
    try {
      setError("");
      const [summaryData, recommendationData, purchaseOrderData] = await Promise.all([
        apiGet<DashboardSummary>("/api/dashboard/summary"),
        apiGet<{ recommendations: Recommendation[] }>("/api/replenishment/recommendations"),
        apiGet<{ purchaseOrders: PurchaseOrder[] }>("/api/purchase-orders"),
      ]);

      setSummary(summaryData);
      setRecommendations(recommendationData.recommendations.slice(0, 5));
      setOrders(purchaseOrderData.purchaseOrders.slice(0, 5));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Dashboard load failed.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      {summary ? (
        <KpiGrid
          items={[
            { label: "Products", value: summary.productCount },
            { label: "Units On Hand", value: summary.totalUnitsOnHand },
            { label: "Open Recommendations", value: summary.openRecommendations },
            { label: "Open Purchase Orders", value: summary.openPurchaseOrders },
            { label: "Active Alerts", value: summary.activeAlerts },
          ]}
        />
      ) : (
        <p>Loading summary...</p>
      )}

      {error ? (
        <div className="panel" style={{ marginTop: 14 }}>
          <p style={{ margin: 0, color: "#ffd9d5" }}>{error}</p>
        </div>
      ) : null}

      <div style={{ marginTop: 14, display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" }}>
        <SectionCard title="Latest Recommendations" subtitle="Most recent deterministic reorder outputs">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Qty</th>
                <th>Est. Cost</th>
                <th>Risk</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map((recommendation) => (
                <tr key={recommendation.id}>
                  <td className="mono">{recommendation.id.slice(0, 12)}</td>
                  <td>{recommendation.recommendedQuantity}</td>
                  <td>${recommendation.estimatedCost.toFixed(2)}</td>
                  <td>
                    <StatusBadge value={recommendation.riskLevel} />
                  </td>
                  <td>{recommendation.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard title="Latest Purchase Orders" subtitle="Operational procurement queue">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="mono">{order.id.slice(0, 12)}</td>
                  <td>{order.status}</td>
                  <td>${order.totalAmount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionCard>
      </div>
    </>
  );
}
