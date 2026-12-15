import versionMeta from './version-meta.json';

export const APP_NAME = 'Vani Milk Center';

export const CLIENT_APP_VERSION =
  process.env.NEXT_PUBLIC_APP_VERSION || versionMeta.version || '1.1.0';

export const CLIENT_BUILD_ID =
  process.env.NEXT_PUBLIC_BUILD_ID || versionMeta.buildId || `${CLIENT_APP_VERSION}-build`;

export const CLIENT_DEPLOYED_AT =
  process.env.NEXT_PUBLIC_DEPLOYED_AT || versionMeta.deployedAt;

export interface VersionInfoPayload {
  appName: string;
  version: string;
  buildId: string;
  latestVersion: string;
  minSupportedVersion: string;
  releaseNotes: string;
  deployedAt: string;
  platforms: {
    web: string;
    pwa: string;
    android: string;
    desktop: string;
  };
}

/**
 * Simple semantic version comparison: returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}
