import type * as THREE from 'three';

export interface Point2D {
  x: number;
  y: number;
}

export interface PointsLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

/**
 * Deterministic PRNG (Mulberry32) so particle layouts remain balanced and reproducible.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an outward cosmic scatter target position for a particle.
 */
export function computeScatterPosition(
  rng: () => number,
  out: [number, number, number],
  minRadius = 6.0,
  maxRadius = 17.5,
  yOffset = 2.4,
): void {
  const theta = rng() * Math.PI * 2;
  const u = rng() * 2 - 1;
  const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
  const r = minRadius + Math.pow(rng(), 0.65) * (maxRadius - minRadius);

  out[0] = r * sinPhi * Math.cos(theta);
  out[1] = Math.max(-0.2, yOffset + r * u * 0.72);
  out[2] = r * sinPhi * Math.sin(theta);
}

/**
 * Even-odd ray-casting point-in-polygon check for 2D ASCII silhouette fills.
 */
export function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
