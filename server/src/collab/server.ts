import type { Server } from 'http';
import type { Duplex } from 'stream';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/tokens';
import { checkDocumentAccess, loadPresenceUser, type AccessCheck, type UserLoader } from './access';
import { handleMessage, joinRoom, leaveRoom } from './rooms';

const MAX_MESSAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const HEARTBEAT_MS = 30_000;

interface Options {
  checkAccess?: AccessCheck; // tests pass a fake
  getUser?: UserLoader; // tests pass a fake
}

type AliveSocket = WebSocket & { isAlive?: boolean };

function reject(socket: Duplex, status: number, text: string) {
  socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

const toBytes = (data: RawData): Uint8Array => {
  if (Buffer.isBuffer(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
  return new Uint8Array(data);
};

// Adds the live-editing endpoint  wss://host/collab/<designId>?token=<access token>
// to an existing HTTP server.
export function attachCollabServer(server: Server, options: Options = {}) {
  const checkAccess = options.checkAccess ?? checkDocumentAccess;
  const getUser = options.getUser ?? loadPresenceUser;
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  // Everything about WHO may connect is decided here, before the connection exists.
  server.on('upgrade', (req, socket, head) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '', 'http://localhost');
        const match = /^\/collab\/([^/]+)$/.exec(url.pathname);
        if (!match) return reject(socket, 404, 'Not Found');

        // Browsers always say which website opened the connection.
        const origin = req.headers.origin;
        if (origin && origin !== env.CLIENT_URL) return reject(socket, 403, 'Forbidden');

        const token = url.searchParams.get('token');
        if (!token) return reject(socket, 401, 'Unauthorized');
        let userId: string;
        try {
          userId = verifyAccessToken(token);
        } catch {
          return reject(socket, 401, 'Unauthorized');
        }

        const docId = decodeURIComponent(match[1]);
        const role = await checkAccess(userId, docId);
        if (!role) return reject(socket, 403, 'Forbidden');

        const user = await getUser(userId);
        if (!user) return reject(socket, 401, 'Unauthorized');

        wss.handleUpgrade(req, socket, head, (ws: AliveSocket) => {
          const room = joinRoom(ws, docId, userId, role, user);
          ws.isAlive = true;
          ws.on('pong', () => {
            ws.isAlive = true;
          });
          ws.on('message', (data, isBinary) => {
            if (!isBinary) return ws.close(1003, 'Binary messages only');
            handleMessage(room, ws, toBytes(data));
          });
          ws.on('close', () => leaveRoom(room, ws));
          ws.on('error', () => ws.terminate());
        });
      } catch (error) {
        console.error('WebSocket upgrade failed:', error);
        reject(socket, 500, 'Internal Server Error');
      }
    })();
  });

  // Find connections that vanished without saying goodbye (closed laptop, lost Wi-Fi).
  const heartbeat = setInterval(() => {
    wss.clients.forEach((client) => {
      const ws = client as AliveSocket;
      if (ws.isAlive === false) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, HEARTBEAT_MS);

  return {
    close() {
      clearInterval(heartbeat);
      wss.clients.forEach((client) => client.close(1001, 'Server shutting down'));
      wss.close();
    },
  };
}