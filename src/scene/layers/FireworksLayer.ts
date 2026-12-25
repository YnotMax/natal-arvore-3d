import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createFireworksMaterial, FIREWORK_SLOTS } from '../shaders';
import { createRng } from '../utils';

const FIREWORK_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.DOT,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.O_LOWER,
];

const RAINBOW_PALETTE = [
  new THREE.Color(0.20, 1.35, 1.55), // Electric Cyan
  new THREE.Color(1.55, 0.32, 1.35), // Neon Magenta
  new THREE.Color(1.45, 1.25, 0.35), // Radiant Gold
  new THREE.Color(0.32, 1.50, 0.85), // Mint Aurora
  new THREE.Color(0.88, 0.52, 1.55), // Violet
];

const CLASSIC_PALETTE = [
  new THREE.Color(1.55, 1.22, 0.36), // Warm Gold
  new THREE.Color(1.55, 0.28, 0.36), // Festive Crimson
  new THREE.Color(0.28, 1.38, 0.65), // Emerald Spark
  new THREE.Color(1.48, 1.42, 1.18), // Champagne White
];

export interface FireworksLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
  triggerAt: (worldPos: THREE.Vector3, isClassic: boolean, elapsed: number) => void;
  triggerRandom: (
    isClassic: boolean,
    elapsed: number,
    cameraPos: THREE.Vector3,
    target: THREE.Vector3,
  ) => void;
}

export function createFireworksLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): FireworksLayerResult {
  const rng = createRng(20260101);
  const perSlot = isMobile ? 85 : 135;
  const total = FIREWORK_SLOTS * perSlot;

  const positions = new Float32Array(total * 3);
  const slots = new Float32Array(total);
  const velocities = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const sparkles = new Float32Array(total);

  let idx = 0;
  for (let slot = 0; slot < FIREWORK_SLOTS; slot++) {
    for (let i = 0; i < perSlot; i++) {
      // Fibonacci sphere distribution for crisp spherical firework shell + inner core particles
      const u = ((i + 0.5) / perSlot) * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
      const theta = i * 2.3999632 + rng() * 0.25;
      const isCore = i % 4 === 0;
      const speed = isCore ? 1.4 + rng() * 2.1 : 3.2 + rng() * 1.9;

      const i3 = idx * 3;
      positions[i3] = 0;
      positions[i3 + 1] = 0;
      positions[i3 + 2] = 0;

      slots[idx] = slot;
      velocities[i3] = sinPhi * Math.cos(theta) * speed;
      velocities[i3 + 1] = u * speed + 0.55;
      velocities[i3 + 2] = sinPhi * Math.sin(theta) * speed;

      charIndices[idx] = FIREWORK_CHARS[Math.floor(rng() * FIREWORK_CHARS.length)];
      sizes[idx] = isCore ? 0.16 + rng() * 0.08 : 0.22 + rng() * 0.11;
      phases[idx] = rng() * Math.PI * 2;
      sparkles[idx] = isCore ? 0.75 : 0.18;
      idx++;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSlot', new THREE.BufferAttribute(slots, 1));
  geometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSparkle', new THREE.BufferAttribute(sparkles, 1));

  const material = createFireworksMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiFireworks';
  points.frustumCulled = false;

  let nextSlot = 0;
  let colorCycle = 0;
  const sideDir = new THREE.Vector3();
  const viewDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const randomOrigin = new THREE.Vector3();

  const triggerAt = (
    worldPos: THREE.Vector3,
    isClassic: boolean,
    elapsed: number,
  ) => {
    const origins = material.uniforms.uBurstOrigins.value as THREE.Vector3[];
    const times = material.uniforms.uBurstTimes.value as number[];
    const colors = material.uniforms.uBurstColors.value as THREE.Color[];
    const palette = isClassic ? CLASSIC_PALETTE : RAINBOW_PALETTE;

    origins[nextSlot].copy(worldPos);
    times[nextSlot] = elapsed;
    colors[nextSlot].copy(palette[colorCycle % palette.length]);

    nextSlot = (nextSlot + 1) % FIREWORK_SLOTS;
    colorCycle++;
  };

  const triggerRandom = (
    isClassic: boolean,
    elapsed: number,
    cameraPos: THREE.Vector3,
    target: THREE.Vector3,
  ) => {
    viewDir.subVectors(target, cameraPos).normalize();
    sideDir.crossVectors(viewDir, upVec).normalize();
    const sideSign = colorCycle % 2 === 0 ? 1 : -1;
    const lateral = sideSign * (2.6 + Math.random() * 2.4);
    const height = 4.2 + Math.random() * 2.6;
    const depthShift = (Math.random() - 0.5) * 3.0;

    randomOrigin
      .copy(target)
      .addScaledVector(sideDir, lateral)
      .addScaledVector(viewDir, depthShift);
    randomOrigin.y = height;

    triggerAt(randomOrigin, isClassic, elapsed);
  };

  return {
    points,
    material,
    geometry,
    triggerAt,
    triggerRandom,
  };
}
