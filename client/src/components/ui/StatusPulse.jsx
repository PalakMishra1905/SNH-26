import { cn } from '../../lib/cn.js';

const STATUS_STYLES = {
  synced: {
    dot: 'bg-emerald-400',
    ping: 'bg-emerald-400',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  healthy: {
    dot: 'bg-emerald-400',
    ping: 'bg-emerald-400',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  syncing: {
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  warning: {
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  offline: {
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
  critical: {
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
};

const DEFAULT_STYLE = {
  dot: 'bg-slate-400',
  ping: 'bg-slate-400',
  badge: 'border-slate-700 bg-slate-800/80 text-slate-300',
};

/**
 * Animated status indicator dot + label for sync and severity states.
 */
export function StatusPulse({
  status = 'synced',
  label,
  pill = true,
  className,
}) {
  const key = String(status).toLowerCase();
  const styles = STATUS_STYLES[key] || DEFAULT_STYLE;
  const displayLabel = label ?? status;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider',
        pill && 'rounded-full border px-3 py-1',
        pill && styles.badge,
        className
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span
          className={cn(
            'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
            styles.ping
          )}
        />
        <span
          className={cn(
            'relative inline-flex h-2 w-2 rounded-full',
            styles.dot
          )}
        />
      </span>
      <span>{displayLabel}</span>
    </span>
  );
}

export default StatusPulse;
