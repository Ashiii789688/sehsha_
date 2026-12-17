import type { NextConfig } from "next";

// Sent with every answer: no framing by other sites, no guessing file types.
const securityHeaders = [
  { key: "x-content-type-options", value: "nosniff" },
  { key: "x-frame-options", value: "DENY" },
  { key: "referrer-policy", value: "strict-origin-when-cross-origin" },
  { key: "permissions-policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "content-security-policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
];

// Fonts and the shop's own pictures may be kept by the browser for a week.
const longCache = [{ key: "cache-control", value: "public, max-age=604800" }];

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    { source: "/fonts/:path*", headers: longCache },
    { source: "/products/:path*", headers: longCache },
    { source: "/site/:path*", headers: longCache },
  ],
  redirects: async () => [{ source: "/guide", destination: "/guide/index.html", permanent: false }],
};

export default config;
