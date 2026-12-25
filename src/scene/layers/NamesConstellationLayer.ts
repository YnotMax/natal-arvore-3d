import * as THREE from 'three';
import type { TreeNameEntry } from '../../lib/supabaseNames';

interface NameSpriteItem {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  baseRadius: number;
  baseY: number;
  baseAngle: number;
  orbitSpeed: number;
  phase: number;
  baseScaleX: number;
  baseScaleY: number;
  isHighlighted: boolean;
  isBackground: boolean;
}

export interface NamesConstellationLayerResult {
  group: THREE.Group;
  setNames: (entries: TreeNameEntry[], highlightName: string | null) => void;
  update: (elapsed: number, reveal: number, scatter: number, audioEnergy: number, beatPulse: number) => void;
  dispose: () => void;
}

function createNameLabelTexture(
  label: string,
  accentHex: string,
  isHighlighted: boolean,
  isBackground: boolean,
): { texture: THREE.CanvasTexture; aspect: number } {
  const canvas = document.createElement('canvas');
  const width = 512;
  const height = 112;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);

    const text = `✦ ${label.toUpperCase()} ✦`;
    const fontSize = isHighlighted ? 40 : isBackground ? 30 : 34;
    ctx.font = `700 ${fontSize}px "JetBrains Mono", "Consolas", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle dark pill behind highlighted/tree names so they remain readable over glowing foliage
    if (!isBackground) {
      const textWidth = Math.min(width - 40, ctx.measureText(text).width + 44);
      const pillX = (width - textWidth) * 0.5;
      const pillY = height * 0.5 - 30;
      const pillH = 60;
      const r = 30;

      ctx.beginPath();
      ctx.moveTo(pillX + r, pillY);
      ctx.lineTo(pillX + textWidth - r, pillY);
      ctx.quadraticCurveTo(pillX + textWidth, pillY, pillX + textWidth, pillY + r);
      ctx.lineTo(pillX + textWidth, pillY + pillH - r);
      ctx.quadraticCurveTo(
        pillX + textWidth,
        pillY + pillH,
        pillX + textWidth - r,
        pillY + pillH,
      );
      ctx.lineTo(pillX + r, pillY + pillH);
      ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - r);
      ctx.lineTo(pillX, pillY + r);
      ctx.quadraticCurveTo(pillX, pillY, pillX + r, pillY);
      ctx.closePath();

      ctx.fillStyle = isHighlighted
        ? 'rgba(20, 14, 4, 0.72)'
        : 'rgba(5, 11, 28, 0.56)';
      ctx.fill();
      ctx.lineWidth = isHighlighted ? 2.5 : 1.5;
      ctx.strokeStyle = isHighlighted ? '#ffe07a' : accentHex;
      ctx.stroke();
    }

    ctx.shadowColor = isHighlighted ? '#ffd24a' : accentHex;
    ctx.shadowBlur = isHighlighted ? 18 : 12;
    ctx.fillStyle = isHighlighted
      ? '#fff6d1'
      : isBackground
        ? 'rgba(232, 240, 255, 0.78)'
        : '#fff3d6';
    ctx.fillText(text, width * 0.5, height * 0.52, width - 36);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return { texture, aspect: width / height };
}

/**
 * Renders every friend/colleague name as glowing 3D labels:
 * - Inner ring: orbiting gracefully around the tree canopy like floating name ornaments
 * - Outer constellation: drifting softly in the starry background so everyone is remembered
 */
export function createNamesConstellationLayer(isMobile: boolean): NamesConstellationLayerResult {
  const group = new THREE.Group();
  group.name = 'NamesConstellationLayer';

  let items: NameSpriteItem[] = [];
  const maxVisible = isMobile ? 22 : 36;

  const clearItems = () => {
    for (const item of items) {
      group.remove(item.sprite);
      item.material.dispose();
      item.texture.dispose();
    }
    items = [];
  };

  const setNames = (entries: TreeNameEntry[], highlightName: string | null) => {
    clearItems();

    // Deduplicate case-insensitively and keep the most recent entries if list grows large
    const seen = new Set<string>();
    const unique: TreeNameEntry[] = [];
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i];
      const k = e.nome.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      unique.push(e);
    }
    unique.reverse();

    const sliced = unique.slice(-maxVisible);
    const hlLower = highlightName?.trim().toLowerCase() ?? null;
    const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < sliced.length; i++) {
      const entry = sliced[i];
      const isHighlighted = Boolean(hlLower && entry.nome.trim().toLowerCase() === hlLower);
      // Alternate between tree-orbiting ornaments and starry background constellation
      const isBackground = !isHighlighted && i % 2 === 1;

      const { texture, aspect } = createNameLabelTexture(
        entry.nome,
        entry.cor || '#ffd166',
        isHighlighted,
        isBackground,
      );

      const material = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const sprite = new THREE.Sprite(material);
      const frac = sliced.length <= 1 ? 0.55 : i / Math.max(1, sliced.length - 1);

      let baseY: number;
      let baseRadius: number;
      let baseScaleY: number;
      let orbitSpeed: number;

      if (isHighlighted) {
        baseY = 3.15;
        baseRadius = 2.45;
        baseScaleY = 0.52;
        orbitSpeed = 0.24;
      } else if (!isBackground) {
        // Orbiting around the tree canopy
        baseY = 1.15 + frac * 3.55;
        const yNorm = (baseY - 0.5) / 5.0;
        baseRadius = 2.35 * Math.pow(1 - yNorm * 0.72, 0.85) + 0.55;
        baseScaleY = 0.38;
        orbitSpeed = 0.14 + (i % 3) * 0.03;
      } else {
        // Drifting softly in the deep background around the scene
        baseY = 1.0 + ((i * 1.37) % 5.2);
        baseRadius = 5.4 + (i % 4) * 1.15;
        baseScaleY = 0.44;
        orbitSpeed = -(0.06 + (i % 3) * 0.018);
      }

      const baseScaleX = baseScaleY * aspect;
      sprite.scale.set(baseScaleX, baseScaleY, 1);
      group.add(sprite);

      items.push({
        sprite,
        material,
        texture,
        baseRadius,
        baseY,
        baseAngle: i * GOLDEN_ANGLE,
        orbitSpeed,
        phase: i * 1.7,
        baseScaleX,
        baseScaleY,
        isHighlighted,
        isBackground,
      });
    }
  };

  const update = (
    elapsed: number,
    reveal: number,
    scatter: number,
    audioEnergy: number,
    beatPulse: number,
  ) => {
    const visibleFactor = Math.max(0, (reveal - 0.35) / 0.65);
    group.visible = visibleFactor > 0.01 && items.length > 0;
    if (!group.visible) return;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const angle = it.baseAngle + elapsed * it.orbitSpeed;
      const r = it.baseRadius * (1 + scatter * 0.55) + beatPulse * (it.isHighlighted ? 0.12 : 0.04);
      const bob = Math.sin(elapsed * 1.35 + it.phase) * 0.12;

      it.sprite.position.set(
        Math.cos(angle) * r,
        it.baseY + bob,
        Math.sin(angle) * r,
      );

      const pulseScale =
        1 +
        (it.isHighlighted ? beatPulse * 0.12 + audioEnergy * 0.08 : beatPulse * 0.05);
      it.sprite.scale.set(it.baseScaleX * pulseScale, it.baseScaleY * pulseScale, 1);

      const baseOpacity = it.isHighlighted ? 0.98 : it.isBackground ? 0.58 : 0.85;
      it.material.opacity = baseOpacity * visibleFactor * (1 - scatter * 0.45);
    }
  };

  const dispose = () => {
    clearItems();
  };

  return { group, setNames, update, dispose };
}
