import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createFloorGlowDiscMaterial, createFloorRingsMaterial } from '../shaders';
import { createRng } from '../utils';

export interface FloorLayerResult {
  glowDiscMesh: THREE.Mesh;
  glowDiscMaterial: THREE.ShaderMaterial;
  glowDiscGeometry: THREE.BufferGeometry;
  ringsPoints: THREE.Points;
  ringsMaterial: THREE.ShaderMaterial;
  ringsGeometry: THREE.BufferGeometry;
}

const RING_RADII = [1.62, 2.38, 3.16, 3.94, 4.72];
const RING_SPEEDS = [0.28, -0.22, 0.17, -0.13, 0.09];
const RING_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.ZERO,
  CHAR_INDEX.O_LOWER,
  CHAR_INDEX.DOT,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.PERCENT,
];

export function createFloorLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): FloorLayerResult {
  const rng = createRng(55109);
  const floorY = -0.35;

  // 1. Subtle radial glowing ground disc
  const glowDiscGeometry = new THREE.CircleGeometry(6.4, 64);
  const glowDiscMaterial = createFloorGlowDiscMaterial();
  const glowDiscMesh = new THREE.Mesh(glowDiscGeometry, glowDiscMaterial);
  glowDiscMesh.rotation.x = -Math.PI / 2;
  glowDiscMesh.position.y = floorY - 0.015;
  glowDiscMesh.name = 'FloorRadialGlow';

  // 2. Concentric rotating ASCII rings + ambient floor dust
  const ringParticlesPerRing = isMobile ? 120 : 190;
  const ringTotal = ringParticlesPerRing * RING_RADII.length;
  const ambientCount = isMobile ? 320 : 520;
  const total = ringTotal + ambientCount;

  const positions = new Float32Array(total * 3);
  const radii = new Float32Array(total);
  const angles = new Float32Array(total);
  const speeds = new Float32Array(total);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const isRing = new Float32Array(total);
  const rainbowColors = new Float32Array(total * 3);
  const classicColors = new Float32Array(total * 3);
  const phases = new Float32Array(total);

  const rCol = new THREE.Color();
  const cCol = new THREE.Color();

  let idx = 0;

  // Concentric rings
  for (let rIdx = 0; rIdx < RING_RADII.length; rIdx++) {
    const baseR = RING_RADII[rIdx];
    const speed = RING_SPEEDS[rIdx];

    for (let i = 0; i < ringParticlesPerRing; i++) {
      const angle = (i / ringParticlesPerRing) * Math.PI * 2 + (rng() - 0.5) * 0.03;
      const radius = baseR + (rng() - 0.5) * 0.07;

      const i3 = idx * 3;
      positions[i3] = 0;
      positions[i3 + 1] = floorY + 0.01;
      positions[i3 + 2] = 0;

      radii[idx] = radius;
      angles[idx] = angle;
      speeds[idx] = speed;
      isRing[idx] = 1.0;

      // Rainbow mode: soft cyan-magenta-violet shimmer along ring
      const hue = (angle / (Math.PI * 2) + rIdx * 0.18) % 1.0;
      rCol.setHSL(hue, 0.9, 0.58);
      rainbowColors[i3] = rCol.r * 0.85;
      rainbowColors[i3 + 1] = rCol.g * 0.85;
      rainbowColors[i3 + 2] = rCol.b * 0.85;

      // Classic mode: radiant golden concentric ASCII rings
      cCol.set('#ffd24d').lerp(new THREE.Color('#ffaa22'), rng() * 0.45);
      const goldBoost = 1.22 + (rIdx % 2 === 0 ? 0.18 : 0.0);
      classicColors[i3] = cCol.r * goldBoost;
      classicColors[i3 + 1] = cCol.g * goldBoost;
      classicColors[i3 + 2] = cCol.b * goldBoost;

      charIndices[idx] = RING_CHARS[(i + rIdx) % RING_CHARS.length];
      sizes[idx] = 0.15 + rng() * 0.06;
      phases[idx] = rng() * Math.PI * 2;
      idx++;
    }
  }

  // Scattered radial floor sparkles
  for (let i = 0; i < ambientCount; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 0.65 + Math.pow(rng(), 0.7) * 5.2;

    const i3 = idx * 3;
    positions[i3] = 0;
    positions[i3 + 1] = floorY;
    positions[i3 + 2] = 0;

    radii[idx] = radius;
    angles[idx] = angle;
    speeds[idx] = (rng() - 0.5) * 0.04;
    isRing[idx] = 0.0;

    const hue = (angle / (Math.PI * 2) + radius * 0.12) % 1.0;
    rCol.setHSL(hue, 0.88, 0.54);
    const falloff = Math.max(0.25, 1.0 - radius / 6.2);
    rainbowColors[i3] = rCol.r * falloff;
    rainbowColors[i3 + 1] = rCol.g * falloff;
    rainbowColors[i3 + 2] = rCol.b * falloff;

    cCol.set(i % 3 === 0 ? '#ffd24d' : '#1fc763');
    classicColors[i3] = cCol.r * falloff * 0.95;
    classicColors[i3 + 1] = cCol.g * falloff * 0.95;
    classicColors[i3 + 2] = cCol.b * falloff * 0.95;

    charIndices[idx] = i % 2 === 0 ? CHAR_INDEX.DOT : CHAR_INDEX.COLON;
    sizes[idx] = 0.12 + rng() * 0.06;
    phases[idx] = rng() * Math.PI * 2;
    idx++;
  }

  const ringsGeometry = new THREE.BufferGeometry();
  ringsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  ringsGeometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
  ringsGeometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
  ringsGeometry.setAttribute('aRingSpeed', new THREE.BufferAttribute(speeds, 1));
  ringsGeometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  ringsGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  ringsGeometry.setAttribute('aIsRing', new THREE.BufferAttribute(isRing, 1));
  ringsGeometry.setAttribute('aRainbowColor', new THREE.BufferAttribute(rainbowColors, 3));
  ringsGeometry.setAttribute('aClassicColor', new THREE.BufferAttribute(classicColors, 3));
  ringsGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const ringsMaterial = createFloorRingsMaterial(atlas);
  const ringsPoints = new THREE.Points(ringsGeometry, ringsMaterial);
  ringsPoints.name = 'FloorAsciiRings';
  ringsPoints.frustumCulled = false;

  return {
    glowDiscMesh,
    glowDiscMaterial,
    glowDiscGeometry,
    ringsPoints,
    ringsMaterial,
    ringsGeometry,
  };
}
