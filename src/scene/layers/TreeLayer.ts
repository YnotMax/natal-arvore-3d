import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createAsciiMorphMaterial } from '../shaders';
import { computeScatterPosition, createRng } from '../utils';

const FOLIAGE_CHARS = [
  CHAR_INDEX.PERCENT,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.HASH,
  CHAR_INDEX.STAR,
  CHAR_INDEX.O_LOWER,
  CHAR_INDEX.DOT,
  CHAR_INDEX.ZERO,
  CHAR_INDEX.CARET,
];

const ORNAMENT_CHARS = [
  CHAR_INDEX.ZERO,
  CHAR_INDEX.O_LOWER,
  CHAR_INDEX.AT,
  CHAR_INDEX.STAR,
  CHAR_INDEX.AMP,
];

const TRUNK_CHARS = [
  CHAR_INDEX.HASH,
  CHAR_INDEX.EQUALS,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.COLON,
];

export interface TreeLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

function setRainbowHue(
  out: THREE.Color,
  yNorm: number,
  theta: number,
  saturation = 0.94,
  lightness = 0.52,
): void {
  const hue = (theta / (Math.PI * 2) + yNorm * 0.72 + 10.0) % 1.0;
  out.setHSL(hue, saturation, lightness);
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function createTreeLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): TreeLayerResult {
  const rng = createRng(20261225);

  const foliageCount = isMobile ? 3400 : 5200;
  const trunkCount = isMobile ? 240 : 380;
  const garlandCount = isMobile ? 360 : 560;
  const ornamentCount = isMobile ? 240 : 380;
  const total = foliageCount + trunkCount + garlandCount + ornamentCount;

  const positions = new Float32Array(total * 3);
  const scatterPositions = new Float32Array(total * 3);
  const rainbowColors = new Float32Array(total * 3);
  const classicColors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const kinds = new Float32Array(total);

  const tmpScatter: [number, number, number] = [0, 0, 0];
  const rCol = new THREE.Color();
  const cCol = new THREE.Color();

  const classicGreens = [
    new THREE.Color('#077a35'),
    new THREE.Color('#0ea84c'),
    new THREE.Color('#1ed468'),
    new THREE.Color('#055926'),
  ];
  const classicOrnaments = [
    new THREE.Color('#ff1e35').multiplyScalar(1.30),
    new THREE.Color('#ffd038').multiplyScalar(1.26),
    new THREE.Color('#fff0bf').multiplyScalar(1.22),
    new THREE.Color('#ff3652').multiplyScalar(1.22),
  ];

  let idx = 0;

  // 1. Tightly packed 10-tier evergreen boughs using low-discrepancy golden-angle layering
  const tierCount = 10;
  const treeBaseY = 0.40;
  const treeTopY = 5.48;
  const treeHeight = treeTopY - treeBaseY;
  const maxBaseRadius = 2.18;

  // Outer shell (~78%) + inner volume fill (~22%)
  const shellCount = Math.floor(foliageCount * 0.78);

  for (let i = 0; i < foliageCount; i++) {
    const isShell = i < shellCount;
    const localIdx = isShell ? i : i - shellCount;
    const localTotal = isShell ? shellCount : foliageCount - shellCount;

    // Low-discrepancy stratified height fraction with slight bottom bias to keep wider base dense
    const rawU = (localIdx + 0.35 + rng() * 0.3) / localTotal;
    const u = Math.pow(rawU, 0.70);
    const tierFloat = u * tierCount;
    const tierIdx = Math.min(tierCount - 1, Math.floor(tierFloat));
    const withinTier = tierFloat - tierIdx;

    const yNorm = Math.min(1, (tierIdx + withinTier * 0.9) / tierCount);
    const tierYBase = treeBaseY + (tierIdx / tierCount) * treeHeight;
    const tierHeight = treeHeight / tierCount;

    // Golden-angle theta distribution eliminates vertical striping and bald patches
    const theta = (localIdx * GOLDEN_ANGLE + (rng() - 0.5) * 0.24) % (Math.PI * 2);
    const lobes = 6 + (tierIdx % 3);
    const boughWave = 0.90 + 0.12 * Math.sin(theta * lobes + tierIdx * 1.15);

    const tierEnvelope = Math.pow(1.0 - (tierIdx / tierCount) * 0.93, 0.90);
    const localCone = 1.0 - withinTier * 0.68;
    const radialShell = isShell
      ? 0.76 + rng() * 0.26
      : 0.28 + rng() * 0.50;
    const r = maxBaseRadius * tierEnvelope * localCone * radialShell * boughWave;

    const droop = -0.15 * radialShell * (1.0 - yNorm * 0.45);
    const y = tierYBase + withinTier * tierHeight * 1.08 + droop + (rng() - 0.5) * 0.055;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    const i3 = idx * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    computeScatterPosition(rng, tmpScatter, 6.2, 17.5, 2.5);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    setRainbowHue(rCol, yNorm, theta, 0.96, 0.51);
    const rBoost = 0.72 + rng() * 0.22;
    rainbowColors[i3] = rCol.r * rBoost;
    rainbowColors[i3 + 1] = rCol.g * rBoost;
    rainbowColors[i3 + 2] = rCol.b * rBoost;

    const greenBase = classicGreens[Math.floor(rng() * classicGreens.length)];
    const tipHighlight = 0.72 + radialShell * 0.22;
    classicColors[i3] = greenBase.r * tipHighlight;
    classicColors[i3 + 1] = greenBase.g * tipHighlight;
    classicColors[i3 + 2] = greenBase.b * tipHighlight;

    charIndices[idx] = FOLIAGE_CHARS[Math.floor(rng() * FOLIAGE_CHARS.length)];
    sizes[idx] = 0.175 + rng() * 0.068 + (1.0 - yNorm) * 0.015;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = 0.0;
    idx++;
  }

  // 2. Structured cylindrical trunk
  for (let i = 0; i < trunkCount; i++) {
    const t = (i + 0.5) / trunkCount;
    const theta = (i * GOLDEN_ANGLE + (rng() - 0.5) * 0.25) % (Math.PI * 2);
    const r = 0.08 + Math.pow(rng(), 0.45) * 0.20;
    const y = -0.35 + t * 1.03 + (rng() - 0.5) * 0.03;
    const i3 = idx * 3;
    positions[i3] = Math.cos(theta) * r;
    positions[i3 + 1] = y;
    positions[i3 + 2] = Math.sin(theta) * r;

    computeScatterPosition(rng, tmpScatter, 5.5, 14.0, 1.4);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    rCol.set('#b86bff').lerp(new THREE.Color('#ffaa33'), rng() * 0.6);
    rainbowColors[i3] = rCol.r * 0.92;
    rainbowColors[i3 + 1] = rCol.g * 0.92;
    rainbowColors[i3 + 2] = rCol.b * 0.92;

    cCol.set('#96582a').lerp(new THREE.Color('#c27b3c'), rng() * 0.45);
    classicColors[i3] = cCol.r * 0.96;
    classicColors[i3 + 1] = cCol.g * 0.96;
    classicColors[i3 + 2] = cCol.b * 0.96;

    charIndices[idx] = TRUNK_CHARS[Math.floor(rng() * TRUNK_CHARS.length)];
    sizes[idx] = 0.165 + rng() * 0.065;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = 0.15;
    idx++;
  }

  // 3. Spiraling garland ribbons
  const spiralTurns = 5.5;
  for (let i = 0; i < garlandCount; i++) {
    const t = i / (garlandCount - 1);
    const y = treeBaseY + 0.14 + t * (treeHeight - 0.34);
    const theta = t * Math.PI * 2 * spiralTurns;
    const coneR = maxBaseRadius * Math.pow(1.0 - t * 0.93, 0.90) * 1.02;
    const jitterR = coneR + (rng() - 0.5) * 0.06;
    const i3 = idx * 3;
    positions[i3] = Math.cos(theta) * jitterR;
    positions[i3 + 1] = y + (rng() - 0.5) * 0.05;
    positions[i3 + 2] = Math.sin(theta) * jitterR;

    computeScatterPosition(rng, tmpScatter, 7.0, 18.0, 2.7);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    setRainbowHue(rCol, t, theta + Math.PI * 0.5, 1.0, 0.58);
    rainbowColors[i3] = rCol.r * 1.15;
    rainbowColors[i3 + 1] = rCol.g * 1.15;
    rainbowColors[i3 + 2] = rCol.b * 1.15;

    cCol.set(i % 4 === 0 ? '#ff2b3f' : '#ffd24a');
    classicColors[i3] = cCol.r * 1.18;
    classicColors[i3 + 1] = cCol.g * 1.18;
    classicColors[i3 + 2] = cCol.b * 1.18;

    charIndices[idx] = i % 2 === 0 ? CHAR_INDEX.STAR : CHAR_INDEX.DOT;
    sizes[idx] = 0.165 + rng() * 0.07;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = 0.85;
    idx++;
  }

  // 4. Glowing ornaments nestled on outer branch tips
  const rainbowPalette = [
    '#00f7ff',
    '#ff2ed8',
    '#ffe14d',
    '#2eff9b',
    '#a875ff',
  ];

  for (let i = 0; i < ornamentCount; i++) {
    const rawU = (i + 0.5) / ornamentCount;
    const yNorm = Math.pow(rawU, 0.72) * 0.94;
    const y = treeBaseY + 0.14 + yNorm * (treeHeight - 0.34);
    const theta = (i * GOLDEN_ANGLE * 2.0 + (rng() - 0.5) * 0.35) % (Math.PI * 2);
    const r = maxBaseRadius * Math.pow(1.0 - yNorm * 0.92, 0.90) * (0.90 + rng() * 0.16);

    const i3 = idx * 3;
    positions[i3] = Math.cos(theta) * r;
    positions[i3 + 1] = y;
    positions[i3 + 2] = Math.sin(theta) * r;

    computeScatterPosition(rng, tmpScatter, 6.8, 17.8, 2.6);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    rCol.set(rainbowPalette[Math.floor(rng() * rainbowPalette.length)]);
    rainbowColors[i3] = rCol.r * 1.24;
    rainbowColors[i3 + 1] = rCol.g * 1.24;
    rainbowColors[i3 + 2] = rCol.b * 1.24;

    const cOrn = classicOrnaments[Math.floor(rng() * classicOrnaments.length)];
    classicColors[i3] = cOrn.r;
    classicColors[i3 + 1] = cOrn.g;
    classicColors[i3 + 2] = cOrn.b;

    charIndices[idx] = ORNAMENT_CHARS[Math.floor(rng() * ORNAMENT_CHARS.length)];
    sizes[idx] = 0.21 + rng() * 0.085;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = 1.0;
    idx++;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPositions, 3));
  geometry.setAttribute('aRainbowColor', new THREE.BufferAttribute(rainbowColors, 3));
  geometry.setAttribute('aClassicColor', new THREE.BufferAttribute(classicColors, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

  const material = createAsciiMorphMaterial({
    atlas,
    dimCenterForReindeer: true,
    twinkleSpeed: 2.3,
    swirlStrength: 1.75,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiChristmasTree';
  points.frustumCulled = false;

  return { points, material, geometry };
}
