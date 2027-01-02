import * as Y from 'yjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createDesignDoc,
  deleteElements,
  insertElements,
  patchElement,
  readAll,
  type DesignDoc,
} from './designDoc';
import { createElement } from './elements';
import { keyOnTop, sortByLayer } from './layers';
import { useEditorUi } from './useEditorUi';
import { getDesignDoc, useElements } from './useElements';

// Two computers exchange only what the other one is missing.
function sync(a: DesignDoc, b: DesignDoc) {
  const toB = Y.encodeStateAsUpdate(a.doc, Y.encodeStateVector(b.doc));
  const toA = Y.encodeStateAsUpdate(b.doc, Y.encodeStateVector(a.doc));
  Y.applyUpdate(b.doc, toB);
  Y.applyUpdate(a.doc, toA);
}

const twoUsers = () => {
  const alice = createDesignDoc();
  const bob = createDesignDoc();
  return { alice, bob };
};

describe('two people editing one design', () => {
  it('different properties of the same shape: both changes survive', () => {
    const { alice, bob } = twoUsers();
    const rect = createElement('rect', 'a0', 0);
    insertElements(alice, [rect]);
    sync(alice, bob);

    patchElement(alice, rect.id, { fill: '#ff0000' }); // Alice recolours
    patchElement(bob, rect.id, { x: 700 }); // Bob moves, at the same time
    sync(alice, bob);

    for (const d of [alice, bob]) {
      expect(readAll(d)[rect.id]).toMatchObject({ fill: '#ff0000', x: 700 });
    }
  });

  it('the same property at the same time: both end with the same value', () => {
    const { alice, bob } = twoUsers();
    const rect = createElement('rect', 'a0', 0);
    insertElements(alice, [rect]);
    sync(alice, bob);

    patchElement(alice, rect.id, { fill: '#111111' });
    patchElement(bob, rect.id, { fill: '#222222' });
    sync(alice, bob);

    expect(readAll(alice)[rect.id].fill).toBe(readAll(bob)[rect.id].fill);
  });

  it('delete beats a simultaneous edit and the shape does not come back', () => {
    const { alice, bob } = twoUsers();
    const rect = createElement('rect', 'a0', 0);
    insertElements(alice, [rect]);
    sync(alice, bob);

    deleteElements(alice, [rect.id]);
    patchElement(bob, rect.id, { x: 5 });
    sync(alice, bob);

    expect(readAll(alice)).toEqual({});
    expect(readAll(bob)).toEqual({});
  });

  it('work done offline merges after reconnecting', () => {
    const { alice, bob } = twoUsers();
    const a = createElement('rect', 'a0', 0);
    const b = createElement('star', 'a1', 1);
    insertElements(alice, [a, b]);
    sync(alice, bob);

    // Both lose the connection and keep working.
    patchElement(alice, a.id, { rotation: 45 });
    insertElements(alice, [createElement('text', 'a2', 2)]);
    patchElement(bob, b.id, { width: 500 });
    deleteElements(bob, [a.id]);

    sync(alice, bob); // reconnect
    expect(readAll(alice)).toEqual(readAll(bob));
    expect(Object.keys(readAll(alice))).toHaveLength(2); // a deleted, b and the text remain
  });

  it('two shapes added at the same moment get the same order on both screens', () => {
    const { alice, bob } = twoUsers();
    const first = createElement('rect', keyOnTop({}), 0);
    insertElements(alice, [first]);
    sync(alice, bob);

    const base = readAll(alice);
    const fromAlice = createElement('star', keyOnTop(base), 1); // same key,
    const fromBob = createElement('text', keyOnTop(base), 1); //   chosen separately
    insertElements(alice, [fromAlice]);
    insertElements(bob, [fromBob]);
    sync(alice, bob);

    const orderOf = (d: DesignDoc) => sortByLayer(Object.values(readAll(d))).map((e) => e.id);
    expect(orderOf(alice)).toEqual(orderOf(bob));
    expect(orderOf(alice)).toHaveLength(3);
  });

  it('an element with bad data from another computer is ignored', () => {
    const { alice, bob } = twoUsers();
    insertElements(alice, [createElement('rect', 'a0', 0)]);
    const broken = new Y.Map<unknown>();
    broken.set('id', 'broken');
    broken.set('type', 'rect'); // everything else missing
    bob.elements.set('broken', broken);
    sync(alice, bob);

    expect(Object.keys(readAll(alice))).toHaveLength(1);
    expect(readAll(alice).broken).toBeUndefined();
  });

  it('a wrong kind of value is ignored too', () => {
    const { alice } = twoUsers();
    const el = createElement('rect', 'a0', 0);
    insertElements(alice, [el]);
    alice.elements.get(el.id)!.set('x', 'not a number');
    expect(readAll(alice)[el.id]).toBeUndefined();
  });
});

describe('the store mirrors the shared document', () => {
  beforeEach(() => {
    useElements.getState().reset();
    useEditorUi.getState().setSelection([]);
  });

  it('a change from another computer shows up in the store', () => {
    const id = useElements.getState().add('rect');
    const remote = createDesignDoc();
    Y.applyUpdate(remote.doc, Y.encodeStateAsUpdate(getDesignDoc().doc));

    patchElement(remote, id, { x: 640 }); // the other person drags it
    Y.applyUpdate(getDesignDoc().doc, Y.encodeStateAsUpdate(remote.doc, Y.encodeStateVector(getDesignDoc().doc)));

    expect(useElements.getState().elements[id].x).toBe(640);
  });

  it('only the changed element gets a new object', () => {
    const a = useElements.getState().add('rect');
    const b = useElements.getState().add('star');
    const before = useElements.getState().elements;
    useElements.getState().update(a, { x: 10 });
    const after = useElements.getState().elements;
    expect(after[a]).not.toBe(before[a]);
    expect(after[b]).toBe(before[b]);
  });

  it('a remote delete removes the element from your selection', () => {
    const id = useElements.getState().add('rect');
    useEditorUi.getState().setSelection([id]);
    const remote = createDesignDoc();
    Y.applyUpdate(remote.doc, Y.encodeStateAsUpdate(getDesignDoc().doc));
    deleteElements(remote, [id]);
    Y.applyUpdate(getDesignDoc().doc, Y.encodeStateAsUpdate(remote.doc, Y.encodeStateVector(getDesignDoc().doc)));

    expect(useElements.getState().elements[id]).toBeUndefined();
    expect(useEditorUi.getState().selectedIds).toEqual([]);
  });

  it('reset starts a new empty document and leaves the old one untouched', () => {
    useElements.getState().add('rect');
    const old = getDesignDoc();
    useElements.getState().reset();
    expect(Object.keys(useElements.getState().elements)).toHaveLength(0);
    expect(getDesignDoc()).not.toBe(old);
  });
});
