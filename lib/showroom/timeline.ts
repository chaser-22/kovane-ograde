// Scroll choreography shared by the DOM and the 3D scenes. No Three.js here,
// so page components can use it without loading the renderer.
const step = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Continuous collection index: rests on 0, 1 and 2 with timed wipes between. */
export const collectionIndex = (progress: number) => step(progress, 0.2, 0.42) + step(progress, 0.6, 0.82);

/** Scroll positions at which each collection concept is fully shown. */
export const collectionStops = [0.06, 0.51, 0.95];

export const craftStage = (progress: number) => (progress < 0.3 ? 0 : progress < 0.66 ? 1 : 2);
