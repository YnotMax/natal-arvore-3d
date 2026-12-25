import * as THREE from 'three';

export const ASCII_CHARS = [
  '%',
  'X',
  '#',
  '*',
  'o',
  '.',
  '0',
  '+',
  '@',
  '^',
  '=',
  ':',
  '~',
  'x',
  '&',
  '$',
] as const;

export const CHAR_INDEX = {
  PERCENT: 0,
  X_UPPER: 1,
  HASH: 2,
  STAR: 3,
  O_LOWER: 4,
  DOT: 5,
  ZERO: 6,
  PLUS: 7,
  AT: 8,
  CARET: 9,
  EQUALS: 10,
  COLON: 11,
  TILDE: 12,
  X_LOWER: 13,
  AMP: 14,
  DOLLAR: 15,
} as const;

const ATLAS_SIZE = 1024;
const GRID_SIZE = 4;
const CELL_SIZE = ATLAS_SIZE / GRID_SIZE;

function drawAtlasToCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 164px "JetBrains Mono", "Cascadia Code", "Consolas", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
  ctx.shadowBlur = 3;

  for (let i = 0; i < ASCII_CHARS.length; i++) {
    const col = i % GRID_SIZE;
    const row = Math.floor(i / GRID_SIZE);
    const cx = col * CELL_SIZE + CELL_SIZE * 0.5;
    const cy = row * CELL_SIZE + CELL_SIZE * 0.52;
    ctx.fillText(ASCII_CHARS[i], cx, cy);
  }
}

export function createAsciiAtlasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  drawAtlasToCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Align canvas top-to-bottom (y=0..1) directly with gl_PointCoord (0..1 top-to-bottom)
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return texture;
}

export function redrawAsciiAtlas(texture: THREE.CanvasTexture): void {
  const canvas = texture.image as HTMLCanvasElement | undefined;
  if (!canvas) return;
  drawAtlasToCanvas(canvas);
  texture.needsUpdate = true;
}
