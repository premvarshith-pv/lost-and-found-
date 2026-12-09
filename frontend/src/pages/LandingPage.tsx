import React from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  GitCompare,
  ShieldCheck,
  PackageCheck,
  ArrowRight,
  MapPin,
  Sparkles,
  Lock,
} from 'lucide-react';
import { Logo } from '../components/Logo';

export const LandingPage: React.FC = () => {
  const agents = [
    {
      name: 'Vision Detective',
      icon: Eye,
      desc: 'Analyzes uploaded item photos to extract colors, brands, and distinctive features while redacting private ID details.',
      color: 'from-blue-500 to-cyan-500',
    },
    {
      name: 'Semantic Matching Detective',
      icon: GitCompare,
      desc: 'Scores lost & found pairs using a 6-factor weighted hybrid model across category, description, visuals, location, and time.',
      color: 'from-violet-500 to-purple-500',
    },
    {
      name: 'Ownership Verification Detective',
      icon: ShieldCheck,
      desc: 'Generates hidden-answer challenge questions from the found-item report to verify true ownership before any handover.',
      color: 'from-emerald-500 to-teal-500',
    },
    {
      name: 'Recovery Coordinator',
      icon: PackageCheck,
      desc: 'Orchestrates notifications, safe campus handover points, admin approvals for sensitive items, and mutual return confirmation.',
      color: 'from-amber-500 to-orange-500',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Logo lightText />
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 hover:opacity-95"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 pt-20 pb-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/30 via-slate-950 to-slate-950" />
        <div className="relative mx-auto max-w-5xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-medium text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            Multi-Agent AI Campus Recovery Platform
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent">
            Lost something? Let AI find it.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-slate-400 sm:text-lg leading-relaxed">
            The Lost &amp; Found Detective connects lost-item reports with found-item submissions using
            four collaborating AI agents—from visual inspection and hybrid semantic matching to
            secure ownership verification and safe campus handovers.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-600/25 hover:opacity-95 transition-all"
            >
              Launch Live Demo
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-all"
            >
              Create Student Account
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Agents */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">Four Specialized AI Detectives</h2>
          <p className="mt-2 text-sm text-slate-400">
            Real backend orchestration where each agent&apos;s output feeds the next stage.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {agents.map((agent) => {
            const Icon = agent.icon;
            return (
              <div
                key={agent.name}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg transition-transform hover:-translate-y-0.5"
              >
                <div
                  className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${agent.color} text-white`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-white">{agent.name}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{agent.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Highlights */}
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
            <MapPin className="h-5 w-5 text-blue-400 mb-3" />
            <h4 className="font-semibold text-sm">Interactive Campus Map</h4>
            <p className="mt-1.5 text-xs text-slate-400">
              Pinpoint lost &amp; found hotspots and coordinate returns at verified safe campus handover desks.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
            <Lock className="h-5 w-5 text-violet-400 mb-3" />
            <h4 className="font-semibold text-sm">Privacy-First Verification</h4>
            <p className="mt-1.5 text-xs text-slate-400">
              Sensitive ID details and expected verification answers stay hidden until ownership is proven.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
            <ShieldCheck className="h-5 w-5 text-emerald-400 mb-3" />
            <h4 className="font-semibold text-sm">Admin Oversight &amp; Analytics</h4>
            <p className="mt-1.5 text-xs text-slate-400">
              Campus Administrators review sensitive claims, resolve disputes, and monitor AI agent telemetry.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
