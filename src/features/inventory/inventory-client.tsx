"use client";

/**
 * Inventory operations client module.
 */

import { FormEvent, useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { apiGet, apiPost } from "@/shared/http/client";

interface Product {
  id: string;
  sku: string;
  name: string;
}

interface InventorySummary {
  byProduct: Array<{ productId: string; sku: string; name: string; availableQuantity: number }>;
}

// Render receive, consume, and CSV import workflows.
export function InventoryClient() {
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventorySummary>({ byProduct: [] });
  const [error, setError] = useState("");
  const [importCsv, setImportCsv] = useState("productId,quantity,reason\n");
  const [importResult, setImportResult] = useState("");

  // Load products and inventory summaries used by all inventory actions.
  const load = useCallback(async () => {
    try {
      setError("");
      const [catalog, stock] = await Promise.all([
        apiGet<{ products: Product[]; suppliers: unknown[] }>("/api/products"),
        apiGet<InventorySummary>("/api/inventory"),
      ]);
      setProducts(catalog.products);
      setInventory(stock);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to load inventory data.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Submit stock receipt to inventory API.
  async function onReceive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      setError("");
      await apiPost("/api/inventory/receive", {
        productId: String(formData.get("productId") ?? ""),
        quantity: Number(formData.get("quantity") ?? 0),
        unitCost: Number(formData.get("unitCost") ?? 0),
        expiryDate: String(formData.get("expiryDate") ?? "") || undefined,
      });
      event.currentTarget.reset();
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Receive operation failed.");
    }
  }

  // Submit consumption payload to inventory API.
  async function onConsume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      setError("");
      await apiPost("/api/inventory/consume", {
        productId: String(formData.get("productId") ?? ""),
        quantity: Number(formData.get("quantity") ?? 0),
        reason: String(formData.get("reason") ?? ""),
      });
      event.currentTarget.reset();
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Consume operation failed.");
    }
  }

  // Submit CSV import payload and show row-level summary.
  async function onImportCsv() {
    try {
      setError("");
      const result = await apiPost<{ processed: number; failed: number; failures: { row: number; message: string }[] }>(
        "/api/consumption/import",
        {
          csvText: importCsv,
        },
      );
      setImportResult(`Processed ${result.processed}, Failed ${result.failed}`);
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Import failed.");
    }
  }

  return (
    <>
      {error ? (
        <div className="panel" style={{ marginBottom: 14 }}>
          <p style={{ margin: 0, color: "#ffd8d4" }}>{error}</p>
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" }}>
        <SectionCard title="Receive Inventory" subtitle="Add stock to a batch with optional expiry date.">
          <form onSubmit={onReceive} className="form-grid">
            <div className="field">
              <label htmlFor="receive-product">Product</label>
              <select id="receive-product" name="productId" required defaultValue="">
                <option value="" disabled>
                  Select product
                </option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} - {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="receive-quantity">Quantity</label>
              <input id="receive-quantity" name="quantity" type="number" min="0.01" step="0.01" required />
            </div>
            <div className="field">
              <label htmlFor="receive-unit-cost">Unit Cost</label>
              <input id="receive-unit-cost" name="unitCost" type="number" min="0" step="0.01" required />
            </div>
            <div className="field">
              <label htmlFor="receive-expiry">Expiry Date</label>
              <input id="receive-expiry" name="expiryDate" type="datetime-local" />
            </div>
            <div style={{ alignSelf: "end" }}>
              <button className="btn btn-primary" type="submit">
                Receive Batch
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="Consume Inventory" subtitle="Log material usage with expiry enforcement.">
          <form onSubmit={onConsume} className="form-grid">
            <div className="field">
              <label htmlFor="consume-product">Product</label>
              <select id="consume-product" name="productId" required defaultValue="">
                <option value="" disabled>
                  Select product
                </option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} - {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="consume-quantity">Quantity</label>
              <input id="consume-quantity" name="quantity" type="number" min="0.01" step="0.01" required />
            </div>
            <div className="field">
              <label htmlFor="consume-reason">Reason</label>
              <input id="consume-reason" name="reason" placeholder="Production use" required />
            </div>
            <div style={{ alignSelf: "end" }}>
              <button className="btn btn-primary" type="submit">
                Consume Stock
              </button>
            </div>
          </form>
        </SectionCard>
      </div>

      <SectionCard title="CSV Consumption Import" subtitle="Bulk upload consumption events in CSV format.">
        <div style={{ display: "grid", gap: 10 }}>
          <textarea
            rows={6}
            value={importCsv}
            onChange={(event) => setImportCsv(event.target.value)}
            style={{ width: "100%" }}
          />
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button className="btn btn-secondary" type="button" onClick={onImportCsv}>
              Import CSV
            </button>
            {importResult ? <span>{importResult}</span> : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Inventory Snapshot" subtitle="Current on-hand quantity by product.">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>On Hand</th>
            </tr>
          </thead>
          <tbody>
            {inventory.byProduct.map((row) => (
              <tr key={row.productId}>
                <td className="mono">{row.sku}</td>
                <td>{row.name}</td>
                <td>{row.availableQuantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </>
  );
}
