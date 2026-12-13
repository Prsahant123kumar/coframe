# 01 - Requirements

## Goal

A browser-based design editor (Canva-style: templates, shapes, text, images, export)
where several people edit the same canvas at the same time (Figma-style
collaboration: live cursors, selections, instant sync).

## Functional requirements

| Area | Requirement | Status |
|---|---|---|
| Accounts | Register, log in, log out, stay signed in after a refresh | Built |
| Designs | Create, list, rename, delete | Built |
| Canvas | Rectangle, rounded rectangle, circle, triangle, star, text, images | Built |
| Editing | Move, resize, rotate, layers, multi-select, duplicate, delete | Built |
| View | Zoom, pan, snap-to-guides | Built |
| Properties | Position, size, rotation, colour, opacity, text, font size | Built |
| Properties | Font family, text alignment, border, shadow | Planned |
| Images | Upload from the computer, stored on the server | Built (local disk) |
| Export | PNG, JPG, PDF | Built |
| Real-time | Several people edit one design, changes appear instantly | Planned (M4) |
| Presence | Live cursors, selections, who is online | Planned (M5) |
| Undo/redo | Undo only your own changes | Planned (M5) |
| Reliability | Autosave, offline editing, reconnect without losing work | Planned (M6) |
| Sharing | Owner/editor/viewer roles, email invites, share links | Planned (M7) |
| History | Version history with restore, activity log, comments | Planned (M8) |

## Non-functional requirements

These are targets I designed for. They are not measured yet.

| Requirement | Target |
|---|---|
| Edit latency to collaborators | Under 150 ms typical |
| Consistency | Eventual: all clients converge to the identical design |
| Availability | Editing keeps working locally while the connection is down |
| Durability | No confirmed edit lost; at most about 2 s of edits lost on a hard server crash, and clients re-send them on reconnect |
| Capacity | 20 to 50 editors per design; a few hundred elements per design |
| Security | No access without a role; viewers cannot change a design; enforced on the server |
| Privacy | Passwords are hashed; tokens never stored in localStorage |

## Out of scope

AI features, background removal, in-app chat, image filters, native mobile apps.

## Constraints and assumptions

- One developer, free-tier hosting, so the design favours simple and cheap parts.
- Real users are not expected, so numbers in `02-capacity-estimation.md` are assumptions.