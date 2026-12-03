import { cn } from '../../lib/cn.js';

/**
 * React Bits-style animated gradient shimmer text.
 */
export function AuroraText({ children, className, as: Component = 'span' }) {
  return (
    <Component
      className={cn(
        'inline-block bg-gradient-to-r from-cyan-300 via-emerald-300 to-sky-400 bg-[length:200%_auto] bg-clip-text text-transparent animate-aurora',
        className
      )}
    >
      {children}
    </Component>
  );
}

export default AuroraText;
