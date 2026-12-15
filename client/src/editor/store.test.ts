import { beforeEach, describe, expect, it } from 'vitest';
import { sortByLayer } from './layers';
import { useElements } from './useElements';

const names = () => sortByLayer(Object.values(useElements.getState().elements)).map((e) => e.type);

describe('element store layers', () => {
  beforeEach(() => useElements.getState().reset());

  it('duplicating a group keeps its inner order, above everything', () => {
    const s = useElements.getState();
    const a = s.add('rect');
    s.add('star');
    const c = s.add('text');
    const copies = s.duplicateMany([c, a]);
    expect(copies).toHaveLength(2);
    expect(names()).toEqual(['rect', 'star', 'text', 'rect', 'text']);
  });

  it('bring to front changes only that element', () => {
    const s = useElements.getState();
    const a = s.add('rect');
    s.add('star');
    s.add('text');
    const before = useElements.getState().elements;
    s.bringToFront(a);
    const after = useElements.getState().elements;
    expect(names()).toEqual(['star', 'text', 'rect']);
    expect(Object.keys(after).filter((id) => after[id] !== before[id])).toEqual([a]);
  });
});