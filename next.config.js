/** @type {import('next').NextConfig} */
// Static export for GitHub Pages. The site lives at /<repo-name>/ so every URL
// needs that prefix. Set NEXT_PUBLIC_APP_BASE="" if you ever use a custom domain.
const base = process.env.NEXT_PUBLIC_APP_BASE ?? '/rrcc-crm'

const nextConfig = {
  output: 'export',
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_APP_BASE: base },
}

module.exports = nextConfig
