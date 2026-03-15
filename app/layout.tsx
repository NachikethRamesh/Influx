/**
 * Root layout for Influx app.
 */

import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

// Load distinct primary font to avoid default dashboard typography.
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
});

// Load monospace accent font for operational metrics and SKU values.
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  weight: ["400", "500"],
});

// Define static metadata for application shell.
export const metadata: Metadata = {
  title: "Influx Inventory Platform",
  description: "Modular inventory and auto-replenishment platform for SMB teams.",
};

// Render shared HTML body with global font variables.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${archivo.variable} ${plexMono.variable}`}>{children}</body>
    </html>
  );
}
