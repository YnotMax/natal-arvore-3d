import * as THREE from 'three';
import { CHAR_INDEX } from '../AsciiAtlas';
import { createAsciiMorphMaterial } from '../shaders';
import { computeScatterPosition, createRng } from '../utils';

interface GiftSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  rainbowBox: string;
  rainbowRibbon: string;
  classicBox: string;
  classicRibbon: string;
}

const GIFT_SPECS: GiftSpec[] = [
  {
    x: -1.45,
    z: 0.95,
    w: 0.68,
    h: 0.56,
    d: 0.62,
    yaw: 0.35,
    rainbowBox: '#00e5ff',
    rainbowRibbon: '#ff2ad4',
    classicBox: '#e02438',
    classicRibbon: '#ffd24a',
  },
  {
    x: 1.55,
    z: 0.85,
    w: 0.76,
    h: 0.64,
    d: 0.68,
    yaw: -0.45,
    rainbowBox: '#ff34d1',
    rainbowRibbon: '#ffe14d',
    classicBox: '#14a351',
    classicRibbon: '#ff2b3f',
  },
  {
    x: 0.15,
    z: 1.65,
    w: 0.6,
    h: 0.46,
    d: 0.54,
    yaw: 0.15,
    rainbowBox: '#24ff94',
    rainbowRibbon: '#00e5ff',
    classicBox: '#f2b738',
    classicRibbon: '#e62238',
  },
  {
    x: -1.75,
    z: -0.75,
    w: 0.66,
    h: 0.58,
    d: 0.64,
    yaw: -0.25,
    rainbowBox: '#9d6bff',
    rainbowRibbon: '#24ff94',
    classicBox: '#d41c32',
    classicRibbon: '#fff0bd',
  },
  {
    x: 1.68,
    z: -0.95,
    w: 0.62,
    h: 0.48,
    d: 0.56,
    yaw: 0.6,
    rainbowBox: '#ffd54a',
    rainbowRibbon: '#ff34d1',
    classicBox: '#198f46',
    classicRibbon: '#ffd24a',
  },
  {
    x: -0.55,
    z: -1.75,
    w: 0.72,
    h: 0.52,
    d: 0.6,
    yaw: -0.5,
    rainbowBox: '#00f2c3',
    rainbowRibbon: '#ffe14d',
    classicBox: '#b81d33',
    classicRibbon: '#ffd859',
  },
  {
    x: 0.75,
    z: -1.62,
    w: 0.54,
    h: 0.44,
    d: 0.52,
    yaw: 0.22,
    rainbowBox: '#ff6e40',
    rainbowRibbon: '#00f0ff',
    classicBox: '#e0a92d',
    classicRibbon: '#18a854',
  },
];

const BOX_CHARS = [
  CHAR_INDEX.HASH,
  CHAR_INDEX.PERCENT,
  CHAR_INDEX.X_UPPER,
  CHAR_INDEX.EQUALS,
  CHAR_INDEX.ZERO,
];

export interface GiftsLayerResult {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
}

export function createGiftsLayer(
  atlas: THREE.Texture,
  isMobile: boolean,
): GiftsLayerResult {
  const rng = createRng(77312);
  const floorY = -0.35;

  // Structured face grid + bow loops per gift box so surfaces look tightly packed and crisp
  const gridCols = isMobile ? 5 : 6;
  const gridRows = isMobile ? 4 : 5;
  const topCols = isMobile ? 5 : 6;
  const bowCount = isMobile ? 16 : 24;
  const perBox = gridCols * gridRows * 4 + topCols * topCols + bowCount;
  const total = perBox * GIFT_SPECS.length;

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

  let idx = 0;

  const pushPoint = (
    box: GiftSpec,
    lx: number,
    ly: number,
    lz: number,
    isRibbon: boolean,
    cs: number,
    sn: number,
  ) => {
    const wx = box.x + lx * cs - lz * sn;
    const wz = box.z + lx * sn + lz * cs;
    const wy = floorY + ly;

    const i3 = idx * 3;
    positions[i3] = wx;
    positions[i3 + 1] = wy;
    positions[i3 + 2] = wz;

    computeScatterPosition(rng, tmpScatter, 6.0, 16.0, 1.8);
    scatterPositions[i3] = tmpScatter[0];
    scatterPositions[i3 + 1] = tmpScatter[1];
    scatterPositions[i3 + 2] = tmpScatter[2];

    rCol.set(isRibbon ? box.rainbowRibbon : box.rainbowBox);
    const rBoost = isRibbon ? 1.15 : 0.85;
    rainbowColors[i3] = rCol.r * rBoost;
    rainbowColors[i3 + 1] = rCol.g * rBoost;
    rainbowColors[i3 + 2] = rCol.b * rBoost;

    cCol.set(isRibbon ? box.classicRibbon : box.classicBox);
    const cBoost = isRibbon ? 1.15 : 0.88;
    classicColors[i3] = cCol.r * cBoost;
    classicColors[i3 + 1] = cCol.g * cBoost;
    classicColors[i3 + 2] = cCol.b * cBoost;

    charIndices[idx] = isRibbon
      ? idx % 2 === 0
        ? CHAR_INDEX.STAR
        : CHAR_INDEX.PLUS
      : BOX_CHARS[Math.floor(rng() * BOX_CHARS.length)];
    sizes[idx] = isRibbon ? 0.165 + rng() * 0.04 : 0.135 + rng() * 0.04;
    phases[idx] = rng() * Math.PI * 2;
    kinds[idx] = isRibbon ? 0.9 : 0.3;
    idx++;
  };

  for (const box of GIFT_SPECS) {
    const cs = Math.cos(box.yaw);
    const sn = Math.sin(box.yaw);
    const hw = box.w * 0.5;
    const hd = box.d * 0.5;

    // 4 vertical side faces
    for (let face = 0; face < 4; face++) {
      for (let r = 0; r < gridRows; r++) {
        const vNorm = (r + 0.5) / gridRows + (rng() - 0.5) * 0.06;
        const ly = Math.max(0.02, Math.min(box.h - 0.01, vNorm * box.h));
        for (let c = 0; c < gridCols; c++) {
          const uNorm = ((c + 0.5) / gridCols) * 2 - 1 + (rng() - 0.5) * 0.08;
          if (face === 0) {
            const lz = uNorm * hd;
            pushPoint(box, hw, ly, lz, Math.abs(lz) < box.d * 0.14, cs, sn);
          } else if (face === 1) {
            const lz = uNorm * hd;
            pushPoint(box, -hw, ly, lz, Math.abs(lz) < box.d * 0.14, cs, sn);
          } else if (face === 2) {
            const lx = uNorm * hw;
            pushPoint(box, lx, ly, hd, Math.abs(lx) < box.w * 0.14, cs, sn);
          } else {
            const lx = uNorm * hw;
            pushPoint(box, lx, ly, -hd, Math.abs(lx) < box.w * 0.14, cs, sn);
          }
        }
      }
    }

    // Top face
    for (let r = 0; r < topCols; r++) {
      for (let c = 0; c < topCols; c++) {
        const lx = (((c + 0.5) / topCols) * 2 - 1 + (rng() - 0.5) * 0.08) * hw;
        const lz = (((r + 0.5) / topCols) * 2 - 1 + (rng() - 0.5) * 0.08) * hd;
        const isRibbon = Math.abs(lx) < box.w * 0.14 || Math.abs(lz) < box.d * 0.14;
        pushPoint(box, lx, box.h, lz, isRibbon, cs, sn);
      }
    }

    // Bow loops on top
    for (let b = 0; b < bowCount; b++) {
      const t = (b / bowCount) * Math.PI * 2;
      const loopR = 0.11 + rng() * 0.03;
      const side = b % 2 === 0 ? 1 : -1;
      const lx = Math.cos(t) * loopR * side * 0.9;
      const lz = Math.sin(t) * loopR * 0.55;
      const ly = box.h + Math.abs(Math.sin(t)) * 0.11;
      pushPoint(box, lx, ly, lz, true, cs, sn);
    }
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
    twinkleSpeed: 1.9,
    swirlStrength: 1.4,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'AsciiGifts';
  points.frustumCulled = false;

  return { points, material, geometry };
}
