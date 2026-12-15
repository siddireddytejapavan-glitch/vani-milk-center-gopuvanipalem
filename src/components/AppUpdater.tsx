'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { RefreshCw, CheckCircle2, X, Sparkles } from 'lucide-react';
import {
  CLIENT_APP_VERSION,
  CLIENT_BUILD_ID,
  compareVersions,
  type VersionInfoPayload,
} from '@/lib/version';

const SESSION_RELOADED_BUILD_KEY = 'vmc_reloaded_for_build';
const SESSION_DISMISSED_BUILD_KEY = 'vmc_dismissed_build';
const SESSION_UPDATED_NOTICE_KEY = 'vmc_updated_notice';

function isSensitiveFlowActive(pathname: string): boolean {
  if (typeof window === 'undefined') return true;

  // Never interrupt checkout, tracking payment confirmation, or active form editing
  if (pathname === '/cart' || pathname.startsWith('/track/')) {
    return true;
  }
  if (pathname.startsWith('/admin') || pathname.startsWith('/delivery')) {
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT')
    ) {
      return true;
    }
  }

  // Protect any page where customer is currently typing into an input
  const activeEl = document.activeElement;
  if (
    activeEl &&
    (activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'SELECT')
  ) {
    return true;
  }

  return false;
}

export default function AppUpdater() {
  const pathname = usePathname() || '/';
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<{
    version: string;
    buildId: string;
    notes: string;
  } | null>(null);
  const [updatedBanner, setUpdatedBanner] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const lastCheckAtRef = useRef<number>(0);
  const lastInteractionAtRef = useRef<number>(Date.now());
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // Track last user interaction so background auto-updates never interrupt active typing/tapping
  useEffect(() => {
    const bumpInteraction = () => {
      lastInteractionAtRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bumpInteraction, { passive: true });
    window.addEventListener('keydown', bumpInteraction, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', bumpInteraction);
      window.removeEventListener('keydown', bumpInteraction);
    };
  }, []);

  // Show post-update confirmation toast once if we just updated
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem(SESSION_UPDATED_NOTICE_KEY);
      if (raw) {
        sessionStorage.removeItem(SESSION_UPDATED_NOTICE_KEY);
        const parsed = JSON.parse(raw) as { from?: string; to?: string };
        setUpdatedBanner({
          from: parsed.from || CLIENT_APP_VERSION,
          to: parsed.to || CLIENT_APP_VERSION,
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const performSafeReload = useCallback(
    async (targetVersion: string, targetBuildId: string, worker: ServiceWorker | null) => {
      if (isApplying) return;
      try {
        const alreadyReloaded = sessionStorage.getItem(SESSION_RELOADED_BUILD_KEY);
        if (alreadyReloaded === targetBuildId) {
          return;
        }
        setIsApplying(true);
        sessionStorage.setItem(SESSION_RELOADED_BUILD_KEY, targetBuildId);
        sessionStorage.setItem(
          SESSION_UPDATED_NOTICE_KEY,
          JSON.stringify({ from: CLIENT_APP_VERSION, to: targetVersion })
        );
      } catch {
        setIsApplying(true);
      }

      if (worker) {
        worker.postMessage({ type: 'SKIP_WAITING' });
      }

      // Clear stale browser caches if service worker is inactive/updating
      if ('caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((k) => k.startsWith('vani-milk-center-'))
              .map((k) => caches.delete(k))
          );
        } catch {
          // Ignore cache deletion error
        }
      }

      // If Electron Desktop shell provides cache-clear reload hook, use it cleanly
      const desktopBridge = (
        window as unknown as {
          vaniDesktop?: { clearCacheAndReload?: () => Promise<void> };
        }
      ).vaniDesktop;
      if (desktopBridge?.clearCacheAndReload) {
        await desktopBridge.clearCacheAndReload();
        return;
      }

      window.location.reload();
    },
    [isApplying]
  );

  const checkForUpdates = useCallback(async () => {
    if (typeof window === 'undefined') return;
    if (navigator.onLine === false) return;

    const now = Date.now();
    // Throttle checks to at most once every 60 seconds
    if (now - lastCheckAtRef.current < 60_000) return;
    lastCheckAtRef.current = now;

    // 1. Trigger browser service worker update check safely
    if (swRegRef.current) {
      swRegRef.current.update().catch(() => {});
    }

    // 2. Check server version endpoint (no-store)
    try {
      const res = await fetch('/api/version', { cache: 'no-store' });
      if (!res.ok) return;
      const info = (await res.json()) as VersionInfoPayload;

      const versionBehind = compareVersions(CLIENT_APP_VERSION, info.version) < 0;
      const buildChanged =
        Boolean(info.buildId) &&
        info.buildId !== CLIENT_BUILD_ID &&
        !CLIENT_BUILD_ID.endsWith('initial');
      const newerPublished = compareVersions(CLIENT_APP_VERSION, info.latestVersion) < 0;

      if (!versionBehind && !buildChanged && !newerPublished) {
        return;
      }

      const targetVersion = info.latestVersion || info.version || CLIENT_APP_VERSION;
      const targetBuild = info.buildId || targetVersion;

      // Never reload twice for the same build
      try {
        if (sessionStorage.getItem(SESSION_RELOADED_BUILD_KEY) === targetBuild) {
          return;
        }
        if (sessionStorage.getItem(SESSION_DISMISSED_BUILD_KEY) === targetBuild) {
          return;
        }
      } catch {
        // Ignore storage error
      }

      const canAutoApplyQuietly =
        (versionBehind || buildChanged) &&
        !isSensitiveFlowActive(pathname) &&
        Date.now() - lastInteractionAtRef.current > 10_000;

      if (canAutoApplyQuietly) {
        await performSafeReload(targetVersion, targetBuild, swRegRef.current?.waiting || waitingWorker);
        return;
      }

      setAvailableUpdate({
        version: targetVersion,
        buildId: targetBuild,
        notes: info.releaseNotes || 'New improvements ready.',
      });
    } catch {
      // Fail silently when offline or network unstable
    }
  }, [pathname, performSafeReload, waitingWorker]);

  // Register Service Worker & wire automatic checks
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          swRegRef.current = registration;

          if (registration.waiting) {
            setWaitingWorker(registration.waiting);
            setAvailableUpdate((prev) =>
              prev || {
                version: CLIENT_APP_VERSION,
                buildId: `${CLIENT_APP_VERSION}-sw`,
                notes: 'A fresh version is downloaded and ready.',
              }
            );
          }

          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(newWorker);
                const swBuildTag = `${CLIENT_APP_VERSION}-sw-${Date.now().toString(36).slice(-4)}`;
                setAvailableUpdate((prev) =>
                  prev || {
                    version: CLIENT_APP_VERSION,
                    buildId: swBuildTag,
                    notes: 'Updated offline and UI files are ready.',
                  }
                );
              }
            });
          });
        })
        .catch(() => {});
    }

    const initialTimer = setTimeout(() => {
      checkForUpdates();
    }, 3500);

    const intervalTimer = setInterval(() => {
      if (!document.hidden) {
        checkForUpdates();
      }
    }, 5 * 60_000);

    const onVisibility = () => {
      if (!document.hidden) {
        checkForUpdates();
      }
    };
    const onOnline = () => {
      lastCheckAtRef.current = 0;
      checkForUpdates();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [checkForUpdates]);

  const handleDismissAvailable = () => {
    if (availableUpdate) {
      try {
        sessionStorage.setItem(SESSION_DISMISSED_BUILD_KEY, availableUpdate.buildId);
      } catch {
        // Ignore
      }
    }
    setAvailableUpdate(null);
  };

  if (!availableUpdate && !updatedBanner) return null;

  return (
    <>
      {availableUpdate && (
        <div
          role="status"
          aria-live="polite"
          data-testid="app-update-prompt"
          className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:max-w-sm z-50 bg-[#1E5FA8] text-white rounded-2xl shadow-xl border border-sky-400/30 p-4 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-extrabold text-sm">
                  A new version of VANI MILK CENTER is available.
                </p>
                <p className="text-sky-100 mt-0.5">
                  v{availableUpdate.version} ready — cart &amp; session stay preserved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissAvailable}
              aria-label="Dismiss update prompt"
              className="p-1 text-sky-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDismissAvailable}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              disabled={isApplying}
              onClick={() =>
                performSafeReload(
                  availableUpdate.version,
                  availableUpdate.buildId,
                  waitingWorker
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2E9E5B] hover:bg-[#237D47] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Update Now</span>
            </button>
          </div>
        </div>
      )}

      {updatedBanner && !availableUpdate && (
        <div
          role="status"
          aria-live="polite"
          data-testid="app-updated-banner"
          className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:max-w-sm z-50 bg-[#E9F7EF] text-[#165c33] rounded-2xl shadow-lg border border-[#2E9E5B]/35 p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <CheckCircle2 className="w-5 h-5 text-[#2E9E5B] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-extrabold text-sm">VANI MILK CENTER has been updated!</p>
              <p className="mt-0.5 text-[#165c33]/85">
                Version: v{updatedBanner.to} · Active cart &amp; login preserved.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUpdatedBanner(null)}
            aria-label="Dismiss update notification"
            className="p-1 text-[#218048] hover:text-[#165c33] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
