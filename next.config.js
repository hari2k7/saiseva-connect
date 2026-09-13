/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/api/reports/pdf': ['./node_modules/pdfkit/js/**/*'],
  },
};
module.exports = nextConfig;
