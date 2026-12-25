import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createFairyMaterial } from '../shaders';
import { createRng, type PointsLayerResult } from '../utils';

interface RawFairyPt {
  x: number;
  y: number;
  z: number;
  lag: number;
  wingSide: number;
  rainbow: THREE.Color;
  classic: THREE.Color;
  charIdx: number;
  size: number;
}

const TRAIL_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.DOT,
  CHAR_INDEX.TILDE,
  CHAR_INDEX.O_LOWER,
];

export function createFairyLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(772026);
  const pts: RawFairyPt[] = [];

  const coreWhite = new THREE.Color(1.48, 1.52, 1.62);
  const wingRainbow = new THREE.Color(0.65, 1.38, 1.58);
  const wingClassic = new THREE.Color(1.42, 1.32, 0.92);
  const dressRainbow = new THREE.Color(1.45, 0.65, 1.52);
  const dressClassic = new THREE.Color(1.52, 1.24, 0.48);

  // 1. Luminous fairy core & head
  pts.push({
    x: 0,
    y: 0.04,
    z: 0,
    lag: 0,
    wingSide: 0,
    rainbow: coreWhite,
    classic: coreWhite,
    charIdx: CHAR_INDEX.STAR,
    size: 0.28,
  });
  pts.push({
    x: 0,
    y: 0.22,
    z: 0,
    lag: 0,
    wingSide: 0,
    rainbow: coreWhite,
    classic: coreWhite,
    charIdx: CHAR_INDEX.O_LOWER,
    size: 0.16,
  });

  // Petite torso & flowing pixie skirt
  const bodySpecs = [
    { x: 0, y: 0.12, s: 0.14 },
    { x: 0, y: 0.03, s: 0.14 },
    { x: -0.04, y: -0.07, s: 0.13 },
    { x: 0.04, y: -0.07, s: 0.13 },
    { x: -0.08, y: -0.17, s: 0.12 },
    { x: 0, y: -0.16, s: 0.13 },
    { x: 0.08, y: -0.17, s: 0.12 },
    { x: -0.11, y: -0.26, s: 0.11 },
    { x: 0.0, y: -0.27, s: 0.11 },
    { x: 0.11, y: -0.26, s: 0.11 },
  ];
  for (let i = 0; i < bodySpecs.length; i++) {
    const b = bodySpecs[i];
    pts.push({
      x: b.x,
      y: b.y,
      z: (rng() - 0.5) * 0.02,
      lag: 0,
      wingSide: 0,
      rainbow: i < 2 ? coreWhite : dressRainbow,
      classic: i < 2 ? coreWhite : dressClassic,
      charIdx: i < 2 ? CHAR_INDEX.HASH : CHAR_INDEX.STAR,
      size: b.s,
    });
  }

  // Delicate butterfly / pixie wings (upper & lower lobes on left & right)
  for (const side of [-1, 1]) {
    // Upper sweeping wing arc
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const angle = (0.15 + t * 2.2) * Math.PI * 0.45;
      const rx = 0.30 * Math.sin(angle);
      const ry = 0.10 + 0.24 * Math.cos(angle * 0.9 - 0.4);
      pts.push({
        x: side * (0.04 + rx),
        y: ry,
        z: -0.02,
        lag: 0,
        wingSide: side,
        rainbow: wingRainbow,
        classic: wingClassic,
        charIdx: i % 3 === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.PLUS,
        size: 0.125 + (1 - Math.abs(t - 0.5)) * 0.03,
      });
    }
    // Lower delicate wing lobe
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const rx = 0.18 * Math.sin(t * Math.PI);
      const ry = -0.02 - t * 0.18;
      pts.push({
        x: side * (0.03 + rx),
        y: ry,
        z: -0.02,
        lag: 0,
        wingSide: side,
        rainbow: dressRainbow,
        classic: wingClassic,
        charIdx: i % 2 === 0 ? CHAR_INDEX.DOT : CHAR_INDEX.STAR,
        size: 0.115,
      });
    }
  }

  // 2. Long helical sparkling pixie-dust ribbon trace behind the fairy
  const trailCount = isMobile ? 190 : 300;
  const maxLag = 3.35;
  const rainbowStops = [
    new THREE.Color(1.48, 1.45, 1.55), // pearl-white core dust
    new THREE.Color(0.28, 1.38, 1.55), // electric cyan
    new THREE.Color(1.48, 0.38, 1.35), // neon magenta
    new THREE.Color(1.45, 1.25, 0.38), // warm gold
    new THREE.Color(0.65, 0.48, 1.45), // violet
  ];
  const classicStops = [
    new THREE.Color(1.52, 1.46, 1.18), // champagne sparkle
    new THREE.Color(1.52, 1.22, 0.38), // bright gold
    new THREE.Color(1.38, 0.96, 0.28), // amber gold
    new THREE.Color(1.18, 1.32, 1.42), // ice dust
  ];

  for (let i = 0; i < trailCount; i++) {
    const frac = (i + 0.5) / trailCount;
    const lag = 0.02 + frac * (maxLag - 0.02) + (rng() - 0.5) * 0.015;

    // Random unit offset scaled by spread in shader
    const theta = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.7) * 0.16;
    const ox = Math.cos(theta) * rad;
    const oy = (rng() - 0.5) * 0.18;
    const oz = Math.sin(theta) * rad;

    const rIdx = Math.min(rainbowStops.length - 1, Math.floor(frac * rainbowStops.length));
    const cIdx = Math.min(classicStops.length - 1, Math.floor(frac * classicStops.length));

    pts.push({
      x: ox,
      y: oy,
      z: oz,
      lag: Math.max(0.015, lag),
      wingSide: 0,
      rainbow: rainbowStops[rIdx],
      classic: classicStops[cIdx],
      charIdx: TRAIL_CHARS[i % TRAIL_CHARS.length],
      size: 0.19 - frac * 0.07 + rng() * 0.04,
    });
  }

  const total = pts.length;
  const positions = new Float32Array(total * 3);
  const trailLags = new Float32Array(total);
  const wingSides = new Float32Array(total);
  const rainbowColors = new Float32Array(total * 3);
  const classicColors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const p = pts[i];
    const i3 = i * 3;
    positions[i3] = p.x;
    positions[i3 + 1] = p.y;
    positions[i3 + 2] = p.z;

    trailLags[i] = p.lag;
    wingSides[i] = p.wingSide;

    rainbowColors[i3] = p.rainbow.r;
    rainbowColors[i3 + 1] = p.rainbow.g;
    rainbowColors[i3 + 2] = p.rainbow.b;

    classicColors[i3] = p.classic.r;
    classicColors[i3 + 1] = p.classic.g;
    classicColors[i3 + 2] = p.classic.b;

    charIndices[i] = p.charIdx;
    sizes[i] = p.size;
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aTrailLag', new THREE.BufferAttribute(trailLags, 1));
  geometry.setAttribute('aWingSide', new THREE.BufferAttribute(wingSides, 1));
  geometry.setAttribute('aRainbowColor', new THREE.BufferAttribute(rainbowColors, 3));
  geometry.setAttribute('aClassicColor', new THREE.BufferAttribute(classicColors, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = createFairyMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiFairy';
  points.renderOrder = 12;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
