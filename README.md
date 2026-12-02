# OpsResume — StateSync Web

**Track:** SpectoV National Hackathon (`01SNH-WD-01: StateSync Web — Websites That Resume Themselves`)

OpsResume is a resilient, self-resuming DevOps incident & operations workspace built on the MERN stack. It preserves live operational state—active tabs, filters, scroll position, incident runbooks, and mid-sentence scratchpad notes—across browser refreshes, offline periods, and cross-device handoffs using IndexedDB (`idb`), Socket.io, and MongoDB.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS (Dark DevOps Palette: `slate-950`, `emerald`, `amber`, `rose`, `cyan`)
- **Backend:** Node.js, Express, Socket.io, Mongoose (ESM, strictly JavaScript)
- **Database:** MongoDB (with automatic in-memory fallback when MongoDB is unavailable)
- **Offline Persistence:** IndexedDB via `idb` (local-first snapshots + offline mutation outbox)
- **Motion & UI:** GSAP, Lenis smooth scroll, Lucide React, React Bits-style components (`SpotlightCard`, `StatusPulse`, `DecryptText`), `qrcode.react`

---

## Key Features (Phases 1–3)

- **Instant Local-First Hydration:** Hydrates UI state and incidents immediately from IndexedDB on load, then reconciles with MongoDB via Socket.io (`session:hydrated`).
- **Offline Outbox & Auto-Flush:** Edits made while offline (tab switches, filter changes, runbook step toggles, scratchpad notes, new incidents) are queued in IndexedDB and automatically flushed on reconnect.
- **Lenis Smooth Scroll Resume:** Persists `scrollY` (debounced at 250ms) and smoothly restores exact scroll position after refresh or device handoff.
- **OpsResume Command Center:**
  - `TopCommandBar`: Sticky glassmorphic header with live `StatusPulse`, version badge, peer count, outbox badge, persistent tab switcher, and Handoff QR trigger.
  - `IncidentBoard`: Persistent severity/status/search filters, `SpotlightCard` incident queue, and inline `+ New Incident` creation.
  - `RunbookPanel`: Interactive runbook checklist, status/severity selectors, and live-synced Workspace Scratchpad (`draftNote`).
  - `TimelineView`: Chronological operational log and StateSync checkpoint metadata (`version`, `sessionId`, `deviceId`).
- **Cross-Device QR Handoff & Live Presence:**
  - `HandoffModal`: Scannable QR code (`/?session=<sessionId>`), copyable resume URL, `Broadcast Handoff Ping` (`session:handoff` → GSAP-animated `session:handoff_ready` toast), live connected devices list, and session switcher.

---

## Architecture Overview

```text
OpsResume/
├── client/                              # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── context/StateSyncContext.jsx # Local-first IDB + Socket.io StateSync engine
│   │   ├── hooks/useScrollResume.js     # Lenis smooth scroll + debounced scrollY resume
│   │   ├── lib/
│   │   │   ├── cn.js
│   │   │   ├── idbStore.js              # IndexedDB snapshots, outbox, device/session IDs
│   │   │   └── socket.js                # Socket.io client
│   │   └── components/
│   │       ├── ui/                      # SpotlightCard, StatusPulse, DecryptText
│   │       ├── ops/                     # TopCommandBar, IncidentBoard, RunbookPanel, TimelineView
│   │       └── handoff/                 # HandoffModal (QR, presence, session switcher)
│   └── vite.config.js                   # Proxies /api and /socket.io to server
├── server/                              # Express + Socket.io + Mongoose backend (ESM)
│   ├── server.js                        # HTTP server, /api/health, Socket.io gateway
│   ├── models/                          # Session & Incident Mongoose schemas
│   ├── routes/                          # /api/sessions & /api/incidents
│   ├── sockets/stateSync.js             # Realtime rooms, presence, handoff & state deltas
│   └── lib/fallbackStore.js             # In-memory fallback + seed incidents
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js `v20+`
- MongoDB (local or Atlas URI; optional—server falls back to in-memory storage if `MONGODB_URI` is not reachable)

### 1. Server Setup
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
Health check: `GET http://localhost:5000/api/health`

### 2. Client Setup
```bash
cd client
npm install
npm run dev
```
App runs at: `http://localhost:5173`

---

## Demo Walkthrough (Offline Edit → Refresh Resume → QR Handoff)

1. **Triage & Edit Online:** Select an incident in `IncidentBoard`, toggle a runbook step, apply a severity filter, and type a sentence in **Incident Notes & Workspace Scratchpad**.
2. **Simulate Offline & Mutate:** Open DevTools → Network → **Offline**. Notice `StatusPulse` switches to `offline` (rose). Toggle another runbook step, switch tabs, or continue typing mid-sentence. The outbox counter increments as mutations queue in IndexedDB.
3. **Refresh Resume:** Reload the browser tab while still offline (or after re-enabling network). OpsResume hydrates instantaneously from IndexedDB—restoring your active tab, filters, scroll position, runbook progress, and exact scratchpad text—and automatically flushes queued outbox mutations once online.
4. **Cross-Device QR Handoff:** Click **Handoff QR** in `TopCommandBar`, scan the QR code on a second device (or open the Resume URL in another browser/incognito window), and click **Broadcast Handoff Ping** to trigger the live GSAP notification across connected peers.

---

## AI Tool Disclosure

This project is developed with assistance from **Google Antigravity IDE** for scaffolding, code generation, and verification workflows.
