import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { cn } from '../../lib/cn.js';

/**
 * GSAP-interpolated rolling number counter for live telemetry metrics.
 */
export function AnimatedCounter({ value = 0, prefix = '', suffix = '', className }) {
  const target = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(target);
  const proxyRef = useRef({ val: target });

  useEffect(() => {
    const tween = gsap.to(proxyRef.current, {
      val: target,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        setDisplayValue(Math.round(proxyRef.current.val));
      },
    });

    return () => tween.kill();
  }, [target]);

  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

export default AnimatedCounter;
