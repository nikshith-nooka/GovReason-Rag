/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  // Static pages only: Cloudflare serves them, and the Worker (cloudflare/) answers /api/*.
  output: "export",
  images: { unoptimized: true },
  // The About page reads ../../eval/metrics.json, so the repository root is the project root for the bundler.
  turbopack: { root: path.join(__dirname, "../..") },
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // `next dev` only: send /api to `npx wrangler@4 dev` (the Worker with the API), see README.
  ...(process.env.NODE_ENV === "development" && {
    async rewrites() {
      return [{ source: "/api/:path*", destination: `${process.env.API_URL || "http://127.0.0.1:8787"}/api/:path*` }];
    },
  }),
};

module.exports = nextConfig;
