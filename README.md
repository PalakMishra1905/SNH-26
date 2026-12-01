# OpsResume — StateSync Web

**Track:** SpectoV National Hackathon (`01SNH-WD-01: StateSync Web — Websites That Resume Themselves`)

OpsResume is a resilient, self-resuming DevOps incident & operations workspace built on the MERN stack. It preserves live operational state across browser refreshes, offline periods, and cross-device handoffs using IndexedDB (`idb`), Socket.io, and MongoDB.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS (Dark DevOps Palette: `slate-950`, `emerald`, `amber`, `rose`, `cyan`)
- **Backend:** Node.js, Express, Socket.io, Mongoose (ESM, strictly JavaScript)
- **Database:** MongoDB
- **Offline Persistence:** IndexedDB via `idb`
- **Motion & UI:** GSAP, Lenis, Lucide React, React Bits-style components, `qrcode.react`

---

## Architecture Overview

```text
StateSyncMERN/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── tailwind.config.js
│   └── vite.config.js       # Proxies /api and /socket.io to server
├── server/                  # Express + Socket.io + Mongoose backend (ESM)
│   ├── server.js            # HTTP server, /api/health, Socket.io gateway
│   └── .env.example
├── .gitignore
├── .antigravityignore
└── README.md
```

### Core Data Flow (Planned)
1. **Local-First Snapshot:** Client state mutations are persisted immediately to IndexedDB (`idb`) so the workspace resumes instantaneously on reload or offline recovery.
2. **Realtime Sync:** Connected clients synchronize state deltas and session handoffs over Socket.io.
3. **Durable Persistence:** Session checkpoints are stored in MongoDB via Mongoose for cross-device resume and auditability.

---

## Getting Started (Phase 1)

### Prerequisites
- Node.js `v20+`
- MongoDB (local or Atlas URI)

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

## AI Tool Disclosure

This project is developed with assistance from **Google Antigravity IDE** for scaffolding, code generation, and verification workflows.
