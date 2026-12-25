import { WebsocketProvider } from 'y-websocket';
import type * as Y from 'yjs';

// What the person sees:
//   connecting  trying to reach the server, or catching up after connecting
//   live        connected and up to date
//   offline     connection lost; editing continues and syncs when it returns
//   ended       the server told us to stop (design deleted, access removed)
export type CollabStatus = 'connecting' | 'live' | 'offline' | 'ended';

// Close codes our server uses on purpose (see server/src/collab/rooms.ts).
const CLOSE_DELETED = 4000;
const CLOSE_REMOVED = 4001;

const isFinal = (code: number) => code === CLOSE_DELETED || code === CLOSE_REMOVED;

export interface ConnectOptions {
  serverUrl: string; // e.g. ws://localhost:5173/collab
  designId: string;
  doc: Y.Doc;
  getToken: () => string | null; // read again on EVERY (re)connection
  refreshTokenIfNeeded: () => Promise<unknown> | void;
  onStatus: (status: CollabStatus, message?: string) => void;
  WebSocketImpl?: typeof WebSocket; // tests only
}

export function connectDesign(options: ConnectOptions) {
  let current: CollabStatus | null = null;
  let stopped = false; // destroyed, or the server told us to stop

  const setStatus = (status: CollabStatus, message?: string) => {
    if (stopped && status !== 'ended') return;
    if (status === current && status !== 'ended') return;
    current = status;
    options.onStatus(status, message);
  };

  const provider = new WebsocketProvider(options.serverUrl, options.designId, options.doc, {
    // A getter, so every reconnect sends the newest token, not the one from page load.
    params: {
      get token() {
        return options.getToken() ?? '';
      },
    },
    WebSocketPolyfill: options.WebSocketImpl,
    // Never share changes between tabs directly. Everything goes through the
    // server, so every change passes the server's permission checks.
    disableBc: true,
    maxBackoffTime: 5000,
    shouldReconnect: (event) => !isFinal(event.code) && !(event.code >= 4400 && event.code < 4500),
  });

  setStatus('connecting');

  provider.on('status', ({ status }) => {
    if (status === 'disconnected') setStatus('offline');
    else if (status === 'connecting') {
      if (current !== 'offline') setStatus('connecting'); // retrying after a drop still reads "offline"
    } else setStatus('connecting'); // connected, but still catching up
  });

  provider.on('sync', (synced) => {
    if (synced) setStatus('live');
  });

  // Every time a connection closes, make sure the NEXT attempt has a valid token.
  provider.on('connection-close', (event) => {
    if (stopped || (event && isFinal(event.code))) return;
    void options.refreshTokenIfNeeded();
  });

  // The server said "stop reconnecting".
  provider.on('closed', ({ code }) => {
    stopped = true;
    setStatus(
      'ended',
      code === CLOSE_DELETED
        ? 'This design was deleted.'
        : code === CLOSE_REMOVED
          ? 'Your access to this design was removed.'
          : 'The server closed the connection.',
    );
  });

  return {
    provider,
    destroy() {
      stopped = true;
      provider.destroy();
    },
  };
}