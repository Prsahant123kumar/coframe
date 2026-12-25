# Progress

Update this file at the end of every milestone. It is also what you paste into a
new chat so work can continue without re-explaining everything.

## How to run

```bash
npm install
cp server/.env.example server/.env   # then fill in the two JWT secrets
npm run dev                          # server on :4000, client on :5173
```

MongoDB must be running (`mongodb://127.0.0.1:27017/coframe` locally).

## Stack

React 18 + TypeScript + Vite + Tailwind 4, Zustand, Konva (react-konva 18),
Express 4, MongoDB (Mongoose), JWT, multer, zod. Planned: Yjs, WebSocket (ws).

## Done

- M1: auth, dashboard, permissions on designs
- M2: canvas editor (shapes, text, images, transforms, layers, zoom/pan, snapping,
  multi-select)
- M3: properties panel (partial), export (PNG/JPG/PDF), image upload to the server
- Layer order as fractional keys, first automated tests (Vitest)
- Design stored in a Yjs document (single user), with 22 tests
- Throttled continuous controls (opacity, colour) with local drafts
## Known issues and gaps

- Properties panel lacks font family, text alignment, border, shadow
- Sidebar tabs Templates, Elements, Images, Backgrounds are placeholders
- The editor does not yet respect viewer vs editor roles
- Design content is not saved yet (refresh clears it): arrives with Milestone 6
- Image files of deleted elements stay on disk until the design is deleted
- Tests cover layer ordering only

## Next

1. Milestone 4: Yjs sync (start with fractional layer keys and role-aware editor)
2. Milestone 5: presence, cursors, per-user undo
3. Milestone 6: persistence, autosave, reconnect