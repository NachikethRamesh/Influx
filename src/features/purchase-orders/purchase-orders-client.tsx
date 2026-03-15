"use client";

/**
 * Purchase order queue client module.
 */

import { useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { apiGet, apiPost } from "@/shared/http/client";

interface PurchaseOrderLine {
  sku: string;
  name: string;
  quantity: number;
}

interface PurchaseOrder {
  id: string;
  supplierId: string;
  status: string;
  totalAmount: number;
  lines: PurchaseOrderLine[];
  sentAt?: string;
}

// Render purchase order list with send actions.
export function PurchaseOrdersClient() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [error, setError] = useState("");

  // Load current order queue from API.
  const load = useCallback(async () => {
    try {
      setError("");
      const data = await apiGet<{ purchaseOrders: PurchaseOrder[] }>("/api/purchase-orders");
      setOrders(data.purchaseOrders);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to load purchase orders.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Trigger PO send operation.
  async function sendOrder(orderId: string) {
    try {
      setError("");
      await apiPost(`/api/purchase-orders/${orderId}/send`);
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to send order.");
    }
  }

  return (
    <>
      {error ? (
        <div className="panel" style={{ marginBottom: 14 }}>
          <p style={{ margin: 0, color: "#ffd8d4" }}>{error}</p>
        </div>
      ) : null}

      <SectionCard title="Purchase Order Queue" subtitle="Dispatch approved orders to suppliers by email.">
        <table>
          <thead>
            <tr>
              <th>PO ID</th>
              <th>Status</th>
              <th>Total</th>
              <th>Lines</th>
              <th>Sent At</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="mono">{order.id.slice(0, 12)}</td>
                <td>{order.status}</td>
                <td>${order.totalAmount.toFixed(2)}</td>
                <td>
                  {order.lines.map((line) => `${line.sku} x ${line.quantity}`).join(", ")}
                </td>
                <td>{order.sentAt ? new Date(order.sentAt).toLocaleString() : "-"}</td>
                <td>
                  {order.status === "APPROVED" || order.status === "DRAFT" ? (
                    <button type="button" className="btn btn-secondary" onClick={() => sendOrder(order.id)}>
                      Send PO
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
