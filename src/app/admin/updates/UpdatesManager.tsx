'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  Server,
  ShieldCheck,
  Smartphone,
  Monitor,
  Loader2,
  Send,
  AlertCircle,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface ReleaseItem {
  id: string;
  version: string;
  buildId: string;
  minSupportedVersion: string;
  releaseNotes: string | null;
  isActive: boolean;
  deployedBy: string | null;
  deployedAt: string;
}

interface AdminVersionResponse {
  current: {
    version: string;
    buildId: string;
    deployedAt: string;
    latestVersion: string;
    minSupportedVersion: string;
    releaseNotes: string;
    status: string;
  };
  health: {
    databaseConnected: boolean;
    httpsRequired: boolean;
    serviceWorkerReady: boolean;
    checkedAt: string;
  };
  releases: ReleaseItem[];
}

export default function UpdatesManager() {
  const [data, setData] = useState<AdminVersionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [versionInput, setVersionInput] = useState('1.1.0');
  const [minSupportedInput, setMinSupportedInput] = useState('1.0.0');
  const [notesInput, setNotesInput] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/version', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as AdminVersionResponse;
        setData(json);
        setVersionInput(json.current.latestVersion || json.current.version);
        setMinSupportedInput(json.current.minSupportedVersion || '1.0.0');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setPublishing(true);
    try {
      const res = await fetch('/api/admin/version', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: versionInput.trim(),
          minSupportedVersion: minSupportedInput.trim(),
          releaseNotes: notesInput.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to publish release.');
      }
      setFeedback({ type: 'success', text: json.message || 'Release published successfully.' });
      setNotesInput('');
      await loadData();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to publish release',
      });
    } finally {
      setPublishing(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1E5FA8] mx-auto" />
        <p className="text-sm font-bold text-slate-500 mt-3">Loading version status...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-xl font-black text-slate-900">
            Application Version &amp; Auto-Updates
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Monitor deployed build versions, PWA/desktop synchronization, and publish release notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Status Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              Current Deployed
            </span>
            <p className="text-2xl font-black text-[#1E5FA8]">v{data.current.version}</p>
            <p className="text-[11px] font-mono text-slate-500 truncate">
              Build: {data.current.buildId}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              Latest Available
            </span>
            <p className="text-2xl font-black text-[#2E9E5B]">v{data.current.latestVersion}</p>
            <p className="text-[11px] font-semibold text-slate-600">
              Min supported: v{data.current.minSupportedVersion}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <Server className="w-3.5 h-3.5" />
              <span>Deployment Health</span>
            </span>
            <div className="flex items-center gap-1.5 pt-1">
              <CheckCircle2
                className={`w-5 h-5 ${
                  data.health.databaseConnected ? 'text-[#2E9E5B]' : 'text-rose-500'
                }`}
              />
              <span className="font-extrabold text-sm text-slate-900">
                {data.health.databaseConnected ? 'Healthy & Synced' : 'DB Offline'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Deployed: {formatDate(data.current.deployedAt)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Client Platforms</span>
            </span>
            <div className="text-xs font-bold text-slate-800 space-y-1 pt-1">
              <p className="flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[#1E5FA8]" />
                <span>Desktop Web / Electron: Auto</span>
              </p>
              <p className="flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#2E9E5B]" />
                <span>Mobile PWA / Android: SW Sync</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Publish New Release Metadata */}
      <form
        onSubmit={handlePublishRelease}
        className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs"
      >
        <h3 className="text-base font-extrabold text-slate-900">
          Broadcast Release Update Metadata
        </h3>
        <p className="text-xs text-slate-600">
          Recording a newer release version notifies connected desktop browsers, PWAs, and mobile apps to refresh safely when idle (never interrupting active checkout).
        </p>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Release Version (x.y.z)
            </label>
            <input
              type="text"
              required
              value={versionInput}
              onChange={(e) => setVersionInput(e.target.value)}
              placeholder="1.1.0"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Minimum Supported Version
            </label>
            <input
              type="text"
              required
              value={minSupportedInput}
              onChange={(e) => setMinSupportedInput(e.target.value)}
              placeholder="1.0.0"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Release Notes
          </label>
          <input
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="e.g. Updated UPI payment flow and mobile speed improvements"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={publishing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E5FA8] hover:bg-[#164A85] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
        >
          {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Publish Release Notice</span>
        </button>
      </form>

      {/* Update History */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
        <h3 className="text-base font-extrabold text-slate-900">Update History</h3>
        {!data?.releases?.length ? (
          <p className="text-xs text-slate-500">
            No manual release notices published yet. Automatic GitHub/Vercel deployments sync every push via build hash ({data?.current.buildId}).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Version</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Notes</th>
                  <th className="py-2 pr-3">Published By</th>
                  <th className="py-2">Deployed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.releases.map((rel) => (
                  <tr key={rel.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#1E5FA8]">
                      v{rel.version}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          rel.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rel.isActive ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{rel.releaseNotes || '—'}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{rel.deployedBy || 'System'}</td>
                    <td className="py-2.5 text-slate-500">{formatDate(rel.deployedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
