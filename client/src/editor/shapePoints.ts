// Corner points for shapes drawn as closed lines. Every shape is built to fill
// its width x height box exactly, so the selection handles, snapping and
// export all agree with the numbers stored in the element.

export function trianglePoints(w: number, h: number): number[] {
  return [w / 2, 0, w, h, 0, h];
}

export function starPoints(w: number, h: number, spikes = 5, innerRatio = 0.382): number[] {
  const raw: [number, number][] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const radius = i % 2 === 0 ? 1 : innerRatio; // alternate tip and notch
    const angle = -Math.PI / 2 + (i * Math.PI) / spikes; // first tip points up
    raw.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  // A star's outline does not fill its circle, so stretch it to fill the box.
  const xs = raw.map((p) => p[0]);
  const ys = raw.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return raw.flatMap(([x, y]) => [((x - minX) / (maxX - minX)) * w, ((y - minY) / (maxY - minY)) * h]);
}