/** @type {import('next').NextConfig} */
const nextConfig = {
  // The only image is a local JPEG. This turns off /_next/image, the route behind several
  // Next.js 14 advisories that are only fixed in later major versions.
  images: { unoptimized: true },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        // Read at build time for `next start`, at startup for `next dev`.
        destination: `${process.env.API_URL || "http://127.0.0.1:8080"}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
