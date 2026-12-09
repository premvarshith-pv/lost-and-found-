import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldCheck, Lock, Loader2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { Match, VerificationAttempt } from '../types';

export const VerificationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [match, setMatch] = useState<Match | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<VerificationAttempt | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get<{ match: Match }>(`/matches/${id}`)
      .then((res) => {
        setMatch(res.match);
        setAnswers(new Array(res.match.verificationQuestions.length).fill(''));
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ attempt: VerificationAttempt }>(`/matches/${id}/verify`, {
        answers,
      });
      setResult(res.attempt);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading verification questions...</p>;
  if (!match) return <p className="text-sm text-rose-500">{error || 'Match not found'}</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <Lock className="h-3.5 w-3.5" />
          Ownership Verification Detective
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          Verify Ownership: {match.lostItem.title}
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Answer the questions below generated from the found-item report. Expected answers remain hidden for security.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
          {error}
        </div>
      )}

      {result ? (
        <div
          className={`rounded-2xl border p-6 shadow-sm ${
            result.passed
              ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
              : 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {result.passed ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            ) : (
              <AlertCircle className="h-6 w-6 text-amber-600" />
            )}
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {result.passed ? 'Verification Passed!' : 'Additional Verification Needed'} (Score: {result.score}%)
            </h2>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{result.aiEvaluation}</p>
          <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Status: {result.status}
          </p>
          <div className="mt-5 flex gap-3">
            {result.passed ? (
              <Link
                to="/recovery"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
              >
                Go to Recovery Center <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                onClick={() => setResult(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-blue-600"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          {match.verificationQuestions.map((q, idx) => (
            <div key={q.id} className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                {idx + 1}. {q.question}
              </label>
              {q.hint && <p className="text-[11px] text-slate-400">Hint: {q.hint}</p>}
              <input
                type="text"
                required
                value={answers[idx] || ''}
                onChange={(e) => {
                  const next = [...answers];
                  next[idx] = e.target.value;
                  setAnswers(next);
                }}
                placeholder="Type your specific answer..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {submitting ? 'Evaluating Ownership...' : 'Submit Verification Answers'}
          </button>
        </form>
      )}
    </div>
  );
};
