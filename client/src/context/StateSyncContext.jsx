import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiUrl, socket } from '../lib/socket.js';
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
  const [handoffEvent, setHandoffEvent] = useState(null);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [resumeBanner, setResumeBanner] = useState(null);

  const stateRef = useRef(state);
  const incidentsRef = useRef(incidents);
  const versionRef = useRef(version);
  const sessionIdRef = useRef(sessionId);
  const deviceIdRef = useRef(deviceId);
  const simulatedOfflineRef = useRef(simulatedOffline);

  stateRef.current = state;
  incidentsRef.current = incidents;
  versionRef.current = version;
  sessionIdRef.current = sessionId;
  deviceIdRef.current = deviceId;
  simulatedOfflineRef.current = simulatedOffline;

  const flushOutbox = useCallback(async (targetSessionId) => {
    const sid = targetSessionId || sessionIdRef.current;
    if (
      !sid ||
      simulatedOfflineRef.current ||
      !socket.connected ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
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
      setResumeBanner({
        source: 'outbox-flushed',
        message: `Synced ${flushedIds.length} queued offline change${flushedIds.length === 1 ? '' : 's'}`,
        timestamp: Date.now(),
      });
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
        setResumeBanner({
          source: 'indexeddb',
          message: `Resumed v${snapshot.version || 1} from local IndexedDB snapshot`,
          timestamp: Date.now(),
        });
      }

      const queued = await getOutboxMutations(sid);
      if (mounted) {
        setPendingOutboxCount(queued.length);
        setHydrated(true);
      }

      // 2. Connect Socket.io and wire realtime listeners
      const handleConnect = async () => {
        if (!mounted) return;
        const activeSid = sessionIdRef.current || sid;
        setSyncStatus('syncing');
        socket.emit('session:join', {
          sessionId: activeSid,
          deviceId: devId,
          deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Client' : 'Desktop Browser',
        });
        await flushOutbox(activeSid);
      };

      const handleHydrated = async (payload) => {
        if (!mounted || !payload?.session) return;
        const activeSid = sessionIdRef.current || sid;
        if (payload.session.sessionId && payload.session.sessionId !== activeSid) return;
        const serverSession = payload.session;
        const serverIncidents = payload.incidents || [];
        const serverVersion = serverSession.version || 1;
        const localVersion = versionRef.current;
        const localSnapshot = await getSnapshot(activeSid);

        const outbox = await getOutboxMutations(activeSid);
        // Reconcile with server if no local snapshot existed or server has newer/equal version without pending outbox
        if (!localSnapshot || (serverVersion >= localVersion && outbox.length === 0)) {
          const nextState = { ...DEFAULT_STATE, ...(serverSession.state || {}) };
          setState(nextState);
          setIncidents(serverIncidents);
          setVersion(serverVersion);
          await saveSnapshot({
            sessionId: activeSid,
            state: nextState,
            incidents: serverIncidents,
            version: serverVersion,
            updatedAt: serverSession.lastSyncedAt || new Date().toISOString(),
          });
        }
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      };

      const handleStatePatched = async (payload) => {
        const activeSid = sessionIdRef.current || sid;
        if (!mounted || payload?.sessionId !== activeSid) return;
        const nextState = payload.state || { ...stateRef.current, ...(payload.patch || {}) };
        const nextVersion = payload.version ?? versionRef.current + 1;
        setState(nextState);
        setVersion(nextVersion);
        setResumeBanner({
          source: 'peer',
          message: `Synced v${nextVersion} update from peer device`,
          timestamp: Date.now(),
        });
        await saveSnapshot({
          sessionId: activeSid,
          state: nextState,
          incidents: incidentsRef.current,
          version: nextVersion,
          updatedAt: payload.updatedAt || new Date().toISOString(),
        });
      };

      const handleIncidentSynced = async (payload) => {
        const activeSid = sessionIdRef.current || sid;
        if (!mounted || payload?.sessionId !== activeSid || !payload?.incident) return;
        const incoming = payload.incident;
        const exists = incidentsRef.current.some((inc) => inc._id === incoming._id);
        const nextIncidents = exists
          ? incidentsRef.current.map((inc) => (inc._id === incoming._id ? incoming : inc))
          : [...incidentsRef.current, incoming];

        setIncidents(nextIncidents);
        await saveSnapshot({
          sessionId: activeSid,
          state: stateRef.current,
          incidents: nextIncidents,
          version: versionRef.current,
          updatedAt: new Date().toISOString(),
        });
      };

      const handlePresence = (payload) => {
        const activeSid = sessionIdRef.current || sid;
        if (!mounted || payload?.sessionId !== activeSid) return;
        setConnectedDevices(payload.devices || []);
      };

      const handleHandoffReady = (payload) => {
        const activeSid = sessionIdRef.current || sid;
        if (!mounted || payload?.sessionId !== activeSid) return;
        setHandoffEvent({
          ...payload,
          receivedAt: Date.now(),
        });
      };

      const handleDisconnect = () => {
        if (!mounted) return;
        setSyncStatus('offline');
      };

      const handleOnline = () => {
        if (!mounted || simulatedOfflineRef.current) return;
        setSyncStatus('syncing');
        if (!socket.connected) {
          socket.connect();
        } else {
          flushOutbox(sessionIdRef.current || sid);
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
      socket.on('session:handoff_ready', handleHandoffReady);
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
        socket.off('session:handoff_ready', handleHandoffReady);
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

    if (!simulatedOfflineRef.current && navigator.onLine && socket.connected) {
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

    if (!simulatedOfflineRef.current && navigator.onLine && socket.connected) {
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

  const switchSession = useCallback(
    async (nextSessionId) => {
      const targetSid = (nextSessionId && nextSessionId.trim()) || generateSessionId();
      await setActiveSessionId(targetSid);

      // Keep URL query param synchronized for shareable/QR resume links
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('session', targetSid);
        window.history.replaceState({}, '', url.toString());
      }

      sessionIdRef.current = targetSid;
      setSessionId(targetSid);
      setConnectedDevices([]);

      const snapshot = await getSnapshot(targetSid);
      if (snapshot) {
        setState(snapshot.state || DEFAULT_STATE);
        setIncidents(snapshot.incidents || []);
        setVersion(snapshot.version || 1);
      } else {
        setState(DEFAULT_STATE);
        setIncidents([]);
        setVersion(1);
      }

      const queued = await getOutboxMutations(targetSid);
      setPendingOutboxCount(queued.length);

      if (!simulatedOfflineRef.current && navigator.onLine && socket.connected) {
        setSyncStatus('syncing');
        socket.emit('session:join', {
          sessionId: targetSid,
          deviceId: deviceIdRef.current,
          deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Client' : 'Desktop Browser',
        });
        await flushOutbox(targetSid);
      } else {
        setSyncStatus('offline');
      }

      return targetSid;
    },
    [flushOutbox]
  );

  const triggerHandoff = useCallback((targetUrl) => {
    const sid = sessionIdRef.current;
    if (!sid || !socket.connected) return false;
    socket.emit('session:handoff', {
      sessionId: sid,
      targetUrl: targetUrl || `${window.location.origin}/?session=${sid}`,
    });
    return true;
  }, []);

  const clearHandoffEvent = useCallback(() => {
    setHandoffEvent(null);
  }, []);

  const clearResumeBanner = useCallback(() => {
    setResumeBanner(null);
  }, []);

  const toggleSimulatedOffline = useCallback(async () => {
    const nextOffline = !simulatedOfflineRef.current;
    simulatedOfflineRef.current = nextOffline;
    setSimulatedOffline(nextOffline);

    if (nextOffline) {
      setSyncStatus('offline');
      socket.disconnect();
      return;
    }

    if (typeof navigator === 'undefined' || navigator.onLine) {
      setSyncStatus('syncing');
      if (!socket.connected) {
        socket.connect();
      } else {
        await flushOutbox(sessionIdRef.current);
      }
    } else {
      setSyncStatus('offline');
    }
  }, [flushOutbox]);

  const resetDemoSession = useCallback(async () => {
    const sid = sessionIdRef.current;
    if (!sid) return;

    const queued = await getOutboxMutations(sid);
    if (queued.length > 0) {
      await clearOutboxMutations(queued.map((item) => item.id));
    }
    setPendingOutboxCount(0);

    let nextState = { ...DEFAULT_STATE };
    let nextIncidents = [];
    let nextVersion = versionRef.current + 1;
    let updatedAt = new Date().toISOString();

    if (!simulatedOfflineRef.current && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        const res = await fetch(apiUrl(`/api/sessions/${encodeURIComponent(sid)}/reset`), {
          method: 'POST',
        });
        if (res.ok) {
          const data = await res.json();
          if (data.session) {
            nextState = { ...DEFAULT_STATE, ...(data.session.state || {}) };
            nextVersion = data.session.version ?? nextVersion;
            updatedAt = data.session.lastSyncedAt || updatedAt;
          }
          if (Array.isArray(data.incidents)) {
            nextIncidents = data.incidents;
          }
        }
      } catch {
        // Fallback to local reset if server is unreachable
      }
    }

    setState(nextState);
    setIncidents(nextIncidents);
    setVersion(nextVersion);

    await saveSnapshot({
      sessionId: sid,
      state: nextState,
      incidents: nextIncidents,
      version: nextVersion,
      updatedAt,
    });

    setResumeBanner({
      source: 'indexeddb',
      message: 'Demo incident room reset',
      timestamp: Date.now(),
    });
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
    handoffEvent,
    simulatedOffline,
    resumeBanner,
    updateState,
    updateIncident,
    flushOutbox,
    switchSession,
    triggerHandoff,
    clearHandoffEvent,
    clearResumeBanner,
    toggleSimulatedOffline,
    resetDemoSession,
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
