import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  PlusCircle,
  Sparkles,
  CheckCircle2,
  PackageSearch,
  ArchiveRestore,
  Bot,
  RotateCcw,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';
import { FoundItem, LostItem, Match, AgentExecution } from '../types';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [lostItems, setLostItems] = useState<LostItem[]>([]);
  const [foundItems, setFoundItems] = useState<FoundItem[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [searchResults, setSearchResults] = useState<{ lost: LostItem[]; found: FoundItem[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoResult, setDemoResult] = useState<{
    workflowId: string;
    matched: boolean;
    breakdown: { score: number; confidence: string; matchingReasons: string[] };
    executions: AgentExecution[];
  } | null>(null);
  const [banner, setBanner] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [lostRes, foundRes, matchRes] = await Promise.all([
        api.get<{ items: LostItem[] }>('/lost-items'),
        api.get<{ items: FoundItem[] }>('/found-items'),
        api.get<{ matches: Match[] }>('/matches'),
      ]);
      setLostItems(lostRes.items);
      setFoundItems(foundRes.items);
      setMatches(matchRes.matches);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setSearchResults(null);
      return;
    }
    const q = encodeURIComponent(query.trim());
    const [l, f] = await Promise.all([
      api.get<{ items: LostItem[] }>(`/lost-items?q=${q}`),
      api.get<{ items: FoundItem[] }>(`/found-items?q=${q}`),
    ]);
    setSearchResults({ lost: l.items, found: f.items });
  };

  const runDemoDetective = async (scenario: 'positive' | 'negative' = 'positive') => {
    setDemoRunning(true);
    setBanner('');
    try {
      const res = await api.post<{
        workflowId: string;
        matched: boolean;
        breakdown: { score: number; confidence: string; matchingReasons: string[] };
        executions: AgentExecution[];
      }>('/demo/run-detective', { scenario });
      setDemoResult(res);
      await loadData();
    } catch (err) {
      setBanner((err as Error).message);
    } finally {
      setDemoRunning(false);
    }
  };

  const resetDemo = async () => {
    setDemoRunning(true);
    try {
      await api.post('/demo/reset');
      setDemoResult(null);
      setSearchResults(null);
      setBanner('Demo dataset reset to clean initial state.');
      await loadData();
    } catch (err) {
      setBanner((err as Error).message);
    } finally {
      setDemoRunning(false);
    }
  };

  const myLost = lostItems.filter((i) => i.userId === user?.id);
  const myFound = foundItems.filter((i) => i.userId === user?.id);
  const recoveredCount = lostItems.filter((i) => i.status === 'RECOVERED').length;

  const stats = [
    { label: 'Total Lost Items', value: lostItems.length, icon: PackageSearch, color: 'text-rose-500 bg-rose-500/10' },
    { label: 'Total Found Items', value: foundItems.length, icon: ArchiveRestore, color: 'text-blue-500 bg-blue-500/10' },
    { label: 'Potential Matches', value: matches.length, icon: Sparkles, color: 'text-violet-500 bg-violet-500/10' },
    { label: 'Recovered Items', value: recoveredCount, icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Demo Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search campus reports or let our 4 AI Detectives investigate a match in real time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => runDemoDetective('positive')}
            disabled={demoRunning}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-blue-500/20 hover:opacity-95 disabled:opacity-60"
          >
            {demoRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
            Run AI Detective
          </button>
          <button
            onClick={() => runDemoDetective('negative')}
            disabled={demoRunning}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Test No-Match Case
          </button>
          <button
            onClick={resetDemo}
            disabled={demoRunning}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </button>
        </div>
      </div>

      {banner && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
          {banner}
        </div>
      )}

      {/* Natural Language Search Bar */}
      <form onSubmit={handleSearch} className="relative">
        <div className="flex items-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-900">
          <Search className="ml-3 h-5 w-5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Describe what you lost... e.g. "I lost a black wallet near the library yesterday"'
            className="w-full bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
          />
          {searchResults && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchResults(null);
              }}
              className="mr-2 text-xs text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Search
          </button>
        </div>
      </form>

      {/* Search Results */}
      {searchResults && (
        <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900/40 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Natural-Language Search Results ({searchResults.found.length} found, {searchResults.lost.length} lost)
          </h2>
          {searchResults.found.length === 0 && searchResults.lost.length === 0 ? (
            <p className="text-xs text-slate-500">No matching items found for &quot;{query}&quot;.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {searchResults.found.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <span className="inline-block rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    FOUND
                  </span>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.locationName} • {item.category}</p>
                </div>
              ))}
              {searchResults.lost.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <span className="inline-block rounded bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    LOST
                  </span>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.locationName} • {item.category}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Demo Pipeline Result */}
      {demoResult && (
        <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-white to-violet-50/40 p-5 shadow-sm dark:border-violet-900/50 dark:from-slate-900 dark:to-violet-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-violet-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Live AI Detective Pipeline ({demoResult.workflowId})
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                demoResult.matched
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
              }`}
            >
              Score: {demoResult.breakdown.score}/100 ({demoResult.breakdown.confidence})
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {demoResult.executions.map((ex) => (
              <div key={ex.id} className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">{ex.agentName}</p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{ex.task}</p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{ex.status}</span>
                  <span>{ex.executionTimeMs ?? 0}ms</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-end">
            <Link to="/agents" className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline">
              Inspect full agent inputs &amp; outputs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{s.label}</span>
                <div className={`rounded-lg p-2 ${s.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {loading ? '—' : s.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/report-lost"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-500/50 transition-colors dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Report a Lost Item</h3>
            <p className="mt-1 text-xs text-slate-500">Upload a photo &amp; description to trigger AI matching.</p>
          </div>
          <PlusCircle className="h-6 w-6 text-blue-600" />
        </Link>
        <Link
          to="/report-found"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-violet-500/50 transition-colors dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Report a Found Item</h3>
            <p className="mt-1 text-xs text-slate-500">Help return a fellow student&apos;s belonging safely.</p>
          </div>
          <ArchiveRestore className="h-6 w-6 text-violet-600" />
        </Link>
      </div>

      {/* My Reports & Suggested Matches */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Suggested AI Matches
            </h2>
            <Link to="/matches" className="text-xs font-medium text-blue-600 hover:underline">
              View all
            </Link>
          </div>
          {matches.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No matches yet. Submit a report or click Run AI Detective.</p>
          ) : (
            <div className="space-y-3">
              {matches.slice(0, 4).map((m) => (
                <Link
                  key={m.id}
                  to={`/matches/${m.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {m.lostItem.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      Matched with: {m.foundItem.title} • {m.foundItem.locationName}
                    </p>
                  </div>
                  <span className="ml-3 shrink-0 rounded-full bg-blue-600/10 px-2.5 py-1 text-xs font-bold text-blue-600 dark:text-blue-400">
                    {m.score}/100
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              My Recent Reports
            </h2>
            <Link to="/my-reports" className="text-xs font-medium text-blue-600 hover:underline">
              Manage all
            </Link>
          </div>
          {myLost.length === 0 && myFound.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">You haven&apos;t submitted any reports yet.</p>
          ) : (
            <div className="space-y-3">
              {myLost.slice(0, 3).map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-xs text-slate-500">Lost • {item.locationName}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {item.status}
                  </span>
                </div>
              ))}
              {myFound.slice(0, 2).map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-xs text-slate-500">Found • {item.locationName}</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
