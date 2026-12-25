import { useCallback, useEffect, useRef, useState } from 'react';
import { createLiveValue, type LiveValue } from './liveValue';

// For a control that changes many times a second. It returns
//   [what to show, a function to call on every change]
// While the person drags, "what to show" is their own latest value, so the
// control stays smooth. The shared document gets a steady, smaller stream.
// A moment after they stop, it goes back to showing the shared value.
//
//   const [percent, setPercent] = useLiveValue(Math.round(opacity * 100));
//   <input value={percent} onChange={(e) => setPercent(Number(e.target.value), (v) => save(v))} />
export function useLiveValue<T>(shared: T) {
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const live = useRef<LiveValue<T> | null>(null);
  if (live.current === null) live.current = createLiveValue<T>({ onSettle: () => setDraft(null) });

  // Leaving (another element selected, panel closed): send what is waiting.
  useEffect(() => () => live.current?.stop(), []);

  const change = useCallback((value: T, commit: (value: T) => void) => {
    setDraft({ value });
    live.current?.change(value, commit);
  }, []);

  return [draft ? draft.value : shared, change] as const;
}