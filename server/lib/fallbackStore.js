import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

/**
 * Returns true when Mongoose has an active MongoDB connection.
 */
export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

/**
 * Default UI/workspace state for a newly initialized OpsResume session.
 */
export function buildDefaultSessionState() {
  return {
    activeTab: 'incidents',
    scrollY: 0,
    filters: { severity: 'all', status: 'all', search: '' },
    selectedIncidentId: null,
    draftNote: '',
    checklistProgress: {},
    customData: {},
  };
}

/**
 * Generates initial DevOps incident seed records for a new session.
 */
export function createSeedIncidents(sessionId) {
  const now = new Date().toISOString();
  return [
    {
      _id: uuidv4(),
      sessionId,
      title: 'Elevated 502 Bad Gateway rate on edge ingress',
      service: 'api-gateway',
      severity: 'critical',
      status: 'investigating',
      runbookSteps: [
        { id: 'step-1', label: 'Verify upstream pod readiness probes', completed: true },
        { id: 'step-2', label: 'Inspect ingress controller connection pool saturation', completed: false },
        { id: 'step-3', label: 'Shift 25% traffic to standby region if p99 > 800ms', completed: false },
      ],
      notes: 'Spike started after canary deployment v2.14.3.',
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: uuidv4(),
      sessionId,
      title: 'JWT token refresh latency above SLO threshold',
      service: 'auth-worker',
      severity: 'warning',
      status: 'open',
      runbookSteps: [
        { id: 'step-1', label: 'Check Redis session cache hit ratio', completed: false },
        { id: 'step-2', label: 'Review auth-worker CPU throttling metrics', completed: false },
      ],
      notes: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: uuidv4(),
      sessionId,
      title: 'Primary replica replication lag stabilized',
      service: 'state-db',
      severity: 'healthy',
      status: 'resolved',
      runbookSteps: [
        { id: 'step-1', label: 'Confirm WAL replay lag < 50ms', completed: true },
        { id: 'step-2', label: 'Archive post-incident snapshot', completed: true },
      ],
      notes: 'Auto-recovered after IOPS burst.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

// In-memory fallback store used when MongoDB is offline during local testing
export const memoryStore = {
  sessions: new Map(),
  incidents: new Map(), // incidentId -> incident object
};
