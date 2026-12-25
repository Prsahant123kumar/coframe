// Smooths out controls that fire many times a second (a slider being dragged,
// a colour being picked) so they do not flood the shared document.
//
//  - the first change is sent at once, so the control feels instant
//  - after that at most one change is sent every `intervalMs`
//  - the LAST value is always sent, even if it arrives between two sends
//  - after `settleMs` without changes the control is "settled" and `onSettle` runs

export interface LiveValue<T> {
  change(value: T, commit: (value: T) => void): void;
  flush(): void; // send whatever is waiting, right now
  stop(): void; // send what is waiting, then cancel the timers
}

interface Options {
  intervalMs?: number;
  settleMs?: number;
  onSettle?: () => void;
}

export function createLiveValue<T>({ intervalMs = 60, settleMs = 250, onSettle }: Options = {}): LiveValue<T> {
  // The commit function is remembered together with the value. It knows WHICH
  // element the change is for, so a late send can never land on another element.
  let pending: { value: T; commit: (value: T) => void } | null = null;
  let lastSent = 0;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    clearTimeout(sendTimer);
    sendTimer = undefined;
    if (!pending) return;
    const { value, commit } = pending;
    pending = null;
    lastSent = Date.now();
    commit(value);
  }

  return {
    change(value, commit) {
      pending = { value, commit };
      const wait = intervalMs - (Date.now() - lastSent);
      if (wait <= 0) flush();
      else if (sendTimer === undefined) sendTimer = setTimeout(flush, wait);

      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        flush();
        onSettle?.();
      }, settleMs);
    },
    flush,
    stop() {
      clearTimeout(settleTimer);
      settleTimer = undefined;
      flush();
    },
  };
}