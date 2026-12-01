import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket.js';
import {
  clearOutboxMutations,
  getActiveSessionId,
  getOrCreateDeviceId,
  getOutboxMutations,
  getSnapshot,
  queueOutboxMutation,
  saveSnapshot,
  setActiveSessionId,
} from '../lib/idbStore.js';

const DEFAULT_STATE = {
  activeTab: 'incidents',
  scrollY: 0,
  filters: { severity: 'all', status: 'all', search: '' },
  selectedIncidentId: null,
  draftNote: '',
  checklistProgress: {},
  customData: {},
};

const StateSyncContext = createContext(null);

function generateSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function StateSyncProvider({ children }) {
  const [sessionId, setSessionId] = useState(null);
  const [deviceId, setDeviceId] = useState(null);
  const [state, setState] = useState(DEFAULT_STATE);
  const [incidents, setIncidents] = useState([]);
  const [version, setVersion] = useState(1);
  const [syncStatus, setSyncStatus] = useState(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing'
  );
  const [connectedDevices, setConnectedDevices] = useState([]);
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const stateRef = useRef(state);
  const incidentsRef = useRef(incidents);
  const versionRef = useRef(version);
  const sessionIdRef = useRef(sessionId);
  const deviceIdRef = useRef(deviceId);

  stateRef.current = state;
  incidentsRef.current = incidents;
  versionRef.current = version;
  sessionIdRef.current = sessionId;
  deviceIdRef.current = deviceId;

  const flushOutbox = useCallback(async (targetSessionId) => {
    const sid = targetSessionId || sessionIdRef.current;
    if (!sid || !socket.connected || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }

    const mutations = await getOutboxMutations(sid);
    if (mutations.length === 0) {
      setPendingOutboxCount(0);
      return;
    }

    setSyncStatus('syncing');
    const flushedIds = [];

    for (const item of mutations) {
      if (item.type === 'state:update') {
        socket.emit('state:update', item.payload);
        flushedIds.push(item.id);
      } else if (item.type === 'incident:update') {
        socket.emit('incident:update', item.payload);
        flushedIds.push(item.id);
      }
    }

    if (flushedIds.length > 0) {
      await clearOutboxMutations(flushedIds);
    }

    const remaining = await getOutboxMutations(sid);
    setPendingOutboxCount(remaining.length);
    setSyncStatus('synced');
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      const devId = await getOrCreateDeviceId();
      if (!mounted) return;
      setDeviceId(devId);

      // Support ?session=<id> URL handoff or resume last active session
      const urlParams = new URLSearchParams(window.location.search);
      const urlSessionId = urlParams.get('session')?.trim();
      let sid = urlSessionId || (await getActiveSessionId());
      if (!sid) {
        sid = generateSessionId();
      }
      await setActiveSessionId(sid);
      if (!mounted) return;
      setSessionId(sid);

      // 1. Instant local-first hydration from IndexedDB
      const snapshot = await getSnapshot(sid);
      if (snapshot && mounted) {
        setState(snapshot.state || DEFAULT_STATE);
        setIncidents(snapshot.incidents || []);
        setVersion(snapshot.version || 1);
      }

      const queued = await getOutboxMutations(sid);
      if (mounted) {
        setPendingOutboxCount(queued.length);
        setHydrated(true);
      }

      // 2. Connect Socket.io and wire realtime listeners
      const handleConnect = async () => {
        if (!mounted) return;
        setSyncStatus('syncing');
        socket.emit('session:join', {
          sessionId: sid,
          deviceId: devId,
          deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Client' : 'Desktop Browser',
        });
        await flushOutbox(sid);
      };

      const handleHydrated = async (payload) => {
        if (!mounted || !payload?.session) return;
        const serverSession = payload.session;
        const serverIncidents = payload.incidents || [];
        const serverVersion = serverSession.version || 1;
        const localVersion = versionRef.current;

        const outbox = await getOutboxMutations(sid);
        // Reconcile with server if no local snapshot existed or server has newer/equal version without pending outbox
        if (!snapshot || (serverVersion >= localVersion && outbox.length === 0)) {
          const nextState = { ...DEFAULT_STATE, ...(serverSession.state || {}) };
          setState(nextState);
          setIncidents(serverIncidents);
          setVersion(serverVersion);
          await saveSnapshot({
            sessionId: sid,
            state: nextState,
            incidents: serverIncidents,
            version: serverVersion,
            updatedAt: serverSession.lastSyncedAt || new Date().toISOString(),
          });
        }
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      };

      const handleStatePatched = async (payload) => {
        if (!mounted || payload?.sessionId !== sid) return;
        const nextState = payload.state || { ...stateRef.current, ...(payload.patch || {}) };
        const nextVersion = payload.version ?? versionRef.current + 1;
        setState(nextState);
        setVersion(nextVersion);
        await saveSnapshot({
          sessionId: sid,
          state: nextState,
          incidents: incidentsRef.current,
          version: nextVersion,
          updatedAt: payload.updatedAt || new Date().toISOString(),
        });
      };

      const handleIncidentSynced = async (payload) => {
        if (!mounted || payload?.sessionId !== sid || !payload?.incident) return;
        const incoming = payload.incident;
        const exists = incidentsRef.current.some((inc) => inc._id === incoming._id);
        const nextIncidents = exists
          ? incidentsRef.current.map((inc) => (inc._id === incoming._id ? incoming : inc))
          : [...incidentsRef.current, incoming];

        setIncidents(nextIncidents);
        await saveSnapshot({
          sessionId: sid,
          state: stateRef.current,
          incidents: nextIncidents,
          version: versionRef.current,
          updatedAt: new Date().toISOString(),
        });
      };

      const handlePresence = (payload) => {
        if (!mounted || payload?.sessionId !== sid) return;
        setConnectedDevices(payload.devices || []);
      };

      const handleDisconnect = () => {
        if (!mounted) return;
        setSyncStatus('offline');
      };

      const handleOnline = () => {
        if (!mounted) return;
        setSyncStatus('syncing');
        if (!socket.connected) {
          socket.connect();
        } else {
          flushOutbox(sid);
        }
      };

      const handleOffline = () => {
        if (!mounted) return;
        setSyncStatus('offline');
      };

      socket.on('connect', handleConnect);
      socket.on('session:hydrated', handleHydrated);
      socket.on('state:patched', handleStatePatched);
      socket.on('incident:synced', handleIncidentSynced);
      socket.on('session:presence', handlePresence);
      socket.on('disconnect', handleDisconnect);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      if (navigator.onLine) {
        socket.connect();
      } else {
        setSyncStatus('offline');
      }

      return () => {
        socket.off('connect', handleConnect);
        socket.off('session:hydrated', handleHydrated);
        socket.off('state:patched', handleStatePatched);
        socket.off('incident:synced', handleIncidentSynced);
        socket.off('session:presence', handlePresence);
        socket.off('disconnect', handleDisconnect);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        socket.disconnect();
      };
    }

    const cleanupPromise = init();
    return () => {
      mounted = false;
      cleanupPromise?.then((cleanup) => cleanup && cleanup());
    };
  }, [flushOutbox]);

  const updateState = useCallback(async (patch) => {
    const sid = sessionIdRef.current;
    if (!sid || !patch) return;

    const nextState = { ...stateRef.current, ...patch };
    const nextVersion = versionRef.current + 1;
    const updatedAt = new Date().toISOString();

    setState(nextState);
    setVersion(nextVersion);

    await saveSnapshot({
      sessionId: sid,
      state: nextState,
      incidents: incidentsRef.current,
      version: nextVersion,
      updatedAt,
    });

    const payload = {
      sessionId: sid,
      patch,
      version: nextVersion,
      deviceId: deviceIdRef.current,
      updatedAt,
    };

    if (navigator.onLine && socket.connected) {
      socket.emit('state:update', payload);
      setSyncStatus('synced');
    } else {
      await queueOutboxMutation({
        sessionId: sid,
        type: 'state:update',
        payload,
      });
      const remaining = await getOutboxMutations(sid);
      setPendingOutboxCount(remaining.length);
      setSyncStatus('offline');
    }
  }, []);

  const updateIncident = useCallback(async (incident) => {
    const sid = sessionIdRef.current;
    if (!sid || !incident) return;

    const exists = incidentsRef.current.some((inc) => inc._id === incident._id);
    const nextIncidents = exists
      ? incidentsRef.current.map((inc) => (inc._id === incident._id ? incident : inc))
      : [...incidentsRef.current, incident];

    setIncidents(nextIncidents);

    await saveSnapshot({
      sessionId: sid,
      state: stateRef.current,
      incidents: nextIncidents,
      version: versionRef.current,
      updatedAt: new Date().toISOString(),
    });

    const payload = {
      sessionId: sid,
      incident,
    };

    if (navigator.onLine && socket.connected) {
      socket.emit('incident:update', payload);
      setSyncStatus('synced');
    } else {
      await queueOutboxMutation({
        sessionId: sid,
        type: 'incident:update',
        payload,
      });
      const remaining = await getOutboxMutations(sid);
      setPendingOutboxCount(remaining.length);
      setSyncStatus('offline');
    }
  }, []);

  const value = {
    sessionId,
    deviceId,
    state,
    incidents,
    version,
    syncStatus,
    connectedDevices,
    pendingOutboxCount,
    hydrated,
    updateState,
    updateIncident,
    flushOutbox,
  };

  return <StateSyncContext.Provider value={value}>{children}</StateSyncContext.Provider>;
}

export function useStateSync() {
  const ctx = useContext(StateSyncContext);
  if (!ctx) {
    throw new Error('useStateSync must be used within a StateSyncProvider');
  }
  return ctx;
}
