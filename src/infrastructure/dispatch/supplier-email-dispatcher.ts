/**
 * Supplier email dispatch service with retry support.
 */

import nodemailer from "nodemailer";
import { getPoSendMaxRetries, getSmtpEnv } from "@/shared/config/env";

// Define attachment payload for dispatch.
export interface DispatchAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

// Dispatch purchase order email with bounded retry attempts.
export async function dispatchSupplierEmail(input: {
  to: string;
  subject: string;
  text: string;
  attachments: DispatchAttachment[];
}): Promise<{ accepted: boolean; attempts: number; error?: string }> {
  const smtp = getSmtpEnv();
  const maxRetries = getPoSendMaxRetries();

  // Validate SMTP settings before attempting network dispatch.
  if (!smtp.host || !smtp.user || !smtp.pass || !smtp.senderEmail) {
    return {
      accepted: false,
      attempts: 0,
      error: "SMTP settings are incomplete.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  let attempt = 0;
  let lastError = "";

  // Retry transient failures up to configured maximum.
  while (attempt < maxRetries) {
    attempt += 1;
    try {
      const info = await transporter.sendMail({
        from: smtp.senderEmail,
        to: input.to,
        subject: input.subject,
        text: input.text,
        attachments: input.attachments,
      });

      if (info.accepted.length > 0) {
        return {
          accepted: true,
          attempts: attempt,
        };
      }

      lastError = "Email provider did not accept recipient.";
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Unknown email dispatch error.";
    }

    // Wait with linear backoff between attempts.
    await delay(attempt * 400);
  }

  return {
    accepted: false,
    attempts: attempt,
    error: lastError || "Email dispatch failed.",
  };
}

// Pause execution for backoff.
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
