# 03 - Architecture

## Overview (target design)

```
 Browser (React + Konva + Yjs)
     |  REST over HTTPS                 |  WebSocket (binary Yjs updates)   [planned]
     v                                  v
 API server (stateless)             Collaboration server (stateful rooms)  [planned]
  auth, designs, permissions,        one in-memory Yjs document per open design
  image upload                       checks the user's role on connect
     |                                  |
     +---------------+------------------+
                     v
                  MongoDB                  Image storage (disk now, S3/Cloudinary later)
                                           Redis (later: cross-server messages, rate limits)
```

## Components

| Component | Responsibility | Status |
|---|---|---|
| React client | Dashboard, editor UI, canvas (Konva), export | Built |
| API server (Express) | Auth, design CRUD, permission checks, image upload | Built |
| MongoDB | Users, designs, permissions, assets | Built |
| Image storage | Stores uploaded files, behind one small module | Built (local disk) |
| Collaboration server | Real-time sync of the open design | Planned (M4) |
| Redis | Messages between several collaboration servers | Optional later |
| Export worker | Server-side export for huge designs | Optional later |

## Data model

| Collection | Key fields | Status |
|---|---|---|
| users | email (unique), passwordHash, name, colour | Built |
| documents | title, ownerId, visibility, timestamps | Built |
| permissions | docId, userId, role (owner/editor/viewer), unique per pair | Built |
| assets | docId, ownerId, key, url, mimeType, size | Built |
| documentUpdates | docId, binary update, createdAt | Planned (M6) |
| documentSnapshots | docId, compacted binary state | Planned (M6) |
| documentVersions | docId, binary state, label, author | Planned (M8) |
| invitations | docId, email, role, hashed token, expiry | Planned (M7) |
| comments, activity | per design | Planned (M8) |

**Where the design content lives.** `documents` holds only metadata, so the dashboard
list stays fast. The canvas content (the elements) will live in a Yjs document
stored as binary in `documentSnapshots` plus a short log in `documentUpdates`.
This avoids saving a full copy of the design after every small change.

## Key flows

### Sign in (built)
1. Login returns a short-lived access token (15 min) in the response body and sets a
   long-lived refresh token (7 days) in an httpOnly cookie.
2. The client keeps the access token in memory only and sends it on each request.
3. When it expires, the server answers 401. The client calls the refresh endpoint
   once, gets a new access token, and retries the request. Parallel failures share
   one refresh call.
4. On page load the client calls refresh to find out whether a session exists.

### Opening a design (built)
Every design route runs `requireAuth` then `requireDocRole`, which looks up the
user's record in `permissions`. No record means 403. This one function decides
document access for all REST routes, and Milestone 4 reuses the same records for
the WebSocket.

### Uploading an image (built)
1. The browser checks the file type and size, shrinks it to at most 2048 px, and
   redraws it through a canvas (which also drops hidden camera data such as GPS).
2. It uploads to `POST /api/documents/:id/assets`. The server checks login and role
   first, then reads the file (10 MB limit).
3. The server detects the real type from the first bytes (PNG, JPEG, WebP only; SVG
   is refused because it can contain scripts), saves the file under a random name,
   and records it in `assets`.
4. The design stores only the link. Deleting a design deletes its files.

### Editing together (planned, Milestone 4)
1. The client opens `wss://.../collab/:designId` with its token.
2. The server verifies the token and the role before accepting the connection.
3. Both sides exchange what they are missing (a state-vector handshake).
4. Each local edit becomes a small Yjs update, sent to the server, applied to the
   in-memory document, and forwarded to the other editors.
5. Viewers' updates are dropped on the server.
6. The server batches updates into MongoDB about every 2 seconds.

### Reconnecting (planned, Milestone 6)
The client keeps editing locally (and keeps a copy in the browser's IndexedDB).
On reconnect the same handshake sends only the changes each side lacks. Because
Yjs merges changes in any order, nothing is lost and nothing is overwritten.

## Why Yjs (a CRDT)

| Option | Problem |
|---|---|
| Broadcast the whole design | Wasteful, and the last sender overwrites everyone else |
| Hand-written JSON patches | You must design your own conflict rules |
| Operational transformation | Needs a central transform server and is hard to get right |
| **Yjs (CRDT)** | Concurrent edits merge automatically; small updates; works offline |

Each element property (x, y, fill...) is its own key, so one person changing the
colour while another moves the same shape keeps both changes.

## Security design

| Threat | Defence |
|---|---|
| Stolen password database | bcrypt hashes (12 rounds) |
| Token theft by injected script | Access token only in memory; refresh token httpOnly |
| Opening someone else's design | Server-side role check on every route |
| Viewer editing through the API | Writes rejected on the server (WebSocket: planned) |
| Malicious upload | Type detected from bytes, random file names, size limit, SVG refused |
| Path tricks in file names | The user's file name is never used; delete only accepts our own name pattern |
| Bad input | Every request body validated with zod |

## Scaling plan (designed, not built)

1. **Start:** one API process and one collaboration process.
2. **More API load:** copy the stateless API servers behind a load balancer.
3. **More collaboration load:** route by design id, so every editor of one design
   reaches the same server (consistent hashing).
4. **Flexible placement:** servers publish updates for a room to Redis and subscribe
   to it. This is safe for Yjs because updates are order-independent and repeat-safe.
5. **Images:** object storage plus a CDN instead of the server's disk.

## Failure scenarios (designed)

| Scenario | Behaviour |
|---|---|
| Client loses network | Keeps editing locally; shows "Offline"; syncs on reconnect |
| Collaboration server crashes | Clients reconnect, are routed to a server that reloads the design from the snapshot plus recent updates |
| MongoDB briefly unavailable | Live editing continues from memory; writes retry; the UI shows "Saving..." |
| Redis unavailable | Cross-server messages degrade; single-server rooms keep working |
| Two people change the same property | One deterministic winner; no corruption |
| Viewer sends write messages | Dropped and logged |
| Very large design | Compaction keeps size bounded; documented size limits |