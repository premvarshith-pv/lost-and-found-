import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { ShieldAlert, CheckCircle2, Users, Flag } from 'lucide-react';
import { api } from '../api/client';
import { AdminAnalytics, RecoveryRequest, User } from '../types';

export const AdminDashboardPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [recoveries, setRecoveries] = useState<RecoveryRequest[]>([]);
  const [users, setUsers] = useState<(User & { _count?: { lostItems: number; foundItems: number } })[]>([]);
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [anRes, recRes, userRes] = await Promise.all([
      api.get<{ analytics: AdminAnalytics }>('/admin/analytics'),
      api.get<{ recoveries: RecoveryRequest[] }>('/recovery'),
      api.get<{ users: (User & { _count?: { lostItems: number; foundItems: number } })[] }>('/admin/users'),
    ]);
    setAnalytics(anRes.analytics);
    setRecoveries(recRes.recoveries);
    setUsers(userRes.users);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const approveRecovery = async (id: string) => {
    await api.patch(`/admin/recovery/${id}/approve`, {
      notes: 'Verified and approved by Campus Administrator.',
    });
    setMsg('Sensitive item recovery approved.');
    await load();
  };

  const pendingRecoveries = recoveries.filter((r) => r.status === 'PENDING_APPROVAL');

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-600 dark:text-violet-400">
          <ShieldAlert className="h-3.5 w-3.5" />
          Campus Administrator Console
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          Platform Oversight &amp; Analytics
        </h1>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          {msg}
        </div>
      )}

      {analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Total Reports</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{analytics.totalReports}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {analytics.totalLost} Lost • {analytics.totalFound} Found
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Recovered Items</p>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{analytics.totalRecovered}</p>
            <p className="mt-1 text-[11px] text-slate-400">Recovery Rate: {analytics.recoveryRate}%</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Average Match Score</p>
            <p className="mt-2 text-2xl font-bold text-blue-600">{analytics.avgMatchScore}/100</p>
            <p className="mt-1 text-[11px] text-slate-400">{analytics.totalMatches} total matches</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Pending Approvals &amp; Flags</p>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {analytics.pendingApprovals + analytics.flaggedReports}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {analytics.pendingApprovals} approvals • {analytics.flaggedReports} flagged
            </p>
          </div>
        </div>
      )}

      {/* Chart + Pending Approvals */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Most Common Lost-Item Categories
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.commonCategories || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Sensitive Item Approval Queue ({pendingRecoveries.length})
          </h2>
          {pendingRecoveries.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No sensitive claims awaiting approval right now.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingRecoveries.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.match?.lostItem.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      Claimant: {r.claimant?.name} • {r.match?.lostItem.category}
                    </p>
                  </div>
                  <button
                    onClick={() => approveRecovery(r.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Campus Users */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Registered Campus Users ({users.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Email</th>
                <th className="pb-2 font-medium">Role</th>
                <th className="pb-2 font-medium">Department</th>
                <th className="pb-2 font-medium">Reports</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-semibold text-slate-900 dark:text-white">{u.name}</td>
                  <td className="py-2.5 text-slate-500">{u.email}</td>
                  <td className="py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        u.role === 'ADMIN'
                          ? 'bg-violet-500/10 text-violet-600'
                          : 'bg-blue-500/10 text-blue-600'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-500">{u.department}</td>
                  <td className="py-2.5 text-slate-500">
                    {u._count?.lostItems || 0} lost / {u._count?.foundItems || 0} found
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
