import { io, Socket } from 'socket.io-client';
import { Platform } from 'react-native';

// ─── Socket.IO Client Service ──────────────────────────────
// Manages real-time connection for transfer notifications

const getSocketUrl = () => {
  if (Platform.OS === 'web') {
    // Nginx reverse proxy — same origin
    return window.location.origin;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
};

let socket: Socket | null = null;

// Event callback types
type TransferEventCallback = (data: TransferEventData) => void;
type ConnectionEventCallback = (connected: boolean) => void;

export interface TransferEventData {
  transactionId: string;
  referenceCode: string;
  amount: number;
  sender: {
    name: string;
    phone: string;
  };
  receiver: {
    name: string;
    phone: string;
  };
  status: string;
  completedAt: string;
}

// Listener registries
const transferListeners: Set<TransferEventCallback> = new Set();
const connectionListeners: Set<ConnectionEventCallback> = new Set();

/**
 * Connect to Socket.IO server and join user room
 */
export function connectSocket(userId: string): Socket {
  // Disconnect previous connection if exists
  if (socket?.connected) {
    socket.disconnect();
  }

  socket = io(getSocketUrl(), {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.log('🔌 Socket connected:', socket?.id);
    // Join user-specific room
    socket?.emit('auth:join', userId);
    connectionListeners.forEach((cb) => cb(true));
  });

  socket.on('disconnect', (reason) => {
    console.log('🔌 Socket disconnected:', reason);
    connectionListeners.forEach((cb) => cb(false));
  });

  socket.on('reconnect', () => {
    console.log('🔌 Socket reconnected');
    // Re-join user room on reconnect
    socket?.emit('auth:join', userId);
    connectionListeners.forEach((cb) => cb(true));
  });

  // Listen for transfer completed events (sender receives this)
  socket.on('transfer:completed', (data: TransferEventData) => {
    console.log('📤 Transfer completed:', data.referenceCode);
    transferListeners.forEach((cb) => cb(data));
  });

  // Listen for incoming transfer events (receiver gets this)
  socket.on('transfer:received', (data: TransferEventData) => {
    console.log('📥 Transfer received:', data.referenceCode);
    transferListeners.forEach((cb) => cb(data));
  });

  return socket;
}

/**
 * Disconnect and clean up socket
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    console.log('🔌 Socket cleaned up');
  }
}

/**
 * Get current socket instance
 */
export function getSocket(): Socket | null {
  return socket;
}

/**
 * Check if socket is currently connected
 */
export function isSocketConnected(): boolean {
  return socket?.connected ?? false;
}

// ─── Listener Management ───────────────────────────────────

/**
 * Register a callback for transfer events (completed/received)
 * Returns an unsubscribe function
 */
export function onTransferEvent(callback: TransferEventCallback): () => void {
  transferListeners.add(callback);
  return () => {
    transferListeners.delete(callback);
  };
}

/**
 * Register a callback for connection state changes
 * Returns an unsubscribe function
 */
export function onConnectionChange(callback: ConnectionEventCallback): () => void {
  connectionListeners.add(callback);
  return () => {
    connectionListeners.delete(callback);
  };
}
