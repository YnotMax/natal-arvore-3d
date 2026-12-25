import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createMotifMaterial } from '../shaders';
import {
  createRng,
  pointInPolygon,
  type Point2D,
  type PointsLayerResult,
} from '../utils';

interface Point3D {
  x: number;
  y: number;
  z: number;
}

const OUTLINE_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.HASH,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.PERCENT,
];

const FILL_CHARS = [
  CHAR_INDEX.DOT,
  CHAR_INDEX.O_LOWER,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.STAR,
  CHAR_INDEX.PERCENT,
];

// Crisp anatomical prancing stag silhouette polygon (non-self-intersecting)
const STAG_POLYGON: Point2D[] = [
  { x: 0.48, y: 1.56 }, // chest front
  { x: 0.58, y: 2.02 }, // throat
  { x: 0.62, y: 2.34 }, // jaw base
  { x: 0.78, y: 2.37 }, // chin
  { x: 0.95, y: 2.41 }, // lower muzzle
  { x: 0.96, y: 2.48 }, // nose tip
  { x: 0.76, y: 2.55 }, // nose bridge
  { x: 0.60, y: 2.66 }, // forehead
  { x: 0.46, y: 2.86 }, // ear tip
  { x: 0.40, y: 2.68 }, // ear base
  { x: 0.44, y: 2.54 }, // nape
  { x: 0.35, y: 2.06 }, // back of neck
  { x: 0.18, y: 1.82 }, // withers
  { x: -0.18, y: 1.78 }, // saddle
  { x: -0.46, y: 1.82 }, // croup
  { x: -0.62, y: 1.84 }, // tail base
  { x: -0.84, y: 2.06 }, // perked tail tip
  { x: -0.76, y: 1.80 }, // tail underside
  { x: -0.70, y: 1.52 }, // buttock
  // Hind leg 1 (extended back)
  { x: -0.66, y: 1.15 },
  { x: -0.76, y: 0.90 },
  { x: -0.76, y: 0.54 },
  { x: -0.79, y: 0.48 },
  { x: -0.68, y: 0.48 },
  { x: -0.64, y: 0.88 },
  { x: -0.54, y: 1.24 },
  // Hind leg 2 (planted forward)
  { x: -0.48, y: 1.24 },
  { x: -0.48, y: 0.88 },
  { x: -0.49, y: 0.48 },
  { x: -0.38, y: 0.48 },
  { x: -0.36, y: 0.90 },
  { x: -0.32, y: 1.38 },
  // Belly
  { x: -0.06, y: 1.36 },
  { x: 0.18, y: 1.40 },
  // Front leg 1 (standing)
  { x: 0.24, y: 1.36 },
  { x: 0.26, y: 0.92 },
  { x: 0.25, y: 0.48 },
  { x: 0.35, y: 0.48 },
  { x: 0.37, y: 0.94 },
  { x: 0.38, y: 1.38 },
  // Front leg 2 (gracefully raised & bent)
  { x: 0.46, y: 1.32 },
  { x: 0.66, y: 1.20 },
  { x: 0.54, y: 0.86 },
  { x: 0.63, y: 0.88 },
  { x: 0.77, y: 1.22 },
  { x: 0.56, y: 1.46 },
];

function buildAntlerSplines(): Point3D[][] {
  const baseCurves: Point3D[][] = [
    // Main sweeping antler beam
    [
      { x: 0.52, y: 2.65, z: 0.06 },
      { x: 0.40, y: 2.98, z: 0.14 },
      { x: 0.34, y: 3.34, z: 0.22 },
      { x: 0.40, y: 3.68, z: 0.28 },
      { x: 0.54, y: 3.88, z: 0.30 },
    ],
    // Brow tine (forward)
    [
      { x: 0.46, y: 2.84, z: 0.10 },
      { x: 0.68, y: 2.98, z: 0.15 },
      { x: 0.78, y: 3.10, z: 0.17 },
    ],
    // Mid trez tine (forward-up)
    [
      { x: 0.37, y: 3.16, z: 0.18 },
      { x: 0.58, y: 3.34, z: 0.23 },
      { x: 0.68, y: 3.52, z: 0.25 },
    ],
    // Rear crown fork
    [
      { x: 0.36, y: 3.44, z: 0.24 },
      { x: 0.20, y: 3.66, z: 0.29 },
      { x: 0.14, y: 3.82, z: 0.31 },
    ],
  ];

  const allSplines: Point3D[][] = [];
  for (const side of [1, -1]) {
    // Stagger X slightly on far antler so both antler racks fan out cleanly in front view
    const xOffset = side === 1 ? 0.02 : -0.08;
    for (const curve of baseCurves) {
      allSplines.push(
        curve.map((pt) => ({
          x: pt.x + xOffset,
          y: pt.y,
          z: pt.z * side,
        })),
      );
    }
  }
  return allSplines;
}

export function createReindeerLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(122599);

  interface RawGlyph {
    x: number;
    y: number;
    z: number;
    charIdx: number;
    size: number;
    intensity: number;
  }

  const samples: RawGlyph[] = [];
  const contourStep = isMobile ? 0.062 : 0.048;

  // 1. Crisp evenly spaced contour along stag body polygon (subtle front/back Z pair for 3D legibility)
  for (let i = 0; i < STAG_POLYGON.length; i++) {
    const a = STAG_POLYGON[i];
    const b = STAG_POLYGON[(i + 1) % STAG_POLYGON.length];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.round(segLen / contourStep));

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      for (const zSide of [-0.032, 0.032]) {
        samples.push({
          x,
          y,
          z: zSide + (rng() - 0.5) * 0.012,
          charIdx: OUTLINE_CHARS[samples.length % OUTLINE_CHARS.length],
          size: 0.135 + rng() * 0.025,
          intensity: 1.06 + rng() * 0.12,
        });
      }
    }
  }

  // 2. Crisp branching 3D antlers
  const antlerSplines = buildAntlerSplines();
  const antlerStep = isMobile ? 0.052 : 0.042;
  for (const spline of antlerSplines) {
    for (let i = 0; i < spline.length - 1; i++) {
      const a = spline[i];
      const b = spline[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      const steps = Math.max(2, Math.round(segLen / antlerStep));
      for (let s = 0; s <= steps; s++) {
        if (i > 0 && s === 0) continue;
        const t = s / steps;
        samples.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t,
          charIdx:
            s === steps
              ? CHAR_INDEX.STAR
              : OUTLINE_CHARS[(samples.length + 1) % OUTLINE_CHARS.length],
          size: 0.135 + rng() * 0.025,
          intensity: 1.10 + rng() * 0.12,
        });
      }
    }
  }

  // 3. Even non-clumping interior ASCII grid fill inside the stag polygon
  const gridStep = isMobile ? 0.10 : 0.082;
  for (let gx = -0.84; gx <= 0.96; gx += gridStep) {
    for (let gy = 0.50; gy <= 2.84; gy += gridStep) {
      const px = gx + (rng() - 0.5) * 0.014;
      const py = gy + (rng() - 0.5) * 0.014;
      if (!pointInPolygon(px, py, STAG_POLYGON)) continue;

      samples.push({
        x: px,
        y: py,
        z: (rng() - 0.5) * 0.085,
        charIdx: FILL_CHARS[Math.floor(rng() * FILL_CHARS.length)],
        size: 0.11 + rng() * 0.025,
        intensity: 0.72 + rng() * 0.13,
      });
    }
  }

  // 4. Subtle bright eye & muzzle highlight for extra character
  samples.push({
    x: 0.66,
    y: 2.53,
    z: 0.06,
    charIdx: CHAR_INDEX.STAR,
    size: 0.145,
    intensity: 1.25,
  });

  const total = samples.length;
  const positions = new Float32Array(total * 3);
  const swirlOffsets = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const intensities = new Float32Array(total);

  for (let idx = 0; idx < total; idx++) {
    const s = samples[idx];

    const i3 = idx * 3;
    positions[i3] = s.x;
    positions[i3 + 1] = s.y;
    positions[i3 + 2] = s.z;

    const swirlTheta = rng() * Math.PI * 2;
    const swirlR = 0.6 + rng() * 1.4;
    swirlOffsets[i3] = Math.cos(swirlTheta) * swirlR;
    swirlOffsets[i3 + 1] = (rng() - 0.35) * 1.6;
    swirlOffsets[i3 + 2] = Math.sin(swirlTheta) * swirlR;

    charIndices[idx] = s.charIdx;
    sizes[idx] = s.size;
    phases[idx] = rng() * Math.PI * 2;
    intensities[idx] = s.intensity;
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
    tintColor: new THREE.Color(0.92, 0.98, 1.08),
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiReindeer';
  points.renderOrder = 10;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
