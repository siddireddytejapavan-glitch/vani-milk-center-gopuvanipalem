import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import versionMeta from '@/lib/version-meta.json';
import { APP_NAME, compareVersions, type VersionInfoPayload } from '@/lib/version';

export const dynamic = 'force-dynamic';

export async function GET() {
  const deployedVersion = versionMeta.version || '1.1.0';
  const deployedBuildId = versionMeta.buildId || `${deployedVersion}-build`;
  const deployedAt = versionMeta.deployedAt || new Date().toISOString();

  let latestVersion = deployedVersion;
  let minSupportedVersion = '1.0.0';
  let releaseNotes = 'Automatic updates, COD & Shop UPI QR checkout, and live delivery tracking.';
  let activeDeployedAt = deployedAt;

  if (isDatabaseConfigured()) {
    try {
      const latestRelease = await prisma.appRelease.findFirst({
        where: { isActive: true },
        orderBy: { deployedAt: 'desc' },
        select: {
          version: true,
          minSupportedVersion: true,
          releaseNotes: true,
          deployedAt: true,
        },
      });
      if (latestRelease) {
        if (compareVersions(latestRelease.version, deployedVersion) >= 0) {
          latestVersion = latestRelease.version;
        }
        minSupportedVersion = latestRelease.minSupportedVersion || '1.0.0';
        if (latestRelease.releaseNotes) {
          releaseNotes = latestRelease.releaseNotes;
        }
        activeDeployedAt = latestRelease.deployedAt.toISOString();
      }
    } catch {
      // Fall back silently to static build metadata when offline/DB unreachable
    }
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
