import { describe, expect, it } from 'vitest';
import { compareLayers, keyForMove, keyOnTop, keysOnTop, sortByLayer } from './layers';

type L = { id: string; zKey: string };
type Els = Record<string, L>;

// Build a stack from the bottom up using the same function the app uses.
function stack(ids: string[]): Els {
  const els: Els = {};
  for (const id of ids) els[id] = { id, zKey: keyOnTop(els) };
  return els;
}
const order = (els: Els) => sortByLayer(Object.values(els)).map((e) => e.id).join('');
function move(els: Els, id: string, m: Parameters<typeof keyForMove>[2]): Els {
  const zKey = keyForMove(els, id, m);
  return zKey === null ? els : { ...els, [id]: { ...els[id], zKey } };
}

describe('layer keys', () => {
  it('new elements go on top, in order', () => {
    expect(order(stack(['a', 'b', 'c', 'd']))).toBe('abcd');
  });

  it('keysOnTop returns increasing keys above everything', () => {
    const els = stack(['a', 'b']);
    const keys = keysOnTop(els, 3);
    expect([...keys].sort()).toEqual(keys);
    expect(keys[0] > els.b.zKey).toBe(true);
  });

  it('bring forward and send backward swap one step', () => {
    const els = stack(['a', 'b', 'c']);
    expect(order(move(els, 'b', 'forward'))).toBe('acb');
    expect(order(move(els, 'b', 'backward'))).toBe('bac');
  });

  it('front and back move to the ends', () => {
    const els = stack(['a', 'b', 'c']);
    expect(order(move(els, 'a', 'front'))).toBe('bca');
    expect(order(move(els, 'c', 'back'))).toBe('cab');
  });

  it('does nothing when already at the end', () => {
    const els = stack(['a', 'b', 'c']);
    expect(keyForMove(els, 'c', 'forward')).toBeNull();
    expect(keyForMove(els, 'c', 'front')).toBeNull();
    expect(keyForMove(els, 'a', 'backward')).toBeNull();
    expect(keyForMove(els, 'a', 'back')).toBeNull();
    expect(keyForMove(els, 'missing', 'forward')).toBeNull();
  });

  it('a move changes only the moved element', () => {
    const els = stack(['a', 'b', 'c', 'd']);
    const after = move(els, 'a', 'forward');
    const changed = Object.keys(after).filter((id) => after[id] !== els[id]);
    expect(changed).toEqual(['a']);
  });

  it('equal keys sort the same way for everyone (id breaks the tie)', () => {
    const x: L = { id: 'x', zKey: 'a0' };
    const y: L = { id: 'y', zKey: 'a0' };
    expect(sortByLayer([y, x]).map((e) => e.id)).toEqual(['x', 'y']);
    expect(sortByLayer([x, y]).map((e) => e.id)).toEqual(['x', 'y']);
    expect(compareLayers(x, y)).toBeLessThan(0);
  });

  it('moving next to elements with equal keys does not throw', () => {
    const els: Els = {
      a: { id: 'a', zKey: 'a0' },
      b: { id: 'b', zKey: 'a1' },
      c: { id: 'c', zKey: 'a1' },
      d: { id: 'd', zKey: 'a2' },
    };
    expect(() => keyForMove(els, 'a', 'forward')).not.toThrow();
    expect(() => keyForMove(els, 'd', 'backward')).not.toThrow();
  });

  it('matches a simple list after 500 random moves', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    let els = stack(ids);
    const model = [...ids];
    let seed = 12345;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
    const moves = ['forward', 'backward', 'front', 'back'] as const;
    for (let i = 0; i < 500; i++) {
      const id = ids[rand(ids.length)];
      const m = moves[rand(4)];
      els = move(els, id, m);
      const at = model.indexOf(id);
      model.splice(at, 1);
      const to =
        m === 'forward' ? Math.min(at + 1, model.length) :
        m === 'backward' ? Math.max(at - 1, 0) :
        m === 'front' ? model.length : 0;
      model.splice(to, 0, id);
      expect(order(els)).toBe(model.join(''));
    }
  });
});