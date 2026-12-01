import { Activity, ShieldCheck, Radio } from 'lucide-react';

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-xl w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl shadow-cyan-500/5">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">OpsResume</h1>
            <p className="text-xs font-mono text-slate-400">
              01SNH-WD-01 · StateSync Web — Websites That Resume Themselves
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          Phase 1 environment scaffolded with React, Vite, Tailwind CSS (dark DevOps palette),
          Socket.io, IndexedDB (<code className="text-cyan-400 font-mono">idb</code>), GSAP, and Lenis.
        </p>

        <div className="grid grid-cols-3 gap-3 text-xs font-mono">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Healthy</span>
          </div>
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300 flex items-center gap-2">
            <Radio className="w-4 h-4 shrink-0" />
            <span>Syncing</span>
          </div>
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300 flex items-center gap-2">
            <Activity className="w-4 h-4 shrink-0" />
            <span>Alert Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}
