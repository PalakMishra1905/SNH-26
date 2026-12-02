import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import Session from '../models/Session.js';
import Incident from '../models/Incident.js';
import {
  isDbConnected,
  buildDefaultSessionState,
  createSeedIncidents,
  memoryStore,
} from '../lib/fallbackStore.js';

const router = express.Router();

/**
 * POST /api/sessions
 * Create a new session (or return existing if sessionId is provided) with seed DevOps incidents if empty.
 */
router.post('/', async (req, res) => {
  try {
    const requestedId = req.body?.sessionId?.trim();
    const title = req.body?.title?.trim() || 'Active Incident Room';
    const sessionId = requestedId || uuidv4();

    if (isDbConnected()) {
      let session = await Session.findOne({ sessionId }).lean();
      if (!session) {
        session = (
          await Session.create({
            sessionId,
            title,
            state: { ...buildDefaultSessionState(), ...(req.body?.state || {}) },
            version: 1,
            lastSyncedAt: new Date(),
          })
        ).toObject();
      }

      let incidents = await Incident.find({ sessionId }).sort({ createdAt: 1 }).lean();
      if (incidents.length === 0) {
        const seeds = createSeedIncidents(sessionId).map(({ _id, createdAt, updatedAt, ...rest }) => rest);
        incidents = await Incident.insertMany(seeds);
      }

      return res.status(200).json({ session, incidents, storage: 'mongodb' });
    }

    // In-memory fallback when MongoDB is unavailable
    let session = memoryStore.sessions.get(sessionId);
    if (!session) {
      const now = new Date().toISOString();
      session = {
        sessionId,
        title,
        state: { ...buildDefaultSessionState(), ...(req.body?.state || {}) },
        version: 1,
        connectedDevices: [],
        lastSyncedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      memoryStore.sessions.set(sessionId, session);
    }

    let incidents = Array.from(memoryStore.incidents.values()).filter(
      (item) => item.sessionId === sessionId
    );
    if (incidents.length === 0) {
      incidents = createSeedIncidents(sessionId);
      for (const inc of incidents) {
        memoryStore.incidents.set(inc._id, inc);
      }
    }

    return res.status(200).json({ session, incidents, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[POST /api/sessions] Error:', err);
    return res.status(500).json({ error: 'Failed to create or resume session', details: err.message });
  }
});

/**
 * GET /api/sessions/:sessionId
 * Fetch full session state + associated incidents for instant resume.
 */
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (isDbConnected()) {
      const session = await Session.findOne({ sessionId }).lean();
      if (!session) {
        return res.status(404).json({ error: 'Session not found' });
      }
      const incidents = await Incident.find({ sessionId }).sort({ createdAt: 1 }).lean();
      return res.status(200).json({ session, incidents, storage: 'mongodb' });
    }

    const session = memoryStore.sessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const incidents = Array.from(memoryStore.incidents.values()).filter(
      (item) => item.sessionId === sessionId
    );
    return res.status(200).json({ session, incidents, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[GET /api/sessions/:sessionId] Error:', err);
    return res.status(500).json({ error: 'Failed to fetch session', details: err.message });
  }
});

/**
 * PATCH /api/sessions/:sessionId/state
 * Merge/update session.state and increment version.
 */
router.patch('/:sessionId/state', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const patch = req.body?.patch ?? req.body?.state ?? req.body ?? {};
    const now = new Date();

    if (isDbConnected()) {
      const existing = await Session.findOne({ sessionId });
      if (!existing) {
        return res.status(404).json({ error: 'Session not found' });
      }

      existing.state = { ...(existing.state || {}), ...patch };
      existing.version = (existing.version || 1) + 1;
      existing.lastSyncedAt = now;
      existing.markModified('state');
      await existing.save();

      return res.status(200).json({ session: existing.toObject(), storage: 'mongodb' });
    }

    const existing = memoryStore.sessions.get(sessionId);
    if (!existing) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const updated = {
      ...existing,
      state: { ...(existing.state || {}), ...patch },
      version: (existing.version || 1) + 1,
      lastSyncedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    memoryStore.sessions.set(sessionId, updated);

    return res.status(200).json({ session: updated, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[PATCH /api/sessions/:sessionId/state] Error:', err);
    return res.status(500).json({ error: 'Failed to update session state', details: err.message });
  }
});

/**
 * POST /api/sessions/:sessionId/reset
 * Reset session state to defaults, increment version, and re-seed 3 DevOps incidents.
 */
router.post('/:sessionId/reset', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const now = new Date();
    const defaultState = buildDefaultSessionState();

    if (isDbConnected()) {
      let existing = await Session.findOne({ sessionId });
      if (!existing) {
        existing = await Session.create({
          sessionId,
          title: 'Active Incident Room',
          state: defaultState,
          version: 1,
          lastSyncedAt: now,
        });
      } else {
        existing.state = defaultState;
        existing.version = (existing.version || 1) + 1;
        existing.lastSyncedAt = now;
        existing.markModified('state');
        await existing.save();
      }

      await Incident.deleteMany({ sessionId });
      const seeds = createSeedIncidents(sessionId).map(({ _id, createdAt, updatedAt, ...rest }) => rest);
      const incidents = await Incident.insertMany(seeds);

      return res.status(200).json({
        session: existing.toObject(),
        incidents,
        storage: 'mongodb',
      });
    }

    const existing = memoryStore.sessions.get(sessionId);
    const nowIso = now.toISOString();
    const updatedSession = {
      ...(existing || {
        sessionId,
        title: 'Active Incident Room',
        connectedDevices: [],
        createdAt: nowIso,
      }),
      state: defaultState,
      version: existing ? (existing.version || 1) + 1 : 1,
      lastSyncedAt: nowIso,
      updatedAt: nowIso,
    };
    memoryStore.sessions.set(sessionId, updatedSession);

    for (const [id, item] of memoryStore.incidents.entries()) {
      if (item.sessionId === sessionId) {
        memoryStore.incidents.delete(id);
      }
    }

    const incidents = createSeedIncidents(sessionId);
    for (const inc of incidents) {
      memoryStore.incidents.set(inc._id, inc);
    }

    return res.status(200).json({
      session: updatedSession,
      incidents,
      storage: 'memory-fallback',
    });
  } catch (err) {
    console.error('[POST /api/sessions/:sessionId/reset] Error:', err);
    return res.status(500).json({ error: 'Failed to reset session', details: err.message });
  }
});

export default router;
