import Session from '../models/Session.js';
import Incident from '../models/Incident.js';
import {
  isDbConnected,
  buildDefaultSessionState,
  createSeedIncidents,
  memoryStore,
} from '../lib/fallbackStore.js';

// Map<sessionId, Map<socketId, { socketId, deviceId, label, joinedAt }>>
const roomPresence = new Map();

function getRoomName(sessionId) {
  return `session:${sessionId}`;
}

function getPresenceList(sessionId) {
  const roomMap = roomPresence.get(sessionId);
  if (!roomMap) return [];
  return Array.from(roomMap.values());
}

async function getOrCreateSessionData(sessionId) {
  if (isDbConnected()) {
    let session = await Session.findOne({ sessionId }).lean();
    if (!session) {
      session = (
        await Session.create({
          sessionId,
          title: 'Active Incident Room',
          state: buildDefaultSessionState(),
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

    return { session, incidents, storage: 'mongodb' };
  }

  let session = memoryStore.sessions.get(sessionId);
  if (!session) {
    const now = new Date().toISOString();
    session = {
      sessionId,
      title: 'Active Incident Room',
      state: buildDefaultSessionState(),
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

  return { session, incidents, storage: 'memory-fallback' };
}

async function persistSessionPatch(sessionId, patch) {
  const now = new Date();

  if (isDbConnected()) {
    const existing = await Session.findOne({ sessionId });
    if (!existing) return null;

    existing.state = { ...(existing.state || {}), ...patch };
    existing.version = (existing.version || 1) + 1;
    existing.lastSyncedAt = now;
    existing.markModified('state');
    await existing.save();
    return existing.toObject();
  }

  const existing = memoryStore.sessions.get(sessionId);
  if (!existing) return null;

  const updated = {
    ...existing,
    state: { ...(existing.state || {}), ...patch },
    version: (existing.version || 1) + 1,
    lastSyncedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  memoryStore.sessions.set(sessionId, updated);
  return updated;
}

async function persistIncidentUpdate(sessionId, incident) {
  if (!incident || !incident._id) return incident;

  if (isDbConnected()) {
    const { _id, ...fields } = incident;
    const updated = await Incident.findByIdAndUpdate(
      _id,
      { ...fields, sessionId },
      { new: true }
    ).lean();
    return updated || incident;
  }

  const existing = memoryStore.incidents.get(incident._id);
  const updated = {
    ...(existing || {}),
    ...incident,
    sessionId,
    updatedAt: new Date().toISOString(),
  };
  memoryStore.incidents.set(incident._id, updated);
  return updated;
}

/**
 * Registers all StateSync Socket.io event handlers.
 */
export function registerStateSyncHandlers(io) {
  io.on('connection', (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    socket.on('session:join', async ({ sessionId, deviceId, deviceLabel } = {}) => {
      try {
        if (!sessionId) return;

        const room = getRoomName(sessionId);
        socket.join(room);
        socket.data.sessionId = sessionId;
        socket.data.deviceId = deviceId || socket.id;

        if (!roomPresence.has(sessionId)) {
          roomPresence.set(sessionId, new Map());
        }
        roomPresence.get(sessionId).set(socket.id, {
          socketId: socket.id,
          deviceId: socket.data.deviceId,
          label: deviceLabel || 'Browser Client',
          joinedAt: new Date().toISOString(),
        });

        io.to(room).emit('session:presence', {
          sessionId,
          devices: getPresenceList(sessionId),
        });

        const { session, incidents, storage } = await getOrCreateSessionData(sessionId);
        socket.emit('session:hydrated', {
          session,
          incidents,
          storage,
        });
      } catch (err) {
        console.error('[Socket.io session:join] Error:', err);
        socket.emit('session:error', { message: 'Failed to join session' });
      }
    });

    socket.on('state:update', async ({ sessionId, patch, version, deviceId, updatedAt } = {}) => {
      try {
        if (!sessionId || !patch) return;

        const room = getRoomName(sessionId);
        const saved = await persistSessionPatch(sessionId, patch);
        const nextVersion = saved?.version ?? (typeof version === 'number' ? version + 1 : 1);

        socket.to(room).emit('state:patched', {
          sessionId,
          patch,
          state: saved?.state,
          version: nextVersion,
          deviceId: deviceId || socket.data.deviceId,
          updatedAt: updatedAt || new Date().toISOString(),
        });
      } catch (err) {
        console.error('[Socket.io state:update] Error:', err);
      }
    });

    socket.on('incident:update', async ({ sessionId, incident } = {}) => {
      try {
        if (!sessionId || !incident) return;

        const room = getRoomName(sessionId);
        const savedIncident = await persistIncidentUpdate(sessionId, incident);

        socket.to(room).emit('incident:synced', {
          sessionId,
          incident: savedIncident,
        });
      } catch (err) {
        console.error('[Socket.io incident:update] Error:', err);
      }
    });

    socket.on('session:handoff', ({ sessionId, targetUrl } = {}) => {
      if (!sessionId) return;
      const room = getRoomName(sessionId);
      io.to(room).emit('session:handoff_ready', {
        sessionId,
        targetUrl: targetUrl || '',
        triggeredBy: socket.data.deviceId || socket.id,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('disconnect', (reason) => {
      const sessionId = socket.data?.sessionId;
      if (sessionId && roomPresence.has(sessionId)) {
        const roomMap = roomPresence.get(sessionId);
        roomMap.delete(socket.id);

        if (roomMap.size === 0) {
          roomPresence.delete(sessionId);
        }

        io.to(getRoomName(sessionId)).emit('session:presence', {
          sessionId,
          devices: getPresenceList(sessionId),
        });
      }

      console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
    });
  });
}
