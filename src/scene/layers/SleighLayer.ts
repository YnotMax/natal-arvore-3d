import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createSleighMaterial } from '../shaders';
import { createRng, type PointsLayerResult } from '../utils';

interface RawSleighPt {
  s: number; // arc position along flight path (+ is forward)
  y: number;
  rOff: number; // radial offset from orbit circle
  charIdx: number;
  size: number;
  color: THREE.Color;
}

export function createSleighLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(251200);
  const pts: RawSleighPt[] = [];

  const white = new THREE.Color(1.08, 1.12, 1.22);
  const gold = new THREE.Color(1.25, 1.04, 0.42);
  const crimson = new THREE.Color(1.22, 0.28, 0.36);
  const trailGold = new THREE.Color(1.15, 0.92, 0.48);
  const baseY = 4.35;

  const pushArcLine = (
    s0: number,
    y0: number,
    s1: number,
    y1: number,
    rOff: number,
    charIdx: number,
    size: number,
    color: THREE.Color,
    step = 0.055,
  ) => {
    const len = Math.hypot(s1 - s0, y1 - y0);
    const steps = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        s: s0 + (s1 - s0) * t,
        y: baseY + y0 + (y1 - y0) * t,
        rOff,
        charIdx,
        size,
        color,
      });
    }
  };

  // 1. Sleigh runners & curved front curl (s = -0.68..0.38)
  for (const rOff of [-0.08, 0.08]) {
    pushArcLine(-0.68, -0.22, 0.24, -0.22, rOff, CHAR_INDEX.EQUALS, 0.13, gold);
    pushArcLine(0.24, -0.22, 0.38, -0.06, rOff, CHAR_INDEX.CARET, 0.13, gold);
    pushArcLine(-0.46, -0.22, -0.42, -0.06, rOff, CHAR_INDEX.HASH, 0.12, gold);
    pushArcLine(0.08, -0.22, 0.10, -0.06, rOff, CHAR_INDEX.HASH, 0.12, gold);

    // Sleigh body shell
    pushArcLine(-0.64, -0.06, 0.24, -0.06, rOff, CHAR_INDEX.HASH, 0.14, crimson);
    pushArcLine(-0.64, -0.06, -0.72, 0.24, rOff, CHAR_INDEX.X_UPPER, 0.14, crimson);
    pushArcLine(-0.72, 0.24, -0.40, 0.14, rOff, CHAR_INDEX.STAR, 0.13, gold);
    pushArcLine(-0.40, 0.14, 0.20, 0.08, rOff, CHAR_INDEX.HASH, 0.135, crimson);
    pushArcLine(0.20, 0.08, 0.26, -0.06, rOff, CHAR_INDEX.STAR, 0.135, gold);
  }

  // Santa & gift sack silhouette seated in the sleigh
  for (let i = 0; i < (isMobile ? 22 : 32); i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 0.13;
    pts.push({
      s: -0.18 + Math.cos(a) * rad,
      y: baseY + 0.18 + Math.sin(a) * rad,
      rOff: (rng() - 0.5) * 0.08,
      charIdx: i % 3 === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.O_LOWER,
      size: 0.145,
      color: i % 4 === 0 ? white : crimson,
    });
  }
  // Santa head & hat tip
  pts.push({
    s: -0.16,
    y: baseY + 0.36,
    rOff: 0,
    charIdx: CHAR_INDEX.O_LOWER,
    size: 0.16,
    color: white,
  });
  pts.push({
    s: -0.22,
    y: baseY + 0.48,
    rOff: 0,
    charIdx: CHAR_INDEX.STAR,
    size: 0.15,
    color: crimson,
  });

  // 2. Two miniature flying reindeer pulling in tandem (s = 1.05 and s = 1.85)
  const deerConfigs = [
    { sCenter: 1.05, yOff: 0.08, rOff: -0.14 },
    { sCenter: 1.85, yOff: 0.20, rOff: 0.14 },
  ];

  for (const d of deerConfigs) {
    // Reins connecting sleigh to deer
    pushArcLine(0.24, 0.02, d.sCenter, d.yOff + 0.06, d.rOff * 0.5, CHAR_INDEX.DOT, 0.10, gold, 0.12);

    // Mini leaping stag body, neck, head, antlers, and stretched legs
    pushArcLine(d.sCenter - 0.22, d.yOff, d.sCenter + 0.18, d.yOff + 0.03, d.rOff, CHAR_INDEX.HASH, 0.135, white);
    pushArcLine(d.sCenter + 0.15, d.yOff + 0.03, d.sCenter + 0.26, d.yOff + 0.24, d.rOff, CHAR_INDEX.X_UPPER, 0.13, white);
    pushArcLine(d.sCenter + 0.26, d.yOff + 0.24, d.sCenter + 0.38, d.yOff + 0.23, d.rOff, CHAR_INDEX.STAR, 0.13, white);
    // Antlers
    pushArcLine(d.sCenter + 0.24, d.yOff + 0.26, d.sCenter + 0.18, d.yOff + 0.44, d.rOff - 0.04, CHAR_INDEX.PLUS, 0.12, white);
    pushArcLine(d.sCenter + 0.24, d.yOff + 0.26, d.sCenter + 0.28, d.yOff + 0.44, d.rOff + 0.04, CHAR_INDEX.PLUS, 0.12, white);
    // Extended front & back legs
    pushArcLine(d.sCenter + 0.16, d.yOff, d.sCenter + 0.34, d.yOff - 0.18, d.rOff, CHAR_INDEX.X_LOWER, 0.12, white);
    pushArcLine(d.sCenter - 0.20, d.yOff, d.sCenter - 0.36, d.yOff - 0.18, d.rOff, CHAR_INDEX.X_LOWER, 0.12, white);
    // Bright Rudolph nose on lead deer
    if (d.sCenter > 1.5) {
      pts.push({
        s: d.sCenter + 0.40,
        y: baseY + d.yOff + 0.23,
        rOff: d.rOff,
        charIdx: CHAR_INDEX.STAR,
        size: 0.16,
        color: crimson,
      });
    }
  }

  // 3. Shimmering golden stardust wake trailing behind the sleigh
  const trailCount = isMobile ? 55 : 90;
  for (let i = 0; i < trailCount; i++) {
    const frac = i / trailCount;
    pts.push({
      s: -0.72 - frac * 1.95,
      y: baseY - 0.08 + (rng() - 0.5) * (0.28 + frac * 0.45),
      rOff: (rng() - 0.5) * (0.18 + frac * 0.38),
      charIdx: i % 2 === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.DOT,
      size: (0.15 - frac * 0.07) + rng() * 0.03,
      color: i % 3 === 0 ? white : trailGold,
    });
  }

  const total = pts.length;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const p = pts[i];
    const i3 = i * 3;
    positions[i3] = p.s;
    positions[i3 + 1] = p.y;
    positions[i3 + 2] = p.rOff;

    colors[i3] = p.color.r;
    colors[i3 + 1] = p.color.g;
    colors[i3 + 2] = p.color.b;

    charIndices[i] = p.charIdx;
    sizes[i] = p.size;
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = createSleighMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiSantaSleigh';
  points.renderOrder = 10;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
