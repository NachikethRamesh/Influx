/**
 * AI explanation service for reorder recommendations.
 */

import { getOpenAiEnv } from "@/shared/config/env";
import type { Product } from "@/shared/types";

// Generate operator-facing explanation text for a recommendation.
export async function generateRecommendationExplanation(input: {
  product: Product;
  currentStock: number;
  demandRate: number;
  recommendedQuantity: number;
  reasonCodes: string[];
  policyChecks: string[];
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
}): Promise<string> {
  const env = getOpenAiEnv();

  // Return deterministic fallback explanation when API key is not configured.
  if (!env.apiKey) {
    return [
      `SKU ${input.product.sku} recommendation set to ${input.recommendedQuantity} ${input.product.unit}.`,
      `Current stock: ${input.currentStock}.`,
      `Demand rate: ${input.demandRate.toFixed(2)} per day.`,
      `Risk level: ${input.riskLevel}.`,
      `Reasons: ${input.reasonCodes.join(", ") || "N/A"}.`,
      `Policy checks: ${input.policyChecks.join(", ") || "N/A"}.`,
    ].join(" ");
  }

  // Ask model for concise, audit-friendly explanation text through Responses API.
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.apiKey}`,
    },
    body: JSON.stringify({
      model: env.model,
      temperature: 0.2,
      input: [
        {
          role: "system",
          content:
            "You explain inventory replenishment decisions for operations users. Be concise, factual, and include risk implications and guardrail checks.",
        },
        {
          role: "user",
          content: JSON.stringify(input),
        },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    return `Explanation generation unavailable: ${body.slice(0, 160)}`;
  }

  const body = (await response.json()) as { output_text?: string };
  // Fall back gracefully when model returns no text payload.
  return body.output_text?.trim() || "No explanation generated.";
}
