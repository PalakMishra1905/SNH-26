import { Activity, ShieldCheck, Radio, WifiOff, RefreshCw, Database } from 'lucide-react';
import { StateSyncProvider, useStateSync } from './context/StateSyncContext.jsx';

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

  const statusBadge = {
    synced: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    syncing: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    offline: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  }[syncStatus] || 'border-slate-700 bg-slate-800 text-slate-300';

  const tabs = ['incidents', 'runbooks', 'timeline'];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl shadow-cyan-500/5 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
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

          <span className={`px-3 py-1 rounded-full border text-xs font-mono flex items-center gap-1.5 ${statusBadge}`}>
            {syncStatus === 'synced' && <ShieldCheck className="w-3.5 h-3.5" />}
            {syncStatus === 'syncing' && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            {syncStatus === 'offline' && <WifiOff className="w-3.5 h-3.5" />}
            <span className="uppercase">{syncStatus}</span>
          </span>
        </div>

        {/* Phase 2 Verification Bar */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 font-mono text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <Database className="w-3.5 h-3.5" />
              Session: <span className="text-slate-200">{sessionId || 'initializing...'}</span>
            </span>
            <span>
              v{version} · Peers: {connectedDevices.length} · Outbox: {pendingOutboxCount} · Incidents: {incidents.length}
            </span>
          </div>
        </div>

        {/* Persistent State Test Toggle */}
        <div className="space-y-3">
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
                  className={`px-4 py-2 rounded-lg text-xs font-mono border transition-colors ${
                    active
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs font-mono">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>IDB Hydrated</span>
          </div>
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300 flex items-center gap-2">
            <Radio className="w-4 h-4 shrink-0" />
            <span>Outbox: {pendingOutboxCount}</span>
          </div>
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-cyan-300 flex items-center gap-2">
            <Activity className="w-4 h-4 shrink-0" />
            <span>Tab: {state.activeTab}</span>
          </div>
        </div>
      </div>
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
