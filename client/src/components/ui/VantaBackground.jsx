import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import NET from 'vanta/dist/vanta.net.min';

/**
 * Interactive 3D WebGL network mesh background powered by Vanta.js + Three.js.
 * Gracefully falls back to a static radial glow if WebGL is unavailable.
 */
export function VantaBackground() {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    let effect = null;
    try {
      effect = NET({
        el,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200.0,
        minWidth: 200.0,
        scale: 1.0,
        scaleMobile: 1.0,
        color: 0x06b6d4,
        backgroundColor: 0x020617,
        points: 9.0,
        maxDistance: 21.0,
        spacing: 18.0,
        showDots: true,
      });
    } catch {
      // WebGL unavailable — CSS fallback gradient remains visible
    }

    return () => {
      if (effect && typeof effect.destroy === 'function') {
        effect.destroy();
      }
    };
  }, []);

  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <div
        ref={containerRef}
        className="absolute inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(6, 182, 212, 0.14), transparent 45%), radial-gradient(circle at 80% 70%, rgba(16, 185, 129, 0.10), transparent 50%), #020617',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-950/55 to-slate-950/90" />
    </div>
  );
}

export default VantaBackground;
