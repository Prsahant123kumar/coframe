import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLiveValue } from './liveValue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createLiveValue', () => {
  it('sends the first change at once', () => {
    const send = vi.fn();
    createLiveValue<number>().change(10, send);
    expect(send).toHaveBeenCalledExactlyOnceWith(10);
  });

  it('limits a fast stream to one send per interval, and the last value always arrives', () => {
    const send = vi.fn();
    const live = createLiveValue<number>({ intervalMs: 60 });
    for (let i = 1; i <= 100; i++) {
      live.change(i, send); // 100 changes, one every 10 ms = one second
      vi.advanceTimersByTime(10);
    }
    vi.advanceTimersByTime(100); // let the last one go out
    expect(send.mock.calls.length).toBeLessThan(25); // about 17, not 100
    expect(send.mock.calls.at(-1)![0]).toBe(100);
  });

  it('never sends a value out of order', () => {
    const sent: number[] = [];
    const live = createLiveValue<number>({ intervalMs: 60 });
    for (let i = 1; i <= 50; i++) {
      live.change(i, (v) => sent.push(v));
      vi.advanceTimersByTime(7);
    }
    vi.advanceTimersByTime(200);
    expect([...sent].sort((a, b) => a - b)).toEqual(sent);
  });

  it('settles after a quiet moment, once', () => {
    const onSettle = vi.fn();
    const live = createLiveValue<number>({ settleMs: 250, onSettle });
    live.change(1, vi.fn());
    vi.advanceTimersByTime(200);
    expect(onSettle).not.toHaveBeenCalled();
    live.change(2, vi.fn()); // still moving: the quiet timer starts again
    vi.advanceTimersByTime(200);
    expect(onSettle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(onSettle).toHaveBeenCalledTimes(1);
  });

  it('settling sends anything still waiting', () => {
    const send = vi.fn();
    const live = createLiveValue<number>({ intervalMs: 1000, settleMs: 250 });
    live.change(1, send); // sent now
    live.change(2, send); // waits for the 1 second interval
    vi.advanceTimersByTime(250); // settle comes first and sends it
    expect(send).toHaveBeenLastCalledWith(2);
  });

  it('flush sends the waiting value immediately', () => {
    const send = vi.fn();
    const live = createLiveValue<number>({ intervalMs: 1000 });
    live.change(1, send);
    live.change(2, send);
    live.flush();
    expect(send.mock.calls.map((c) => c[0])).toEqual([1, 2]);
  });

  it('a value waiting when you leave goes to the element it was meant for', () => {
    const forA = vi.fn();
    const forB = vi.fn();
    const live = createLiveValue<number>({ intervalMs: 1000 });
    live.change(1, forA); // sent now
    live.change(2, forA); // waiting, for element A
    live.stop(); // the person selects element B and the panel is torn down
    live.change(3, forB); // sent after the interval, to B only
    vi.advanceTimersByTime(1000);
    expect(forA.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    expect(forB.mock.calls.map((c) => c[0])).toEqual([3]);
  });

  it('can be used again after stop (React may stop and restart it)', () => {
    const send = vi.fn();
    const live = createLiveValue<number>({ intervalMs: 10 });
    live.stop();
    vi.advanceTimersByTime(100);
    live.change(5, send);
    expect(send).toHaveBeenCalledWith(5);
  });
});