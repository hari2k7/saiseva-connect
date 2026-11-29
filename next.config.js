/** @type {import('next').NextConfig} */
const nextConfig = {
  // Local test builds use their own folder (NEXT_DIST_DIR=.next-test, see .apitest/start-test.mjs),
  // so a running `next dev` (which rewrites .next) can't break them. Vercel and npm scripts use .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    serverComponentsExternalPackages: ['idb'],
    outputFileTracingIncludes: {
      '/api/reports/pdf': ['./node_modules/pdfkit/js/**/*', './public/sssso_logo.png'],
    },
  },
};
module.exports = nextConfig;
