import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // No image optimiser endpoint: pages use plain <picture> and <img>.
  images: { unoptimized: true },
  // `npm run check` lints on its own, with zero warnings allowed.
  eslint: { ignoreDuringBuilds: true },
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
};

export default nextConfig;
