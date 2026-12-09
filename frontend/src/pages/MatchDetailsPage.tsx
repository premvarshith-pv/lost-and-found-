import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  MapPin,
  Calendar,
} from 'lucide-react';
import { api } from '../api/client';
import { Match } from '../types';

export const MatchDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get<{ match: Match }>(`/matches/${id}`)
      .then((res) => setMatch(res.match))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleReject = async () => {
    if (!id) return;
    await api.post(`/matches/${id}/reject`);
    navigate('/matches');
  };

  if (loading) return <p className="text-sm text-slate-500">Loading match details...</p>;
  if (error || !match) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || 'Match not found'}
      </div>
    );
  }

  const weights = [
    { label: 'Category Compatibility (15%)', score: match.categoryScore },
    { label: 'Description Similarity (25%)', score: match.descriptionScore },
    { label: 'Visual / Image Similarity (25%)', score: match.imageScore },
    { label: 'Color & Features (15%)', score: match.featuresScore },
    { label: 'Location Proximity (10%)', score: match.locationScore },
    { label: 'Time Proximity (10%)', score: match.timeScore },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Matches
        </Link>
        <div className="flex items-center gap-2">
          {match.status === 'CANDIDATE' && (
            <>
              <Link
                to={`/matches/${match.id}/verify`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white"
              >
                <ShieldCheck className="h-4 w-4" /> Start Ownership Verification
              </Link>
              <button
                onClick={handleReject}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
              >
                <XCircle className="h-4 w-4" /> Reject Match
              </button>
            </>
          )}
        </div>
      </div>

      {/* Match Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/10 px-3 py-1 text-xs font-bold text-blue-600 dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              {match.score}/100 — {match.confidence} Candidate ({match.aiSource} Mode)
            </span>
            <h1 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
              {match.lostItem.title} ↔ {match.foundItem.title}
            </h1>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Status: {match.status}
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{match.explanation}</p>
      </div>

      {/* Side-by-side comparison */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="inline-block rounded bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600">
            LOST REPORT
          </span>
          <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
            {match.lostItem.title}
          </h2>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{match.lostItem.description}</p>
          <div className="mt-4 space-y-1.5 text-xs text-slate-500">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> {match.lostItem.locationName}
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> {new Date(match.lostItem.dateLost).toLocaleDateString()}
            </p>
            <p>Color: {match.lostItem.color || 'N/A'} • Brand: {match.lostItem.brand || 'N/A'}</p>
          </div>
          {match.lostItem.images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {match.lostItem.images.map((img) => (
                <img
                  key={img.id}
                  src={img.url}
                  alt={img.originalName}
                  className="h-32 w-full rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="inline-block rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
            FOUND REPORT
          </span>
          <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
            {match.foundItem.title}
          </h2>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{match.foundItem.description}</p>
          <div className="mt-4 space-y-1.5 text-xs text-slate-500">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> {match.foundItem.locationName}
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> {new Date(match.foundItem.dateFound).toLocaleDateString()}
            </p>
            <p>Color: {match.foundItem.color || 'N/A'} • Brand: {match.foundItem.brand || 'N/A'}</p>
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              Storage: {match.foundItem.storageLocation}
            </p>
          </div>
          {match.foundItem.images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {match.foundItem.images.map((img) => (
                <img
                  key={img.id}
                  src={img.url}
                  alt={img.originalName}
                  className="h-32 w-full rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Match Explanation Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Match Explanation Panel (Weighted Hybrid Breakdown)
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {weights.map((w) => (
            <div key={w.label} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-600 dark:text-slate-300">{w.label}</span>
                <span className="font-bold text-slate-900 dark:text-white">{w.score}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600"
                  style={{ width: `${Math.min(100, w.score)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-emerald-600 mb-2">Why It Matched</p>
            <ul className="space-y-1.5">
              {match.matchingReasons.map((r, i) => (
                <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-600 mb-2">Discrepancies / Gaps</p>
            {match.differences.length === 0 ? (
              <p className="text-xs text-slate-400">No discrepancies detected.</p>
            ) : (
              <ul className="space-y-1.5">
                {match.differences.map((d, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    {d}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
