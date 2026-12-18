# 04 - Decision log

Each entry: what was decided, what else was considered, and the trade-off.

## 1. Access token in memory, refresh token in an httpOnly cookie
- **Chosen:** 15-minute access token in memory; 7-day refresh token in a cookie JavaScript cannot read.
- **Considered:** one long-lived token in localStorage.
- **Trade-off:** a little more code (refresh and retry), but a stolen script cannot take a long-lived login.

## 2. Permissions in their own collection
- **Chosen:** a `permissions` record per user per design.
- **Considered:** a list of collaborators inside each design.
- **Trade-off:** one extra lookup, but sharing, role changes and removal never touch the design itself.

## 3. One storage module for uploaded files
- **Chosen:** all file handling in `services/storage.ts`, local disk for now.
- **Considered:** Cloudinary or S3 from the start.
- **Trade-off:** works with no account while developing; deployment swaps one file. Hosting disks are wiped on redeploy, so disk storage cannot be used in production.

## 4. Images stored as links, not inside the design
- **Chosen:** upload, then store only the URL in the design.
- **Considered:** embedding images as base64 text.
- **Trade-off:** needs a server endpoint, but real-time updates and saved designs stay small.

## 5. Elements as plain data behind one store
- **Chosen:** each element is a flat object in one store; the screens only call add, update, remove.
- **Considered:** storing state inside canvas components.
- **Trade-off:** more discipline now, but Milestone 4 swaps the store for Yjs without rewriting the editor.

## 6. Shapes drawn to fill their own box
- **Chosen:** triangle and star built as closed lines scaled to width x height.
- **Considered:** Konva's built-in star and polygon.
- **Trade-off:** a little geometry code, but the selection box, snapping and the numbers in the panel always agree.

## 7. Selection as a list
- **Chosen:** `selectedIds` (array) from the start of collaboration work.
- **Considered:** keep a single selected id.
- **Trade-off:** small change now; shared selections between users (Milestone 5) need a list.

## 8. Export in the browser
- **Chosen:** PNG, JPG and PDF generated client-side.
- **Considered:** a server worker with a headless browser.
- **Trade-off:** free and instant, but limited by the user's device. A queue-based worker is designed for very large designs.

## 9. Yjs for synchronisation (document built, network next)
- **Chosen:** Yjs CRDT over a WebSocket.
- **Considered:** broadcasting full state, JSON patches, operational transformation.
- **Trade-off:** a new concept to learn, in return for conflict-free merging, tiny updates and offline support.

## 10. Layer order as fractional keys (built)
- **Chosen:** each element gets a sortable text key; moving one element changes only its key.
- **Considered:** integer positions that are renumbered.
- **Trade-off:** a small library, but two people reordering at once cannot conflict.

## 11. Route by design id first, Redis second (planned)
- **Chosen:** consistent hashing so one design lives on one server.
- **Considered:** Redis fan-out between any servers.
- **Trade-off:** simplest first; Redis is documented as the next step.