/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['idb'],
    outputFileTracingIncludes: {
      '/api/reports/pdf': ['./node_modules/pdfkit/js/**/*'],
    },
  },
};
module.exports = nextConfig;
