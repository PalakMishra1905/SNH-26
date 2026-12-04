import { io } from 'socket.io-client';

export const SERVER_URL = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');
const SOCKET_URL = SERVER_URL || undefined;

export function apiUrl(path) {
  return `${SERVER_URL}${path}`;
}

export const socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});
