import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the project root unambiguous when Next.js runs from a shared workspace.
  turbopack: { root: process.cwd() },
};

export default nextConfig;
