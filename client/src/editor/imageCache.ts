import { useEffect, useState } from 'react';

// Konva draws images from loaded HTMLImageElement objects, not from text.
// This keeps one loaded copy per source, so duplicating an image is free
// and the canvas never reloads the same picture twice.

const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();
const listeners = new Set<() => void>();

function load(src: string): Promise<HTMLImageElement | null> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  const running = pending.get(src);
  if (running) return running;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => {
      cache.set(src, img);
      pending.delete(src);
      listeners.forEach((notify) => notify()); // tell every canvas to redraw
      resolve(img);
    };
    img.onerror = () => {
      pending.delete(src);
      resolve(null);
    };
    img.crossOrigin = 'anonymous';
    img.src = src;
  });
  pending.set(src, promise);
  return promise;
}

// Waits until the picture is ready. Used before adding an image element, so it
// appears fully drawn straight away.
export const preloadImage = load;

// Loads every source in the list and re-renders the canvas as they arrive.
export function useImages(srcs: string[]) {
  const [, bump] = useState(0);

  useEffect(() => {
    const onChange = () => bump((n) => n + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  useEffect(() => {
    srcs.forEach((src) => {
      if (src) void load(src);
    });
  }, [srcs]);

  return cache;
}