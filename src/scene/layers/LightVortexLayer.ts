import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createRng } from '../utils';

export interface LightVortexLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

const VORTEX_CHARS = [
  CHAR_INDEX.STAR,
  CHAR_INDEX.PLUS,
  CHAR_INDEX.DOT,
  CHAR_INDEX.X_LOWER,
  CHAR_INDEX.CARET,
];

/**
 * Ascending helical light vortex (inspired by NoelGreetings vortex.js).
 * Erupts from the opening gift box and spirals upward to trace the tree cone.
 */
export function createLightVortexLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): LightVortexLayerResult {
  const rng = createRng(24122026);
  const count = isMobile ? 420 : 720;

  const positions = new Float32Array(count * 3);
  const aProgress = new Float32Array(count);
  const aAngleOffset = new Float32Array(count);
  const aRadialJitter = new Float32Array(count);
  const aCharIndex = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aPhase = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = 0;
    positions[i * 3 + 1] = 0.6;
    positions[i * 3 + 2] = 0;
    aProgress[i] = i / count;
    aAngleOffset[i] = rng() * Math.PI * 2;
    aRadialJitter[i] = 0.72 + rng() * 0.56;
    aCharIndex[i] = VORTEX_CHARS[Math.floor(rng() * VORTEX_CHARS.length)];
    aSize[i] = 0.16 + rng() * 0.16;
    aPhase[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aProgress', new THREE.BufferAttribute(aProgress, 1));
  geometry.setAttribute('aAngleOffset', new THREE.BufferAttribute(aAngleOffset, 1));
  geometry.setAttribute('aRadialJitter', new THREE.BufferAttribute(aRadialJitter, 1));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(aCharIndex, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uProgress: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aProgress;
      attribute float aAngleOffset;
      attribute float aRadialJitter;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uStrength;
      uniform float uProgress;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        // Particles rise sequentially as uProgress advances from 0 to 1
        float head = uProgress * 1.18;
        float visibleWindow = smoothstep(aProgress - 0.18, aProgress + 0.04, head);
        float heightFrac = clamp(aProgress * smoothstep(0.0, 1.0, head), 0.0, 1.0);

        float y = 0.55 + heightFrac * 5.35;
        float coneR = mix(2.35, 0.16, pow(heightFrac, 0.85)) * aRadialJitter;
        float spin = heightFrac * 18.0 - uTime * 4.2 + aAngleOffset;

        vec3 pos = vec3(
          cos(spin) * coneR,
          y + sin(uTime * 5.0 + aPhase) * 0.08,
          sin(spin) * coneR
        );

        vec3 gold = vec3(1.45, 1.08, 0.36);
        vec3 warmWhite = vec3(1.55, 1.48, 1.28);
        float tipGlow = smoothstep(0.55, 1.0, heightFrac);
        float sparkle = 0.72 + 0.38 * sin(uTime * 9.0 + aPhase);

        vColor = mix(gold, warmWhite, tipGlow) * sparkle;
        vCharIndex = aCharIndex;
        vAlpha = uStrength * visibleWindow * (0.45 + 0.55 * (1.0 - heightFrac * 0.35));

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (0.8 + 0.5 * visibleWindow) * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 56.0);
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
  points.name = 'OpeningLightVortex';
  points.frustumCulled = false;

  return { points, material, geometry };
}
