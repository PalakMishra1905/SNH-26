import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { useStateSync } from '../context/StateSyncContext.jsx';

const SCROLL_DEBOUNCE_MS = 250;

/**
 * Initializes Lenis smooth scrolling, restores persisted scrollY on hydration,
 * and debounces scroll updates to IndexedDB + Socket.io.
 */
export function useScrollResume(options = {}) {
  const sync = useStateSync();
  const hydrated = options.hydrated ?? sync.hydrated;
  const savedScrollY = options.scrollY ?? sync.state?.scrollY ?? 0;
  const updateState = options.updateState ?? sync.updateState;

  const lenisRef = useRef(null);
  const hasRestoredRef = useRef(false);
  const isRestoringRef = useRef(false);
  const hydratedRef = useRef(hydrated);
  const savedScrollYRef = useRef(savedScrollY);
  const updateStateRef = useRef(updateState);

  hydratedRef.current = hydrated;
  savedScrollYRef.current = savedScrollY;
  updateStateRef.current = updateState;

  // Initialize Lenis smooth scroll loop
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Smoothly restore scroll position once on initial hydration
  useEffect(() => {
    if (!hydrated || hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const targetY = Number(savedScrollY) || 0;
    if (targetY <= 0) return;

    isRestoringRef.current = true;
    const rafId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
      window.setTimeout(() => {
        isRestoringRef.current = false;
      }, 600);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [hydrated, savedScrollY]);

  // Debounce scroll updates (250ms) and persist scrollY via updateState
  useEffect(() => {
    let debounceTimer = null;

    const handleScroll = () => {
      if (!hydratedRef.current || isRestoringRef.current) return;

      if (debounceTimer) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(() => {
        const currentY = Math.round(window.scrollY || 0);
        if (currentY !== Math.round(savedScrollYRef.current || 0)) {
          updateStateRef.current({ scrollY: currentY });
        }
      }, SCROLL_DEBOUNCE_MS);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (debounceTimer) {
        window.clearTimeout(debounceTimer);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return lenisRef;
}

export default useScrollResume;
