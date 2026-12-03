import { cn } from '../../lib/cn.js';

/**
 * React Bits-style specular sheen button with smooth hover sweep and press feedback.
 */
export function ShinyButton({
  children,
  className,
  variant = 'cyan',
  type = 'button',
  ...props
}) {
  const variantClasses =
    variant === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 hover:border-emerald-400/60 shadow-emerald-500/10'
      : variant === 'rose'
        ? 'border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 hover:border-rose-400/60 shadow-rose-500/10'
        : 'border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 hover:border-cyan-400/60 shadow-cyan-500/10';

  return (
    <button
      type={type}
      className={cn(
        'group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-3.5 py-1.5 text-xs font-mono font-medium shadow-lg transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none',
        variantClasses,
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

export default ShinyButton;
