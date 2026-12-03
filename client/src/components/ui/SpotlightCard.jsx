import { useRef, useState } from 'react';
import { cn } from '../../lib/cn.js';

/**
 * Glassmorphic dark slate card with mouse-tracking radial cyan/emerald spotlight and border sheen.
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor = 'rgba(34, 211, 238, 0.16)',
  secondaryColor = 'rgba(16, 185, 129, 0.09)',
  ...props
}) {
  const cardRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/60 backdrop-blur-xl shadow-xl shadow-black/20 transition-all duration-300 hover:border-slate-700/90',
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(520px circle at ${position.x}px ${position.y}px, ${spotlightColor}, ${secondaryColor} 45%, transparent 75%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export default SpotlightCard;
