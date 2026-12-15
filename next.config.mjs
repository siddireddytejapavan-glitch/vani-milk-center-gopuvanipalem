import fs from 'fs';
import path from 'path';

const pkgPath = path.resolve(process.cwd(), 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const versionMetaPath = path.resolve(process.cwd(), 'src', 'lib', 'version-meta.json');
let versionMeta = {
  version: pkg.version || '1.1.0',
  buildId: `${pkg.version || '1.1.0'}-local`,
  deployedAt: new Date().toISOString(),
};
if (fs.existsSync(versionMetaPath)) {
  try {
    versionMeta = { ...versionMeta, ...JSON.parse(fs.readFileSync(versionMetaPath, 'utf8')) };
  } catch {
    // Fallback to default versionMeta
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_APP_VERSION: versionMeta.version,
    NEXT_PUBLIC_BUILD_ID: versionMeta.buildId,
    NEXT_PUBLIC_DEPLOYED_AT: versionMeta.deployedAt,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, must-revalidate',
          },
        ],
      },
      {
        source: '/admin/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, must-revalidate',
          },
        ],
      },
      {
        source: '/delivery/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, must-revalidate',
          },
        ],
      },
      {
        source: '/api/version',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
