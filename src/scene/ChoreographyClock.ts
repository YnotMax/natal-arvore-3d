export type ExperiencePhase = 'gift' | 'opening' | 'tree';

export interface ChoreographySnapshot {
  phase: ExperiencePhase;
  /** Seconds elapsed since the gift was tapped (0 while in gift phase) */
  t: number;
  /** 0..1 gift lid opening progress */
  giftLidOpen: number;
  /** 0..1 gift box visibility (fades out after vortex launches) */
  giftVisibility: number;
  /** 0..1 ascending light vortex intensity */
  vortexStrength: number;
  /** 0..1 ascending light vortex vertical progress */
  vortexProgress: number;
  /** 0..1 tree + star + gifts reveal from gift center */
  treeReveal: number;
  /** 0..1 golden spiral ribbon draw progress */
  ribbonProgress: number;
  /** 0..1 continuous light wave traveling up the tree */
  musicWave: number;
  /** 0..1 rhythmic beat pulse (synced to ~120 BPM Jingle Bells) */
  beatPulse: number;
  /** 0..1 number of characters to reveal for "FELIZ NATAL" text */
  snowTextProgress: number;
  /** True on the exact frame the star climax burst should trigger */
  triggerStarClimax: boolean;
  /** True on frames where a rhythmic ornament sparkle should fire */
  isClimaxWindow: boolean;
  /** Camera auto-rotate speed multiplier */
  rotateSpeed: number;
  /** Camera zoom factor (1 = ideal distance, < 1 closer) */
  cameraZoom: number;
  /** Whether bottom controls can fade in */
  showControls: boolean;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Master choreography clock inspired by NoelGreetings.
 * Syncs the gift opening -> light vortex -> tree formation -> golden ribbon ->
 * star climax -> "FELIZ NATAL" letter-by-letter reveal with the music beat.
 */
export class ChoreographyClock {
  private phase: ExperiencePhase = 'gift';
  private elapsedSinceOpen = 0;
  private starClimaxFired = false;
  private readonly reducedMotion: boolean;

  constructor(reducedMotion = false) {
    this.reducedMotion = reducedMotion;
  }

  public getPhase(): ExperiencePhase {
    return this.phase;
  }

  public startOpening(): void {
    if (this.phase !== 'gift') return;
    this.phase = this.reducedMotion ? 'tree' : 'opening';
    this.elapsedSinceOpen = this.reducedMotion ? 11.0 : 0;
    this.starClimaxFired = this.reducedMotion;
  }

  public update(delta: number, audioTime: number | null, isAudioPlaying: boolean): ChoreographySnapshot {
    if (this.phase === 'gift') {
      return {
        phase: 'gift',
        t: 0,
        giftLidOpen: 0,
        giftVisibility: 1,
        vortexStrength: 0,
        vortexProgress: 0,
        treeReveal: 0,
        ribbonProgress: 0,
        musicWave: 0,
        beatPulse: 0,
        snowTextProgress: 0,
        triggerStarClimax: false,
        isClimaxWindow: false,
        rotateSpeed: this.reducedMotion ? 0.15 : 0.45,
        cameraZoom: 0.72,
        showControls: false,
      };
    }

    this.elapsedSinceOpen += delta;
    const t = this.elapsedSinceOpen;

    if (this.phase === 'opening' && t >= 4.4) {
      this.phase = 'tree';
    }

    // Use real audio clock when playing for tight beat sync, otherwise fallback to choreography clock
    const musicClock = isAudioPlaying && audioTime !== null ? audioTime : t;
    // Jingle Bells is ~120 BPM (0.5s per beat, 2.0s per bar)
    const beatFrac = (musicClock * 2.0) % 1.0;
    const beatPulse = Math.pow(Math.max(0, 1.0 - beatFrac * 2.2), 2.0);
    const musicWave = (musicClock * 0.34) % 1.0;

    // 1. Gift opens (0.0s -> 1.1s) and fades out (1.4s -> 2.3s)
    const giftLidOpen = smoothstep(0.0, 1.1, t);
    const giftVisibility = 1.0 - smoothstep(1.35, 2.25, t);

    // 2. Light vortex shoots up from the box (0.25s -> 4.3s)
    const vortexProgress = smoothstep(0.25, 3.6, t);
    const vortexFadeIn = smoothstep(0.2, 0.75, t);
    const vortexFadeOut = 1.0 - smoothstep(3.2, 4.6, t);
    const vortexStrength = vortexFadeIn * vortexFadeOut;

    // 3. Tree assembles from the bottom up (1.0s -> 4.2s)
    const treeReveal = smoothstep(1.0, 4.2, t);

    // 4. Golden garland ribbon draws spirally around the tree (3.6s -> 7.4s)
    const ribbonProgress = smoothstep(3.6, 7.4, t);

    // 5. Star climax explosion around 7.5s
    let triggerStarClimax = false;
    if (!this.starClimaxFired && t >= 7.5) {
      this.starClimaxFired = true;
      triggerStarClimax = true;
    }
    const isClimaxWindow = t >= 7.2 && t <= 10.6;

    // 6. "FELIZ NATAL" text reveals letter by letter (7.8s -> 10.6s)
    const snowTextProgress = smoothstep(7.8, 10.6, t);

    // 7. Camera choreography: starts close on gift, pulls back for tree, slight lively push during climax
    const introPullback = smoothstep(0.8, 4.0, t);
    const climaxPush = smoothstep(7.0, 8.6, t) * (1.0 - smoothstep(10.2, 12.2, t));
    const cameraZoom = this.reducedMotion
      ? 1.0
      : 0.72 + introPullback * 0.28 - climaxPush * 0.11;

    const rotateSpeed = this.reducedMotion
      ? 0.2
      : isClimaxWindow
        ? 1.85
        : t < 4.2
          ? 1.55
          : 1.05 + beatPulse * 0.22;

    const showControls = t >= 4.4;

    return {
      phase: this.phase,
      t,
      giftLidOpen,
      giftVisibility,
      vortexStrength,
      vortexProgress,
      treeReveal,
      ribbonProgress,
      musicWave,
      beatPulse,
      snowTextProgress,
      triggerStarClimax,
      isClimaxWindow,
      rotateSpeed,
      cameraZoom,
      showControls,
    };
  }
}
