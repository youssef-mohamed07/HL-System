'use client';

import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';

let socket: Socket | null = null;
let boundToken: string | null = null;

export function getRealtimeSocket(accessToken: string): Socket {
  if (socket && boundToken === accessToken && socket.connected) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  boundToken = accessToken;
  socket = io(`${SOCKET_URL}/realtime`, {
    transports: ['websocket', 'polling'],
    auth: { token: accessToken },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 800,
  });

  return socket;
}

export function disconnectRealtime() {
  if (socket) {
    socket.disconnect();
    socket = null;
    boundToken = null;
  }
}
