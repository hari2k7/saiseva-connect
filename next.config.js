/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['idb'],
    outputFileTracingIncludes: {
      '/api/reports/pdf': ['./node_modules/pdfkit/js/**/*', './public/sssso_logo.png'],
    },
  },
};
module.exports = nextConfig;
