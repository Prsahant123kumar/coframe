export interface PresenceUser { id: string; name: string; color: string; }
export interface Person extends PresenceUser { clientId: number; } // one per open tab

const COLOR = /^#[0-9a-fA-F]{6}$/;

export function parsePerson(clientId: number, state: unknown): Person | null {
  if (!state || typeof state !== 'object') return null;
  const user = (state as { user?: unknown }).user;
  if (!user || typeof user !== 'object') return null;
  const { id, name, color } = user as Record<string, unknown>;
  if (typeof id !== 'string' || id === '' || id.length > 64) return null;
  if (typeof name !== 'string' || name.trim() === '' || name.length > 60) return null;
  if (typeof color !== 'string' || !COLOR.test(color)) return null;
  return { clientId, id, name, color };
}

export function readPeople(states: Map<number, unknown>, myClientId: number): Person[] {
  const people: Person[] = [];
  states.forEach((state, clientId) => {
    if (clientId === myClientId) return;
    const person = parsePerson(clientId, state);
    if (person) people.push(person);
  });
  return people.sort((a, b) => a.clientId - b.clientId);
}

export function samePeople(a: Person[], b: Person[]): boolean {
  return a.length === b.length &&
    a.every((p, i) => p.clientId === b[i].clientId && p.id === b[i].id &&
      p.name === b[i].name && p.color === b[i].color);
}

export function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : '?';
}