import { useMemo } from 'react';
import { CheckCircle2, Clock, Cpu, Database, Layers, AlertTriangle } from 'lucide-react';
import { useStateSync } from '../../context/StateSyncContext.jsx';
import { SpotlightCard } from '../ui/SpotlightCard.jsx';
import { StatusPulse } from '../ui/StatusPulse.jsx';

function formatTimestamp(iso) {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * Chronological operational log of incidents, runbook completions, and StateSync checkpoint metadata.
 */
export function TimelineView() {
  const { sessionId, deviceId, version, syncStatus, incidents, pendingOutboxCount } = useStateSync();

  const events = useMemo(() => {
    const items = [];

    for (const inc of incidents) {
      const steps = Array.isArray(inc.runbookSteps) ? inc.runbookSteps : [];
      const completedSteps = steps.filter((s) => s.completed);

      items.push({
        id: `inc-${inc._id}`,
        timestamp: inc.updatedAt || inc.createdAt || new Date().toISOString(),
        title: inc.title,
        detail: `${inc.service || 'api-gateway'} · status: ${inc.status || 'open'}`,
        severity: inc.severity || 'warning',
        kind: 'incident',
      });

      for (const step of completedSteps) {
        items.push({
          id: `step-${inc._id}-${step.id}`,
          timestamp: inc.updatedAt || inc.createdAt || new Date().toISOString(),
          title: `Completed: ${step.label}`,
          detail: `Runbook for ${inc.title}`,
          severity: 'healthy',
          kind: 'runbook',
        });
      }
    }

    return items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [incidents]);

  return (
    <section className="space-y-4">
      {/* StateSync Checkpoint Metadata */}
      <SpotlightCard className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300">
            <Database className="w-3.5 h-3.5" />
            <span>StateSync Checkpoint Metadata</span>
          </div>
          <StatusPulse status={syncStatus} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
            <div className="text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>Version</span>
            </div>
            <div className="text-slate-100 font-semibold">
              v{version} (Outbox: {pendingOutboxCount})
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
            <div className="text-slate-500 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Session ID</span>
            </div>
            <div className="text-slate-100 truncate" title={sessionId || ''}>
              {sessionId || 'initializing...'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
            <div className="text-slate-500 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>Device ID</span>
            </div>
            <div className="text-slate-100 truncate" title={deviceId || ''}>
              {deviceId || 'initializing...'}
            </div>
          </div>
        </div>
      </SpotlightCard>

      {/* Chronological Operational Log */}
      <SpotlightCard className="p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-300">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>Operational Timeline ({events.length})</span>
        </div>

        {events.length === 0 ? (
          <p className="text-xs font-mono text-slate-500">
            No operational events recorded yet.
          </p>
        ) : (
          <ol className="relative border-l border-slate-800 ml-2 space-y-4 pl-5">
            {events.map((event) => (
              <li key={event.id} className="relative">
                <span className="absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-700 bg-slate-950">
                  {event.kind === 'runbook' ? (
                    <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
                  )}
                </span>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-100">{event.title}</div>
                    <div className="text-[11px] font-mono text-slate-400">{event.detail}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPulse status={event.severity} />
                    <span className="text-[11px] font-mono text-slate-500">
                      {formatTimestamp(event.timestamp)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </SpotlightCard>
    </section>
  );
}

export default TimelineView;
