import { describe, expect, it } from 'vitest';
import { sanitizePresence } from './presence';

const alice = { id: 'a1', name: 'Alice', color: '#2f54eb' };

describe('sanitizePresence', () => {
  it('always writes the real user', () => {
    const fake = { user: { id: 'b1', name: 'Bob', color: '#000000' } };
    expect(sanitizePresence(fake, alice)).toEqual({ user: alice });
  });
  it('keeps a valid cursor and selection', () => {
    const state = { cursor: { x: 10, y: -5 }, selection: ['one', 'two'] };
    expect(sanitizePresence(state, alice)).toEqual({ user: alice, ...state });
  });
  it('passes null through (the person left)', () => {
    expect(sanitizePresence(null, alice)).toBeNull();
  });
  it('allows a null cursor', () => {
    expect(sanitizePresence({ cursor: null }, alice)).toEqual({ user: alice, cursor: null });
  });
  it('drops bad cursors', () => {
    const bad = [{ x: NaN, y: 0 }, { x: Infinity, y: 0 }, { x: 2e6, y: 0 }, { x: '1', y: 2 }, 'here'];
    for (const cursor of bad) expect(sanitizePresence({ cursor }, alice)).toEqual({ user: alice });
  });
  it('limits the selection', () => {
    const mixed = sanitizePresence({ selection: ['ok', 7, 'x'.repeat(65)] }, alice);
    expect(mixed?.selection).toEqual(['ok']);
    const many = sanitizePresence({ selection: Array(500).fill('id') }, alice);
    expect(many?.selection).toHaveLength(200);
    expect(sanitizePresence({ selection: 'ok' }, alice)).toEqual({ user: alice });
  });
  it('drops unknown fields', () => {
    expect(sanitizePresence({ junk: 1 }, alice)).toEqual({ user: alice });
  });
  it('tolerates input that is not an object', () => {
    for (const state of [undefined, 5, 'hi']) {
      expect(sanitizePresence(state, alice)).toEqual({ user: alice });
    }
  });
});