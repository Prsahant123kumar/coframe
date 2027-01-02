import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { WebSocket } from 'ws';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import type { Role } from '../models/Permission';
import { sanitizePresence, type PresenceUser } from './presence';

// One room per open design. A room holds the live Yjs document, the "who is
// here" (awareness) data, and every connected person.

const MESSAGE_SYNC = 0; // document changes
const MESSAGE_AWARENESS = 1; // cursors, selections, who is online
const MAX_AWARENESS_BYTES = 64 * 1024;
const MAX_MESSAGES_PER_SECOND = 200;
const MAX_AWARENESS_IDS_PER_CONNECTION = 4;

interface Member {
  userId: string;
  role: Role;
  user: PresenceUser; // name and colour, as the server knows them
  awarenessIds: Set<number>;
  windowStart: number;
  messagesInWindow: number;
  warned: boolean;
}

export interface Room {
  id: string;
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  members: Map<WebSocket, Member>;
  awarenessOwners: Map<number, WebSocket>; // which connection owns which presence id
}

const rooms = new Map<string, Room>();

export const peekRoom = (docId: string) => rooms.get(docId);
export const roomCount = () => rooms.size;

function send(ws: WebSocket, message: Uint8Array) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(message, (error) => {
    if (error) ws.terminate();
  });
}

function createRoom(id: string): Room {
  const doc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.setLocalState(null); // the server itself is not a person
  const room: Room = { id, doc, awareness, members: new Map(), awarenessOwners: new Map() };

  // Any change to the document (from anyone) goes to everybody except the
  // person who made it, who already has it.
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);
    room.members.forEach((_member, ws) => {
      if (ws !== origin) send(ws, message);
    });
  });

  awareness.on(
    'update',
    ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
      if (origin instanceof WebSocket) {
        const member = room.members.get(origin);
        if (member) {
          for (const clientId of added) {
            member.awarenessIds.add(clientId);
            room.awarenessOwners.set(clientId, origin);
          }
          for (const clientId of removed) {
            member.awarenessIds.delete(clientId);
            room.awarenessOwners.delete(clientId);
          }
        }
      }
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(awareness, added.concat(updated, removed)),
      );
      const message = encoding.toUint8Array(encoder);
      room.members.forEach((_member, ws) => {
        if (ws !== origin) send(ws, message);
      });
    },
  );

  rooms.set(id, room);
  return room;
}

export function joinRoom(ws: WebSocket, docId: string, userId: string, role: Role, user: PresenceUser): Room {
  const room = rooms.get(docId) ?? createRoom(docId);
  room.members.set(ws, {
    userId,
    role,
    user,
    awarenessIds: new Set(),
    windowStart: Date.now(),
    messagesInWindow: 0,
    warned: false,
  });

  // Greet the newcomer: "here is what I have, tell me what I am missing",
  // plus who is already here.
  const hello = encoding.createEncoder();
  encoding.writeVarUint(hello, MESSAGE_SYNC);
  syncProtocol.writeSyncStep1(hello, room.doc);
  send(ws, encoding.toUint8Array(hello));

  const present = Array.from(room.awareness.getStates().keys());
  if (present.length > 0) {
    const presence = encoding.createEncoder();
    encoding.writeVarUint(presence, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(presence, awarenessProtocol.encodeAwarenessUpdate(room.awareness, present));
    send(ws, encoding.toUint8Array(presence));
  }
  return room;
}

export function leaveRoom(room: Room, ws: WebSocket) {
  const member = room.members.get(ws);
  if (!member) return;
  room.members.delete(ws);
  // Remove this person's cursor and selection for everyone else.
  const ids = Array.from(member.awarenessIds);
  ids.forEach((id) => room.awarenessOwners.delete(id));
  awarenessProtocol.removeAwarenessStates(room.awareness, ids, null);
  // Until designs are saved to the database (Milestone 6) the room stays in
  // memory, so the design survives everybody closing their tab.
}

// Reads the presence ids inside an awareness message, so we can check who they belong to.
function awarenessIdsIn(update: Uint8Array): number[] {
  const decoder = decoding.createDecoder(update);
  const count = decoding.readVarUint(decoder);
  const ids: number[] = [];
  for (let i = 0; i < count; i++) {
    ids.push(decoding.readVarUint(decoder)); // client id
    decoding.readVarUint(decoder); // clock
    decoding.readVarString(decoder); // state (JSON text)
  }
  return ids;
}

function tooManyMessages(member: Member): boolean {
  const now = Date.now();
  if (now - member.windowStart >= 1000) {
    member.windowStart = now;
    member.messagesInWindow = 0;
  }
  return ++member.messagesInWindow > MAX_MESSAGES_PER_SECOND;
}

export function handleMessage(room: Room, ws: WebSocket, data: Uint8Array) {
  const member = room.members.get(ws);
  if (!member) return;

  if (tooManyMessages(member)) {
    ws.close(1008, 'Too many messages');
    return;
  }

  try {
    const decoder = decoding.createDecoder(data);
    const type = decoding.readVarUint(decoder);

    if (type === MESSAGE_SYNC) {
      // Viewers may ASK for the design but never change it. Step 1 is the
      // "what do you have?" request. Step 2 and updates carry changes.
      if (member.role === 'viewer' && decoding.peekVarUint(decoder) !== syncProtocol.messageYjsSyncStep1) {
        if (!member.warned) {
          member.warned = true;
          console.warn(`Dropped a change from a viewer (user ${member.userId}, design ${room.id})`);
        }
        return;
      }
      const reply = encoding.createEncoder();
      encoding.writeVarUint(reply, MESSAGE_SYNC);
      syncProtocol.readSyncMessage(decoder, reply, room.doc, ws);
      if (encoding.length(reply) > 1) send(ws, encoding.toUint8Array(reply)); // a reply to their question
    } else if (type === MESSAGE_AWARENESS) {
      const update = decoding.readVarUint8Array(decoder);
      if (update.length > MAX_AWARENESS_BYTES) return;
      const ids = awarenessIdsIn(update);
      // Nobody may speak for somebody else's cursor.
      const stolen = ids.some((id) => {
        const owner = room.awarenessOwners.get(id);
        return owner !== undefined && owner !== ws;
      });
      const tooMany = new Set([...member.awarenessIds, ...ids]).size > MAX_AWARENESS_IDS_PER_CONNECTION;
      if (stolen || tooMany) return;
      // The server writes the identity; whatever the client claimed is thrown away.
      const trusted = awarenessProtocol.modifyAwarenessUpdate(update, (state: unknown) =>
        sanitizePresence(state, member.user),
      );
      awarenessProtocol.applyAwarenessUpdate(room.awareness, trusted, ws);
    }
    // Any other message type is ignored.
  } catch {
    ws.close(1007, 'Invalid data'); // not a message we can read
  }
}

// Ends every connection to a design and forgets it (used when it is deleted).
export function closeRoom(docId: string, reason = 'This design was deleted') {
  const room = rooms.get(docId);
  if (!room) return;
  rooms.delete(docId);
  room.members.forEach((_member, ws) => ws.close(4000, reason));
  room.members.clear();
  room.awareness.destroy();
  room.doc.destroy();
}

// Ends one person's connections to a design (used when their access is removed).
export function disconnectUser(docId: string, userId: string, reason = 'Your access was removed') {
  const room = rooms.get(docId);
  if (!room) return;
  room.members.forEach((member, ws) => {
    if (member.userId === userId) ws.close(4001, reason);
  });
}