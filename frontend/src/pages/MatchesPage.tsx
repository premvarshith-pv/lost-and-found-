import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, CheckCircle2, XCircle, ShieldCheck, ArrowRight, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { Match } from '../types';

export const MatchesPage: React.FC = () => {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ matches: Match[] }>('/matches');
      setMatches(res.matches);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const rejectMatch = async (id: string) => {
    await api.post(`/matches/${id}/reject`);
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'REJECTED' } : m)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI-Detected Matches</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Candidate matches ranked by our Semantic Matching Detective. Scores are ranking estimates—complete ownership verification before handover.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading matches...</p>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No candidate matches found yet.
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        m.confidence === 'HIGH'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : m.confidence === 'POSSIBLE'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      Match Score: {m.score}/100 ({m.confidence})
                    </span>
                    <span className="rounded-full bg-blue-600/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      Status: {m.status}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                    {m.lostItem.title} ↔ {m.foundItem.title}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> Lost: {m.lostItem.locationName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> Found: {m.foundItem.locationName}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/matches/${m.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    View Match <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {m.status === 'CANDIDATE' && (
                    <>
                      <Link
                        to={`/matches/${m.id}/verify`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Start Verification
                      </Link>
                      <button
                        onClick={() => rejectMatch(m.id)}
                        className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
                    Matching Reasons
                  </p>
                  <ul className="space-y-1">
                    {m.matchingReasons.map((r, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1.5">
                    Differences / Notes
                  </p>
                  {m.differences.length === 0 ? (
                    <p className="text-xs text-slate-400">No major discrepancies noted.</p>
                  ) : (
                    <ul className="space-y-1">
                      {m.differences.map((d, i) => (
                        <li key={i} className="text-xs text-slate-500 dark:text-slate-400">
                          • {d}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
