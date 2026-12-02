# OpsResume — StateSync Web

**Track:** SpectoV National Hackathon (`01SNH-WD-01: StateSync Web — Websites That Resume Themselves`)

**OpsResume** is a resilient, self-resuming DevOps incident & operations workspace built on the MERN stack. It preserves live operational state—active tabs, incident filters, Lenis smooth scroll position, runbook step progress, and mid-sentence scratchpad notes—across browser refreshes, offline outages, and cross-device handoffs.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS (Dark DevOps Palette: `slate-950`, `emerald`, `amber`, `rose`, `cyan`)
- **Backend:** Node.js, Express, Socket.io, Mongoose (ESM, strictly JavaScript)
- **Database:** MongoDB / MongoDB Atlas (with automatic in-memory fallback when `MONGO_URI` is unset or unreachable)
- **Offline Persistence & PWA:** IndexedDB via `idb`, custom App-Shell Service Worker (`/sw.js`), Web App Manifest (`/manifest.webmanifest`)
- **Motion & UI:** GSAP, Lenis smooth scroll, Lucide React, React Bits-style components (`SpotlightCard`, `StatusPulse`, `DecryptText`), `qrcode.react`

---

## Directory Structure

```text
OpsResume/
├── client/                              # React + Vite + Tailwind CSS PWA frontend
│   ├── public/
│   │   ├── favicon.svg                  # DevOps pulse SVG favicon
│   │   ├── manifest.webmanifest         # Standalone PWA manifest
│   │   └── sw.js                        # Offline app-shell & asset caching Service Worker
│   ├── src/
│   │   ├── App.jsx                      # Command Center shell, GSAP transitions, toast & resume banners
│   │   ├── main.jsx                     # React root + /sw.js registration
│   │   ├── context/StateSyncContext.jsx # 3-tier StateSync engine (IDB, outbox, Socket.io, offline sim)
│   │   ├── hooks/useScrollResume.js     # Lenis smooth scroll + debounced scrollY resume
│   │   ├── lib/
│   │   │   ├── cn.js
│   │   │   ├── idbStore.js              # IndexedDB snapshots, outbox queue, device/session IDs
│   │   │   └── socket.js                # Socket.io client
│   │   └── components/
│   │       ├── ui/                      # SpotlightCard, StatusPulse, DecryptText
│   │       ├── ops/                     # TopCommandBar, IncidentBoard, RunbookPanel, TimelineView
│   │       └── handoff/                 # HandoffModal (QR, live presence, session switcher, Reset Demo)
│   ├── .env.example                     # VITE_SERVER_URL template
│   ├── vercel.json                      # SPA rewrite rules for /?session=<id> deep links
│   └── vite.config.js                   # Dev proxy for /api and /socket.io
├── server/                              # Express + Socket.io + Mongoose backend (ESM)
│   ├── server.js                        # HTTP server, multi-origin CORS, trust proxy, /api/health
│   ├── models/                          # Session & Incident Mongoose schemas
│   ├── routes/                          # /api/sessions (incl. /reset) & /api/incidents
│   ├── sockets/stateSync.js             # Realtime rooms, presence, handoff & state deltas
│   ├── lib/fallbackStore.js             # In-memory fallback + 3 seeded DevOps incidents
│   ├── scripts/smokeTest.js             # Automated REST + 2-client Socket.io smoke test suite
│   └── .env.example
├── render.yaml                          # Render Web Service blueprint for opsresume-server
└── README.md
```

---

## StateSync Architecture (3-Tier Sync Loop)

1. **Instant Local-First Resume via IndexedDB (`idb`) + Service Worker Offline Shell**
   - On load, `StateSyncContext` immediately hydrates `state`, `incidents`, and `version` from IndexedDB (`opsresume-db`), and `useScrollResume` smoothly restores `window.scrollTo` to `state.scrollY` via Lenis.
   - `/sw.js` pre-caches `/`, `/index.html`, and `/manifest.webmanifest` and serves stale-while-revalidate `/assets/`, allowing the app to boot and resume even on a hard refresh while completely offline.

2. **Offline Outbox Queueing + Automatic Reconnect Flush**
   - Every mutation (`updateState`, `updateIncident`) writes to the local IndexedDB snapshot immediately.
   - When offline (real network loss or **Simulate Offline** mode), mutations are appended to the IndexedDB `outbox` store and `pendingOutboxCount` updates in `TopCommandBar`.
   - Upon reconnection, `flushOutbox()` replays queued `state:update` and `incident:update` deltas in order, clears the outbox, and displays a GSAP `resumeBanner`.

3. **Realtime Socket.io Room Sync + MongoDB Durable Checkpoints**
   - Connected clients join `session:<sessionId>` rooms, broadcasting `session:presence`, `state:patched`, `incident:synced`, and `session:handoff_ready` events in real time.
   - The server persists versioned session state and incidents to MongoDB (or `memoryStore` fallback if MongoDB is unavailable).

---

## Judge Demo Walkthrough

### 1. Mid-Edit Refresh Resume & Scroll Restoration
1. Open `http://localhost:5173`. Select an incident in **IncidentBoard**, toggle a runbook step, switch filters or scroll down, and type a sentence in **Incident Notes & Workspace Scratchpad**.
2. Refresh the browser (`Ctrl+R` / `F5`).
3. **Result:** OpsResume hydrates instantaneously from IndexedDB—restoring your active tab, filters, runbook progress, scroll position, and exact mid-sentence scratchpad text, accompanied by the `"Resumed v… from local IndexedDB snapshot"` banner.

### 2. "Simulate Offline" Chaos Test & Outbox Flush
1. Click **Simulate Offline** in `TopCommandBar` (or toggle Network → Offline in DevTools). `StatusPulse` turns rose (`offline`).
2. Toggle additional runbook steps, change incident severity, or keep typing in the scratchpad. Watch the amber **Outbox** badge increment.
3. Refresh the page if desired—your offline edits remain intact—then click **Reconnect**.
4. **Result:** Socket.io reconnects, `flushOutbox()` syncs all queued mutations to the server, the outbox counter clears to `0`, and `"Synced N queued offline changes"` appears.

### 3. Live QR Code Cross-Device Handoff
1. Click **Handoff QR** in `TopCommandBar` to open `HandoffModal`.
2. Scan the QR code on a mobile device or copy/open the Resume URL (`/?session=<sessionId>`) in a second browser window.
3. Click **Broadcast Handoff Ping** to trigger the live GSAP-animated **Cross-Device Handoff Ready** toast across all connected peers in the room.
4. Between demos, click **Reset Demo** inside `HandoffModal` to reset session state and re-seed the 3 DevOps incidents in one click.

---

## Local Development & Testing

### Prerequisites
- Node.js `v20+`
- MongoDB (optional—falls back to in-memory storage if `MONGO_URI` is not set)

### 1. Server
```bash
cd server
cp .env.example .env
npm install
npm test        # Runs automated 8-check REST + 2-client Socket.io smoke suite
npm run dev     # Starts server on http://localhost:5000
```

### 2. Client
```bash
cd client
cp .env.example .env
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
npm run build   # Production build verification
```

---

## Deployment Guide

- **Database (MongoDB Atlas):** Create a free M0 cluster, copy the connection string, and use it as `MONGO_URI`.
- **Backend (Render):** Deploy using the root `render.yaml` blueprint (`rootDir: server`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`). Set `MONGO_URI` and `CLIENT_URL` (comma-separated, e.g. `http://localhost:5173,https://your-app.vercel.app`).
- **Frontend (Vercel):** Import `client/` as the root directory, set `VITE_SERVER_URL` to your deployed Render URL, and deploy. `client/vercel.json` handles SPA rewrites for `/?session=<id>` handoff links.

---

## AI Tool Disclosure

This project was developed with assistance from **Google Antigravity IDE** for architecture planning, code generation, and automated verification workflows.
