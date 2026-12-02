import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { StateSyncProvider, useStateSync } from './context/StateSyncContext.jsx';
import { useScrollResume } from './hooks/useScrollResume.js';
import { TopCommandBar } from './components/ops/TopCommandBar.jsx';
import { IncidentBoard } from './components/ops/IncidentBoard.jsx';
import { RunbookPanel } from './components/ops/RunbookPanel.jsx';
import { TimelineView } from './components/ops/TimelineView.jsx';

function OpsResumeShell() {
  const { state, sessionId } = useStateSync();
  const [handoffNotice, setHandoffNotice] = useState(false);

  const shellRef = useRef(null);
  useScrollResume();

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.shell-card', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, shellRef);

    return () => ctx.revert();
  }, [state.activeTab]);

  return (
    <div ref={shellRef} className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <TopCommandBar onOpenHandoff={() => setHandoffNotice((prev) => !prev)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {handoffNotice && (
          <div className="shell-card rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs font-mono text-cyan-200 flex items-center justify-between gap-3">
            <span>
              Handoff QR Modal (Phase 3C) — Active session: <strong className="text-white">{sessionId}</strong>
            </span>
            <button
              type="button"
              onClick={() => setHandoffNotice(false)}
              className="text-cyan-300 hover:text-white underline"
            >
              Dismiss
            </button>
          </div>
        )}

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
