import React from 'react';
import { prisma, isDatabaseConfigured } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { ClipboardList } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminAuditLogsPage() {
  let logs: Array<{
    id: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string | null;
    details: string | null;
    createdAt: Date;
    adminUser?: { name: string; email: string } | null;
  }> = [];

  if (isDatabaseConfigured()) {
    try {
      logs = await prisma.auditLog.findMany({
        include: {
          adminUser: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    } catch {
      logs = [];
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#1E5FA8]" />
          <span>Admin &amp; Delivery Audit Logs</span>
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Immutable log of product edits, order assignments, token activations, inventory updates, and status changes.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
        {logs.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No audit entries recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {log.adminUser?.name || log.actorRole}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#1E5FA8]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {log.entityType} {log.entityId ? `#${log.entityId.slice(-6)}` : ''}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                      {log.details || '—'}
                    </td>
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
