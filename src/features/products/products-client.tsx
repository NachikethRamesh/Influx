"use client";

/**
 * Product management client module.
 */

import { FormEvent, useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { apiGet, apiPost } from "@/shared/http/client";

interface Supplier {
  id: string;
  name: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  unit: string;
  price: number;
  reorderPoint: number;
  safetyStock: number;
  maxOrderQuantity: number;
  budgetCapPerOrder: number;
}

interface CatalogResponse {
  products: Product[];
  suppliers: Supplier[];
}

// Render SKU creation form and product table.
export function ProductsClient() {
  const [data, setData] = useState<CatalogResponse>({ products: [], suppliers: [] });
  const [error, setError] = useState("");

  // Load catalog data for form options and table rows.
  const load = useCallback(async () => {
    try {
      setError("");
      setData(await apiGet<CatalogResponse>("/api/products"));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to load catalog.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Submit product creation payload to backend API.
  async function onCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      setError("");
      await apiPost("/api/products", {
        sku: String(formData.get("sku") ?? ""),
        name: String(formData.get("name") ?? ""),
        description: String(formData.get("description") ?? ""),
        unit: String(formData.get("unit") ?? "unit"),
        price: Number(formData.get("price") ?? 0),
        supplierId: String(formData.get("supplierId") ?? ""),
        reorderPoint: Number(formData.get("reorderPoint") ?? 20),
        safetyStock: Number(formData.get("safetyStock") ?? 10),
        maxOrderQuantity: Number(formData.get("maxOrderQuantity") ?? 200),
        budgetCapPerOrder: Number(formData.get("budgetCapPerOrder") ?? 5000),
      });
      event.currentTarget.reset();
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Failed to create product.");
    }
  }

  return (
    <>
      <SectionCard title="Create Product" subtitle="Define SKU, supplier, pricing, and reorder policy controls.">
        <form onSubmit={onCreateProduct} className="form-grid">
          <div className="field">
            <label htmlFor="sku">SKU</label>
            <input id="sku" name="sku" placeholder="SKU-001" required />
          </div>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" placeholder="Material name" required />
          </div>
          <div className="field">
            <label htmlFor="description">Description</label>
            <input id="description" name="description" placeholder="Optional detail" />
          </div>
          <div className="field">
            <label htmlFor="unit">Unit</label>
            <input id="unit" name="unit" defaultValue="unit" />
          </div>
          <div className="field">
            <label htmlFor="price">Price</label>
            <input id="price" name="price" type="number" step="0.01" min="0" required />
          </div>
          <div className="field">
            <label htmlFor="supplierId">Supplier</label>
            <select id="supplierId" name="supplierId" required defaultValue="">
              <option value="" disabled>
                Select supplier
              </option>
              {data.suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="reorderPoint">Reorder Point</label>
            <input id="reorderPoint" name="reorderPoint" type="number" min="0" defaultValue={20} />
          </div>
          <div className="field">
            <label htmlFor="safetyStock">Safety Stock</label>
            <input id="safetyStock" name="safetyStock" type="number" min="0" defaultValue={10} />
          </div>
          <div className="field">
            <label htmlFor="maxOrderQuantity">Max Order Qty</label>
            <input id="maxOrderQuantity" name="maxOrderQuantity" type="number" min="1" defaultValue={200} />
          </div>
          <div className="field">
            <label htmlFor="budgetCapPerOrder">Budget Cap</label>
            <input id="budgetCapPerOrder" name="budgetCapPerOrder" type="number" min="1" defaultValue={5000} />
          </div>
          <div style={{ alignSelf: "end" }}>
            <button type="submit" className="btn btn-primary">
              Create Product
            </button>
          </div>
        </form>
      </SectionCard>

      {error ? (
        <div className="panel">
          <p style={{ margin: 0, color: "#ffd8d4" }}>{error}</p>
        </div>
      ) : null}

      <SectionCard title="Catalog" subtitle="All configured SKUs in this tenant.">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th>Unit</th>
              <th>Price</th>
              <th>Reorder Point</th>
              <th>Safety</th>
            </tr>
          </thead>
          <tbody>
            {data.products.map((product) => (
              <tr key={product.id}>
                <td className="mono">{product.sku}</td>
                <td>{product.name}</td>
                <td>{product.unit}</td>
                <td>${product.price.toFixed(2)}</td>
                <td>{product.reorderPoint}</td>
                <td>{product.safetyStock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </>
  );
}
