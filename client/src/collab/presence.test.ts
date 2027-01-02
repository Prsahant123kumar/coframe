import { describe, expect, it } from 'vitest';
import { initialOf, parsePerson, readPeople, samePeople } from './presence';

const user = { id: 'a1', name: 'Alice', color: '#2f54eb' };
const person = { clientId: 1, ...user };

describe('parsePerson', () => {
  it('reads a valid person', () => {
    expect(parsePerson(1, { user })).toEqual(person);
  });
  it('ignores extra fields', () => {
    expect(parsePerson(1, { user: { ...user, admin: true }, junk: 1 })).toEqual(person);
  });
  it('rejects malformed states', () => {
    const bad = [
      null, 'text', 5, [], {},
      { user: { id: 'a1', name: 'Alice' } },
      ...[
        { id: '' }, { id: 5 }, { id: 'x'.repeat(65) },
        { name: '  ' }, { name: 'x'.repeat(61) },
        { color: 'red' }, { color: '#d6336' }, { color: 'url(x)' },
      ].map((change) => ({ user: { ...user, ...change } })),
    ];
    for (const state of bad) expect(parsePerson(1, state)).toBeNull();
  });
});

describe('readPeople', () => {
  it('leaves out my own tab and invalid states', () => {
    const states = new Map<number, unknown>([[1, { user }], [2, {}], [3, { user }]]);
    expect(readPeople(states, 3)).toEqual([person]);
  });
  it('sorts by clientId', () => {
    const states = new Map<number, unknown>([[9, { user }], [2, { user }]]);
    expect(readPeople(states, 0).map((p) => p.clientId)).toEqual([2, 9]);
  });
  it('counts one account in two tabs twice', () => {
    const states = new Map<number, unknown>([[1, { user }], [2, { user }]]);
    expect(readPeople(states, 0)).toHaveLength(2);
  });
});

describe('samePeople', () => {
  it('is true for equal copies', () => {
    expect(samePeople([person], [{ ...person }])).toBe(true);
  });
  it('is false when someone arrives or leaves', () => {
    expect(samePeople([], [person])).toBe(false);
    expect(samePeople([person], [])).toBe(false);
  });
  it('is false when someone changes', () => {
    for (const change of [{ name: 'Al' }, { color: '#000000' }, { clientId: 2 }]) {
      expect(samePeople([person], [{ ...person, ...change }])).toBe(false);
    }
  });
});

describe('initialOf', () => {
  it('gives one upper-case character', () => {
    expect(initialOf(' sam')).toBe('S');
    expect(initialOf('😀 Sam')).toBe('😀');
    expect(initialOf('élise')).toBe('É');
    expect(initialOf('  ')).toBe('?');
  });
});