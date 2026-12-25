import * as THREE from 'three';

const ASCII_GLYPH_SAMPLING_GLSL = /* glsl */ `
  uniform sampler2D uAtlas;

  float sampleAsciiGlyph(float charIdx, vec2 pointCoord) {
    float idx = floor(clamp(charIdx + 0.5, 0.0, 15.0));
    float col = mod(idx, 4.0);
    float row = floor(idx / 4.0);
    vec2 cellUV = mix(vec2(0.06), vec2(0.94), pointCoord);
    vec2 atlasUV = vec2((col + cellUV.x) * 0.25, (row + cellUV.y) * 0.25);
    return texture2D(uAtlas, atlasUV).a;
  }
`;

export interface AsciiMorphMaterialOptions {
  atlas: THREE.Texture;
  dimCenterForReindeer?: boolean;
  twinkleSpeed?: number;
  swirlStrength?: number;
  additive?: boolean;
}

export function createAsciiMorphMaterial({
  atlas,
  dimCenterForReindeer = false,
  twinkleSpeed = 2.4,
  swirlStrength = 1.65,
  additive = false,
}: AsciiMorphMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScatter: { value: 0 },
      uTheme: { value: 1 },
      uReindeer: { value: 0 },
      uReveal: { value: 1 },
      uMusicWave: { value: 0 },
      uBeatPulse: { value: 0 },
      uAudioBass: { value: 0 },
      uAudioTreble: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
      uDimCenterForReindeer: { value: dimCenterForReindeer ? 1.0 : 0.0 },
      uTwinkleSpeed: { value: twinkleSpeed },
      uSwirlStrength: { value: swirlStrength },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aScatterPos;
      attribute vec3 aRainbowColor;
      attribute vec3 aClassicColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;
      attribute float aKind;

      uniform float uTime;
      uniform float uScatter;
      uniform float uTheme;
      uniform float uReindeer;
      uniform float uReveal;
      uniform float uMusicWave;
      uniform float uBeatPulse;
      uniform float uAudioBass;
      uniform float uAudioTreble;
      uniform float uPixelRatio;
      uniform float uViewportScale;
      uniform float uDimCenterForReindeer;
      uniform float uTwinkleSpeed;
      uniform float uSwirlStrength;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        // Bottom-to-top spiral reveal from the opening gift box
        float yNorm = clamp((position.y + 0.4) / 6.4, 0.0, 1.0);
        float revealT = clamp((uReveal * 1.32 - yNorm * 0.42), 0.0, 1.0);
        float revealEase = revealT * revealT * (3.0 - 2.0 * revealT);

        float stagger = fract(aPhase * 0.15915494);
        float localT = clamp((uScatter - stagger * 0.22) / 0.78, 0.0, 1.0);
        float eased = localT * localT * (3.0 - 2.0 * localT);

        vec3 originPos = vec3(0.0, 1.1, 0.0);
        vec3 revealedPos = mix(originPos, position, revealEase);
        float revealSpin = (1.0 - revealEase) * 4.4;
        float rcs = cos(revealSpin);
        float rsn = sin(revealSpin);
        revealedPos.xz = mat2(rcs, -rsn, rsn, rcs) * revealedPos.xz;

        vec3 pos = mix(revealedPos, aScatterPos, eased);

        // Live music vibration: gentle radial bass breath + subtle treble shimmer
        float musicRadial = 1.0 + (uAudioBass * 0.042 + uBeatPulse * 0.022) * revealEase * (1.0 - eased);
        pos.xz *= musicRadial;
        pos.y += sin(uTime * 10.0 + aPhase * 3.0) * uAudioTreble * 0.015 * revealEase * (1.0 - eased);

        // Helical swirl arc during scatter transition
        float arc = sin(eased * 3.14159265);
        float swirlAngle = arc * uSwirlStrength * (0.65 + 0.5 * stagger);
        float cs = cos(swirlAngle);
        float sn = sin(swirlAngle);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
        pos.y += arc * (0.45 + stagger * 0.65);

        // Gentle cosmic drift when scattered
        float driftWeight = smoothstep(0.25, 1.0, eased);
        pos.x += sin(uTime * 0.55 + aPhase) * 0.28 * driftWeight;
        pos.y += cos(uTime * 0.48 + aPhase * 1.37) * 0.22 * driftWeight;
        pos.z += sin(uTime * 0.51 + aPhase * 0.73) * 0.28 * driftWeight;

        vec3 baseColor = mix(aRainbowColor, aClassicColor, uTheme);

        // Music-synced upward light wave + rhythmic ornament beat pulse (capped to keep glyphs crisp)
        float waveDist = abs(fract(yNorm - uMusicWave + 0.5) - 0.5);
        float waveBoost = exp(-waveDist * waveDist * 38.0) * (0.14 + uAudioBass * 0.12) * revealEase;
        float ornamentBeat = (uBeatPulse * 0.18 + uAudioBass * 0.14) * clamp(aKind, 0.0, 1.0) * revealEase;
        float trebleSparkle = uAudioTreble * 0.10 * (0.5 + 0.5 * sin(uTime * 14.0 + aPhase * 4.0)) * revealEase;

        // Subtle twinkle, stronger on ornaments / star particles (aKind >= 0.8)
        float twinkleAmp = mix(0.12, 0.22, clamp(aKind, 0.0, 1.0));
        float twinkle = (1.0 - twinkleAmp * 0.5) + twinkleAmp * sin(uTime * uTwinkleSpeed + aPhase * 2.1);

        // Dim & shrink central tree canopy strongly when an interior motif is active so motifs never clash with tree colors
        float radialXZ = length(position.xz);
        float inCore = (1.0 - smoothstep(0.75, 1.38, radialXZ))
          * smoothstep(0.20, 0.65, position.y)
          * (1.0 - smoothstep(3.55, 4.25, position.y));
        float coreFade = mix(1.0, 1.0 - 0.88 * inCore * uReindeer * (1.0 - eased), uDimCenterForReindeer);

        float totalLight = min(1.32, twinkle + waveBoost + ornamentBeat + trebleSparkle);
        vColor = baseColor * totalLight * coreFade;
        vCharIndex = aCharIndex;
        vAlpha = revealEase * mix(1.0, 0.92, eased) * mix(1.0, 0.14, inCore * uReindeer * uDimCenterForReindeer * (1.0 - eased));

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float sizeBoost = revealEase * (1.0 + ornamentBeat * 0.18 + waveBoost * 0.10 + uAudioBass * 0.06)
          * mix(1.0, 1.15, eased)
          * mix(1.0, 0.58, inCore * uReindeer * uDimCenterForReindeer * (1.0 - eased));
        gl_PointSize = clamp(aSize * sizeBoost * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 64.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.20) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: additive,
    depthWrite: !additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export function createFloorGlowDiscMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTheme: { value: 0 },
      uScatter: { value: 0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uTheme;
      uniform float uScatter;
      varying vec2 vUv;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float dist = length(centered);
        if (dist > 1.0) discard;

        float core = exp(-dist * dist * 4.5);
        float outer = exp(-dist * dist * 1.55) * 0.35;
        float pulse = 0.92 + 0.08 * sin(uTime * 1.4 - dist * 5.0);

        vec3 rainbowGlow = mix(vec3(0.05, 0.65, 0.92), vec3(0.72, 0.14, 0.82), smoothstep(0.12, 0.78, dist));
        vec3 classicGlow = mix(vec3(0.95, 0.68, 0.18), vec3(0.07, 0.45, 0.18), smoothstep(0.12, 0.72, dist));

        vec3 glowColor = mix(rainbowGlow, classicGlow, uTheme);
        float scatterFade = 1.0 - 0.72 * uScatter;
        float intensity = (core * 0.28 + outer * 0.45) * pulse * scatterFade * smoothstep(1.0, 0.42, dist);

        gl_FragColor = vec4(glowColor * intensity, intensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createFloorRingsMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTheme: { value: 0 },
      uScatter: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aRadius;
      attribute float aAngle;
      attribute float aRingSpeed;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aIsRing;
      attribute vec3 aRainbowColor;
      attribute vec3 aClassicColor;
      attribute float aPhase;

      uniform float uTime;
      uniform float uTheme;
      uniform float uScatter;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float angle = aAngle + uTime * aRingSpeed;
        float radialExpand = 1.0 + uScatter * 0.55;
        float r = aRadius * radialExpand;

        vec3 pos = vec3(cos(angle) * r, position.y, sin(angle) * r);

        vec3 baseColor = mix(aRainbowColor, aClassicColor, uTheme);
        float shimmer = 0.84 + 0.18 * sin(uTime * 2.0 + aPhase);

        // Rings glow crisply golden in Classic mode, subtle iridescent in Rainbow mode
        float modeBoost = mix(mix(0.60, 0.52, aIsRing), mix(0.75, 1.05, aIsRing), uTheme);
        float scatterFade = 1.0 - 0.72 * uScatter;

        vColor = baseColor * shimmer * modeBoost;
        vCharIndex = aCharIndex;
        vAlpha = scatterFade * mix(0.68, 0.95, max(uTheme, 1.0 - aIsRing));

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 56.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.15) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export interface MotifMaterialOptions {
  atlas: THREE.Texture;
  spinSpeed?: number;
  swingAmp?: number;
  swingPivotY?: number;
  tintColor?: THREE.Color;
}

export function createMotifMaterial({
  atlas,
  spinSpeed = 0,
  swingAmp = 0,
  swingPivotY = 2.15,
  tintColor = new THREE.Color(0.92, 0.98, 1.08),
}: MotifMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWeight: { value: 0 },
      uScatter: { value: 0 },
      uYaw: { value: 0 },
      uSpinSpeed: { value: spinSpeed },
      uSwingAmp: { value: swingAmp },
      uSwingPivotY: { value: swingPivotY },
      uTintColor: { value: tintColor },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aSwirlOffset;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;
      attribute float aIntensity;

      uniform float uTime;
      uniform float uWeight;
      uniform float uScatter;
      uniform float uYaw;
      uniform float uSpinSpeed;
      uniform float uSwingAmp;
      uniform float uSwingPivotY;
      uniform vec3 uTintColor;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float appear = smoothstep(0.02, 0.95, uWeight);
        float dissolve = 1.0 - appear;
        float scatterMix = uScatter;

        vec3 pos = position;

        // Optional Z-plane spin (e.g., Snowflake) or pendulum swing (e.g., Bell)
        if (abs(uSpinSpeed) > 0.001) {
          float sp = uTime * uSpinSpeed;
          float csp = cos(sp);
          float snp = sin(sp);
          vec2 rel = pos.xy - vec2(0.0, 2.15);
          pos.xy = vec2(rel.x * csp - rel.y * snp, rel.x * snp + rel.y * csp) + vec2(0.0, 2.15);
        }
        if (abs(uSwingAmp) > 0.001) {
          float sw = sin(uTime * 1.9) * uSwingAmp;
          float csw = cos(sw);
          float snw = sin(sw);
          vec2 rel = pos.xy - vec2(0.0, uSwingPivotY);
          pos.xy = vec2(rel.x * csw - rel.y * snw, rel.x * snw + rel.y * csw) + vec2(0.0, uSwingPivotY);
        }

        pos += aSwirlOffset * (dissolve * 1.15 + scatterMix * 2.8);
        pos.y += sin(uTime * 1.8 + aPhase * 0.5) * 0.02 * appear;

        float angle = (dissolve * 1.4 + scatterMix * 2.4) * (0.7 + 0.3 * fract(aPhase));
        float cs = cos(angle);
        float sn = sin(angle);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

        // Track camera Y-azimuth so the motif silhouette always presents a crisp 3/4 view
        float cy = cos(uYaw);
        float sy = sin(uYaw);
        pos.xz = vec2(pos.x * cy + pos.z * sy, -pos.x * sy + pos.z * cy);

        float twinkle = 0.94 + 0.08 * sin(uTime * 2.4 + aPhase);
        vColor = uTintColor * aIntensity * twinkle;
        vCharIndex = aCharIndex;
        vAlpha = appear * (1.0 - 0.85 * scatterMix);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * appear * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 52.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.24) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export function createMotifBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uWeight: { value: 0 },
      uScatter: { value: 0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uWeight;
      uniform float uScatter;
      varying vec2 vUv;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float dist2 = dot(centered, centered);
        if (dist2 > 1.0) discard;

        float gaussian = exp(-dist2 * 3.1) * smoothstep(1.0, 0.25, sqrt(dist2));
        float alpha = gaussian * 0.68 * uWeight * (1.0 - uScatter);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(0.008, 0.012, 0.032, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export function createSantaMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWeight: { value: 0 },
      uScatter: { value: 0 },
      uYaw: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aSwirlOffset;
      attribute vec3 aColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;
      attribute float aWave;

      uniform float uTime;
      uniform float uWeight;
      uniform float uScatter;
      uniform float uYaw;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float appear = smoothstep(0.02, 0.95, uWeight);
        float dissolve = 1.0 - appear;
        float scatterMix = uScatter;

        vec3 pos = position;

        // Gentle cheerful arm wave around right shoulder (0.38, 2.24)
        if (aWave > 0.5) {
          float waveAngle = sin(uTime * 3.4) * 0.16;
          float cw = cos(waveAngle);
          float sw = sin(waveAngle);
          vec2 rel = pos.xy - vec2(0.38, 2.24);
          pos.xy = vec2(rel.x * cw - rel.y * sw, rel.x * sw + rel.y * cw) + vec2(0.38, 2.24);
        }

        pos += aSwirlOffset * (dissolve * 1.15 + scatterMix * 2.8);
        pos.y += sin(uTime * 1.8 + aPhase * 0.5) * 0.018 * appear;

        float angle = (dissolve * 1.4 + scatterMix * 2.4) * (0.7 + 0.3 * fract(aPhase));
        float cs = cos(angle);
        float sn = sin(angle);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

        // Track camera Y-azimuth so Santa always faces viewer clearly
        float cy = cos(uYaw);
        float sy = sin(uYaw);
        pos.xz = vec2(pos.x * cy + pos.z * sy, -pos.x * sy + pos.z * cy);

        float twinkle = 0.94 + 0.08 * sin(uTime * 2.4 + aPhase);
        vColor = aColor * twinkle;
        vCharIndex = aCharIndex;
        vAlpha = appear * (1.0 - 0.85 * scatterMix);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * appear * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 52.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.24) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export function createSleighMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWeight: { value: 0 },
      uScatter: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uWeight;
      uniform float uScatter;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float appear = smoothstep(0.02, 0.95, uWeight);
        float baseR = 3.25 + uScatter * 2.6 + (1.0 - appear) * 1.1;
        float r = baseR + position.z;
        float theta = uTime * 0.36 + position.x / 3.25;

        float bob = sin(uTime * 1.85 + position.x * 0.45) * 0.16;
        vec3 pos = vec3(
          cos(theta) * r,
          position.y + bob + (1.0 - appear) * 0.6,
          sin(theta) * r
        );

        float twinkle = 0.90 + 0.14 * sin(uTime * 3.1 + aPhase);
        vColor = aColor * twinkle;
        vCharIndex = aCharIndex;
        vAlpha = appear * (1.0 - 0.85 * uScatter);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * appear * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 52.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.20) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export function createFairyMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWeight: { value: 0 },
      uScatter: { value: 0 },
      uTheme: { value: 0 },
      uYaw: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aTrailLag;
      attribute float aWingSide;
      attribute vec3 aRainbowColor;
      attribute vec3 aClassicColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uWeight;
      uniform float uScatter;
      uniform float uTheme;
      uniform float uYaw;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      vec3 fairyPath(float t) {
        float yNorm = 0.5 + 0.5 * sin(t * 0.42);
        float y = 0.90 + yNorm * 4.25 + 0.10 * sin(t * 3.1);
        float coneR = 2.18 * pow(1.0 - yNorm * 0.86, 0.90) + 0.65 + 0.12 * sin(t * 1.9);
        float angle = t * 1.15;
        return vec3(cos(angle) * coneR, y, sin(angle) * coneR);
      }

      void main() {
        float appear = smoothstep(0.02, 0.95, uWeight);
        float maxLag = 3.35;
        vec3 baseColor = mix(aRainbowColor, aClassicColor, uTheme);

        vec3 pos;
        float alphaOut;
        float sizeScale = 1.0;

        if (aTrailLag < 0.001) {
          // Fairy silhouette (head, torso, flapping pixie wings)
          vec3 local = position;
          if (abs(aWingSide) > 0.5) {
            float flap = sin(uTime * 15.0) * 0.48 * aWingSide;
            float cf = cos(flap);
            float sf = sin(flap);
            local.xz = vec2(local.x * cf - local.z * sf, local.x * sf + local.z * cf);
          }

          // Orient silhouette toward viewer azimuth so wings & pixie shape read clearly
          float cy = cos(uYaw);
          float sy = sin(uYaw);
          local.xz = vec2(local.x * cy + local.z * sy, -local.x * sy + local.z * cy);

          vec3 center = fairyPath(uTime);
          center.xz *= (1.0 + uScatter * 0.85);
          center.y += uScatter * 0.9;

          pos = center + local * appear;
          float twinkle = 0.92 + 0.12 * sin(uTime * 6.0 + aPhase);
          vColor = baseColor * twinkle;
          alphaOut = appear * (1.0 - 0.85 * uScatter);
        } else {
          // Flowing helical pixie-dust ribbon trace following the fairy's exact path
          float trailFrac = clamp(aTrailLag / maxLag, 0.0, 1.0);
          vec3 pastCenter = fairyPath(uTime - aTrailLag);
          pastCenter.xz *= (1.0 + uScatter * 0.85);
          pastCenter.y += uScatter * 0.9;

          vec3 spread = position * (0.28 + trailFrac * 1.55);
          spread.y -= 0.24 * trailFrac * trailFrac;
          spread.x += sin(uTime * 2.4 + aPhase) * 0.05 * trailFrac;
          spread.z += cos(uTime * 2.2 + aPhase * 1.3) * 0.05 * trailFrac;

          pos = pastCenter + spread;
          float twinkle = 0.72 + 0.36 * sin(uTime * 8.5 + aPhase * 2.0);
          vColor = baseColor * twinkle * (1.0 - trailFrac * 0.35);
          alphaOut = appear * pow(1.0 - trailFrac, 1.35) * (1.0 - 0.85 * uScatter);
          sizeScale = 1.0 - trailFrac * 0.45;
        }

        vCharIndex = aCharIndex;
        vAlpha = alphaOut;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * sizeScale * appear * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 1.5, 56.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.02) discard;
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTheme: { value: 0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uTheme;
      varying vec2 vUv;

      void main() {
        // Multi-harmonic rippling northern-lights curtains across the curved sky dome
        float angle = vUv.x * 6.2831853;
        float w1 = sin(angle * 3.0 + uTime * 0.18 + sin(angle * 2.0 - uTime * 0.11));
        float w2 = cos(angle * 5.0 - uTime * 0.23 + vUv.y * 3.5);
        float curtain = smoothstep(-0.3, 0.85, w1 * 0.6 + w2 * 0.4);

        // Vertical ribbon bands that fade smoothly at top and bottom horizons
        float vFade = smoothstep(0.0, 0.38, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float streaks = 0.55 + 0.45 * sin(angle * 14.0 + w1 * 2.4 + uTime * 0.35);

        vec3 rainbowAurora = mix(
          vec3(0.04, 0.52, 0.78),
          vec3(0.58, 0.16, 0.72),
          0.5 + 0.5 * sin(angle * 2.0 + uTime * 0.15)
        );
        vec3 classicAurora = mix(
          vec3(0.06, 0.58, 0.32),
          vec3(0.55, 0.42, 0.12),
          smoothstep(0.25, 0.85, vUv.y)
        );

        vec3 col = mix(rainbowAurora, classicAurora, uTheme);
        float alpha = curtain * vFade * streaks * 0.14;
        if (alpha < 0.005) discard;

        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createShootingStarsMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTheme: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aStartPos;
      attribute vec3 aDir;
      attribute float aCycleLen;
      attribute float aCycleOffset;
      attribute float aTrailFrac;
      attribute float aCharIndex;
      attribute float aSize;

      uniform float uTime;
      uniform float uTheme;
      uniform float uOpacity;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float tCycle = mod(uTime + aCycleOffset, aCycleLen);
        float duration = 1.12;
        float progress = tCycle / duration;

        if (progress > 1.0 || uOpacity < 0.01) {
          vAlpha = 0.0;
          vCharIndex = aCharIndex;
          vColor = vec3(0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        // Head moves across aStartPos -> aStartPos + aDir; tail trails smoothly behind
        float headT = progress;
        float trailLen = 0.28;
        float sampleT = headT - aTrailFrac * trailLen;
        if (sampleT < 0.0) {
          vAlpha = 0.0;
          vCharIndex = aCharIndex;
          vColor = vec3(0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        vec3 pos = aStartPos + aDir * sampleT;
        float envelope = smoothstep(0.0, 0.14, progress) * (1.0 - smoothstep(0.75, 1.0, progress));
        float tailFade = pow(1.0 - aTrailFrac, 1.75);

        vec3 headCol = mix(vec3(1.15, 1.32, 1.55), vec3(1.48, 1.26, 0.78), uTheme * 0.65);
        vec3 tailCol = mix(vec3(0.38, 0.85, 1.18), vec3(1.08, 0.82, 0.36), uTheme * 0.72);
        vColor = mix(headCol, tailCol, aTrailFrac);
        vCharIndex = aCharIndex;
        vAlpha = envelope * tailFade * 0.96 * uOpacity;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float ptSize = aSize * (1.0 - aTrailFrac * 0.52);
        gl_PointSize = clamp(ptSize * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 1.5, 48.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.02) discard;
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createCursorTrailMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec2 aVel;
      attribute float aBorn;
      attribute vec3 aColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float age = uTime - aBorn;
        float life = 0.68;

        if (age < 0.0 || age > life) {
          vAlpha = 0.0;
          vCharIndex = aCharIndex;
          vColor = vec3(0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        float t = age / life;
        float drag = (1.0 - exp(-age * 4.5)) / 4.5;
        vec2 ndc = position.xy + aVel * drag + vec2(0.0, -0.055 * age * age);

        float twinkle = 0.80 + 0.25 * sin(age * 22.0 + aPhase);
        float fade = (1.0 - smoothstep(0.18, 1.0, t)) * smoothstep(0.0, 0.07, t);

        vColor = aColor * twinkle;
        vCharIndex = aCharIndex;
        vAlpha = fade * 0.92;

        gl_Position = vec4(ndc, -0.9, 1.0);
        gl_PointSize = clamp(aSize * (1.0 - t * 0.55) * uPixelRatio, 2.0, 40.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.02) discard;
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
}

export const FIREWORK_SLOTS = 6;

export function createFireworksMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBurstOrigins: {
        value: Array.from({ length: FIREWORK_SLOTS }, () => new THREE.Vector3()),
      },
      uBurstTimes: { value: new Array(FIREWORK_SLOTS).fill(-99.0) },
      uBurstColors: {
        value: Array.from({ length: FIREWORK_SLOTS }, () => new THREE.Color(1, 0.8, 0.4)),
      },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aSlot;
      attribute vec3 aVelocity;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;
      attribute float aSparkle;

      uniform float uTime;
      uniform vec3 uBurstOrigins[6];
      uniform float uBurstTimes[6];
      uniform vec3 uBurstColors[6];
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        vec3 origin = vec3(0.0);
        float launchTime = -99.0;
        vec3 burstColor = vec3(1.0);

        // Constant-index loop for strict WebGL1/GLSL ES 1.00 compatibility
        for (int i = 0; i < 6; i++) {
          float match = 1.0 - step(0.5, abs(aSlot - float(i)));
          origin += uBurstOrigins[i] * match;
          launchTime += (uBurstTimes[i] + 99.0) * match;
          burstColor += (uBurstColors[i] - vec3(1.0)) * match;
        }

        float age = uTime - launchTime;
        if (age < 0.0 || age > 2.2) {
          vAlpha = 0.0;
          vCharIndex = aCharIndex;
          vColor = vec3(0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }

        // Exponential air drag + gentle gravity arc
        float drag = (1.0 - exp(-age * 2.35)) / 2.35;
        vec3 pos = origin + aVelocity * drag + vec3(0.0, -0.58 * age * age, 0.0);

        float fadeIn = smoothstep(0.0, 0.06, age);
        float fadeOut = 1.0 - smoothstep(0.95, 2.2, age);
        float shimmer = 0.72 + 0.34 * sin(age * 16.0 + aPhase);

        vec3 coreWhite = vec3(1.35, 1.32, 1.25);
        vColor = mix(burstColor, coreWhite, aSparkle * (1.0 - smoothstep(0.0, 0.65, age))) * shimmer;
        vCharIndex = aCharIndex;
        vAlpha = fadeIn * fadeOut;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float shrink = 1.0 - 0.35 * smoothstep(1.0, 2.2, age);
        gl_PointSize = clamp(aSize * shrink * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 56.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.02) discard;
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(vColor * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createSnowMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uHeight: { value: 11.5 },
      uFloorY: { value: -0.35 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aFallSpeed;
      attribute float aSwayAmp;
      attribute float aSwayFreq;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uOpacity;
      uniform float uHeight;
      uniform float uFloorY;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float yOffset = mod(position.y - uFloorY - uTime * aFallSpeed, uHeight);
        float y = uFloorY + yOffset;
        float x = position.x + sin(uTime * aSwayFreq + aPhase) * aSwayAmp;
        float z = position.z + cos(uTime * aSwayFreq * 0.85 + aPhase * 1.3) * aSwayAmp;

        float normY = yOffset / uHeight;
        float edgeFade = smoothstep(0.0, 0.12, normY) * (1.0 - smoothstep(0.86, 1.0, normY));

        vColor = vec3(0.75, 0.86, 1.0);
        vCharIndex = aCharIndex;
        vAlpha = edgeFade * uOpacity * 0.72;

        vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 2.0, 48.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.08) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

export function createStarfieldMaterial(atlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewportScale: { value: 360 },
      uAtlas: { value: atlas },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aColor;
      attribute float aCharIndex;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uViewportScale;

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float twinkle = 0.45 + 0.55 * sin(uTime * 1.45 + aPhase);
        vColor = aColor * (0.65 + 0.40 * twinkle);
        vCharIndex = aCharIndex;
        vAlpha = 0.35 + 0.50 * twinkle;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (uViewportScale / max(-mvPosition.z, 1.0)), 1.5, 36.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      ${ASCII_GLYPH_SAMPLING_GLSL}

      varying vec3 vColor;
      varying float vCharIndex;
      varying float vAlpha;

      void main() {
        float glyph = sampleAsciiGlyph(vCharIndex, gl_PointCoord);
        float alpha = glyph * vAlpha;
        if (alpha < 0.05) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}
