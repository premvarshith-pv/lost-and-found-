import React, { useEffect, useState } from 'react';
import { PackageCheck, MapPin, Calendar, CheckCircle2, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import { CampusLocation, RecoveryRequest } from '../types';

export const RecoveryPage: React.FC = () => {
  const [recoveries, setRecoveries] = useState<RecoveryRequest[]>([]);
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduleInputs, setScheduleInputs] = useState<Record<string, { location: string; time: string }>>({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [recRes, locRes] = await Promise.all([
        api.get<{ recoveries: RecoveryRequest[] }>('/recovery'),
        api.get<{ locations: CampusLocation[] }>('/campus-locations'),
      ]);
      setRecoveries(recRes.recoveries);
      setLocations(locRes.locations.filter((l) => l.isSafeHandover));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const scheduleHandover = async (id: string) => {
    const input = scheduleInputs[id] || {
      location: locations[0]?.name || 'Student Union & Lost-and-Found Desk',
      time: 'Tomorrow at 2:00 PM',
    };
    await api.post(`/recovery/${id}/schedule`, {
      handoverLocation: input.location,
      handoverTime: input.time,
    });
    setMsg('Handover scheduled and other party notified!');
    await load();
  };

  const confirmRecovery = async (id: string) => {
    await api.post(`/recovery/${id}/confirm`);
    setMsg('Recovery confirmation recorded!');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Recovery Center</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Coordinate safe campus handovers and confirm item returns. Items are never marked recovered without explicit confirmation.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading recovery requests...</p>
      ) : recoveries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No active recovery requests yet. Complete ownership verification on a match to begin.
        </div>
      ) : (
        <div className="space-y-4">
          {recoveries.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-5 w-5 text-blue-600" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {r.match?.lostItem.title || 'Recovered Item'}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Category: {r.match?.lostItem.category} • Storage: {r.match?.foundItem.storageLocation}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    r.status === 'CONFIRMED'
                      ? 'bg-emerald-500/10 text-emerald-600'
                      : r.status === 'PENDING_APPROVAL'
                      ? 'bg-amber-500/10 text-amber-600'
                      : 'bg-blue-500/10 text-blue-600'
                  }`}
                >
                  {r.status}
                </span>
              </div>

              {r.status === 'PENDING_APPROVAL' && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  Awaiting Campus Administrator approval for this sensitive/high-value item.
                </div>
              )}

              {r.handoverLocation && (
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-500" /> {r.handoverLocation}
                  </span>
                  {r.handoverTime && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-violet-500" /> {r.handoverTime}
                    </span>
                  )}
                </div>
              )}

              {r.status === 'APPROVED' && (
                <div className="mt-4 grid gap-3 sm:grid-cols-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <select
                    value={scheduleInputs[r.id]?.location || locations[0]?.name || ''}
                    onChange={(e) =>
                      setScheduleInputs((prev) => ({
                        ...prev,
                        [r.id]: {
                          location: e.target.value,
                          time: prev[r.id]?.time || 'Tomorrow at 2:00 PM',
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.name}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="e.g., Tomorrow at 2:00 PM"
                    value={scheduleInputs[r.id]?.time ?? 'Tomorrow at 2:00 PM'}
                    onChange={(e) =>
                      setScheduleInputs((prev) => ({
                        ...prev,
                        [r.id]: {
                          location: prev[r.id]?.location || locations[0]?.name || '',
                          time: e.target.value,
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    onClick={() => scheduleHandover(r.id)}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    Schedule Handover
                  </button>
                </div>
              )}

              {(r.status === 'HANDOVER_SCHEDULED' || r.status === 'RETURNED') && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    Confirmations: Claimant ({r.claimantConfirmed ? 'Yes' : 'Pending'}) • Finder (
                    {r.finderConfirmed ? 'Yes' : 'Pending'})
                  </div>
                  <button
                    onClick={() => confirmRecovery(r.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Confirm Item Returned
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
