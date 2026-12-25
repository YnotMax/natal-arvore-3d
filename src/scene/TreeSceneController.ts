import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { TreeNameEntry } from '../lib/supabaseNames';
import type { SceneControlState } from '../types';
import {
  createAsciiAtlasTexture,
  redrawAsciiAtlas,
} from './AsciiAtlas';
import { AudioReactor, type AudioBands } from './AudioReactor';
import {
  ChoreographyClock,
  type ChoreographySnapshot,
  type ExperiencePhase,
} from './ChoreographyClock';
import { createMotifBackdropMaterial } from './shaders';
import { createBellLayer } from './layers/BellLayer';
import { createCursorTrailLayer, type CursorTrailLayerResult } from './layers/CursorTrailLayer';
import { createFairyLayer } from './layers/FairyLayer';
import { createFireworksLayer, type FireworksLayerResult } from './layers/FireworksLayer';
import { createFloorLayer } from './layers/FloorLayer';
import { createGiftsLayer } from './layers/GiftsLayer';
import { createGoldenRibbonLayer } from './layers/GoldenRibbonLayer';
import { createLightVortexLayer } from './layers/LightVortexLayer';
import {
  createNamesConstellationLayer,
  type NamesConstellationLayerResult,
} from './layers/NamesConstellationLayer';
import { createOpeningGiftLayer, type OpeningGiftLayerResult } from './layers/OpeningGiftLayer';
import { createReindeerLayer } from './layers/ReindeerLayer';
import { createSantaLayer } from './layers/SantaLayer';
import { createSkyEffectsLayer } from './layers/SkyEffectsLayer';
import { createSleighLayer } from './layers/SleighLayer';
import { createSnowflakeLayer } from './layers/SnowflakeLayer';
import { createSnowLayer } from './layers/SnowLayer';
import { createStarfieldLayer } from './layers/StarfieldLayer';
import { createStarTopperLayer } from './layers/StarTopperLayer';
import { createTreeLayer } from './layers/TreeLayer';

export interface ChoreographyUiUpdate {
  phase: ExperiencePhase;
  snowTextProgress: number;
  showControls: boolean;
}

export interface AudioClockSample {
  currentTime: number;
  isPlaying: boolean;
  element: HTMLAudioElement | null;
}

export class TreeSceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly bloomPass: UnrealBloomPass;
  private readonly timer: THREE.Timer;
  private readonly atlasTexture: THREE.CanvasTexture;
  private readonly isMobile: boolean;
  private readonly choreography: ChoreographyClock;
  private readonly audioReactor: AudioReactor;
  private readonly openingGift: OpeningGiftLayerResult;
  private readonly namesConstellation: NamesConstellationLayerResult;
  private readonly vortexMat: THREE.ShaderMaterial;
  private readonly vortexPoints: THREE.Points;
  private readonly ribbonMat: THREE.ShaderMaterial;
  private readonly ribbonPoints: THREE.Points;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];

  private readonly treeMat: THREE.ShaderMaterial;
  private readonly starMat: THREE.ShaderMaterial;
  private readonly giftsMat: THREE.ShaderMaterial;
  private readonly floorDiscMat: THREE.ShaderMaterial;
  private readonly floorRingsMat: THREE.ShaderMaterial;
  private readonly auroraMat: THREE.ShaderMaterial;
  private readonly shootingStarsMat: THREE.ShaderMaterial;
  private readonly shootingStarsPoints: THREE.Points;

  private readonly motifBackdropMat: THREE.ShaderMaterial;
  private readonly motifBackdropMesh: THREE.Mesh;

  private readonly reindeerMat: THREE.ShaderMaterial;
  private readonly reindeerPoints: THREE.Points;
  private readonly fairyMat: THREE.ShaderMaterial;
  private readonly fairyPoints: THREE.Points;
  private readonly snowflakeMat: THREE.ShaderMaterial;
  private readonly snowflakePoints: THREE.Points;
  private readonly bellMat: THREE.ShaderMaterial;
  private readonly bellPoints: THREE.Points;
  private readonly santaMat: THREE.ShaderMaterial;
  private readonly santaPoints: THREE.Points;
  private readonly sleighMat: THREE.ShaderMaterial;
  private readonly sleighPoints: THREE.Points;

  private readonly snowMat: THREE.ShaderMaterial;
  private readonly snowPoints: THREE.Points;
  private readonly starfieldMat: THREE.ShaderMaterial;
  private readonly fireworks: FireworksLayerResult;
  private readonly cursorTrail: CursorTrailLayerResult;

  private targetScatter = 0;
  private targetTheme = 1;
  private targetReindeer = 0;
  private targetFairy = 0;
  private targetSnowflake = 0;
  private targetBell = 0;
  private targetSanta = 0;
  private targetSleigh = 0;
  private targetSnow = 1;
  private targetMeteors = 1;

  private currentScatter = 0;
  private currentTheme = 1;
  private currentReindeer = 0;
  private currentFairy = 0;
  private currentSnowflake = 0;
  private currentBell = 0;
  private currentSanta = 0;
  private currentSleigh = 0;
  private currentSnow = 1;
  private currentMeteors = 1;

  private pixelRatio = 1;
  private viewportScale = 360;
  private disposed = false;

  // Pre-allocated temporaries for zero-allocation click unprojection & cursor trail
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastTrailX = 0;
  private lastTrailY = 0;
  private hasTrailPoint = false;
  private lastIdealDistance = 12.8;
  private userHasOrbited = false;
  private lastBeatFireworkTime = -10;
  private onCanvasTap: (() => boolean) | null = null;
  private audioProvider: (() => AudioClockSample) | null = null;
  private onChoreographyChange: ((u: ChoreographyUiUpdate) => void) | null = null;
  private lastUiPhase: ExperiencePhase = 'gift';
  private lastUiSnowProgress = -1;
  private lastUiShowControls = false;
  private readonly tmpNdc = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpHit = new THREE.Vector3();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly starTopPos = new THREE.Vector3(0, 5.78, 0);
  private readonly giftBurstPos = new THREE.Vector3(0, 1.9, 0);

  private readonly resizeObserver: ResizeObserver;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;
  private readonly onVisibilityChangeBound: () => void;
  private readonly onControlsStartBound: () => void;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;

  constructor(container: HTMLElement, initialState: SceneControlState) {
    this.container = container;
    this.isMobile =
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      window.innerWidth < 768;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.choreography = new ChoreographyClock(reducedMotion);
    this.audioReactor = new AudioReactor();

    this.applyState(initialState);
    this.currentScatter = this.targetScatter;
    this.currentTheme = this.targetTheme;
    this.currentReindeer = this.targetReindeer;
    this.currentFairy = this.targetFairy;
    this.currentSnowflake = this.targetSnowflake;
    this.currentBell = this.targetBell;
    this.currentSanta = this.targetSanta;
    this.currentSleigh = this.targetSleigh;
    this.currentSnow = this.targetSnow;
    this.currentMeteors = this.targetMeteors;

    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#030816');

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 120);
    this.lastIdealDistance = this.computeIdealDistance(aspect, height);
    this.camera.position.set(0, 2.75, this.lastIdealDistance * 0.72);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.15;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 28;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.target.set(0, 2.55, 0);

    // Post-processing pipeline with HalfFloat render target + UnrealBloomPass + OutputPass
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 0,
    });
    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.24,
      0.88,
    );
    const outputPass = new OutputPass();

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);

    // Shared ASCII atlas texture
    this.atlasTexture = createAsciiAtlasTexture();
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!this.disposed) {
          redrawAsciiAtlas(this.atlasTexture);
        }
      });
    }

    // Build sky & scene layers
    const skyEffects = createSkyEffectsLayer(this.atlasTexture);
    this.auroraMat = skyEffects.auroraMaterial;
    this.shootingStarsMat = skyEffects.shootingStarsMaterial;
    this.shootingStarsPoints = skyEffects.shootingStarsPoints;
    this.geometries.push(skyEffects.auroraGeometry, skyEffects.shootingStarsGeometry);
    this.materials.push(skyEffects.auroraMaterial, skyEffects.shootingStarsMaterial);
    this.scene.add(skyEffects.auroraMesh, skyEffects.shootingStarsPoints);

    const starfield = createStarfieldLayer(this.atlasTexture, this.isMobile);
    this.starfieldMat = starfield.material;
    this.geometries.push(starfield.geometry);
    this.materials.push(starfield.material);
    this.scene.add(starfield.points);

    const floor = createFloorLayer(this.atlasTexture, this.isMobile);
    this.floorDiscMat = floor.glowDiscMaterial;
    this.floorRingsMat = floor.ringsMaterial;
    this.geometries.push(floor.glowDiscGeometry, floor.ringsGeometry);
    this.materials.push(floor.glowDiscMaterial, floor.ringsMaterial);
    this.scene.add(floor.glowDiscMesh, floor.ringsPoints);

    const tree = createTreeLayer(this.atlasTexture, this.isMobile);
    this.treeMat = tree.material;
    this.geometries.push(tree.geometry);
    this.materials.push(tree.material);
    this.scene.add(tree.points);

    const starTopper = createStarTopperLayer(this.atlasTexture, this.isMobile);
    this.starMat = starTopper.material;
    this.geometries.push(starTopper.geometry);
    this.materials.push(starTopper.material);
    this.scene.add(starTopper.points);

    const gifts = createGiftsLayer(this.atlasTexture, this.isMobile);
    this.giftsMat = gifts.material;
    this.geometries.push(gifts.geometry);
    this.materials.push(gifts.material);
    this.scene.add(gifts.points);

    // Opening gift box + ascending light vortex + choreographed golden spiral ribbon
    this.openingGift = createOpeningGiftLayer();
    this.scene.add(this.openingGift.group);

    const vortex = createLightVortexLayer(this.atlasTexture, this.isMobile);
    this.vortexMat = vortex.material;
    this.vortexPoints = vortex.points;
    this.geometries.push(vortex.geometry);
    this.materials.push(vortex.material);
    this.scene.add(vortex.points);

    const ribbon = createGoldenRibbonLayer(this.atlasTexture, this.isMobile);
    this.ribbonMat = ribbon.material;
    this.ribbonPoints = ribbon.points;
    this.geometries.push(ribbon.geometry);
    this.materials.push(ribbon.material);
    this.scene.add(ribbon.points);

    this.namesConstellation = createNamesConstellationLayer(this.isMobile);
    this.scene.add(this.namesConstellation.group);

    // Soft dark Gaussian pocket behind interior motifs (order 9 < motif order 10) for crisp zero-clash contrast
    const backdropGeo = new THREE.PlaneGeometry(3.1, 3.9);
    this.motifBackdropMat = createMotifBackdropMaterial();
    this.motifBackdropMesh = new THREE.Mesh(backdropGeo, this.motifBackdropMat);
    this.motifBackdropMesh.position.set(0, 2.08, 0);
    this.motifBackdropMesh.renderOrder = 9;
    this.motifBackdropMesh.frustumCulled = false;
    this.motifBackdropMesh.visible = false;
    this.geometries.push(backdropGeo);
    this.materials.push(this.motifBackdropMat);
    this.scene.add(this.motifBackdropMesh);

    const reindeer = createReindeerLayer(this.atlasTexture, this.isMobile);
    this.reindeerMat = reindeer.material;
    this.reindeerPoints = reindeer.points;
    this.geometries.push(reindeer.geometry);
    this.materials.push(reindeer.material);
    this.scene.add(reindeer.points);

    const fairy = createFairyLayer(this.atlasTexture, this.isMobile);
    this.fairyMat = fairy.material;
    this.fairyPoints = fairy.points;
    this.geometries.push(fairy.geometry);
    this.materials.push(fairy.material);
    this.scene.add(fairy.points);

    const snowflake = createSnowflakeLayer(this.atlasTexture, this.isMobile);
    this.snowflakeMat = snowflake.material;
    this.snowflakePoints = snowflake.points;
    this.geometries.push(snowflake.geometry);
    this.materials.push(snowflake.material);
    this.scene.add(snowflake.points);

    const bell = createBellLayer(this.atlasTexture, this.isMobile);
    this.bellMat = bell.material;
    this.bellPoints = bell.points;
    this.geometries.push(bell.geometry);
    this.materials.push(bell.material);
    this.scene.add(bell.points);

    const santa = createSantaLayer(this.atlasTexture, this.isMobile);
    this.santaMat = santa.material;
    this.santaPoints = santa.points;
    this.geometries.push(santa.geometry);
    this.materials.push(santa.material);
    this.scene.add(santa.points);

    const sleigh = createSleighLayer(this.atlasTexture, this.isMobile);
    this.sleighMat = sleigh.material;
    this.sleighPoints = sleigh.points;
    this.geometries.push(sleigh.geometry);
    this.materials.push(sleigh.material);
    this.scene.add(sleigh.points);

    this.fireworks = createFireworksLayer(this.atlasTexture, this.isMobile);
    this.geometries.push(this.fireworks.geometry);
    this.materials.push(this.fireworks.material);
    this.scene.add(this.fireworks.points);

    const snow = createSnowLayer(this.atlasTexture, this.isMobile);
    this.snowMat = snow.material;
    this.snowPoints = snow.points;
    this.geometries.push(snow.geometry);
    this.materials.push(snow.material);
    this.scene.add(snow.points);

    this.cursorTrail = createCursorTrailLayer(this.atlasTexture);
    this.geometries.push(this.cursorTrail.geometry);
    this.materials.push(this.cursorTrail.material);
    this.scene.add(this.cursorTrail.points);

    this.updateViewportUniforms(height);
    const initialSnap = this.choreography.update(0, null, false);
    this.syncUniforms(0, initialSnap, {
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
      beatHit: 0,
      isLive: false,
    });

    // Timer & animation loop
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.renderer.setAnimationLoop(null);
    };
    this.onContextRestoredBound = () => {
      if (!this.disposed && document.visibilityState !== 'hidden') {
        this.renderer.setAnimationLoop(this.animate);
      }
    };
    this.onVisibilityChangeBound = () => {
      if (this.disposed) return;
      if (document.visibilityState === 'hidden') {
        this.renderer.setAnimationLoop(null);
      } else {
        this.renderer.setAnimationLoop(this.animate);
      }
    };
    this.onControlsStartBound = () => {
      if (this.choreography.getPhase() !== 'gift') {
        this.userHasOrbited = true;
      }
    };
    this.controls.addEventListener('start', this.onControlsStartBound);

    // Tap/click on sky launches an ASCII firework burst without interfering with orbit drags
    this.onPointerDownBound = (e: PointerEvent) => {
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
    };
    this.onPointerUpBound = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const distSq =
        (e.clientX - this.pointerDownX) ** 2 + (e.clientY - this.pointerDownY) ** 2;
      if (distSq > 36) return; // User dragged to orbit

      if (this.onCanvasTap && this.onCanvasTap()) {
        return; // Tap consumed (e.g. opening gift or restoring hidden controls)
      }

      if (this.choreography.getPhase() === 'gift') {
        return;
      }

      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.tmpNdc.set(ndcX, ndcY, 0.5).unproject(this.camera);
      this.tmpDir.subVectors(this.tmpNdc, this.camera.position).normalize();
      this.tmpHit.copy(this.camera.position).addScaledVector(this.tmpDir, 15.0);
      this.tmpHit.y = Math.max(0.4, this.tmpHit.y);

      this.fireworks.triggerAt(
        this.tmpHit,
        this.targetTheme > 0.5,
        this.timer.getElapsed(),
      );
    };

    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.hasTrailPoint) {
        this.lastTrailX = e.clientX;
        this.lastTrailY = e.clientY;
        this.hasTrailPoint = true;
        return;
      }

      const dx = e.clientX - this.lastTrailX;
      const dy = e.clientY - this.lastTrailY;
      if (dx * dx + dy * dy < 36) return;

      this.lastTrailX = e.clientX;
      this.lastTrailY = e.clientY;

      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const vx = Math.max(-0.35, Math.min(0.35, (dx / rect.width) * 4.5));
      const vy = Math.max(-0.35, Math.min(0.35, (-dy / rect.height) * 4.5));

      this.cursorTrail.spawn(
        ndcX,
        ndcY,
        vx,
        vy,
        this.targetTheme > 0.5,
        this.timer.getElapsed(),
      );
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    dom.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    void this.renderer.compileAsync(this.scene, this.camera).finally(() => {
      if (!this.disposed) {
        this.renderer.setAnimationLoop(this.animate);
      }
    });
  }

  public setOnCanvasTap(cb: (() => boolean) | null): void {
    this.onCanvasTap = cb;
  }

  public setAudioProvider(cb: (() => AudioClockSample) | null): void {
    this.audioProvider = cb;
  }

  public setOnChoreographyChange(cb: ((u: ChoreographyUiUpdate) => void) | null): void {
    this.onChoreographyChange = cb;
  }

  public openGift(): void {
    if (this.disposed || this.choreography.getPhase() !== 'gift') return;
    this.choreography.startOpening();
    this.fireworks.triggerAt(this.giftBurstPos, true, this.timer.getElapsed());
  }

  public setNames(entries: TreeNameEntry[], highlightName: string | null): void {
    if (this.disposed) return;
    this.namesConstellation.setNames(entries, highlightName);
  }

  public celebrateNewName(): void {
    if (this.disposed) return;
    this.fireworks.triggerAt(this.starTopPos, true, this.timer.getElapsed());
  }

  private computeIdealDistance(aspect: number, cssHeight: number): number {
    if (aspect < 0.72) {
      return Math.min(20.5, Math.max(15.2, 11.4 / Math.max(aspect, 0.42)));
    }
    if (aspect < 1.15) {
      const t = (aspect - 0.72) / (1.15 - 0.72);
      return 15.2 * (1 - t) + 13.0 * t;
    }
    return cssHeight < 500 ? 13.8 : 12.6;
  }

  public applyState(state: SceneControlState): void {
    this.targetScatter = state.isScattered ? 1 : 0;
    this.targetTheme = state.theme === 'classic' ? 1 : 0;
    this.targetReindeer = state.motif === 'reindeer' ? 1 : 0;
    this.targetFairy = state.motif === 'fairy' ? 1 : 0;
    this.targetSnowflake = state.motif === 'snowflake' ? 1 : 0;
    this.targetBell = state.motif === 'bell' ? 1 : 0;
    this.targetSanta = state.motif === 'santa' ? 1 : 0;
    this.targetSleigh = state.motif === 'sleigh' ? 1 : 0;
    this.targetSnow = state.showSnow ? 1 : 0;
    this.targetMeteors = state.showMeteors ? 1 : 0;
  }

  public triggerFirework(): void {
    if (this.disposed) return;
    this.fireworks.triggerRandom(
      this.targetTheme > 0.5,
      this.timer.getElapsed(),
      this.camera.position,
      this.controls.target,
    );
  }

  private updateViewportUniforms(cssHeight: number): void {
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    this.viewportScale = cssHeight / (2 * Math.tan(fovRad * 0.5));

    for (const mat of this.materials) {
      if (mat.uniforms.uPixelRatio) {
        mat.uniforms.uPixelRatio.value = this.pixelRatio;
      }
      if (mat.uniforms.uViewportScale) {
        mat.uniforms.uViewportScale.value = this.viewportScale;
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth || window.innerWidth, 1);
    const height = Math.max(this.container.clientHeight || window.innerHeight, 1);
    const aspect = width / height;

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const newIdeal = this.computeIdealDistance(aspect, height);
    if (Math.abs(newIdeal - this.lastIdealDistance) > 0.35 && this.lastIdealDistance > 0) {
      const ratio = newIdeal / this.lastIdealDistance;
      this.tmpOffset.subVectors(this.camera.position, this.controls.target).multiplyScalar(ratio);
      this.camera.position.copy(this.controls.target).add(this.tmpOffset);
      this.lastIdealDistance = newIdeal;
    }

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(width, height);

    this.updateViewportUniforms(height);
  }

  private syncUniforms(elapsed: number, snap: ChoreographySnapshot, bands: AudioBands): void {
    const combinedBeat = bands.isLive
      ? Math.min(1, snap.beatPulse * 0.35 + bands.beatHit * 0.75 + bands.bass * 0.35)
      : snap.beatPulse;

    this.openingGift.update(elapsed, snap.giftLidOpen, snap.giftVisibility);
    this.namesConstellation.update(
      elapsed,
      snap.treeReveal,
      this.currentScatter,
      bands.energy,
      combinedBeat,
    );

    this.vortexMat.uniforms.uTime.value = elapsed;
    this.vortexMat.uniforms.uStrength.value = snap.vortexStrength;
    this.vortexMat.uniforms.uProgress.value = snap.vortexProgress;
    this.vortexPoints.visible = snap.vortexStrength > 0.005;

    this.ribbonMat.uniforms.uTime.value = elapsed;
    this.ribbonMat.uniforms.uProgress.value = snap.ribbonProgress;
    this.ribbonMat.uniforms.uScatter.value = this.currentScatter;
    this.ribbonMat.uniforms.uMusicWave.value = snap.musicWave;
    this.ribbonMat.uniforms.uBeatPulse.value = combinedBeat;
    this.ribbonPoints.visible = snap.ribbonProgress > 0.005;

    this.auroraMat.uniforms.uTime.value = elapsed;
    this.auroraMat.uniforms.uTheme.value = this.currentTheme;

    this.shootingStarsMat.uniforms.uTime.value = elapsed;
    this.shootingStarsMat.uniforms.uTheme.value = this.currentTheme;
    this.shootingStarsMat.uniforms.uOpacity.value = this.currentMeteors;
    this.shootingStarsPoints.visible = this.currentMeteors > 0.005;

    this.cursorTrail.material.uniforms.uTime.value = elapsed;

    this.starfieldMat.uniforms.uTime.value = elapsed;

    this.floorDiscMat.uniforms.uTime.value = elapsed;
    this.floorDiscMat.uniforms.uTheme.value = this.currentTheme;
    this.floorDiscMat.uniforms.uScatter.value = this.currentScatter;

    this.floorRingsMat.uniforms.uTime.value = elapsed;
    this.floorRingsMat.uniforms.uTheme.value = this.currentTheme;
    this.floorRingsMat.uniforms.uScatter.value = this.currentScatter;

    const motifReveal = Math.max(0, (snap.treeReveal - 0.55) / 0.45);
    const interiorDim =
      Math.max(
        this.currentReindeer,
        this.currentSnowflake,
        this.currentBell,
        this.currentSanta,
      ) * motifReveal;

    this.motifBackdropMat.uniforms.uWeight.value = interiorDim;
    this.motifBackdropMat.uniforms.uScatter.value = this.currentScatter;
    this.motifBackdropMesh.quaternion.copy(this.camera.quaternion);
    this.motifBackdropMesh.visible = interiorDim > 0.005 && this.currentScatter < 0.95;

    for (const mat of [this.treeMat, this.starMat, this.giftsMat]) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uScatter.value = this.currentScatter;
      mat.uniforms.uTheme.value = this.currentTheme;
      mat.uniforms.uReindeer.value = interiorDim;
      mat.uniforms.uReveal.value = snap.treeReveal;
      mat.uniforms.uMusicWave.value = snap.musicWave;
      mat.uniforms.uBeatPulse.value = combinedBeat;
      mat.uniforms.uAudioBass.value = bands.bass;
      mat.uniforms.uAudioTreble.value = bands.treble;
    }

    const yaw = Math.atan2(this.camera.position.x, this.camera.position.z) - 0.14;

    this.reindeerMat.uniforms.uTime.value = elapsed;
    this.reindeerMat.uniforms.uWeight.value = this.currentReindeer * motifReveal;
    this.reindeerMat.uniforms.uScatter.value = this.currentScatter;
    this.reindeerMat.uniforms.uYaw.value = yaw;
    this.reindeerPoints.visible = this.currentReindeer * motifReveal > 0.005;

    this.fairyMat.uniforms.uTime.value = elapsed;
    this.fairyMat.uniforms.uWeight.value = this.currentFairy * motifReveal;
    this.fairyMat.uniforms.uScatter.value = this.currentScatter;
    this.fairyMat.uniforms.uTheme.value = this.currentTheme;
    this.fairyMat.uniforms.uYaw.value = yaw;
    this.fairyPoints.visible = this.currentFairy * motifReveal > 0.005;

    this.snowflakeMat.uniforms.uTime.value = elapsed;
    this.snowflakeMat.uniforms.uWeight.value = this.currentSnowflake * motifReveal;
    this.snowflakeMat.uniforms.uScatter.value = this.currentScatter;
    this.snowflakeMat.uniforms.uYaw.value = yaw;
    this.snowflakePoints.visible = this.currentSnowflake * motifReveal > 0.005;

    this.bellMat.uniforms.uTime.value = elapsed;
    this.bellMat.uniforms.uWeight.value = this.currentBell * motifReveal;
    this.bellMat.uniforms.uScatter.value = this.currentScatter;
    this.bellMat.uniforms.uYaw.value = yaw;
    this.bellPoints.visible = this.currentBell * motifReveal > 0.005;

    this.santaMat.uniforms.uTime.value = elapsed;
    this.santaMat.uniforms.uWeight.value = this.currentSanta * motifReveal;
    this.santaMat.uniforms.uScatter.value = this.currentScatter;
    this.santaMat.uniforms.uYaw.value = yaw;
    this.santaPoints.visible = this.currentSanta * motifReveal > 0.005;

    this.sleighMat.uniforms.uTime.value = elapsed;
    this.sleighMat.uniforms.uWeight.value = this.currentSleigh * motifReveal;
    this.sleighMat.uniforms.uScatter.value = this.currentScatter;
    this.sleighPoints.visible = this.currentSleigh * motifReveal > 0.005;

    this.fireworks.material.uniforms.uTime.value = elapsed;

    this.snowMat.uniforms.uTime.value = elapsed;
    this.snowMat.uniforms.uOpacity.value = this.currentSnow;
    this.snowPoints.visible = this.currentSnow > 0.005;
  }

  private readonly animate = (): void => {
    if (this.disposed) return;

    this.timer.update();
    const delta = Math.min(this.timer.getDelta(), 0.1);
    const elapsed = this.timer.getElapsed();

    const audioSample = this.audioProvider?.() ?? null;
    if (audioSample?.element && audioSample.isPlaying) {
      this.audioReactor.connect(audioSample.element);
    }
    const bands = this.audioReactor.sample(delta, Boolean(audioSample?.isPlaying));

    const snap = this.choreography.update(
      delta,
      audioSample ? audioSample.currentTime : null,
      audioSample ? audioSample.isPlaying : false,
    );

    if (snap.triggerStarClimax) {
      this.fireworks.triggerAt(this.starTopPos, true, elapsed);
    } else if (
      snap.phase === 'tree' &&
      snap.t > 11.5 &&
      bands.isLive &&
      bands.beatHit > 0.62 &&
      elapsed - this.lastBeatFireworkTime > 3.6
    ) {
      // Rhythmic automatic firework burst on strong musical drops
      this.lastBeatFireworkTime = elapsed;
      this.fireworks.triggerRandom(true, elapsed, this.camera.position, this.controls.target);
    }

    // Subtle, controlled bloom lift reacting to real bass + beat hits (never washes out)
    this.bloomPass.strength = Math.min(
      0.38,
      0.22 +
        snap.beatPulse * 0.03 +
        bands.bass * 0.07 +
        bands.beatHit * 0.05 +
        (snap.isClimaxWindow ? 0.04 : 0),
    );

    // Camera choreography (disabled once user manually drags/zooms)
    this.controls.autoRotateSpeed = snap.rotateSpeed + bands.energy * 0.35;
    const targetY = snap.phase === 'gift' ? 1.45 : 2.55;
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, targetY, 2.4, delta);

    if (!this.userHasOrbited) {
      const desiredDist = this.lastIdealDistance * snap.cameraZoom;
      this.tmpOffset.subVectors(this.camera.position, this.controls.target);
      const currentDist = Math.max(0.001, this.tmpOffset.length());
      const nextDist = THREE.MathUtils.damp(currentDist, desiredDist, 2.2, delta);
      this.tmpOffset.multiplyScalar(nextDist / currentDist);
      this.camera.position.copy(this.controls.target).add(this.tmpOffset);
    }

    this.currentScatter = THREE.MathUtils.damp(this.currentScatter, this.targetScatter, 2.7, delta);
    this.currentTheme = THREE.MathUtils.damp(this.currentTheme, this.targetTheme, 3.2, delta);
    this.currentReindeer = THREE.MathUtils.damp(this.currentReindeer, this.targetReindeer, 3.6, delta);
    this.currentFairy = THREE.MathUtils.damp(this.currentFairy, this.targetFairy, 3.6, delta);
    this.currentSnowflake = THREE.MathUtils.damp(this.currentSnowflake, this.targetSnowflake, 3.6, delta);
    this.currentBell = THREE.MathUtils.damp(this.currentBell, this.targetBell, 3.6, delta);
    this.currentSanta = THREE.MathUtils.damp(this.currentSanta, this.targetSanta, 3.6, delta);
    this.currentSleigh = THREE.MathUtils.damp(this.currentSleigh, this.targetSleigh, 3.6, delta);
    this.currentSnow = THREE.MathUtils.damp(this.currentSnow, this.targetSnow, 4.2, delta);
    this.currentMeteors = THREE.MathUtils.damp(this.currentMeteors, this.targetMeteors, 4.2, delta);

    this.controls.update(delta);
    this.syncUniforms(elapsed, snap, bands);
    this.composer.render();

    // Notify React UI only when discrete values change (keeps React idle at 60fps)
    const quantizedSnow = Math.round(snap.snowTextProgress * 40) / 40;
    if (
      this.onChoreographyChange &&
      (snap.phase !== this.lastUiPhase ||
        quantizedSnow !== this.lastUiSnowProgress ||
        snap.showControls !== this.lastUiShowControls)
    ) {
      this.lastUiPhase = snap.phase;
      this.lastUiSnowProgress = quantizedSnow;
      this.lastUiShowControls = snap.showControls;
      this.onChoreographyChange({
        phase: snap.phase,
        snowTextProgress: quantizedSnow,
        showControls: snap.showControls,
      });
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    dom.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    this.controls.removeEventListener('start', this.onControlsStartBound);

    this.openingGift.dispose();
    this.namesConstellation.dispose();
    this.audioReactor.dispose();

    this.timer.dispose();
    this.controls.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
    this.bloomPass.dispose();

    for (const geo of this.geometries) {
      geo.dispose();
    }
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.atlasTexture.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
