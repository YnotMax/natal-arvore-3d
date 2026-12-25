import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createMotifMaterial } from '../shaders';
import { createRng, type PointsLayerResult } from '../utils';

interface RawGlyph {
  x: number;
  y: number;
  z: number;
  charIdx: number;
  size: number;
  intensity: number;
}

export function createSnowflakeLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): PointsLayerResult {
  const rng = createRng(601225);
  const samples: RawGlyph[] = [];
  const centerY = 2.15;
  const outerR = 1.28;
  const step = isMobile ? 0.068 : 0.052;

  const pushLine = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    charIdx: number,
    size: number,
    intensity: number,
  ) => {
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      samples.push({
        x: ax + (bx - ax) * t,
        y: centerY + ay + (by - ay) * t,
        z: (rng() - 0.5) * 0.04,
        charIdx,
        size: size + rng() * 0.02,
        intensity,
      });
    }
  };

  // 6-fold symmetric crystal snowflake arms + chevrons + inner hexagonal filigree
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Main crystal spoke
    pushLine(0, 0, ca * outerR, sa * outerR, CHAR_INDEX.STAR, 0.145, 1.08);

    // 3 pairs of angled herringbone side branches along each spoke
    const branchSpecs = [
      { r: 0.44, len: 0.25 },
      { r: 0.74, len: 0.34 },
      { r: 1.02, len: 0.22 },
    ];
    for (const b of branchSpecs) {
      const bx = ca * b.r;
      const by = sa * b.r;
      for (const side of [-1, 1]) {
        const ba = a + side * 0.94; // ~54 deg crystal angle
        pushLine(
          bx,
          by,
          bx + Math.cos(ba) * b.len,
          by + Math.sin(ba) * b.len,
          CHAR_INDEX.PLUS,
          0.13,
          1.0,
        );
      }
    }

    // Inner hexagon & mid diamond filigree links to next arm
    const nextA = ((arm + 1) / 6) * Math.PI * 2 + Math.PI / 6;
    const cna = Math.cos(nextA);
    const sna = Math.sin(nextA);

    pushLine(
      ca * 0.32,
      sa * 0.32,
      cna * 0.32,
      sna * 0.32,
      CHAR_INDEX.HASH,
      0.125,
      0.95,
    );

    const midA = (a + nextA) * 0.5;
    pushLine(
      ca * 0.62,
      sa * 0.62,
      Math.cos(midA) * 0.78,
      Math.sin(midA) * 0.78,
      CHAR_INDEX.O_LOWER,
      0.12,
      0.92,
    );
    pushLine(
      Math.cos(midA) * 0.78,
      Math.sin(midA) * 0.78,
      cna * 0.62,
      sna * 0.62,
      CHAR_INDEX.O_LOWER,
      0.12,
      0.92,
    );

    // Bright tip star
    samples.push({
      x: ca * (outerR + 0.05),
      y: centerY + sa * (outerR + 0.05),
      z: 0,
      charIdx: CHAR_INDEX.STAR,
      size: 0.19,
      intensity: 1.24,
    });
  }

  // Bright crystalline center hub
  samples.push({
    x: 0,
    y: centerY,
    z: 0,
    charIdx: CHAR_INDEX.STAR,
    size: 0.21,
    intensity: 1.28,
  });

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
    spinSpeed: 0.24,
    tintColor: new THREE.Color(0.90, 0.97, 1.12),
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiSnowflake';
  points.renderOrder = 10;
  points.frustumCulled = false;
  points.visible = false;

  return { points, material, geometry };
}
