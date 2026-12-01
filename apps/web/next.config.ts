import type { NextConfig } from "next";

const externalApiOrigin = process.env.EXTERNAL_API_URL;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: [
    "@education-os/api",
    "@education-os/auth",
    "@education-os/config",
    "@education-os/contracts",
    "@education-os/database",
    "@education-os/domain",
    "@education-os/i18n",
    "@education-os/security",
    "@education-os/ui",
    "iconsax-reactjs",
  ],
  async rewrites() {
    if (!externalApiOrigin) {
      return [];
    }
    return [
      {
        source: "/api/:path*",
        destination: `${externalApiOrigin}/api/:path*`,
      },
      {
        source: "/health",
        destination: `${externalApiOrigin}/health`,
      },
      {
        source: "/ready",
        destination: `${externalApiOrigin}/ready`,
      },
      {
        source: "/openapi.json",
        destination: `${externalApiOrigin}/openapi.json`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
