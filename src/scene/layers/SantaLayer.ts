import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createSantaMaterial } from '../shaders';
import {
  createRng,
  pointInPolygon,
  type Point2D,
  type PointsLayerResult,
} from '../utils';

interface RawSantaPt {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  charIdx: number;
  size: number;
  wave: number;
}

const RED_SUIT = new THREE.Color(1.30, 0.16, 0.22);
const BRIGHT_RED = new THREE.Color(1.42, 0.20, 0.28);
const SNOW_WHITE = new THREE.Color(1.18, 1.24, 1.36);
const WARM_SKIN = new THREE.Color(1.20, 0.88, 0.70);
const ROSY_CHEEK = new THREE.Color(1.34, 0.44, 0.52);
const GOLD_BUCKLE = new THREE.Color(1.45, 1.16, 0.36);
const BELT_SLATE = new THREE.Color(0.65, 0.75, 0.92);
const SACK_GOLD = new THREE.Color(1.18, 0.86, 0.40);
const SACK_GIFT_CYAN = new THREE.Color(0.45, 1.28, 1.38);

// Main coat & hat outline polygons for clean non-clumping ASCII Santa
const HAT_POLYGON: Point2D[] = [
  { x: -0.26, y: 2.86 },
  { x: 0.28, y: 2.86 },
  { x: 0.14, y: 3.16 },
  { x: -0.10, y: 3.30 },
  { x: -0.34, y: 3.22 },
  { x: -0.22, y: 3.04 },
];

const COAT_POLYGON: Point2D[] = [
  { x: -0.34, y: 2.30 },
  { x: 0.34, y: 2.30 },
  { x: 0.48, y: 1.92 },
  { x: 0.52, y: 1.46 },
  { x: 0.44, y: 1.16 },
  { x: -0.44, y: 1.16 },
  { x: -0.52, y: 1.46 },
  { x: -0.48, y: 1.92 },
];

export function createSantaLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(122425);
  const pts: RawSantaPt[] = [];

  const pushPolyOutline = (
    poly: Point2D[],
    color: THREE.Color,
    charPool: number[],
    step = 0.055,
    size = 0.138,
  ) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.round(len / step));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        pts.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: 0.02,
          color,
          charIdx: charPool[pts.length % charPool.length],
          size,
          wave: 0,
        });
      }
    }
  };

  const pushFilledEllipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    step: number,
    color: THREE.Color,
    charPool: number[],
    size: number,
    zOff = 0.03,
    wave = 0,
  ) => {
    for (let gx = cx - rx; gx <= cx + rx; gx += step) {
      for (let gy = cy - ry; gy <= cy + ry; gy += step) {
        const nx = (gx - cx) / rx;
        const ny = (gy - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          pts.push({
            x: gx + (rng() - 0.5) * 0.012,
            y: gy + (rng() - 0.5) * 0.012,
            z: zOff + (rng() - 0.5) * 0.02,
            color,
            charIdx: charPool[pts.length % charPool.length],
            size,
            wave,
          });
        }
      }
    }
  };

  const step = isMobile ? 0.072 : 0.056;

  // 1. Gift sack slung behind Santa's left shoulder (x = -0.66, y = 1.72..2.28)
  pushFilledEllipse(-0.62, 1.94, 0.24, 0.30, step * 1.1, SACK_GOLD, [CHAR_INDEX.HASH, CHAR_INDEX.PERCENT, CHAR_INDEX.O_LOWER], 0.13, -0.04);
  // Peeking gifts out of top of sack
  pts.push(
    { x: -0.68, y: 2.28, z: -0.02, color: SACK_GIFT_CYAN, charIdx: CHAR_INDEX.STAR, size: 0.15, wave: 0 },
    { x: -0.56, y: 2.26, z: -0.02, color: BRIGHT_RED, charIdx: CHAR_INDEX.HASH, size: 0.14, wave: 0 },
  );

  // 2. Red coat body (outline + structured grid fill)
  pushPolyOutline(COAT_POLYGON, BRIGHT_RED, [CHAR_INDEX.HASH, CHAR_INDEX.X_UPPER, CHAR_INDEX.STAR], step, 0.14);
  const gridStep = isMobile ? 0.105 : 0.085;
  for (let gx = -0.52; gx <= 0.52; gx += gridStep) {
    for (let gy = 1.18; gy <= 2.30; gy += gridStep) {
      if (!pointInPolygon(gx, gy, COAT_POLYGON)) continue;
      const isBelt = Math.abs(gy - 1.56) < 0.07;
      const isTrim = gy < 1.25;
      const isCenterPlacket = !isBelt && Math.abs(gx) < 0.065;

      let col = RED_SUIT;
      let charIdx: number = CHAR_INDEX.HASH;
      let sz = 0.125;

      if (isTrim || isCenterPlacket) {
        col = SNOW_WHITE;
        charIdx = CHAR_INDEX.STAR;
        sz = 0.135;
      } else if (isBelt) {
        if (Math.abs(gx) < 0.13) {
          col = GOLD_BUCKLE;
          charIdx = CHAR_INDEX.ZERO;
          sz = 0.15;
        } else {
          col = BELT_SLATE;
          charIdx = CHAR_INDEX.EQUALS;
          sz = 0.135;
        }
      }

      pts.push({
        x: gx + (rng() - 0.5) * 0.01,
        y: gy + (rng() - 0.5) * 0.01,
        z: 0.02,
        color: col,
        charIdx,
        size: sz,
        wave: 0,
      });
    }
  }

  // 3. Sturdy boots (y = 0.56..1.16)
  for (const side of [-1, 1]) {
    const bx = side * 0.22;
    // White boot fur cuff
    pushFilledEllipse(bx, 1.10, 0.13, 0.06, step, SNOW_WHITE, [CHAR_INDEX.STAR, CHAR_INDEX.O_LOWER], 0.13, 0.03);
    // Boot leg & toe
    for (let by = 0.62; by <= 1.02; by += step * 1.1) {
      pts.push(
        { x: bx - 0.07, y: by, z: 0.02, color: BELT_SLATE, charIdx: CHAR_INDEX.HASH, size: 0.13, wave: 0 },
        { x: bx + 0.07, y: by, z: 0.02, color: BELT_SLATE, charIdx: CHAR_INDEX.HASH, size: 0.13, wave: 0 },
      );
    }
    // Boot sole toe extending outward slightly
    pts.push(
      { x: bx + side * 0.14, y: 0.62, z: 0.03, color: BELT_SLATE, charIdx: CHAR_INDEX.EQUALS, size: 0.135, wave: 0 },
      { x: bx, y: 0.62, z: 0.03, color: BELT_SLATE, charIdx: CHAR_INDEX.EQUALS, size: 0.135, wave: 0 },
    );
  }

  // 4. Left arm holding sack strap + Right waving arm
  for (let t = 0; t <= 1; t += 0.18) {
    // Left arm reaching back toward sack
    pts.push({
      x: -0.34 - t * 0.26,
      y: 2.20 - t * 0.12,
      z: 0.04,
      color: BRIGHT_RED,
      charIdx: CHAR_INDEX.HASH,
      size: 0.135,
      wave: 0,
    });
  }
  pts.push({ x: -0.62, y: 2.08, z: 0.06, color: SNOW_WHITE, charIdx: CHAR_INDEX.O_LOWER, size: 0.15, wave: 0 });

  // Cheerful waving right arm & white mitten (wave = 1)
  for (let t = 0; t <= 1; t += 0.14) {
    pts.push({
      x: 0.36 + t * 0.42,
      y: 2.24 + t * 0.34,
      z: 0.04,
      color: t > 0.82 ? SNOW_WHITE : BRIGHT_RED,
      charIdx: t > 0.82 ? CHAR_INDEX.STAR : CHAR_INDEX.HASH,
      size: t > 0.82 ? 0.155 : 0.135,
      wave: 1,
    });
  }
  pushFilledEllipse(0.82, 2.62, 0.09, 0.09, step * 1.1, SNOW_WHITE, [CHAR_INDEX.STAR, CHAR_INDEX.O_LOWER], 0.145, 0.05, 1);

  // 5. Face, rosy cheeks, twinkling eyes & fluffy white beard
  pushFilledEllipse(0, 2.64, 0.21, 0.18, step * 1.05, WARM_SKIN, [CHAR_INDEX.O_LOWER, CHAR_INDEX.DOT], 0.125, 0.03);
  // Fluffy white beard cascading over upper chest
  pushFilledEllipse(0, 2.38, 0.25, 0.20, step * 0.95, SNOW_WHITE, [CHAR_INDEX.STAR, CHAR_INDEX.O_LOWER, CHAR_INDEX.PLUS], 0.135, 0.05);
  // Mustache + nose + eyes
  pts.push(
    { x: -0.09, y: 2.54, z: 0.07, color: SNOW_WHITE, charIdx: CHAR_INDEX.TILDE, size: 0.14, wave: 0 },
    { x: 0.09, y: 2.54, z: 0.07, color: SNOW_WHITE, charIdx: CHAR_INDEX.TILDE, size: 0.14, wave: 0 },
    { x: 0, y: 2.60, z: 0.08, color: ROSY_CHEEK, charIdx: CHAR_INDEX.O_LOWER, size: 0.14, wave: 0 },
    { x: -0.08, y: 2.68, z: 0.08, color: SNOW_WHITE, charIdx: CHAR_INDEX.STAR, size: 0.13, wave: 0 },
    { x: 0.08, y: 2.68, z: 0.08, color: SNOW_WHITE, charIdx: CHAR_INDEX.STAR, size: 0.13, wave: 0 },
  );

  // 6. Red Santa hat + white fur brim + pom-pom tip
  pushPolyOutline(HAT_POLYGON, BRIGHT_RED, [CHAR_INDEX.CARET, CHAR_INDEX.HASH, CHAR_INDEX.STAR], step, 0.138);
  for (let gx = -0.34; gx <= 0.28; gx += step * 1.15) {
    for (let gy = 2.86; gy <= 3.30; gy += step * 1.15) {
      if (pointInPolygon(gx, gy, HAT_POLYGON)) {
        pts.push({
          x: gx,
          y: gy,
          z: 0.03,
          color: RED_SUIT,
          charIdx: CHAR_INDEX.HASH,
          size: 0.125,
          wave: 0,
        });
      }
    }
  }
  // White hat trim band
  pushFilledEllipse(0, 2.84, 0.28, 0.06, step, SNOW_WHITE, [CHAR_INDEX.STAR, CHAR_INDEX.O_LOWER], 0.14, 0.05);
  // Hat pom-pom
  pushFilledEllipse(-0.34, 3.22, 0.09, 0.09, step, SNOW_WHITE, [CHAR_INDEX.STAR, CHAR_INDEX.O_LOWER], 0.15, 0.05);

  const total = pts.length;
  const positions = new Float32Array(total * 3);
  const swirlOffsets = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const waves = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const p = pts[i];
    const i3 = i * 3;
    positions[i3] = p.x;
    positions[i3 + 1] = p.y;
    positions[i3 + 2] = p.z;

    const st = rng() * Math.PI * 2;
    const sr = 0.6 + rng() * 1.35;
    swirlOffsets[i3] = Math.cos(st) * sr;
    swirlOffsets[i3 + 1] = (rng() - 0.35) * 1.5;
    swirlOffsets[i3 + 2] = Math.sin(st) * sr;

    colors[i3] = p.color.r;
    colors[i3 + 1] = p.color.g;
    colors[i3 + 2] = p.color.b;

    charIndices[i] = p.charIdx;
    sizes[i] = p.size;
    phases[i] = rng() * Math.PI * 2;
    waves[i] = p.wave;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSwirlOffset', new THREE.BufferAttribute(swirlOffsets, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aWave', new THREE.BufferAttribute(waves, 1));

  const material = createSantaMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiSanta';
  points.renderOrder = 10;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
