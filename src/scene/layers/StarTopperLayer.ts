import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createAsciiMorphMaterial } from '../shaders';
import { computeScatterPosition, createRng } from '../utils';

export interface StarTopperResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

const STAR_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.PERCENT,
  CHAR_INDEX.DOT,
];

export function createStarTopperLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): StarTopperResult {
  const rng = createRng(99117);
  const coreCount = isMobile ? 110 : 170;
  const rayCount = isMobile ? 70 : 110;
  const total = coreCount + rayCount;

  const positions = new Float32Array(total * 3);
  const scatterPositions = new Float32Array(total * 3);
  const rainbowColors = new Float32Array(total * 3);
  const classicColors = new Float32Array(total * 3);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);
  const phases = new Float32Array(total);
  const kinds = new Float32Array(total);

  const tmpScatter: [number, number, number] = [0, 0, 0];
  const centerY = 5.78;
  const outerR = 0.56;
  const innerR = 0.23;

  // Build 10 vertices of a 5-pointed star in XY plane
  const starVerts: Array<[number, number]> = [];
  for (let p = 0; p < 10; p++) {
    const angle = (p / 10) * Math.PI * 2 + Math.PI * 0.5;
    const r = p % 2 === 0 ? outerR : innerR;
    starVerts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }

  let idx = 0;

  // 1. Volumetric 3D star body (two crossed star planes + interior thickness)
  for (let i = 0; i < coreCount; i++) {
    const seg = Math.floor(rng() * 10);
    const v0 = starVerts[seg];
    const v1 = starVerts[(seg + 1) % 10];
    const edgeT = rng();
    const radialFill = rng() < 0.55 ? 0.85 + rng() * 0.15 : 0.15 + rng() * 0.72;

    const px = (v0[0] * (1 - edgeT) + v1[0] * edgeT) * radialFill;
    const py = (v0[1] * (1 - edgeT) + v1[1] * edgeT) * radialFill;
    const depth = (rng() - 0.5) * 0.16 * (1.15 - radialFill * 0.7);

    // Rotate half of the points by 60 deg around Y so the star reads as 3D from any orbit angle
    const rotY = i % 3 === 0 ? Math.PI / 3 : i % 3 === 1 ? -Math.PI / 3 : 0;
    const cs = Math.cos(rotY);
    const sn = Math.sin(rotY);

    const i3 = idx * 3;
    positions[i3] = px * cs - depth * sn;
    positions[i3 + 1] = centerY + py;
    positions[i3 + 2] = px * sn + depth * cs;

    computeScatterPosition(rng, tmpScatter, 7.5, 16.5, 5.2);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    // Radiant golden HDR hue in both modes
    const bright = 1.28 + rng() * 0.28;
    rainbowColors[i3] = 1.0 * bright;
    rainbowColors[i3 + 1] = (0.82 + rng() * 0.1) * bright;
    rainbowColors[i3 + 2] = (0.24 + rng() * 0.14) * bright;

    classicColors[i3] = 1.0 * bright;
    classicColors[i3 + 1] = 0.78 * bright;
    classicColors[i3 + 2] = 0.20 * bright;

    charIndices[idx] = STAR_CHARS[Math.floor(rng() * 4)];
    sizes[idx] = 0.18 + rng() * 0.10;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = 1.0;
    idx++;
  }

  // 2. Radiating golden halo rays around the star
  for (let i = 0; i < rayCount; i++) {
    const rayIdx = i % 8;
    const baseTheta = (rayIdx / 8) * Math.PI * 2;
    const phi = (rng() - 0.5) * 0.8;
    const dist = 0.42 + rng() * 0.55;

    const i3 = idx * 3;
    positions[i3] = Math.cos(baseTheta) * Math.cos(phi) * dist;
    positions[i3 + 1] = centerY + Math.sin(baseTheta) * dist;
    positions[i3 + 2] = Math.sin(phi) * dist * 0.75;

    computeScatterPosition(rng, tmpScatter, 8.0, 17.5, 5.4);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    const fade = 1.05 * (1.12 - (dist - 0.42) * 0.78);
    rainbowColors[i3] = 1.0 * fade;
    rainbowColors[i3 + 1] = 0.80 * fade;
    rainbowColors[i3 + 2] = 0.30 * fade;

    classicColors[i3] = 1.0 * fade;
    classicColors[i3 + 1] = 0.74 * fade;
    classicColors[i3 + 2] = 0.22 * fade;

    charIndices[idx] = i % 2 === 0 ? CHAR_INDEX.DOT : CHAR_INDEX.STAR;
    sizes[idx] = 0.13 + rng() * 0.08;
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
    dimCenterForReindeer: false,
    twinkleSpeed: 3.4,
    swirlStrength: 2.1,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiStarTopper';
  points.frustumCulled = false;

  return { points, material, geometry };
}
