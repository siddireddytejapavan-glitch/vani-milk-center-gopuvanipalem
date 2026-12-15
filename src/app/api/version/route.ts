import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import versionMeta from '@/lib/version-meta.json';
import { APP_NAME, compareVersions, type VersionInfoPayload } from '@/lib/version';

export const dynamic = 'force-dynamic';

const getCachedLatestRelease = unstable_cache(
  async () => {
    if (!isDatabaseConfigured()) return null;
    try {
      return await prisma.appRelease.findFirst({
        where: { isActive: true },
        orderBy: { deployedAt: 'desc' },
        select: {
          version: true,
          minSupportedVersion: true,
          releaseNotes: true,
          deployedAt: true,
        },
      });
    } catch {
      return null;
    }
  },
  ['app-version-latest-release'],
  { revalidate: 30, tags: ['version'] }
);

export async function GET() {
  const deployedVersion = versionMeta.version || '1.1.0';
  const deployedBuildId = versionMeta.buildId || `${deployedVersion}-build`;
  const deployedAt = versionMeta.deployedAt || new Date().toISOString();

  let latestVersion = deployedVersion;
  let minSupportedVersion = '1.0.0';
  let releaseNotes = 'Automatic updates, COD & Shop UPI QR checkout, and live delivery tracking.';
  let activeDeployedAt = deployedAt;

  const latestRelease = await getCachedLatestRelease();
  if (latestRelease) {
    if (compareVersions(latestRelease.version, deployedVersion) >= 0) {
      latestVersion = latestRelease.version;
    }
    minSupportedVersion = latestRelease.minSupportedVersion || '1.0.0';
    if (latestRelease.releaseNotes) {
      releaseNotes = latestRelease.releaseNotes;
    }
    activeDeployedAt =
      latestRelease.deployedAt instanceof Date
        ? latestRelease.deployedAt.toISOString()
        : String(latestRelease.deployedAt);
  }

  const payload: VersionInfoPayload = {
    appName: APP_NAME,
    version: deployedVersion,
    buildId: deployedBuildId,
    latestVersion,
    minSupportedVersion,
    releaseNotes,
    deployedAt: activeDeployedAt,
    platforms: {
      web: 'auto',
      pwa: 'service-worker',
      android: 'capacitor-live-and-play',
      desktop: 'electron-live-sync',
    },
  };

  const res = NextResponse.json(payload);
  res.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res;
}
