// What the live-editing server lets people say about themselves.
export interface PresenceUser { id: string; name: string; color: string; }
export interface PresenceState {
  user: PresenceUser;
  cursor?: { x: number; y: number } | null; // pointer position, in design units
  selection?: string[]; // ids of the elements this person has selected
}

const MAX_SELECTION = 200;
const MAX_ID_LENGTH = 64;
const COORDINATE_LIMIT = 1_000_000;

const isCoordinate = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= COORDINATE_LIMIT;

// Rebuilds a presence message from scratch, keeping only what we allow.
// null means "this person left" and passes through.
export function sanitizePresence(state: unknown, user: PresenceUser): PresenceState | null {
  if (state === null) return null;
  const result: PresenceState = { user };
  if (!state || typeof state !== 'object') return result;
  const input = state as Record<string, unknown>;

  const cursor = input.cursor;
  if (cursor === null) {
    result.cursor = null;
  } else if (cursor && typeof cursor === 'object') {
    const { x, y } = cursor as Record<string, unknown>;
    if (isCoordinate(x) && isCoordinate(y)) result.cursor = { x, y };
  }

  if (Array.isArray(input.selection)) {
    result.selection = input.selection
      .filter((id): id is string => typeof id === 'string' && id.length <= MAX_ID_LENGTH)
      .slice(0, MAX_SELECTION);
  }
  return result;
}