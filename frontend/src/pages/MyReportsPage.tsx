import React, { useEffect, useState } from 'react';
import { Trash2, Flag, MapPin, Calendar } from 'lucide-react';
import { api } from '../api/client';
import { FoundItem, LostItem } from '../types';

export const MyReportsPage: React.FC = () => {
  const [lost, setLost] = useState<LostItem[]>([]);
  const [found, setFound] = useState<FoundItem[]>([]);
  const [tab, setTab] = useState<'lost' | 'found'>('lost');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [l, f] = await Promise.all([
        api.get<{ items: LostItem[] }>('/lost-items?mine=true'),
        api.get<{ items: FoundItem[] }>('/found-items?mine=true'),
      ]);
      setLost(l.items);
      setFound(f.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const deleteLost = async (id: string) => {
    await api.delete(`/lost-items/${id}`);
    setLost((prev) => prev.filter((i) => i.id !== id));
    setMsg('Lost item report deleted.');
  };

  const deleteFound = async (id: string) => {
    await api.delete(`/found-items/${id}`);
    setFound((prev) => prev.filter((i) => i.id !== id));
    setMsg('Found item report deleted.');
  };

  const flagItem = async (type: 'lost-items' | 'found-items', id: string) => {
    await api.post(`/${type}/${id}/flag`, { reason: 'Flagged by user for review' });
    setMsg('Report flagged for Campus Administrator review.');
  };

  const items = tab === 'lost' ? lost : found;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your submitted lost and found reports.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => setTab('lost')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
              tab === 'lost' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Lost Items ({lost.length})
          </button>
          <button
            onClick={() => setTab('found')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
              tab === 'found' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Found Items ({found.length})
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading your reports...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No {tab} item reports submitted yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-blue-600/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    {item.category}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {item.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {item.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {item.locationName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />{' '}
                  {new Date('dateLost' in item ? item.dateLost : item.dateFound).toLocaleDateString()}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  onClick={() => flagItem(tab === 'lost' ? 'lost-items' : 'found-items', item.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Flag className="h-3.5 w-3.5" /> Flag
                </button>
                <button
                  onClick={() => (tab === 'lost' ? deleteLost(item.id) : deleteFound(item.id))}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
