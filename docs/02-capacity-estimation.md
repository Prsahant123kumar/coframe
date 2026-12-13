# 02 - Capacity estimation (back-of-envelope)

All numbers are assumptions chosen to reason about the design. They are not
measurements. The point is to find what limits the system first.

## Assumptions

| Item | Value |
|---|---|
| Registered users | 100,000 |
| Daily active users | 10,000 |
| Peak concurrent editors | 2,000 |
| Editors per active design | 3 on average |
| Updates per editor while active | 5 per second (drags are throttled) |
| Size of one update | about 200 bytes (a small binary change, never the whole design) |
| Designs per user | 10, so 1,000,000 designs |
| Compacted design size (without images) | 50 KB to 2 MB, assume 200 KB average |
| Images | 2 per design, about 1 MB each after client-side shrinking |

## Calculations

**Active designs:** 2,000 editors / 3 per design = about 670 designs in memory.

**Traffic through the collaboration server**
- In: 2,000 editors x 5 updates/s x 200 B = 2 MB/s
- Out: each update goes to the other 2 editors, so 4 MB/s
- Total: about 6 MB/s, around 50 Mbit/s. A single modest server handles this.

**Memory:** a live design held in memory is roughly 2 to 5 times its stored size.
Assume 1 MB each: 670 x 1 MB = about 700 MB.

**Database writes:** edits are batched and written about every 2 seconds per active
design. 670 designs / 2 s = about 335 writes/s. This is bounded by the batching
interval, not by how fast people edit.

**Storage**
- Designs: 1,000,000 x 200 KB = about 200 GB
- Images: 1,000,000 x 2 x 1 MB = about 2 TB, which belongs in object storage behind a CDN, not in the database

## What limits the system first

1. **Open connections and per-design memory.** Not bandwidth, not request rate.
2. **Database write rate**, which batching and periodic compaction keep under control.
3. **Image storage**, which is cheap in object storage but would be a problem inside MongoDB.

## Consequences for the design

- Scale by *rooms*: one design is one room, held by one server.
- Keep the API servers stateless so they can be copied freely.
- Never send the whole design on each change; send small updates.
- Keep image bytes out of the design data (done: designs store only a link).
- Batch database writes and compact old updates into snapshots.