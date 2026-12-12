import type Konva from 'konva';

// The export code lives outside the canvas component, so the canvas hands it
// the Konva stage here. This is a plain variable, not React state: nothing
// needs to re-render when it changes.
let stage: Konva.Stage | null = null;

export function registerStage(next: Konva.Stage | null) {
  stage = next;
}

export function getStage() {
  return stage;
}