import React, { useEffect, useState } from 'react';
import { Bot, Eye, GitCompare, ShieldCheck, PackageCheck, ArrowRight, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { AgentExecution } from '../types';

export const AgentActivityPage: React.FC = () => {
  const [executions, setExecutions] = useState<AgentExecution[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWorkflow, setSelectedWorkflow] = useState<string>('ALL');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ executions: AgentExecution[] }>('/agent-activity');
      setExecutions(res.executions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const workflows = Array.from(new Set(executions.map((e) => e.workflowId)));
  const filtered =
    selectedWorkflow === 'ALL'
      ? executions
      : executions.filter((e) => e.workflowId === selectedWorkflow);

  const pipelineSteps = [
    { name: 'Vision Detective', icon: Eye, color: 'text-blue-600 bg-blue-500/10' },
    { name: 'Semantic Matching Detective', icon: GitCompare, color: 'text-violet-600 bg-violet-500/10' },
    { name: 'Ownership Verification Detective', icon: ShieldCheck, color: 'text-emerald-600 bg-emerald-500/10' },
    { name: 'Recovery Coordinator', icon: PackageCheck, color: 'text-amber-600 bg-amber-500/10' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Agent Activity Center</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live backend telemetry from all four collaborating AI Detectives.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Logs
        </button>
      </div>

      {/* Visual Multi-Agent Collaboration Flow */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
          Multi-Agent Orchestration Pipeline (Output → Next Input)
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {pipelineSteps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <React.Fragment key={step.name}>
                <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className={`rounded-lg p-2 ${step.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{step.name}</p>
                    <p className="text-[11px] text-slate-500">Stage {idx + 1}</p>
                  </div>
                </div>
                {idx < pipelineSteps.length - 1 && (
                  <ArrowRight className="hidden lg:block h-4 w-4 text-slate-400 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Filter by Workflow ID */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedWorkflow('ALL')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold shrink-0 ${
            selectedWorkflow === 'ALL'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
          }`}
        >
          All Workflows ({executions.length})
        </button>
        {workflows.slice(0, 8).map((wf) => (
          <button
            key={wf}
            onClick={() => setSelectedWorkflow(wf)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs shrink-0 ${
              selectedWorkflow === wf
                ? 'bg-violet-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
            }`}
          >
            {wf}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading agent executions...</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((ex) => (
            <div
              key={ex.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Bot className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {ex.agentName}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {ex.workflowId}
                  </span>
                  <span className="rounded bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                    {ex.aiSource}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-400">{ex.executionTimeMs ?? 0} ms</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      ex.status === 'COMPLETED'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : ex.status === 'NEEDS_REVIEW'
                        ? 'bg-amber-500/10 text-amber-600'
                        : ex.status === 'FAILED'
                        ? 'bg-rose-500/10 text-rose-600'
                        : 'bg-blue-500/10 text-blue-600'
                    }`}
                  >
                    {ex.status}
                  </span>
                </div>
              </div>

              <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">{ex.task}</p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <p className="text-[10px] font-semibold uppercase text-slate-400 mb-1">Input</p>
                  <pre className="max-h-28 overflow-auto text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {formatJson(ex.inputJson)}
                  </pre>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <p className="text-[10px] font-semibold uppercase text-slate-400 mb-1">Output</p>
                  <pre className="max-h-28 overflow-auto text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {formatJson(ex.outputJson)}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

function formatJson(raw?: string | null): string {
  if (!raw) return '—';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}
