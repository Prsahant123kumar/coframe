import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import http from 'http';
import type { AddressInfo } from 'net';
import WebSocket from 'ws';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Role } from '../models/Permission';
import { signAccessToken } from '../utils/tokens';
import { attachCollabServer } from './server';
import { closeRoom, disconnectUser, peekRoom } from './rooms';

// Who may do what. Any design id works; only the person matters here.
const USERS: Record<string, Role> = { alice: 'owner', bob: 'editor', vic: 'viewer' };
const fakeAccess = async (userId: string) => USERS[userId] ?? null;
const fakeUser = async (id: string) => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  color: '#2f54eb',
});
let server: http.Server;
let collab: { close: () => void };
let port: number;

beforeAll(async () => {
  server = http.createServer();
  collab = attachCollabServer(server, { checkAccess: fakeAccess, getUser: fakeUser });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  collab.close();
  server.close();
});

let counter = 0;
const newRoom = () => `room-${++counter}`;

const opened: WebsocketProvider[] = [];
const rawOpened: WebSocket[] = [];
afterEach(() => {
  opened.splice(0).forEach((p) => p.destroy());
  rawOpened.splice(0).forEach((w) => w.terminate());
});

// A real editor connection, using the same client library the browser will use.
function connect(user: string, room: string) {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(`ws://localhost:${port}/collab`, room, doc, {
    params: { token: signAccessToken(user) },
    WebSocketPolyfill: WebSocket as never,
    disableBc: true, // never share changes between tabs; only through the server
  });
  opened.push(provider);
  return { doc, provider, map: doc.getMap<number | string>('m') };
}

// A bare connection, for sending hand-made messages.
function raw(user: string, room: string) {
  const ws = new WebSocket(`ws://localhost:${port}/collab/${room}?token=${signAccessToken(user)}`);
  rawOpened.push(ws);
  const closed = new Promise<number>((resolve) => ws.on('close', (code) => resolve(code)));
  const open = new Promise<void>((resolve) => ws.on('open', () => resolve()));
  ws.on('error', () => {});
  return { ws, open, closed };
}

async function until(condition: () => boolean, ms = 3000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > ms) throw new Error('timed out waiting');
    await new Promise((r) => setTimeout(r, 10));
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// What status does the server answer to a connection attempt?
function attempt(path: string, headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${port}${path}`, { headers });
    rawOpened.push(ws);
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
    ws.on('open', () => resolve(101));
    ws.on('error', () => {});
  });
}

describe('who may connect', () => {
  it('lets in a signed-in user', async () => {
    expect(await attempt(`/collab/${newRoom()}?token=${signAccessToken('alice')}`)).toBe(101);
  });
  it('refuses no token (401)', async () => {
    expect(await attempt(`/collab/${newRoom()}`)).toBe(401);
  });
  it('refuses a fake token (401)', async () => {
    expect(await attempt(`/collab/${newRoom()}?token=not-a-real-token`)).toBe(401);
  });
  it('refuses a user with no access to the design (403)', async () => {
    expect(await attempt(`/collab/${newRoom()}?token=${signAccessToken('eve')}`)).toBe(403);
  });
  it('refuses another website pretending to be the editor (403)', async () => {
    const url = `/collab/${newRoom()}?token=${signAccessToken('alice')}`;
    expect(await attempt(url, { Origin: 'https://evil.example' })).toBe(403);
    expect(await attempt(url, { Origin: 'http://localhost:5173' })).toBe(101);
  });
  it('refuses other paths (404)', async () => {
    expect(await attempt(`/somewhere-else?token=${signAccessToken('alice')}`)).toBe(404);
  });
});

describe('editing together', () => {
  it('a change by one person reaches the other', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const b = connect('bob', room);
    await until(() => a.provider.synced && b.provider.synced);
    a.map.set('k', 1);
    await until(() => b.map.get('k') === 1);
  });

  it('someone who joins later receives what is already there', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    await until(() => a.provider.synced);
    a.map.set('first', 'hello');
    await pause(100);
    const late = connect('bob', room);
    await until(() => late.map.get('first') === 'hello');
  });

  it('simultaneous changes to different keys both survive', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const b = connect('bob', room);
    await until(() => a.provider.synced && b.provider.synced);
    a.map.set('fill', 'red');
    b.map.set('x', 700);
    await until(() => a.map.get('x') === 700 && b.map.get('fill') === 'red');
  });

  it('designs do not leak into each other', async () => {
    const a = connect('alice', newRoom());
    const b = connect('bob', newRoom());
    await until(() => a.provider.synced && b.provider.synced);
    a.map.set('secret', 1);
    await pause(200);
    expect(b.map.get('secret')).toBeUndefined();
  });

  it('work done while disconnected arrives after reconnecting', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const b = connect('bob', room);
    await until(() => a.provider.synced && b.provider.synced);

    b.provider.disconnect(); // Bob loses his connection and keeps working
    b.map.set('offline', 'edit');
    a.map.set('meanwhile', 'edit');
    await pause(100);
    expect(a.map.get('offline')).toBeUndefined();

    b.provider.connect(); // back online
    await until(() => a.map.get('offline') === 'edit' && b.map.get('meanwhile') === 'edit');
  });
});

describe('viewers', () => {
  it('can see the design and live changes', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    await until(() => a.provider.synced);
    a.map.set('k', 'visible');
    const v = connect('vic', room);
    await until(() => v.map.get('k') === 'visible');
    a.map.set('later', 'also visible');
    await until(() => v.map.get('later') === 'also visible');
  });

  it('cannot change it: the server drops their changes', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const v = connect('vic', room);
    await until(() => a.provider.synced && v.provider.synced);

    v.map.set('hack', 'x'); // changes only their own screen
    await pause(300);
    expect(a.map.get('hack')).toBeUndefined();
    expect(peekRoom(room)!.doc.getMap('m').get('hack')).toBeUndefined();

    // A viewer who connects later does not see it either.
    const v2 = connect('vic', room);
    await until(() => v2.provider.synced);
    expect(v2.map.get('hack')).toBeUndefined();
  });
});

describe('who is here (awareness)', () => {
  it('shows presence to others and removes it on leaving', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const b = connect('bob', room);
    await until(() => a.provider.synced && b.provider.synced);

    a.provider.awareness.setLocalStateField('user', { name: 'Alice' });
    await until(() => b.provider.awareness.getStates().get(a.doc.clientID)?.user?.name === 'Alice');

    a.provider.destroy();
    await until(() => !b.provider.awareness.getStates().has(a.doc.clientID));
  });

  it("nobody can overwrite someone else's cursor", async () => {
    const room = newRoom();
    const a = connect('alice', room);
    await until(() => a.provider.synced);
    a.provider.awareness.setLocalStateField('user', { name: 'Alice' });
    await until(() => peekRoom(room)?.awareness.getStates().get(a.doc.clientID)?.user?.name === 'Alice');

    const awarenessMessage = (clientId: number, clock: number, state: unknown) => {
      const inner = encoding.createEncoder();
      encoding.writeVarUint(inner, 1);
      encoding.writeVarUint(inner, clientId);
      encoding.writeVarUint(inner, clock);
      encoding.writeVarString(inner, JSON.stringify(state));
      const outer = encoding.createEncoder();
      encoding.writeVarUint(outer, 1); // message type: awareness
      encoding.writeVarUint8Array(outer, encoding.toUint8Array(inner));
      return encoding.toUint8Array(outer);
    };

    const bob = raw('bob', room);
    await bob.open;
    bob.ws.send(awarenessMessage(a.doc.clientID, 99999, { user: { name: 'Hacked' } })); // Alice's id
    bob.ws.send(awarenessMessage(424242, 1, { user: { name: 'Bob' } })); // his own id
    await until(() => peekRoom(room)!.awareness.getStates().get(424242)?.user?.name === 'Bob');
    expect(peekRoom(room)!.awareness.getStates().get(a.doc.clientID)?.user?.name).toBe('Alice');
  });
});

describe('abuse', () => {
  it('closes a connection that floods the server', async () => {
    const c = raw('alice', newRoom());
    await c.open;
    // A perfectly valid question ("what do you have?"), asked far too often.
    const question = encoding.createEncoder();
    encoding.writeVarUint(question, 0); // message type: document sync
    syncProtocol.writeSyncStep1(question, new Y.Doc());
    const bytes = encoding.toUint8Array(question);
    for (let i = 0; i < 400; i++) c.ws.send(bytes);
    expect(await c.closed).toBe(1008);
  });

  it('closes a connection that sends a huge message', async () => {
    const c = raw('alice', newRoom());
    await c.open;
    c.ws.send(new Uint8Array(3 * 1024 * 1024));
    // 1009 means "message too big". On some systems (Windows) the connection is cut so
    // fast that the sender only sees 1006 ("dropped"). Either way it must be closed.
    expect([1009, 1006]).toContain(await c.closed);
  });

  it('closes a connection that sends text instead of binary', async () => {
    const c = raw('alice', newRoom());
    await c.open;
    c.ws.send('hello');
    expect(await c.closed).toBe(1003);
  });

  it('closes a connection that sends garbage, and other people are unaffected', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    const b = connect('bob', room);
    await until(() => a.provider.synced && b.provider.synced);

    const bad = raw('bob', room);
    await bad.open;
    bad.ws.send(new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]));
    expect(await bad.closed).toBe(1007);

    a.map.set('still', 'working');
    await until(() => b.map.get('still') === 'working');
  });
});

describe('ending access', () => {
  it('removing one person disconnects only them', async () => {
    const room = newRoom();
    const bob = raw('bob', room);
    const alice = raw('alice', room);
    await Promise.all([bob.open, alice.open]);
    let aliceClosed = false;
    alice.closed.then(() => (aliceClosed = true));

    disconnectUser(room, 'bob'); // look up who is who by user id
    expect(await bob.closed).toBe(4001);
    await pause(100);
    expect(aliceClosed).toBe(false);
  });

  it('deleting a design disconnects everyone and forgets it', async () => {
    const room = newRoom();
    const bob = raw('bob', room);
    const alice = raw('alice', room);
    await Promise.all([bob.open, alice.open]);

    closeRoom(room);
    expect(await bob.closed).toBe(4000);
    expect(await alice.closed).toBe(4000);
    expect(peekRoom(room)).toBeUndefined();
  });
});
describe('presence identity', () => {
  type Client = ReturnType<typeof connect>;
  const seen = (viewer: Client, who: Client) => viewer.provider.awareness.getStates().get(who.doc.clientID);
  async function pair(first = 'alice', second = 'bob') {
    const room = newRoom();
    const a = connect(first, room);
    const b = connect(second, room);
    await until(() => a.provider.synced && b.provider.synced);
    return { a, b };
  }

  it('a client cannot pose as someone else', async () => {
    const { a, b } = await pair();
    a.provider.awareness.setLocalStateField('user', { id: 'bob', name: 'Definitely Bob', color: '#000000' });
    await until(() => seen(b, a) !== undefined);
    expect(seen(b, a)?.user).toEqual({ id: 'alice', name: 'Alice', color: '#2f54eb' });
  });

  it('a person appears as soon as they set any field', async () => {
    const { a, b } = await pair();
    a.provider.awareness.setLocalStateField('cursor', null);
    await until(() => seen(b, a)?.user?.name === 'Alice');
  });

  it('a newcomer sees who is already here', async () => {
    const room = newRoom();
    const a = connect('alice', room);
    a.provider.awareness.setLocalStateField('cursor', null);
    await until(() => peekRoom(room)?.awareness.getStates().has(a.doc.clientID) === true);
    const b = connect('bob', room);
    await until(() => seen(b, a)?.user?.name === 'Alice');
  });

  it('viewers show up too', async () => {
    const { a, b: viewer } = await pair('alice', 'vic');
    viewer.provider.awareness.setLocalStateField('cursor', null);
    await until(() => seen(a, viewer)?.user?.name === 'Vic');
  });

  it('cursor and selection pass through, other fields do not', async () => {
    const { a, b } = await pair();
    a.provider.awareness.setLocalState({ cursor: { x: 5, y: 6 }, selection: ['one'], junk: 'no' });
    await until(() => seen(b, a) !== undefined);
    expect(seen(b, a)).toEqual({
      user: { id: 'alice', name: 'Alice', color: '#2f54eb' },
      cursor: { x: 5, y: 6 },
      selection: ['one'],
    });
  });

  it('a badly shaped cursor and selection are cleaned', async () => {
    const { a, b } = await pair();
    a.provider.awareness.setLocalState({ cursor: { x: 'left' }, selection: ['ok', 42] });
    await until(() => seen(b, a) !== undefined);
    expect(seen(b, a)?.cursor).toBeUndefined();
    expect(seen(b, a)?.selection).toEqual(['ok']);
  });
});