import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Activity, ShieldCheck, Radio, Database } from 'lucide-react';
import { StateSyncProvider, useStateSync } from './context/StateSyncContext.jsx';
import { useScrollResume } from './hooks/useScrollResume.js';
import { cn } from './lib/cn.js';
import { SpotlightCard } from './components/ui/SpotlightCard.jsx';
import { StatusPulse } from './components/ui/StatusPulse.jsx';
import { DecryptText } from './components/ui/DecryptText.jsx';

function OpsResumeShell() {
  const {
    sessionId,
    state,
    incidents,
    version,
    syncStatus,
    connectedDevices,
    pendingOutboxCount,
    updateState,
  } = useStateSync();

  const shellRef = useRef(null);
  useScrollResume();

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.shell-card', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, shellRef);

    return () => ctx.revert();
  }, []);

  const tabs = ['incidents', 'runbooks', 'timeline'];

  return (
    <div
      ref={shellRef}
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6"
    >
      <SpotlightCard className="shell-card max-w-2xl w-full p-8 shadow-2xl shadow-cyan-500/5 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                <DecryptText text="OpsResume" />
              </h1>
              <p className="text-xs font-mono text-slate-400">
                01SNH-WD-01 · StateSync Web — Websites That Resume Themselves
              </p>
            </div>
          </div>

          <StatusPulse status={syncStatus} />
        </div>

        {/* Phase 2/3A Verification Bar */}
        <SpotlightCard className="shell-card rounded-xl bg-slate-950/80 p-4 font-mono text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <Database className="w-3.5 h-3.5" />
              Session:{' '}
              <DecryptText
                text={sessionId || 'initializing...'}
                className="text-slate-200"
              />
            </span>
            <span>
              v{version} · Peers: {connectedDevices.length} · Outbox: {pendingOutboxCount} · Incidents: {incidents.length}
            </span>
          </div>
        </SpotlightCard>

        {/* Persistent State Test Toggle */}
        <div className="shell-card space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Persistent Tab State (Refresh or go offline to test resume)
          </div>
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = state.activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => updateState({ activeTab: tab })}
                  className={cn(
                    'px-4 py-2 rounded-lg text-xs font-mono border transition-colors',
                    active
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  )}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <SpotlightCard className="shell-card rounded-lg border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>IDB Hydrated</span>
            </div>
          </SpotlightCard>
          <SpotlightCard className="shell-card rounded-lg border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 shrink-0" />
              <span>Outbox: {pendingOutboxCount}</span>
            </div>
          </SpotlightCard>
          <SpotlightCard className="shell-card rounded-lg border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-cyan-300">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 shrink-0" />
              <span>Tab: {state.activeTab}</span>
            </div>
          </SpotlightCard>
        </div>
      </SpotlightCard>
    </div>
  );
}

export default function App() {
  return (
    <StateSyncProvider>
      <OpsResumeShell />
    </StateSyncProvider>
  );
}
