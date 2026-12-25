import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import type { AddressInfo } from 'net';
import { WebSocketServer, type WebSocket as ServerSocket } from 'ws';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { afterEach, describe, expect, it } from 'vitest';
import { connectDesign, type CollabStatus } from './connection';

// A tiny stand-in for our real server: it speaks just enough of the protocol
// for the browser side to reach "live", and lets the test drop connections or
// close them with a chosen code.
function startFakeServer() {
  const serverDoc = new Y.Doc();
  const connections: { url: string; ws: ServerSocket }[] = [];
  const wss = new WebSocketServer({ port: 0 });
  wss.on('connection', (ws, req) => {
    connections.push({ url: req.url ?? '', ws });
    const hello = encoding.createEncoder();
    encoding.writeVarUint(hello, 0);
    syncProtocol.writeSyncStep1(hello, serverDoc);
    ws.send(encoding.toUint8Array(hello));
    ws.on('message', (data) => {
      const decoder = decoding.createDecoder(new Uint8Array(data as Buffer));
      if (decoding.readVarUint(decoder) !== 0) return;
      const reply = encoding.createEncoder();
      encoding.writeVarUint(reply, 0);
      syncProtocol.readSyncMessage(decoder, reply, serverDoc, ws);
      if (encoding.length(reply) > 1) ws.send(encoding.toUint8Array(reply));
    });
  });
  const port = (wss.address() as AddressInfo).port;
  return { serverDoc, connections, url: `ws://localhost:${port}/collab`, close: () => wss.close() };
}

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach((fn) => fn()));

function setup(initialToken = 'T1') {
  const server = startFakeServer();
  const doc = new Y.Doc();
  const state = { token: initialToken as string | null, refreshCalls: 0, statuses: [] as CollabStatus[], message: '' };
  const connection = connectDesign({
    serverUrl: server.url,
    designId: 'design1',
    doc,
    getToken: () => state.token,
    refreshTokenIfNeeded: () => {
      state.refreshCalls++;
    },
    onStatus: (status, message) => {
      state.statuses.push(status);
      state.message = message ?? '';
    },
  });
  cleanups.push(() => connection.destroy(), () => server.close());
  return { server, doc, state, connection };
}

async function until(condition: () => boolean, ms = 4000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > ms) throw new Error('timed out waiting');
    await new Promise((r) => setTimeout(r, 10));
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const last = (s: CollabStatus[]) => s[s.length - 1];

describe('connecting', () => {
  it('goes connecting, then live, and sends the token', async () => {
    const { server, state } = setup('T1');
    expect(state.statuses[0]).toBe('connecting');
    await until(() => last(state.statuses) === 'live');
    expect(server.connections[0].url).toContain('/collab/design1');
    expect(server.connections[0].url).toContain('token=T1');
  });
});

describe('losing the connection', () => {
  it('shows offline, then reconnects with the NEWEST token', async () => {
    const { server, state } = setup('T1');
    await until(() => last(state.statuses) === 'live');

    state.token = 'T2'; // the token was renewed while connected
    server.connections[0].ws.terminate(); // the connection drops
    await until(() => state.statuses.includes('offline'));
    await until(() => server.connections.length === 2 && last(state.statuses) === 'live');

    expect(server.connections[1].url).toContain('token=T2');
    expect(state.refreshCalls).toBeGreaterThanOrEqual(1);
  });

  it('keeps retrying after an ordinary error code', async () => {
    const { server, state } = setup();
    await until(() => last(state.statuses) === 'live');
    server.connections[0].ws.close(1011, 'server error');
    await until(() => server.connections.length === 2);
    await until(() => last(state.statuses) === 'live');
  });

  it('edits made offline reach the server after reconnecting', async () => {
    const { server, doc, state } = setup();
    await until(() => last(state.statuses) === 'live');

    server.connections[0].ws.terminate();
    await until(() => state.statuses.includes('offline'));
    doc.getMap('m').set('offline', 'edit'); // edit while disconnected

    await until(() => server.serverDoc.getMap('m').get('offline') === 'edit');
  });
});

describe('the server says stop', () => {
  it('stops retrying when the design was deleted (4000)', async () => {
    const { server, state } = setup();
    await until(() => last(state.statuses) === 'live');
    const refreshBefore = state.refreshCalls;

    server.connections[0].ws.close(4000, 'deleted');
    await until(() => last(state.statuses) === 'ended');
    expect(state.message).toContain('deleted');

    await pause(1200); // long enough for several retries, if there were any
    expect(server.connections.length).toBe(1);
    expect(state.refreshCalls).toBe(refreshBefore); // no pointless token refresh
  });

  it('stops retrying when access was removed (4001)', async () => {
    const { server, state } = setup();
    await until(() => last(state.statuses) === 'live');
    server.connections[0].ws.close(4001, 'removed');
    await until(() => last(state.statuses) === 'ended');
    expect(state.message).toContain('access');
    await pause(800);
    expect(server.connections.length).toBe(1);
  });

  it('stops for any code in the 4400 range', async () => {
    const { server, state } = setup();
    await until(() => last(state.statuses) === 'live');
    server.connections[0].ws.close(4403, 'forbidden');
    await until(() => last(state.statuses) === 'ended');
  });
});

describe('leaving', () => {
  it('destroy closes the connection and stops retrying', async () => {
    const { server, state, connection } = setup();
    await until(() => last(state.statuses) === 'live');
    const before = state.statuses.length;

    connection.destroy();
    await pause(1000);
    expect(server.connections.length).toBe(1);
    expect(state.statuses.length).toBe(before); // no status changes after leaving
  });
});