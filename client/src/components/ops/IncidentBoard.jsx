import { useMemo, useState } from 'react';
import { Plus, Search, Server, CheckSquare, X } from 'lucide-react';
import { useStateSync } from '../../context/StateSyncContext.jsx';
import { cn } from '../../lib/cn.js';
import { SpotlightCard } from '../ui/SpotlightCard.jsx';
import { StatusPulse } from '../ui/StatusPulse.jsx';

const SEVERITIES = ['all', 'critical', 'warning', 'healthy'];
const STATUSES = ['all', 'open', 'investigating', 'mitigated', 'resolved'];

const STATUS_BADGE_MAP = {
  open: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  investigating: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  mitigated: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  resolved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

const DEFAULT_STEPS = [
  { id: 'step-1', label: 'Verify service health & error rate metrics', completed: false },
  { id: 'step-2', label: 'Inspect recent deployment & rollback if needed', completed: false },
  { id: 'step-3', label: 'Confirm recovery & update status page', completed: false },
];

/**
 * Incident Triage Board with persistent filters, SpotlightCard list, and inline creation.
 */
export function IncidentBoard() {
  const { sessionId, state, incidents, updateState, updateIncident } = useStateSync();

  const filters = state.filters || { severity: 'all', status: 'all', search: '' };

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [service, setService] = useState('api-gateway');
  const [severity, setSeverity] = useState('warning');
  const [creating, setCreating] = useState(false);

  const updateFilter = (patch) => {
    updateState({
      filters: {
        ...filters,
        ...patch,
      },
    });
  };

  const filteredIncidents = useMemo(() => {
    const query = (filters.search || '').trim().toLowerCase();
    return incidents.filter((inc) => {
      if (filters.severity !== 'all' && inc.severity !== filters.severity) {
        return false;
      }
      if (filters.status !== 'all' && inc.status !== filters.status) {
        return false;
      }
      if (query) {
        const hay = `${inc.title || ''} ${inc.service || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [incidents, filters]);

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !sessionId || creating) return;

    setCreating(true);
    const payload = {
      sessionId,
      title: trimmedTitle,
      service: service.trim() || 'api-gateway',
      severity,
      status: 'open',
      runbookSteps: DEFAULT_STEPS.map((s) => ({ ...s })),
      notes: '',
    };

    try {
      let createdIncident = null;

      if (typeof navigator === 'undefined' || navigator.onLine) {
        const res = await fetch('/api/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          createdIncident = data.incident;
        }
      }

      if (!createdIncident) {
        const now = new Date().toISOString();
        createdIncident = {
          _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...payload,
          createdAt: now,
          updatedAt: now,
        };
      }

      await updateIncident(createdIncident);
      await updateState({ selectedIncidentId: createdIncident._id });
      setTitle('');
      setService('api-gateway');
      setSeverity('warning');
      setShowForm(false);
    } catch {
      const now = new Date().toISOString();
      const offlineIncident = {
        _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
      await updateIncident(offlineIncident);
      await updateState({ selectedIncidentId: offlineIncident._id });
      setTitle('');
      setShowForm(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="space-y-4">
      {/* Header + New Incident Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-mono uppercase tracking-wider text-slate-300">
            Incident Queue ({filteredIncidents.length})
          </h2>
          <p className="text-xs text-slate-400">
            Filters and selection persist across refreshes &amp; devices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-mono transition-colors"
        >
          {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showForm ? 'Cancel' : '+ New Incident'}</span>
        </button>
      </div>

      {/* Inline Create Form */}
      {showForm && (
        <SpotlightCard className="p-4 border-cyan-500/30">
          <form onSubmit={handleCreateIncident} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Incident title (e.g. Redis cluster latency spike)"
                className="sm:col-span-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
              />
              <input
                type="text"
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="Service (e.g. api-gateway)"
                className="rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Severity:</span>
                {['critical', 'warning', 'healthy'].map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverity(sev)}
                    className={cn(
                      'px-2.5 py-1 rounded-md border text-xs font-mono capitalize transition-colors',
                      severity === sev
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {sev}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={creating || !title.trim()}
                className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-mono text-xs font-semibold transition-colors"
              >
                {creating ? 'Creating...' : 'Create Incident'}
              </button>
            </div>
          </form>
        </SpotlightCard>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search || ''}
            onChange={(e) => updateFilter({ search: e.target.value })}
            placeholder="Search incidents or services..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950/80 pl-9 pr-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono uppercase text-slate-500 mr-1">Severity:</span>
          {SEVERITIES.map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => updateFilter({ severity: sev })}
              className={cn(
                'px-2.5 py-1 rounded-md border text-[11px] font-mono capitalize transition-colors',
                filters.severity === sev
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
              )}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono uppercase text-slate-500 mr-1">Status:</span>
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => updateFilter({ status: st })}
              className={cn(
                'px-2.5 py-1 rounded-md border text-[11px] font-mono capitalize transition-colors',
                filters.status === st
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
              )}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Incident List */}
      <div className="space-y-3">
        {filteredIncidents.length === 0 ? (
          <SpotlightCard className="p-6 text-center text-xs font-mono text-slate-400">
            No incidents match the current filters.
          </SpotlightCard>
        ) : (
          filteredIncidents.map((incident) => {
            const selected = state.selectedIncidentId === incident._id;
            const steps = Array.isArray(incident.runbookSteps) ? incident.runbookSteps : [];
            const completedCount = steps.filter((s) => s.completed).length;

            return (
              <SpotlightCard
                key={incident._id}
                role="button"
                tabIndex={0}
                onClick={() => updateState({ selectedIncidentId: incident._id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    updateState({ selectedIncidentId: incident._id });
                  }
                }}
                className={cn(
                  'p-4 cursor-pointer transition-all',
                  selected
                    ? 'border-cyan-500/70 bg-slate-900/95 ring-1 ring-cyan-500/30'
                    : 'hover:border-slate-700'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">
                      {incident.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-800 bg-slate-950 text-slate-300">
                        <Server className="w-3 h-3 text-cyan-400" />
                        {incident.service || 'api-gateway'}
                      </span>

                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md border capitalize',
                          STATUS_BADGE_MAP[incident.status] ||
                            'border-slate-700 bg-slate-800 text-slate-300'
                        )}
                      >
                        {incident.status || 'open'}
                      </span>

                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <CheckSquare className="w-3 h-3 text-emerald-400" />
                        {completedCount}/{steps.length} steps
                      </span>
                    </div>
                  </div>

                  <StatusPulse status={incident.severity || 'warning'} />
                </div>
              </SpotlightCard>
            );
          })
        )}
      </div>
    </section>
  );
}

export default IncidentBoard;
