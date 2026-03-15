import type { NextConfig } from "next";

// Keep Next.js config intentionally minimal and explicit for predictable deployments.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
