import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output: the production server runs from .next/standalone
  // with a plain `node server.js`, which keeps the small VPS deployment simple.
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
