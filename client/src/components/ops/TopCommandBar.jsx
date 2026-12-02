import { Activity, QrCode, Users, Inbox, Layers, AlertTriangle, BookOpen, Clock, Wifi, WifiOff } from 'lucide-react';
import { useStateSync } from '../../context/StateSyncContext.jsx';
import { cn } from '../../lib/cn.js';
import { StatusPulse } from '../ui/StatusPulse.jsx';
import { DecryptText } from '../ui/DecryptText.jsx';

const TABS = [
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  { id: 'runbooks', label: 'Runbooks', icon: BookOpen },
  { id: 'timeline', label: 'Timeline', icon: Clock },
];

/**
 * Sticky glassmorphic DevOps header with live sync telemetry, tab switcher, and Handoff QR trigger.
 */
export function TopCommandBar({ onOpenHandoff }) {
  const {
    sessionId,
    state,
    version,
    syncStatus,
    connectedDevices,
    pendingOutboxCount,
    simulatedOffline,
    updateState,
    toggleSimulatedOffline,
  } = useStateSync();

  const shortSession = sessionId
    ? sessionId.length > 14
      ? `${sessionId.slice(0, 8)}…${sessionId.slice(-4)}`
      : sessionId
    : 'initializing';

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-950/80 backdrop-blur border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand + Session Pill */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-bold tracking-tight text-white">
                <DecryptText text="OpsResume" />
              </h1>
              <span
                title={sessionId || ''}
                className="px-2 py-0.5 rounded-md border border-slate-800 bg-slate-900/90 font-mono text-[11px] text-cyan-300"
              >
                {shortSession}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400 hidden sm:block">
              StateSync Command Center · Resume-Ready Incident Ops
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Command Center Views"
          className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = state.activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateState({ activeTab: id })}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors',
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Telemetry + Handoff QR */}
        <div className="flex items-center gap-2 flex-wrap">
          <StatusPulse status={syncStatus} />

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-800 bg-slate-900/80 font-mono text-xs text-slate-300">
            <Layers className="w-3 h-3 text-cyan-400" />
            v{version}
          </span>

          <span
            title="Connected devices in this session"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-800 bg-slate-900/80 font-mono text-xs text-slate-300"
          >
            <Users className="w-3 h-3 text-emerald-400" />
            {connectedDevices.length}
          </span>

          {pendingOutboxCount > 0 && (
            <span
              title="Queued offline mutations waiting to sync"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 font-mono text-xs text-amber-300"
            >
              <Inbox className="w-3 h-3" />
              {pendingOutboxCount}
            </span>
          )}

          <button
            type="button"
            onClick={toggleSimulatedOffline}
            title={simulatedOffline ? 'Reconnect Socket.io & flush outbox' : 'Simulate offline mode to test IndexedDB outbox'}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors',
              simulatedOffline
                ? 'border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300'
                : 'border-slate-700 bg-slate-900/90 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300'
            )}
          >
            {simulatedOffline ? (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>Reconnect</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Simulate Offline</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHandoff}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono transition-colors"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Handoff QR</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default TopCommandBar;
