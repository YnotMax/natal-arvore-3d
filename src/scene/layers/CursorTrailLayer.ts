import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createCursorTrailMaterial } from '../shaders';

const POOL_SIZE = 96;

const LEAD_CHARS = [CHAR_INDEX.STAR, CHAR_INDEX.PLUS, CHAR_INDEX.X_UPPER];
const TAIL_CHARS = [CHAR_INDEX.DOT, CHAR_INDEX.TILDE, CHAR_INDEX.O_LOWER, CHAR_INDEX.COLON];

const RAINBOW_TRAIL = [
  [0.35, 1.35, 1.55], // cyan
  [1.48, 0.45, 1.38], // magenta
  [1.45, 1.25, 0.42], // gold
  [0.42, 1.48, 0.92], // mint
];

const CLASSIC_TRAIL = [
  [1.48, 1.22, 0.42], // warm gold
  [1.35, 1.38, 1.45], // ice white
  [0.36, 1.32, 0.68], // emerald
  [1.45, 1.32, 0.92], // champagne
];

export interface CursorTrailLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
  spawn: (
    ndcX: number,
    ndcY: number,
    vx: number,
    vy: number,
    isClassic: boolean,
    elapsed: number,
  ) => void;
}

export function createCursorTrailLayer(atlas: THREE.Texture): CursorTrailLayerResult {
  const positions = new Float32Array(POOL_SIZE * 3);
  const vels = new Float32Array(POOL_SIZE * 2);
  const borns = new Float32Array(POOL_SIZE).fill(-99);
  const colors = new Float32Array(POOL_SIZE * 3);
  const charIndices = new Float32Array(POOL_SIZE);
  const sizes = new Float32Array(POOL_SIZE);
  const phases = new Float32Array(POOL_SIZE);

  const posAttr = new THREE.BufferAttribute(positions, 3);
  const velAttr = new THREE.BufferAttribute(vels, 2);
  const bornAttr = new THREE.BufferAttribute(borns, 1);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  const charAttr = new THREE.BufferAttribute(charIndices, 1);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const phaseAttr = new THREE.BufferAttribute(phases, 1);

  posAttr.setUsage(THREE.DynamicDrawUsage);
  velAttr.setUsage(THREE.DynamicDrawUsage);
  bornAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  charAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  phaseAttr.setUsage(THREE.DynamicDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aVel', velAttr);
  geometry.setAttribute('aBorn', bornAttr);
  geometry.setAttribute('aColor', colAttr);
  geometry.setAttribute('aCharIndex', charAttr);
  geometry.setAttribute('aSize', sizeAttr);
  geometry.setAttribute('aPhase', phaseAttr);

  const material = createCursorTrailMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiCursorTrail';
  points.renderOrder = 20;
  points.frustumCulled = false;

  let head = 0;
  let colorIdx = 0;

  const writeParticle = (
    px: number,
    py: number,
    vx: number,
    vy: number,
    col: number[],
    charIdx: number,
    size: number,
    elapsed: number,
  ) => {
    const i = head;
    const i2 = i * 2;
    const i3 = i * 3;

    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = 0;

    vels[i2] = vx;
    vels[i2 + 1] = vy;

    borns[i] = elapsed;

    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];

    charIndices[i] = charIdx;
    sizes[i] = size;
    phases[i] = (i * 1.73) % (Math.PI * 2);

    head = (head + 1) % POOL_SIZE;
  };

  const spawn = (
    ndcX: number,
    ndcY: number,
    vx: number,
    vy: number,
    isClassic: boolean,
    elapsed: number,
  ) => {
    const palette = isClassic ? CLASSIC_TRAIL : RAINBOW_TRAIL;
    const leadCol = palette[colorIdx % palette.length];
    const tailCol = palette[(colorIdx + 1) % palette.length];

    // 1. Bright comet star at cursor tip
    writeParticle(
      ndcX,
      ndcY,
      -vx * 0.25 + (Math.random() - 0.5) * 0.04,
      -vy * 0.25 + (Math.random() - 0.5) * 0.04,
      leadCol,
      LEAD_CHARS[colorIdx % LEAD_CHARS.length],
      16 + Math.random() * 5,
      elapsed,
    );

    // 2. Trailing ASCII stardust offset slightly behind pointer motion
    writeParticle(
      ndcX - vx * 0.02 + (Math.random() - 0.5) * 0.015,
      ndcY - vy * 0.02 + (Math.random() - 0.5) * 0.015,
      -vx * 0.45 + (Math.random() - 0.5) * 0.07,
      -vy * 0.45 + (Math.random() - 0.5) * 0.07,
      tailCol,
      TAIL_CHARS[colorIdx % TAIL_CHARS.length],
      10 + Math.random() * 5,
      elapsed,
    );

    colorIdx++;

    posAttr.needsUpdate = true;
    velAttr.needsUpdate = true;
    bornAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    charAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    phaseAttr.needsUpdate = true;
  };

  return { points, material, geometry, spawn };
}
