/**
 * Environment configuration access helpers.
 */

// Resolve whether app should run against in-memory repository mode.
export function isInMemoryDbEnabled(): boolean {
  return process.env.USE_IN_MEMORY_DB !== "false";
}

// Return Supabase settings and whether they are configured for runtime use.
export function getSupabaseEnv() {
  const url = process.env.SUPABASE_URL ?? "";
  const anonKey = process.env.SUPABASE_ANON_KEY ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  return {
    url,
    anonKey,
    serviceRoleKey,
    configured: Boolean(url && anonKey && serviceRoleKey),
  };
}

// Return SMTP configuration for supplier dispatch.
export function getSmtpEnv() {
  return {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    senderEmail: process.env.PO_SENDER_EMAIL ?? "",
  };
}

// Return cron endpoint secret value.
export function getCronSecret(): string {
  return process.env.CRON_SECRET ?? "";
}

// Return max retry count for PO dispatch attempts.
export function getPoSendMaxRetries(): number {
  return Number(process.env.PO_SEND_MAX_RETRIES ?? 3);
}

// Return OpenAI settings for recommendation explanations.
export function getOpenAiEnv() {
  return {
    apiKey: process.env.OPENAI_API_KEY ?? "",
    model: process.env.OPENAI_MODEL ?? "gpt-5-mini",
  };
}
