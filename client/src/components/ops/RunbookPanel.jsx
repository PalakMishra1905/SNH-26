import { CheckCircle2, Circle, FileText, Server, ShieldAlert } from 'lucide-react';
import { useStateSync } from '../../context/StateSyncContext.jsx';
import { cn } from '../../lib/cn.js';
import { SpotlightCard } from '../ui/SpotlightCard.jsx';
import { StatusPulse } from '../ui/StatusPulse.jsx';

const STATUS_OPTIONS = ['open', 'investigating', 'mitigated', 'resolved'];
const SEVERITY_OPTIONS = ['critical', 'warning', 'healthy'];

/**
 * Interactive Runbook Checklist, Status/Severity Controls, and Live-Synced Workspace Scratchpad.
 */
export function RunbookPanel() {
  const { state, incidents, updateState, updateIncident } = useStateSync();

  const selectedIncident =
    incidents.find((inc) => inc._id === state.selectedIncidentId) || incidents[0] || null;

  const handleToggleStep = (stepId) => {
    if (!selectedIncident) return;
    const steps = Array.isArray(selectedIncident.runbookSteps)
      ? selectedIncident.runbookSteps
      : [];
    const nextSteps = steps.map((step) =>
      step.id === stepId ? { ...step, completed: !step.completed } : step
    );
    updateIncident({
      ...selectedIncident,
      runbookSteps: nextSteps,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleStatusChange = (status) => {
    if (!selectedIncident || selectedIncident.status === status) return;
    updateIncident({
      ...selectedIncident,
      status,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSeverityChange = (severity) => {
    if (!selectedIncident || selectedIncident.severity === severity) return;
    updateIncident({
      ...selectedIncident,
      severity,
      updatedAt: new Date().toISOString(),
    });
  };

  const steps = Array.isArray(selectedIncident?.runbookSteps)
    ? selectedIncident.runbookSteps
    : [];
  const completedCount = steps.filter((s) => s.completed).length;
  const progressPct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <section className="space-y-4">
      {selectedIncident ? (
        <SpotlightCard className="p-5 space-y-5">
          {/* Selected Incident Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                <Server className="w-3.5 h-3.5" />
                <span>{selectedIncident.service || 'api-gateway'}</span>
              </div>
              <h2 className="text-base font-bold text-white">{selectedIncident.title}</h2>
            </div>
            <StatusPulse status={selectedIncident.severity || 'warning'} />
          </div>

          {/* Status & Severity Quick-Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Incident Status
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className={cn(
                      'px-2.5 py-1 rounded-md border text-xs font-mono capitalize transition-colors',
                      selectedIncident.status === st
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Severity Level
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SEVERITY_OPTIONS.map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => handleSeverityChange(sev)}
                    className={cn(
                      'px-2.5 py-1 rounded-md border text-xs font-mono capitalize transition-colors',
                      selectedIncident.severity === sev
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Runbook Step Checklist */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="uppercase tracking-wider text-slate-300">
                Runbook Execution ({completedCount}/{steps.length})
              </span>
              <span className="text-emerald-400">{progressPct}%</span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {steps.length === 0 ? (
              <p className="text-xs font-mono text-slate-500 py-2">
                No runbook steps attached to this incident.
              </p>
            ) : (
              <ul className="space-y-2">
                {steps.map((step) => (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => handleToggleStep(step.id)}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors',
                        step.completed
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                          : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                      )}
                    >
                      {step.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <span className={cn(step.completed && 'line-through opacity-80')}>
                        {step.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SpotlightCard>
      ) : (
        <SpotlightCard className="p-6 flex items-center gap-3 text-xs font-mono text-slate-400">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>No incidents available yet. Create one from the Incident Board to start a runbook.</span>
        </SpotlightCard>
      )}

      {/* Live-Synced Workspace Scratchpad / Incident Notes */}
      <SpotlightCard className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300">
            <FileText className="w-3.5 h-3.5" />
            <span>Incident Notes &amp; Workspace Scratchpad</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Live-synced mid-sentence
          </span>
        </div>

        <textarea
          rows={5}
          value={state.draftNote || ''}
          onChange={(e) => updateState({ draftNote: e.target.value })}
          placeholder="Document root-cause findings, mitigation commands, or handoff context... Your cursor state and notes resume automatically across refreshes and devices."
          className="w-full rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60 resize-y"
        />
      </SpotlightCard>
    </section>
  );
}

export default RunbookPanel;
