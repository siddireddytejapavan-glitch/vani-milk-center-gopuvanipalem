import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { getCurrentAdmin } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import versionMeta from '@/lib/version-meta.json';
import { compareVersions } from '@/lib/version';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const deployedVersion = versionMeta.version || '1.1.0';
    const deployedBuildId = versionMeta.buildId || `${deployedVersion}-build`;
    const deployedAt = versionMeta.deployedAt;

    let releases: Array<{
      id: string;
      version: string;
      buildId: string;
      minSupportedVersion: string;
      releaseNotes: string | null;
      isActive: boolean;
      deployedBy: string | null;
      deployedAt: Date;
    }> = [];
    let dbHealthy = false;

    if (isDatabaseConfigured()) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        dbHealthy = true;
        releases = await prisma.appRelease.findMany({
          orderBy: { deployedAt: 'desc' },
          take: 25,
        });
      } catch {
        dbHealthy = false;
      }
    }

    const activeRelease = releases.find((r) => r.isActive) || null;
    const latestVersion =
      activeRelease && compareVersions(activeRelease.version, deployedVersion) >= 0
        ? activeRelease.version
        : deployedVersion;

    const res = NextResponse.json({
      current: {
        version: deployedVersion,
        buildId: deployedBuildId,
        deployedAt,
        latestVersion,
        minSupportedVersion: activeRelease?.minSupportedVersion || '1.0.0',
        releaseNotes:
          activeRelease?.releaseNotes ||
          'Automatic PWA & desktop updates, COD and Shop UPI QR payment verification.',
        status:
          compareVersions(deployedVersion, latestVersion) < 0 ? 'update_available' : 'up_to_date',
      },
      health: {
        databaseConnected: dbHealthy,
        httpsRequired: true,
        serviceWorkerReady: true,
        checkedAt: new Date().toISOString(),
      },
      releases,
    });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error('Error loading admin version status:', error);
    return NextResponse.json({ error: 'Failed to load version info' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const body = await request.json();
    const version = String(body.version || '').trim();
    const minSupportedVersion = String(body.minSupportedVersion || '1.0.0').trim();
    const releaseNotes = String(body.releaseNotes || '').trim();

    if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/.test(version)) {
      return NextResponse.json(
        { error: 'Version must follow semantic format (e.g. 1.1.0 or 1.2.0).' },
        { status: 400 }
      );
    }

    if (!/^\d+\.\d+\.\d+$/.test(minSupportedVersion)) {
      return NextResponse.json(
        { error: 'Minimum supported version must follow x.y.z format (e.g. 1.0.0).' },
        { status: 400 }
      );
    }

    const release = await prisma.$transaction(async (tx) => {
      await tx.appRelease.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
      return tx.appRelease.create({
        data: {
          version,
          buildId: versionMeta.buildId || `${version}-manual`,
          minSupportedVersion,
          releaseNotes: releaseNotes || 'Routine application update and improvements.',
          isActive: true,
          deployedBy: admin.name || admin.email,
        },
      });
    });

    await recordAuditLog({
      actorRole: 'ADMIN',
      actorId: admin.userId,
      action: 'PUBLISH_APP_RELEASE',
      entityType: 'AppRelease',
      entityId: release.id,
      details: `Published app release v${version} (min supported v${minSupportedVersion})`,
    });

    revalidateTag('version');
    revalidatePath('/admin/updates');

    const res = NextResponse.json(
      {
        message: `Published release v${version}`,
        release,
      },
      { status: 201 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error('Error publishing release:', error);
    return NextResponse.json({ error: 'Failed to publish release' }, { status: 500 });
  }
}
