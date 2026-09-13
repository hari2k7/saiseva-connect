/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    outputFileTracingIncludes: {
      '/api/reports/pdf': ['./node_modules/pdfkit/js/**/*'],
    },
  },
};
module.exports = nextConfig;
