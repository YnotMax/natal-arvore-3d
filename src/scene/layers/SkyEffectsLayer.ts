import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createAuroraMaterial, createShootingStarsMaterial } from '../shaders';
import { createRng } from '../utils';

export interface SkyEffectsLayerResult {
  auroraMesh: THREE.Mesh;
  auroraMaterial: THREE.ShaderMaterial;
  auroraGeometry: THREE.BufferGeometry;
  shootingStarsPoints: THREE.Points;
  shootingStarsMaterial: THREE.ShaderMaterial;
  shootingStarsGeometry: THREE.BufferGeometry;
}

export function createSkyEffectsLayer(atlas: THREE.Texture): SkyEffectsLayerResult {
  const rng = createRng(918273);

  // 1. Subtle northern-lights aurora curtain high in the sky dome
  const auroraGeometry = new THREE.CylinderGeometry(26, 29, 13, 64, 6, true);
  const auroraMaterial = createAuroraMaterial();
  const auroraMesh = new THREE.Mesh(auroraGeometry, auroraMaterial);
  auroraMesh.position.y = 10.5;
  auroraMesh.name = 'SkyAurora';
  auroraMesh.frustumCulled = false;

  // 2. Staggered ASCII shooting stars streaking across the upper sky
  const trailPoints = 34;
  const starSpecs = [
    { start: [-13, 12.2, -16], dir: [16.5, -5.8, 2.0], cycle: 5.2, offset: 0.6 },
    { start: [15, 11.4, -14], dir: [-17.0, -5.2, 3.0], cycle: 6.4, offset: 2.3 },
    { start: [-9, 13.4, 15], dir: [15.0, -4.9, -2.5], cycle: 5.8, offset: 3.9 },
    { start: [12, 12.6, 16], dir: [-14.5, -5.4, -3.5], cycle: 7.2, offset: 5.1 },
    { start: [-15, 9.8, 4], dir: [14.0, -4.4, -12.0], cycle: 6.8, offset: 1.4 },
    { start: [14, 10.2, -4], dir: [-13.5, -4.6, 12.5], cycle: 7.9, offset: 4.2 },
    { start: [-5, 13.8, -18], dir: [12.5, -5.5, 4.0], cycle: 8.6, offset: 6.0 },
  ];

  const total = starSpecs.length * trailPoints;
  const positions = new Float32Array(total * 3);
  const startPositions = new Float32Array(total * 3);
  const dirs = new Float32Array(total * 3);
  const cycleLens = new Float32Array(total);
  const cycleOffsets = new Float32Array(total);
  const trailFracs = new Float32Array(total);
  const charIndices = new Float32Array(total);
  const sizes = new Float32Array(total);

  let idx = 0;
  for (const spec of starSpecs) {
    for (let k = 0; k < trailPoints; k++) {
      const frac = k / (trailPoints - 1);
      const i3 = idx * 3;
      positions[i3] = spec.start[0];
      positions[i3 + 1] = spec.start[1];
      positions[i3 + 2] = spec.start[2];

      startPositions[i3] = spec.start[0];
      startPositions[i3 + 1] = spec.start[1];
      startPositions[i3 + 2] = spec.start[2];

      dirs[i3] = spec.dir[0];
      dirs[i3 + 1] = spec.dir[1];
      dirs[i3 + 2] = spec.dir[2];

      cycleLens[idx] = spec.cycle;
      cycleOffsets[idx] = spec.offset;
      trailFracs[idx] = frac;
      charIndices[idx] =
        k === 0
          ? CHAR_INDEX.STAR
          : k < 6
            ? CHAR_INDEX.PLUS
            : k < 14
              ? CHAR_INDEX.TILDE
              : CHAR_INDEX.DOT;
      sizes[idx] = (k === 0 ? 0.36 : 0.25) + rng() * 0.04;
      idx++;
    }
  }

  const shootingStarsGeometry = new THREE.BufferGeometry();
  shootingStarsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shootingStarsGeometry.setAttribute('aStartPos', new THREE.BufferAttribute(startPositions, 3));
  shootingStarsGeometry.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
  shootingStarsGeometry.setAttribute('aCycleLen', new THREE.BufferAttribute(cycleLens, 1));
  shootingStarsGeometry.setAttribute('aCycleOffset', new THREE.BufferAttribute(cycleOffsets, 1));
  shootingStarsGeometry.setAttribute('aTrailFrac', new THREE.BufferAttribute(trailFracs, 1));
  shootingStarsGeometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  shootingStarsGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const shootingStarsMaterial = createShootingStarsMaterial(atlas);
  const shootingStarsPoints = new THREE.Points(shootingStarsGeometry, shootingStarsMaterial);
  shootingStarsPoints.name = 'AsciiShootingStars';
  shootingStarsPoints.frustumCulled = false;

  return {
    auroraMesh,
    auroraMaterial,
    auroraGeometry,
    shootingStarsPoints,
    shootingStarsMaterial,
    shootingStarsGeometry,
  };
}
