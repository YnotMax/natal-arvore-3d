import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createSnowMaterial } from '../shaders';
import { createRng } from '../utils';

const SNOW_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.DOT,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.O_LOWER,
];

export interface SnowLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

export function createSnowLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): SnowLayerResult {
  const rng = createRng(33019);
  const total = isMobile ? 480 : 820;

  const positions = new Float32Array(total * 3);
  const fallSpeeds = new Float32Array(total);
  const swayAmps = new Float32Array(total);
  const swayFreqs = new Float32Array(total);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const r = Math.sqrt(rng()) * 11.0;
    const theta = rng() * Math.PI * 2;
    const i3 = i * 3;
    positions[i3] = Math.cos(theta) * r;
    positions[i3 + 1] = -0.35 + rng() * 11.5;
    positions[i3 + 2] = Math.sin(theta) * r;

    fallSpeeds[i] = 0.55 + rng() * 0.95;
    swayAmps[i] = 0.14 + rng() * 0.28;
    swayFreqs[i] = 0.5 + rng() * 0.9;
    charIndices[i] = SNOW_CHARS[Math.floor(rng() * SNOW_CHARS.length)];
    sizes[i] = 0.17 + rng() * 0.14;
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aFallSpeed', new THREE.BufferAttribute(fallSpeeds, 1));
  geometry.setAttribute('aSwayAmp', new THREE.BufferAttribute(swayAmps, 1));
  geometry.setAttribute('aSwayFreq', new THREE.BufferAttribute(swayFreqs, 1));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = createSnowMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiSnow';
  points.frustumCulled = false;

  return { points, material, geometry };
}
