"use client";

/**
 * Replenishment queue client module.
 */

import { useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { apiGet, apiPost } from "@/shared/http/client";

interface Recommendation {
  id: string;
  productId: string;
  recommendedQuantity: number;
  estimatedCost: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  status: string;
  requiresApproval: boolean;
  reasonCodes: string[];
  policyChecks: string[];
  explanation?: string;
}

// Render recommendation queue and action controls.
export function ReplenishmentClient() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // Load recommendation queue from API.
  const load = useCallback(async () => {
    try {
      setError("");
      const data = await apiGet<{ recommendations: Recommendation[] }>("/api/replenishment/recommendations");
      setRecommendations(data.recommendations);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to load recommendations.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Trigger replenishment run and refresh queue.
  async function runNow() {
    try {
      setError("");
      setStatusMessage("");
      const result = await apiPost<{ recommendationsCreated: number; purchaseOrdersCreated: number }>(
        "/api/replenishment/run",
      );
      setStatusMessage(
        `Run complete: ${result.recommendationsCreated} recommendations and ${result.purchaseOrdersCreated} purchase orders created.`,
      );
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Run failed.");
    }
  }

  // Approve held recommendation and refresh queue.
  async function approve(id: string) {
    try {
      setError("");
      await apiPost(`/api/replenishment/${id}/approve`);
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Approval failed.");
    }
  }

  return (
    <>
      <SectionCard
        title="Run Replenishment"
        subtitle="Execute deterministic demand and guardrail checks for all products."
        actions={
          <button type="button" className="btn btn-primary" onClick={runNow}>
            Run Now
          </button>
        }
      >
        <p style={{ margin: 0, opacity: 0.82 }}>
          The run computes recommended order quantity from historical usage, lead-time demand, safety stock, budget,
          and anomaly controls.
        </p>
        {statusMessage ? <p style={{ marginTop: 10, color: "#d6ffe9" }}>{statusMessage}</p> : null}
      </SectionCard>

      {error ? (
        <div className="panel" style={{ marginBottom: 14 }}>
          <p style={{ margin: 0, color: "#ffd8d4" }}>{error}</p>
        </div>
      ) : null}

      <SectionCard title="Recommendation Queue" subtitle="Held entries require explicit approval before send.">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Qty</th>
              <th>Cost</th>
              <th>Risk</th>
              <th>Status</th>
              <th>Reason Codes</th>
              <th>Policy Checks</th>
              <th>Explanation</th>
              <th>Action</th>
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
                <td>{recommendation.reasonCodes.join(", ")}</td>
                <td>{recommendation.policyChecks.join(", ")}</td>
                <td style={{ maxWidth: 260 }}>{recommendation.explanation ?? "-"}</td>
                <td>
                  {recommendation.status === "HELD" ? (
                    <button className="btn btn-secondary" type="button" onClick={() => approve(recommendation.id)}>
                      Approve
                    </button>
                  ) : (
                    <span style={{ opacity: 0.7 }}>No action</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </>
  );
}
