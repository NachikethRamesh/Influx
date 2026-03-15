"use client";

/**
 * Alerts center client module.
 */

import { useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { apiGet } from "@/shared/http/client";

interface Alert {
  id: string;
  category: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  isResolved: boolean;
  createdAt: string;
}

// Render active and historical alerts for operations monitoring.
export function AlertsClient() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState("");

  // Load alert stream from API.
  const load = useCallback(async () => {
    try {
      setError("");
      const data = await apiGet<{ alerts: Alert[] }>("/api/alerts");
      setAlerts(data.alerts);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to load alerts.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      {error ? (
        <div className="panel" style={{ marginBottom: 14 }}>
          <p style={{ margin: 0, color: "#ffd8d4" }}>{error}</p>
        </div>
      ) : null}

      <SectionCard title="Alert Stream" subtitle="Low-stock, held order, and dispatch notifications.">
        <table>
          <thead>
            <tr>
              <th>Created</th>
              <th>Category</th>
              <th>Severity</th>
              <th>Title</th>
              <th>Message</th>
              <th>Resolved</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((alert) => (
              <tr key={alert.id}>
                <td>{new Date(alert.createdAt).toLocaleString()}</td>
                <td>{alert.category}</td>
                <td>
                  <StatusBadge value={alert.severity} />
                </td>
                <td>{alert.title}</td>
                <td>{alert.message}</td>
                <td>{alert.isResolved ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </>
  );
}
