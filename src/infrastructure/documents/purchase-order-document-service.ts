/**
 * Purchase order document generation (PDF + CSV).
 */

import PDFDocument from "pdfkit";
import type { PurchaseOrder, Supplier } from "@/shared/types";

// Define generated document payload used for email attachments.
export interface PurchaseOrderDocuments {
  pdf: Buffer;
  csv: Buffer;
}

// Build both PDF and CSV representations for supplier dispatch.
export async function generatePurchaseOrderDocuments(input: {
  order: PurchaseOrder;
  supplier: Supplier;
}): Promise<PurchaseOrderDocuments> {
  const pdf = await generatePdf(input.order, input.supplier);
  const csv = generateCsv(input.order);
  return { pdf, csv };
}

// Render purchase order summary as PDF binary.
async function generatePdf(order: PurchaseOrder, supplier: Supplier): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks: Buffer[] = [];

    // Accumulate PDF chunks into one binary buffer.
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Render document header and metadata details.
    doc.fontSize(20).text("Purchase Order", { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(11).text(`PO ID: ${order.id}`);
    doc.text(`Supplier: ${supplier.name}`);
    doc.text(`Supplier Email: ${supplier.email}`);
    doc.text(`Status: ${order.status}`);
    doc.text(`Created: ${new Date(order.createdAt).toLocaleString()}`);
    doc.moveDown(1);

    // Render line-item table header.
    doc.fontSize(12).text("Line Items");
    doc.moveDown(0.3);
    doc.fontSize(10).text("SKU", 40, doc.y);
    doc.text("Name", 120, doc.y - 12);
    doc.text("Qty", 320, doc.y - 12);
    doc.text("Unit Cost", 370, doc.y - 12);
    doc.text("Line Total", 460, doc.y - 12);
    doc.moveTo(40, doc.y + 4).lineTo(560, doc.y + 4).stroke();
    doc.moveDown(0.8);

    // Render each order line as one row.
    for (const line of order.lines) {
      doc.text(line.sku, 40, doc.y);
      doc.text(line.name, 120, doc.y - 12, { width: 180 });
      doc.text(`${line.quantity}`, 320, doc.y - 12);
      doc.text(`$${line.unitCost.toFixed(2)}`, 370, doc.y - 12);
      doc.text(`$${line.lineTotal.toFixed(2)}`, 460, doc.y - 12);
      doc.moveDown(0.8);
    }

    // Render grand total section at document end.
    doc.moveDown(1);
    doc.fontSize(12).text(`Total Amount: $${order.totalAmount.toFixed(2)}`, { align: "right" });
    doc.end();
  });
}

// Render purchase order line items as CSV binary.
function generateCsv(order: PurchaseOrder): Buffer {
  const header = "purchase_order_id,sku,name,quantity,unit_cost,line_total";
  const rows = order.lines.map((line) =>
    [order.id, line.sku, escapeCsv(line.name), line.quantity, line.unitCost, line.lineTotal].join(","),
  );
  return Buffer.from([header, ...rows].join("\n"), "utf-8");
}

// Escape CSV fields with double quotes when required.
function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes("\"")) {
    return `"${value.replace(/"/g, "\"\"")}"`;
  }
  return value;
}
