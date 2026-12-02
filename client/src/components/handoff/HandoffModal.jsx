import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Laptop,
  PlusCircle,
  Radio,
  RotateCcw,
  Smartphone,
  Users,
  X,
  ArrowRightLeft,
} from 'lucide-react';
import { useStateSync } from '../../context/StateSyncContext.jsx';
import { cn } from '../../lib/cn.js';
import { SpotlightCard } from '../ui/SpotlightCard.jsx';
import { StatusPulse } from '../ui/StatusPulse.jsx';
import { DecryptText } from '../ui/DecryptText.jsx';

function formatJoinedAt(iso) {
  if (!iso) return 'active';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'active';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Cross-Device QR Handoff Modal, Live Presence List, and Session Switcher.
 */
export function HandoffModal({ open, onClose }) {
  const {
    sessionId,
    deviceId,
    syncStatus,
    connectedDevices,
    switchSession,
    triggerHandoff,
    resetDemoSession,
  } = useStateSync();

  const [copied, setCopied] = useState(false);
  const [pingSent, setPingSent] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [switching, setSwitching] = useState(false);

  const resumeUrl =
    typeof window !== 'undefined' && sessionId
      ? `${window.location.origin}/?session=${sessionId}`
      : '';

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyLink = async () => {
    if (!resumeUrl) return;
    try {
      await navigator.clipboard.writeText(resumeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS or restricted clipboard environments
      const input = document.createElement('input');
      input.value = resumeUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleBroadcastPing = () => {
    const sent = triggerHandoff(resumeUrl);
    if (sent) {
      setPingSent(true);
      window.setTimeout(() => setPingSent(false), 2000);
    }
  };

  const handleJoinSession = async (e) => {
    e.preventDefault();
    const target = joinInput.trim();
    if (!target || switching) return;
    setSwitching(true);
    try {
      await switchSession(target);
      setJoinInput('');
    } finally {
      setSwitching(false);
    }
  };

  const handleNewSession = async () => {
    if (switching) return;
    setSwitching(true);
    try {
      await switchSession();
      setJoinInput('');
    } finally {
      setSwitching(false);
    }
  };

  const handleResetDemo = async () => {
    if (switching) return;
    setSwitching(true);
    try {
      await resetDemoSession();
      onClose?.();
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cross-Device QR Handoff"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <SpotlightCard className="w-full max-w-2xl p-6 shadow-2xl shadow-cyan-500/10 border-slate-700/80 space-y-6 max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-white">
                <DecryptText text="Cross-Device Handoff" />
              </h2>
              <StatusPulse status={syncStatus} />
            </div>
            <p className="text-xs font-mono text-slate-400">
              Scan on mobile or share the URL to resume this exact incident room.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-white hover:border-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* QR Code + Actions */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-white p-4">
            {resumeUrl ? (
              <QRCodeSVG
                value={resumeUrl}
                size={168}
                bgColor="#ffffff"
                fgColor="#020617"
                level="M"
              />
            ) : (
              <div className="h-[168px] w-[168px] flex items-center justify-center text-xs font-mono text-slate-500">
                Initializing...
              </div>
            )}
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Active Resume URL
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 font-mono text-xs text-cyan-300 break-all">
                {resumeUrl || 'initializing...'}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-mono transition-colors',
                  copied
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 hover:border-cyan-500/50 text-slate-200'
                )}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Resume Link'}</span>
              </button>

              <button
                type="button"
                onClick={handleBroadcastPing}
                disabled={syncStatus === 'offline'}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-mono transition-colors disabled:opacity-50',
                  pingSent
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300'
                )}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{pingSent ? 'Handoff Ping Sent' : 'Broadcast Handoff Ping'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Connected Devices */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-slate-300">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              Connected Devices ({connectedDevices.length})
            </span>
          </div>

          {connectedDevices.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-xs font-mono text-slate-500">
              No active peers connected (offline or awaiting Socket.io sync).
            </div>
          ) : (
            <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {connectedDevices.map((dev) => {
                const isSelf = dev.deviceId === deviceId;
                const isMobile = String(dev.label || '').toLowerCase().includes('mobile');

                return (
                  <li
                    key={dev.socketId || dev.deviceId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2 text-xs font-mono"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isMobile ? (
                        <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
                      ) : (
                        <Laptop className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-slate-200 truncate">
                          {dev.label || 'Browser Client'}{' '}
                          {isSelf && (
                            <span className="text-cyan-400 text-[11px]">(this device)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{dev.deviceId}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatJoinedAt(dev.joinedAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Session Switcher */}
        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-400" />
              Session Switcher
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={switching}
                title="Reset current session state and re-seed 3 DevOps incidents"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-500/40 hover:text-amber-300 text-slate-300 text-xs font-mono transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo</span>
              </button>

              <button
                type="button"
                onClick={handleNewSession}
                disabled={switching}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-mono transition-colors disabled:opacity-50"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Incident Room</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleJoinSession} className="flex gap-2">
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Paste existing sessionId to join..."
              className="flex-1 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
            <button
              type="submit"
              disabled={!joinInput.trim() || switching}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-mono text-xs font-semibold transition-colors"
            >
              {switching ? 'Joining...' : 'Join'}
            </button>
          </form>
        </div>
      </SpotlightCard>
    </div>
  );
}

export default HandoffModal;
