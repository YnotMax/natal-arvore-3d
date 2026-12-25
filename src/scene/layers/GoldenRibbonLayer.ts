import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createRng } from '../utils';

export interface GoldenRibbonLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

/**
 * Choreographed golden garland ribbon spiraling around the tree (inspired by
 * NoelGreetings ribbon.js and the golden festoon from the reference video).
 * Draws progressively from base to star in sync with the master clock, then
 * pulses with traveling light waves on the beat.
 */
export function createGoldenRibbonLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): GoldenRibbonLayerResult {
  const rng = createRng(771225);
  const count = isMobile ? 460 : 780;

  const positions = new Float32Array(count * 3);
  const aT = new Float32Array(count);
  const aCharIndex = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aPhase = new Float32Array(count);

  const turns = 6.2;
  const baseY = 0.52;
  const height = 4.92;
  const maxR = 2.34;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const theta = t * Math.PI * 2 * turns;
    const coneR = maxR * Math.pow(1.0 - t * 0.91, 0.88) + 0.08;
    const widthJitter = (rng() - 0.5) * 0.11;
    const yJitter = (rng() - 0.5) * 0.09;

    const r = coneR + widthJitter;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = baseY + t * height + yJitter;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    aT[i] = t;
    aCharIndex[i] = i % 3 === 0 ? CHAR_INDEX.STAR : i % 3 === 1 ? CHAR_INDEX.PLUS : CHAR_INDEX.DOT;
    aSize[i] = 0.15 + rng() * 0.11;
    aPhase[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(aCharIndex, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uScatter: { value: 0 },
      uMusicWave: { value: 0 },
      uBeatPulse: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aT;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uProgress;
      uniform float uScatter;
      uniform float uMusicWave;
      uniform float uBeatPulse;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float drawn = smoothstep(aT - 0.05, aT + 0.02, uProgress);
        float tipBoost = exp(-pow((aT - uProgress) * 14.0, 2.0)) * step(0.01, uProgress) * step(uProgress, 0.99);

        // Traveling golden light wave along the ribbon synced to the music
        float waveDist = abs(fract(aT - uMusicWave + 0.5) - 0.5);
        float waveGlow = exp(-waveDist * waveDist * 42.0);

        vec3 pos = position;
        // Subtle breathing radius on the musical beat
        float radialPulse = 1.0 + uBeatPulse * 0.035 + waveGlow * 0.025;
        pos.xz *= radialPulse;
        pos.y += sin(uTime * 2.2 + aPhase) * 0.015;

        vec3 gold = vec3(0.72, 0.52, 0.14);
        vec3 brightGold = vec3(1.05, 0.84, 0.36);

        float shimmer = 0.82 + 0.18 * sin(uTime * 4.5 + aPhase);
        vColor = mix(gold, brightGold, clamp(waveGlow * 0.65 + tipBoost * 0.7 + uBeatPulse * 0.25, 0.0, 1.0)) * shimmer;
        vCharIndex = aCharIndex;
        vAlpha = drawn * (1.0 - 0.85 * uScatter) * (0.44 + 0.22 * waveGlow);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float sizeScale = 0.88 + tipBoost * 0.42 + waveGlow * 0.18 + uBeatPulse * 0.10;
        gl_PointSize = clamp(aSize * sizeScale * drawn * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 52.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uAtlas;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      float sampleAsciiGlyph(float charIdx, vec2 pointCoord) {
        float idx = floor(clamp(charIdx + 0.5, 0.0, 15.0));
        float col = mod(idx, 4.0);
        float row = floor(idx / 4.0);
        vec2 cellUV = mix(vec2(0.06), vec2(0.94), pointCoord);
        vec2 atlasUV = vec2((col + cellUV.x) * 0.25, (row + cellUV.y) * 0.25);
        return texture2D(uAtlas, atlasUV).a;
      }

      void main() {
        if (vAlpha < 0.02) discard;
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.04) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'GoldenChoreographyRibbon';
  points.frustumCulled = false;

  return { points, material, geometry };
}
