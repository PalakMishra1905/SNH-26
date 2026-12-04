# OpsResume — Brag Video Plan (`/brag-slim`)

- **Format:** `landscape` (1920×1080, 30 fps)
- **Duration:** `20.0s` (600 frames)
- **Tempo:** `120 BPM` (0.5s per beat, 40 beats total — cuts land cleanly on beat boundaries)
- **Tone:** `default` (punchy, playful, clean)

## Planning Answers

1. **What is it?** OpsResume is a self-resuming DevOps incident command center that preserves active tabs, filters, scroll position, runbook progress, and mid-sentence notes across refreshes, offline outages, and device handoffs.
2. **Who is it for, and what does it do for them?** On-call engineers and SREs who can't afford to lose triage context when Wi-Fi drops, tabs crash, or they hand an incident off from laptop to phone.
3. **What sets it apart?** A 3-tier StateSync loop (IndexedDB + Service Worker offline shell, offline outbox auto-flush, and Socket.io + MongoDB checkpoints) wrapped in a reactive dark DevOps UI.
4. **Most impressive claim?** Refresh the page *while completely offline* mid-sentence—and everything resumes at the exact scroll position, runbook step, and character.
5. **Visual hook?** Mid-sentence incident triage + "Simulate Offline" + hard browser refresh → instant IndexedDB resume without losing a single keystroke.
6. **Real UI / flow shown:** `TopCommandBar`, 4 KPI `SpotlightCard`s, `IncidentBoard` (with fictional DevOps incidents), `RunbookPanel` + live `Workspace Scratchpad`, `Simulate Offline` → `Outbox` → `Reconnect`, and `HandoffModal` QR code + live peer presence.
7. **Tone:** `default` — crisp, confident, fast-paced without hype fluff.
8. **One-line share caption:** *OpsResume: a self-resuming DevOps command center that survives offline outages, hard refreshes, and desktop-to-mobile QR handoffs without losing a single keystroke.*

*(Note: All incident titles and session IDs in the video are fictional stand-ins; no credentials or real user data are included.)*

---

## Visual Identity (Exact OpsResume Design Tokens)

- **Background:** `#020617` (`slate-950`) with subtle cyan/emerald network glow
- **Cards:** `rgba(15, 23, 42, 0.72)` (`slate-900/70`) with `1px solid #1e293b` (`slate-800`)
- **Accents:** Cyan `#22d3ee`, Emerald `#10b981`, Amber `#f59e0b`, Rose `#f43f5e`
- **Fonts:** System UI / Inter sans + JetBrains Mono / monospace for telemetry badges

---

## Beat-by-Beat Storyboard (20.0s @ 120 BPM)

| Scene | Time | Beats | Visuals & Motion | On-Screen Copy | Audio / SFX |
|---|---|---|---|---|---|
| **1. Hook** | `0.0s – 3.0s` | 6 | Dark `slate-950` network pulse; glitch-cut problem statement snaps into `OpsResume` logo + `SYNCED` pulse | **"Mid-outage. Tab refreshes. Everything's gone."** → **"Not anymore."** | Sub-bass drop + synth pad rise; crisp click on beat 4 |
| **2. Command Center Reveal** | `3.0s – 7.5s` | 9 | Full OpsResume UI slides in: `TopCommandBar`, 4 KPI cards (`3` Incidents, `67%` Runbooks, `v7`, `2` Peers), `IncidentBoard` & `RunbookPanel`. Simulated cursor clicks `API Gateway 502 Spike`, checks step 2, types mid-sentence in Scratchpad. | `API Gateway 502 Spike` · `"Rollback v2.4.1 canary — checking"` | Warm 120 BPM arpeggio + soft mechanical key ticks |
| **3. Offline Chaos & Refresh Resume** | `7.5s – 12.5s` | 10 | Cursor clicks **Simulate Offline** → `StatusPulse` flips rose `OFFLINE`. Checks step 3, finishes typing `" pods now."` → `Outbox: 2`. Page refresh sweep (`↻`) → Instant `Resumed v8 from local IndexedDB snapshot` pill, zero lost state! | `OFFLINE` · `Outbox: 2` · **`Resumed v8 from local IndexedDB snapshot`** | Low-pass filter dip on offline, bright chime on instant resume |
| **4. Reconnect & QR Handoff** | `12.5s – 17.0s` | 9 | Clicks **Reconnect** → `Synced 2 queued offline changes`. Clicks **Handoff QR** → `HandoffModal` opens with scannable QR code, `Connected Devices (2)`, and `Cross-Device Handoff Ready` toast. | `Handoff QR` · `Desktop Browser` + `Mobile Client` · **`Cross-Device Handoff Ready`** | Uplifting chord swell + soft ping on handoff toast |
| **5. Outro** | `17.0s – 20.0s` | 6 | Clean centered DevOps pulse icon + `AuroraText` **OpsResume** + tagline & stack pills. Holds settled for clean ending & poster lock. | **OpsResume** — *"Websites That Resume Themselves."* · `IndexedDB · Socket.io · MongoDB` | Final major chord resolve + gentle reverb tail |
