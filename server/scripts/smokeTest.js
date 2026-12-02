import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, '..');
const TEST_PORT = process.env.SMOKE_PORT || '5055';
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForEvent(socket, eventName, predicate = () => true, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    const handler = (payload) => {
      try {
        if (predicate(payload)) {
          clearTimeout(timer);
          socket.off(eventName, handler);
          resolve(payload);
        }
      } catch (err) {
        clearTimeout(timer);
        socket.off(eventName, handler);
        reject(err);
      }
    };

    socket.on(eventName, handler);
  });
}

async function waitForHealth(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) {
        const data = await res.json();
        if (data?.status === 'ok') return data;
      }
    } catch {
      // Server still booting
    }
    await wait(250);
  }
  throw new Error(`Server did not become healthy at ${BASE_URL}/api/health within ${timeoutMs}ms`);
}

async function runSmokeTests() {
  console.log(`[SmokeTest] Spawning server on port ${TEST_PORT}...`);
  const serverLogs = [];
  const serverProc = spawn(process.execPath, ['server.js'], {
    cwd: SERVER_DIR,
    env: { ...process.env, PORT: TEST_PORT },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  serverProc.stdout.on('data', (chunk) => serverLogs.push(chunk.toString()));
  serverProc.stderr.on('data', (chunk) => serverLogs.push(chunk.toString()));

  let client1 = null;
  let client2 = null;

  try {
    // 1. Health check
    const health = await waitForHealth();
    assert.equal(health.status, 'ok', 'GET /api/health status should be "ok"');
    console.log('✓ 1. GET /api/health returned 200 and status === "ok"');

    // 2. POST /api/sessions
    const createRes = await fetch(`${BASE_URL}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Smoke Test Incident Room' }),
    });
    assert.equal(createRes.status, 200, 'POST /api/sessions should return 200');
    const created = await createRes.json();
    const sessionId = created?.session?.sessionId;
    assert.ok(sessionId, 'POST /api/sessions should return session.sessionId');
    assert.equal(created.incidents?.length, 3, 'POST /api/sessions should seed 3 incidents');
    const initialVersion = created.session.version;
    console.log(`✓ 2. POST /api/sessions created ${sessionId} with 3 seeded incidents`);

    // 3. GET /api/sessions/:sessionId
    const getRes = await fetch(`${BASE_URL}/api/sessions/${sessionId}`);
    assert.equal(getRes.status, 200, 'GET /api/sessions/:sessionId should return 200');
    const fetched = await getRes.json();
    assert.equal(fetched.session?.sessionId, sessionId, 'Fetched sessionId should match');
    console.log('✓ 3. GET /api/sessions/:sessionId returned created session');

    // 4. PATCH /api/sessions/:sessionId/state
    const patchRes = await fetch(`${BASE_URL}/api/sessions/${sessionId}/state`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patch: { activeTab: 'runbooks', draftNote: 'smoke-test-note' },
      }),
    });
    assert.equal(patchRes.status, 200, 'PATCH /api/sessions/:sessionId/state should return 200');
    const patched = await patchRes.json();
    assert.equal(patched.session?.state?.activeTab, 'runbooks');
    assert.equal(patched.session?.state?.draftNote, 'smoke-test-note');
    assert.ok(
      patched.session?.version > initialVersion,
      'PATCH /api/sessions/:sessionId/state should increment version'
    );
    const currentVersion = patched.session.version;
    console.log(`✓ 4. PATCH /api/sessions/:sessionId/state merged state (v${currentVersion})`);

    // 5. Socket.io StateSync with two concurrent clients
    client1 = io(BASE_URL, { transports: ['websocket'] });
    client2 = io(BASE_URL, { transports: ['websocket'] });

    await Promise.all([
      waitForEvent(client1, 'connect'),
      waitForEvent(client2, 'connect'),
    ]);

    const c1HydratedPromise = waitForEvent(client1, 'session:hydrated');
    client1.emit('session:join', {
      sessionId,
      deviceId: 'smoke-device-1',
      deviceLabel: 'Smoke Client 1',
    });
    const c1Hydrated = await c1HydratedPromise;
    assert.equal(c1Hydrated.session?.sessionId, sessionId);

    const c2HydratedPromise = waitForEvent(client2, 'session:hydrated');
    const presencePromise = waitForEvent(
      client1,
      'session:presence',
      (p) => p?.sessionId === sessionId && Array.isArray(p.devices) && p.devices.length === 2
    );
    client2.emit('session:join', {
      sessionId,
      deviceId: 'smoke-device-2',
      deviceLabel: 'Smoke Client 2',
    });
    const [c2Hydrated, presence] = await Promise.all([c2HydratedPromise, presencePromise]);
    assert.equal(c2Hydrated.session?.sessionId, sessionId);
    assert.equal(presence.devices.length, 2);
    console.log('✓ 5. Socket.io session:join emitted session:hydrated & session:presence (2 devices)');

    // 6. state:update -> state:patched
    const statePatchedPromise = waitForEvent(
      client2,
      'state:patched',
      (p) => p?.sessionId === sessionId && p?.patch?.activeTab === 'timeline'
    );
    client1.emit('state:update', {
      sessionId,
      patch: { activeTab: 'timeline', scrollY: 420 },
      version: currentVersion,
      deviceId: 'smoke-device-1',
      updatedAt: new Date().toISOString(),
    });
    const statePatched = await statePatchedPromise;
    assert.equal(statePatched.state?.scrollY, 420);
    assert.ok(
      statePatched.version > currentVersion,
      'state:patched should carry incremented version'
    );
    console.log(`✓ 6. state:update broadcast state:patched to Client 2 (v${statePatched.version})`);

    // 7. incident:update -> incident:synced
    const targetIncident = structuredClone(created.incidents[0]);
    targetIncident.runbookSteps[0].completed = true;

    const incidentSyncedPromise = waitForEvent(
      client2,
      'incident:synced',
      (p) => p?.sessionId === sessionId && p?.incident?._id === targetIncident._id
    );
    client1.emit('incident:update', {
      sessionId,
      incident: targetIncident,
    });
    const incidentSynced = await incidentSyncedPromise;
    assert.equal(incidentSynced.incident.runbookSteps[0].completed, true);
    console.log('✓ 7. incident:update broadcast incident:synced to Client 2');

    // 8. session:handoff -> session:handoff_ready
    const handoffUrl = `http://localhost:5173/?session=${sessionId}`;
    const handoffReadyPromise = waitForEvent(
      client2,
      'session:handoff_ready',
      (p) => p?.sessionId === sessionId && p?.targetUrl === handoffUrl
    );
    client1.emit('session:handoff', {
      sessionId,
      targetUrl: handoffUrl,
    });
    const handoffReady = await handoffReadyPromise;
    assert.equal(handoffReady.targetUrl, handoffUrl);
    console.log('✓ 8. session:handoff broadcast session:handoff_ready to Client 2');

    console.log('\n[SmokeTest] ALL CHECKS PASSED (8/8)');
  } catch (err) {
    console.error('\n[SmokeTest] FAILED:', err);
    if (serverLogs.length > 0) {
      console.error('\n[SmokeTest] Server logs:\n' + serverLogs.join(''));
    }
    process.exitCode = 1;
  } finally {
    client1?.disconnect();
    client2?.disconnect();
    if (!serverProc.killed) {
      serverProc.kill('SIGTERM');
    }
  }
}

runSmokeTests();
