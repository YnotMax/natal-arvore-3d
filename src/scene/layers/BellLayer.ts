import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createMotifMaterial } from '../shaders';
import {
  createRng,
  pointInPolygon,
  type Point2D,
  type PointsLayerResult,
} from '../utils';

const OUTLINE_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.HASH,
  CHAR_INDEX.PERCENT,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.ZERO,
];

const FILL_CHARS = [
  CHAR_INDEX.DOT,
  CHAR_INDEX.O_LOWER,
  CHAR_INDEX.COLON,
  CHAR_INDEX.STAR,
];

// Clean symmetric Christmas Bell silhouette (from crown y=3.05 down to flared lip y=1.32)
const BELL_POLYGON: Point2D[] = [
  { x: 0.0, y: 3.12 },
  { x: 0.22, y: 3.08 },
  { x: 0.42, y: 2.94 },
  { x: 0.56, y: 2.66 },
  { x: 0.62, y: 2.26 },
  { x: 0.72, y: 1.84 },
  { x: 0.92, y: 1.50 },
  { x: 1.02, y: 1.36 },
  { x: 0.94, y: 1.24 },
  { x: 0.48, y: 1.26 },
  { x: 0.0, y: 1.27 },
  { x: -0.48, y: 1.26 },
  { x: -0.94, y: 1.24 },
  { x: -1.02, y: 1.36 },
  { x: -0.92, y: 1.50 },
  { x: -0.72, y: 1.84 },
  { x: -0.62, y: 2.26 },
  { x: -0.56, y: 2.66 },
  { x: -0.42, y: 2.94 },
  { x: -0.22, y: 3.08 },
];

export function createBellLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(441225);

  interface RawGlyph {
    x: number;
    y: number;
    z: number;
    charIdx: number;
    size: number;
    intensity: number;
  }

  const samples: RawGlyph[] = [];
  const contourStep = isMobile ? 0.068 : 0.052;

  // 1. Crisp Bell Outline (with subtle front/back Z relief)
  for (let i = 0; i < BELL_POLYGON.length; i++) {
    const a = BELL_POLYGON[i];
    const b = BELL_POLYGON[(i + 1) % BELL_POLYGON.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.round(len / contourStep));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      for (const zSide of [-0.032, 0.032]) {
        samples.push({
          x,
          y,
          z: zSide,
          charIdx: OUTLINE_CHARS[samples.length % OUTLINE_CHARS.length],
          size: 0.14 + rng() * 0.025,
          intensity: 1.08 + rng() * 0.1,
        });
      }
    }
  }

  // 2. Interior ASCII texture + decorative horizontal band near bell skirt
  const gridStep = isMobile ? 0.12 : 0.095;
  for (let gx = -1.0; gx <= 1.0; gx += gridStep) {
    for (let gy = 1.24; gy <= 3.10; gy += gridStep) {
      const px = gx + (rng() - 0.5) * 0.015;
      const py = gy + (rng() - 0.5) * 0.015;
      if (!pointInPolygon(px, py, BELL_POLYGON)) continue;

      const isBand = Math.abs(py - 1.56) < 0.07;
      samples.push({
        x: px,
        y: py,
        z: (rng() - 0.5) * 0.08,
        charIdx: isBand
          ? CHAR_INDEX.STAR
          : FILL_CHARS[Math.floor(rng() * FILL_CHARS.length)],
        size: isBand ? 0.135 : 0.11 + rng() * 0.02,
        intensity: isBand ? 1.02 : 0.68 + rng() * 0.12,
      });
    }
  }

  // 3. Hanging clapper sphere below the bell rim
  const clapperSteps = 16;
  for (let i = 0; i < clapperSteps; i++) {
    const a = (i / clapperSteps) * Math.PI * 2;
    const r = 0.17;
    samples.push({
      x: Math.cos(a) * r,
      y: 1.06 + Math.sin(a) * r,
      z: 0,
      charIdx: CHAR_INDEX.O_LOWER,
      size: 0.14,
      intensity: 1.12,
    });
  }
  samples.push({
    x: 0,
    y: 1.06,
    z: 0,
    charIdx: CHAR_INDEX.STAR,
    size: 0.16,
    intensity: 1.15,
  });

  // 4. Festive ribbon bow & crown loop on top (y = 3.12..3.50)
  for (let side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      const lx = side * (0.22 + Math.cos(t) * 0.22);
      const ly = 3.24 + Math.sin(t) * 0.15;
      samples.push({
        x: lx,
        y: ly,
        z: (rng() - 0.5) * 0.04,
        charIdx: i % 2 === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.PLUS,
        size: 0.135,
        intensity: 1.1,
      });
    }
    // Ribbon tails
    for (let k = 0; k < 5; k++) {
      const kt = k / 4;
      samples.push({
        x: side * (0.10 + kt * 0.34),
        y: 3.14 - kt * 0.28,
        z: 0.03,
        charIdx: CHAR_INDEX.STAR,
        size: 0.13,
        intensity: 1.02,
      });
    }
  }

  // 5. Sound-chime wave arcs on left & right of rim
  for (const side of [-1, 1]) {
    for (let arc = 0; arc < 2; arc++) {
      const baseX = side * (1.16 + arc * 0.18);
      for (let k = -2; k <= 2; k++) {
        samples.push({
          x: baseX + side * Math.cos(k * 0.4) * 0.08,
          y: 1.38 + k * 0.14,
          z: 0,
          charIdx: k === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.TILDE,
          size: 0.13,
          intensity: 0.94 - arc * 0.15,
        });
      }
    }
  }

  const total = samples.length;
  const positions = new Float32Array(total * 3);
  const swirlOffsets = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const intensities = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const s = samples[i];
    const i3 = i * 3;
    positions[i3] = s.x;
    positions[i3 + 1] = s.y;
    positions[i3 + 2] = s.z;

    const st = rng() * Math.PI * 2;
    const sr = 0.55 + rng() * 1.35;
    swirlOffsets[i3] = Math.cos(st) * sr;
    swirlOffsets[i3 + 1] = (rng() - 0.5) * 1.4;
    swirlOffsets[i3 + 2] = Math.sin(st) * sr;

    charIndices[i] = s.charIdx;
    sizes[i] = s.size;
    phases[i] = rng() * Math.PI * 2;
    intensities[i] = s.intensity;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSwirlOffset', new THREE.BufferAttribute(swirlOffsets, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));

  const material = createMotifMaterial({
    atlas,
    swingAmp: 0.11,
    swingPivotY: 3.18,
    tintColor: new THREE.Color(1.24, 1.08, 0.62),
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiBell';
  points.renderOrder = 10;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
