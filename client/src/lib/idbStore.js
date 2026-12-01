import { openDB } from 'idb';

const DB_NAME = 'opsresume-db';
const DB_VERSION = 1;

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'sessionId' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveSnapshot({ sessionId, state, incidents, version, updatedAt }) {
  if (!sessionId) return null;
  const db = await getDb();
  const record = {
    sessionId,
    state: state || {},
    incidents: Array.isArray(incidents) ? incidents : [],
    version: typeof version === 'number' ? version : 1,
    updatedAt: updatedAt || new Date().toISOString(),
  };
  await db.put('snapshots', record);
  return record;
}

export async function getSnapshot(sessionId) {
  if (!sessionId) return null;
  const db = await getDb();
  return db.get('snapshots', sessionId);
}

export async function queueOutboxMutation({ sessionId, type, payload }) {
  const db = await getDb();
  const entry = {
    sessionId,
    type,
    payload,
    createdAt: new Date().toISOString(),
  };
  const id = await db.add('outbox', entry);
  return { ...entry, id };
}

export async function getOutboxMutations(sessionId = null) {
  const db = await getDb();
  const all = await db.getAll('outbox');
  if (!sessionId) return all;
  return all.filter((item) => item.sessionId === sessionId);
}

export async function clearOutboxMutations(ids = null) {
  const db = await getDb();
  if (!ids) {
    await db.clear('outbox');
    return;
  }
  const tx = db.transaction('outbox', 'readwrite');
  for (const id of ids) {
    tx.store.delete(id);
  }
  await tx.done;
}

export async function getOrCreateDeviceId() {
  const db = await getDb();
  const existing = await db.get('meta', 'deviceId');
  if (existing?.value) return existing.value;

  const generated =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  await db.put('meta', { key: 'deviceId', value: generated });
  return generated;
}

export async function getActiveSessionId() {
  const db = await getDb();
  const record = await db.get('meta', 'activeSessionId');
  return record?.value || null;
}

export async function setActiveSessionId(sessionId) {
  const db = await getDb();
  await db.put('meta', { key: 'activeSessionId', value: sessionId });
  return sessionId;
}
