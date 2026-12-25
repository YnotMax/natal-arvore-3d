import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createStarfieldMaterial } from '../shaders';
import { createRng } from '../utils';

const STARFIELD_CHARS = [
  CHAR_INDEX.DOT,
  CHAR_INDEX.STAR,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.COLON,
];

export interface StarfieldLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

export function createStarfieldLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): StarfieldLayerResult {
  const rng = createRng(88421);
  const total = isMobile ? 650 : 1050;

  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);

  const col = new THREE.Color();

  for (let i = 0; i < total; i++) {
    const theta = rng() * Math.PI * 2;
    const u = rng() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const r = 22 + rng() * 34;

    const i3 = i * 3;
    positions[i3] = r * sinPhi * Math.cos(theta);
    positions[i3 + 1] = 2.5 + r * u * 0.72;
    positions[i3 + 2] = r * sinPhi * Math.sin(theta);

    // Subtle cool blue, ice white, and warm gold distant stars
    const paletteRoll = rng();
    if (paletteRoll < 0.62) {
      col.set('#dbe9ff');
    } else if (paletteRoll < 0.85) {
      col.set('#96c5ff');
    } else {
      col.set('#ffe5a3');
    }
    colors[i3] = col.r;
    colors[i3 + 1] = col.g;
    colors[i3 + 2] = col.b;

    charIndices[i] = STARFIELD_CHARS[Math.floor(rng() * STARFIELD_CHARS.length)];
    sizes[i] = 0.25 + rng() * 0.35;
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = createStarfieldMaterial(atlas);
  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiStarfield';
  points.frustumCulled = false;

  return { points, material, geometry };
}
