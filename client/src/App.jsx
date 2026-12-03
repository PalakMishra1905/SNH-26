import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Activity,
  CheckCircle2,
  Database,
  Layers,
  Radio,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { StateSyncProvider, useStateSync } from './context/StateSyncContext.jsx';
import { useScrollResume } from './hooks/useScrollResume.js';
import { cn } from './lib/cn.js';
import { VantaBackground } from './components/ui/VantaBackground.jsx';
import { SpotlightCard } from './components/ui/SpotlightCard.jsx';
import { AuroraText } from './components/ui/AuroraText.jsx';
import { AnimatedCounter } from './components/ui/AnimatedCounter.jsx';
import { TopCommandBar } from './components/ops/TopCommandBar.jsx';
import { IncidentBoard } from './components/ops/IncidentBoard.jsx';
import { RunbookPanel } from './components/ops/RunbookPanel.jsx';
import { TimelineView } from './components/ops/TimelineView.jsx';
import { HandoffModal } from './components/handoff/HandoffModal.jsx';

const RESUME_BANNER_STYLES = {
  indexeddb: {
    container: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200',
    icon: Database,
    iconColor: 'text-cyan-400',
  },
  peer: {
    container: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    icon: RefreshCw,
    iconColor: 'text-emerald-400',
  },
  'outbox-flushed': {
    container: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
};

function OpsResumeShell() {
  const {
    state,
    incidents,
    version,
    connectedDevices,
    handoffEvent,
    clearHandoffEvent,
    resumeBanner,
    clearResumeBanner,
  } = useStateSync();
  const [handoffOpen, setHandoffOpen] = useState(false);

  const shellRef = useRef(null);
  const toastRef = useRef(null);
  const resumeBannerRef = useRef(null);
  useScrollResume();

  const runbookMetrics = useMemo(() => {
    let totalSteps = 0;
    let doneSteps = 0;
    for (const inc of incidents) {
      const steps = Array.isArray(inc.runbookSteps) ? inc.runbookSteps : [];
      totalSteps += steps.length;
      doneSteps += steps.filter((s) => s.completed).length;
    }
    const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
    return { totalSteps, doneSteps, pct };
  }, [incidents]);

  // Initial hero telemetry strip choreography
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.hero-kpi', {
        y: 20,
        opacity: 0,
        scale: 0.97,
        duration: 0.55,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, shellRef);

    return () => ctx.revert();
  }, []);

  // Tab transition choreography
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.shell-card', {
        y: 22,
        opacity: 0,
        scale: 0.985,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, shellRef);

    return () => ctx.revert();
  }, [state.activeTab]);

  useEffect(() => {
    if (!handoffEvent) return undefined;

    if (toastRef.current) {
      gsap.fromTo(
        toastRef.current,
        { y: -18, opacity: 0, scale: 0.96 },
        { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }
      );
    }

    const timer = window.setTimeout(() => {
      clearHandoffEvent();
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [handoffEvent, clearHandoffEvent]);

  useEffect(() => {
    if (!resumeBanner) return undefined;

    if (resumeBannerRef.current) {
      gsap.fromTo(
        resumeBannerRef.current,
        { y: -10, opacity: 0, scale: 0.97 },
        { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }
      );
    }

    const timer = window.setTimeout(() => {
      clearResumeBanner();
    }, 7000);

    return () => window.clearTimeout(timer);
  }, [resumeBanner, clearResumeBanner]);

  const bannerConfig =
    RESUME_BANNER_STYLES[resumeBanner?.source] || RESUME_BANNER_STYLES.indexeddb;
  const BannerIcon = bannerConfig.icon;

  return (
    <div ref={shellRef} className="relative min-h-screen text-slate-100 flex flex-col">
      <VantaBackground />
      <TopCommandBar onOpenHandoff={() => setHandoffOpen(true)} />

      {handoffEvent && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm w-[calc(100%-2rem)]">
          <div
            ref={toastRef}
            className="rounded-xl border border-cyan-500/40 bg-slate-900/95 backdrop-blur-xl p-3.5 shadow-2xl shadow-cyan-500/15 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 shrink-0">
                <Radio className="w-4 h-4 animate-pulse" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-mono font-semibold text-cyan-300">
                  Cross-Device Handoff Ready
                </div>
                <div className="text-[11px] font-mono text-slate-300 truncate">
                  Triggered by {handoffEvent.triggeredBy || 'peer device'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearHandoffEvent}
              aria-label="Dismiss handoff notification"
              className="text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {resumeBanner && (
          <div className="flex justify-center">
            <div
              ref={resumeBannerRef}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-full border backdrop-blur-md px-4 py-1.5 text-xs font-mono shadow-lg',
                bannerConfig.container
              )}
            >
              <BannerIcon className={cn('w-3.5 h-3.5 shrink-0', bannerConfig.iconColor)} />
              <span>{resumeBanner.message}</span>
              <button
                type="button"
                onClick={clearResumeBanner}
                aria-label="Dismiss resume feedback"
                className="ml-1 opacity-70 hover:opacity-100 transition-opacity"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Live Telemetry Hero Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <SpotlightCard className="hero-kpi p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Active Incidents</span>
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              <AnimatedCounter value={incidents.length} />
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Live room queue
            </div>
          </SpotlightCard>

          <SpotlightCard className="hero-kpi p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Runbook Progress</span>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold">
              <AuroraText>
                <AnimatedCounter value={runbookMetrics.pct} suffix="%" />
              </AuroraText>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              {runbookMetrics.doneSteps}/{runbookMetrics.totalSteps} steps verified
            </div>
          </SpotlightCard>

          <SpotlightCard className="hero-kpi p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>State Checkpoint</span>
              <Layers className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              <AnimatedCounter value={version} prefix="v" />
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              IDB + MongoDB synced
            </div>
          </SpotlightCard>

          <SpotlightCard className="hero-kpi p-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>Connected Peers</span>
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              <AnimatedCounter value={connectedDevices.length} />
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Realtime QR handoff ready
            </div>
          </SpotlightCard>
        </section>

        {state.activeTab === 'incidents' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 shell-card">
              <IncidentBoard />
            </div>
            <div className="lg:col-span-7 shell-card">
              <RunbookPanel />
            </div>
          </div>
        )}

        {state.activeTab === 'runbooks' && (
          <div className="max-w-4xl mx-auto shell-card">
            <RunbookPanel />
          </div>
        )}

        {state.activeTab === 'timeline' && (
          <div className="max-w-4xl mx-auto shell-card">
            <TimelineView />
          </div>
        )}
      </main>

      <HandoffModal open={handoffOpen} onClose={() => setHandoffOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StateSyncProvider>
      <OpsResumeShell />
    </StateSyncProvider>
  );
}
