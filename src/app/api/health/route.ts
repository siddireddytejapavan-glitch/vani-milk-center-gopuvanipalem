import { NextResponse } from 'next/server';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import versionMeta from '@/lib/version-meta.json';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  let dbStatus: 'connected' | 'unconfigured' | 'unreachable' = 'unconfigured';

  if (isDatabaseConfigured()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch {
      dbStatus = 'unreachable';
    }
  }

  const latencyMs = Date.now() - startedAt;
  const healthy = dbStatus !== 'unreachable';

  const res = NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'vani-milk-center',
      version: versionMeta.version,
      buildId: versionMeta.buildId,
      database: dbStatus,
      latencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
