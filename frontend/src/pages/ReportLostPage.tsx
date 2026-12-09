import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Loader2, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { CampusLocation } from '../types';

export const ReportLostPage: React.FC = () => {
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Wallets and purses');
  const [description, setDescription] = useState('');
  const [dateLost, setDateLost] = useState(new Date().toISOString().slice(0, 10));
  const [timeLost, setTimeLost] = useState('14:00');
  const [locationName, setLocationName] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [distinctiveFeatures, setDistinctiveFeatures] = useState('');
  const [contactPreference, setContactPreference] = useState('IN_APP');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    workflowId: string;
    matchesCreated: number;
    topMatchScore: number | null;
  } | null>(null);

  useEffect(() => {
    api
      .get<{ locations: CampusLocation[]; categories: string[] }>('/campus-locations')
      .then((res) => {
        setLocations(res.locations);
        setCategories(res.categories);
        if (res.locations[0]) setLocationName(res.locations[0].name);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('dateLost', dateLost);
      formData.append('timeLost', timeLost);
      formData.append('locationName', locationName);
      formData.append('color', color);
      formData.append('brand', brand);
      formData.append('distinctiveFeatures', distinctiveFeatures);
      formData.append('contactPreference', contactPreference);
      files.forEach((f) => formData.append('images', f));

      const res = await api.post<{
        orchestration: { workflowId: string; matchesCreated: number; topMatchScore: number | null };
      }>('/lost-items', formData);
      setResult(res.orchestration);
    } catch (err) {
      setError((err as Error).message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm dark:border-emerald-900/50 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
          <h1 className="text-xl font-bold">Lost Item Reported &amp; AI Pipeline Executed</h1>
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          Workflow <span className="font-mono font-semibold">{result.workflowId}</span> completed.
          Our Vision Detective and Semantic Matching Detective compared your report against all open found items.
        </p>
        <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Candidate Matches Found: {result.matchesCreated}
          </p>
          {result.topMatchScore !== null && (
            <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
              Top Match Score: {result.topMatchScore}/100
            </p>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/matches"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            View Matches <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/agents"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
          >
            Inspect Agent Activity
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Report a Lost Item</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Provide as many details as possible. Our AI Detectives will automatically search for matches.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Item Name *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Black Leather Wallet"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {(categories.length > 0
                ? categories
                : ['Electronics', 'Wallets and purses', 'ID cards', 'Books', 'Bags', 'Keys', 'Accessories', 'Other']
              ).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Detailed Description *
          </label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the item, contents, and where you last had it..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date Lost *
            </label>
            <input
              type="date"
              required
              value={dateLost}
              onChange={(e) => setDateLost(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Approx. Time
            </label>
            <input
              type="time"
              value={timeLost}
              onChange={(e) => setTimeLost(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Campus Location *
            </label>
            <select
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Primary Color
            </label>
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="e.g., Black"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Brand / Model
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., Fossil, Apple"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Contact Preference
            </label>
            <select
              value={contactPreference}
              onChange={(e) => setContactPreference(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="IN_APP">In-App Notification (Private)</option>
              <option value="CAMPUS_DESK">Campus Lost &amp; Found Desk</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Distinctive Features (Private — used for ownership verification)
          </label>
          <input
            type="text"
            value={distinctiveFeatures}
            onChange={(e) => setDistinctiveFeatures(e.target.value)}
            placeholder="e.g., Diagonal scratch on back, specific sticker or keychain"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Optional Images (up to 4, max 5MB each)
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-xs text-slate-500 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950">
            <Upload className="h-4 w-4 text-blue-600" />
            <span>
              {files.length > 0
                ? `${files.length} image(s) selected: ${files.map((f) => f.name).join(', ')}`
                : 'Click to upload reference photos for Vision Detective'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {submitting ? 'Running AI Detectives...' : 'Submit Lost Report & Run AI Matching'}
        </button>
      </form>
    </div>
  );
};
