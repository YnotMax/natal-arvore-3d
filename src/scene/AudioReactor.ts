export interface AudioBands {
  /** 0..1 low frequency energy (kick/bass) */
  bass: number;
  /** 0..1 mid frequency energy (melody/chords) */
  mid: number;
  /** 0..1 high frequency energy (bells/shimmer) */
  treble: number;
  /** 0..1 overall energy */
  energy: number;
  /** 0..1 transient beat hit detected when bass spikes above rolling average */
  beatHit: number;
  /** True when real FFT data is active */
  isLive: boolean;
}

const EMPTY_BANDS: AudioBands = {
  bass: 0,
  mid: 0,
  treble: 0,
  energy: 0,
  beatHit: 0,
  isLive: false,
};

/**
 * Real-time Web Audio API FFT analyzer attached to the background <audio> element.
 * Drives visual vibrations (tree glow, ribbon pulse, ornament beat, star shimmer)
 * directly from the music frequencies.
 */
export class AudioReactor {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private connectedAudio: HTMLAudioElement | null = null;

  private smoothBass = 0;
  private smoothMid = 0;
  private smoothTreble = 0;
  private rollingBass = 0.25;
  private beatHit = 0;

  public connect(audio: HTMLAudioElement): void {
    if (this.connectedAudio === audio) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;

      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.analyser = analyser;
      this.source = source;
      this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.connectedAudio = audio;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Fallback gracefully if MediaElementSource cannot attach
      this.analyser = null;
    }
  }

  public sample(delta: number, isPlaying: boolean): AudioBands {
    if (!isPlaying || !this.analyser || !this.freqData) {
      this.smoothBass *= Math.max(0, 1 - delta * 6);
      this.smoothMid *= Math.max(0, 1 - delta * 6);
      this.smoothTreble *= Math.max(0, 1 - delta * 6);
      this.beatHit *= Math.max(0, 1 - delta * 8);
      if (this.smoothBass < 0.005 && this.smoothMid < 0.005) {
        return EMPTY_BANDS;
      }
      return {
        bass: this.smoothBass,
        mid: this.smoothMid,
        treble: this.smoothTreble,
        energy: (this.smoothBass + this.smoothMid + this.smoothTreble) / 3,
        beatHit: this.beatHit,
        isLive: false,
      };
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const bins = this.freqData;
    const len = bins.length; // 128 bins (~172 Hz per bin at 44.1 kHz)

    // Bass: bins 0..7 (~0 - 1.2 kHz fundamentals + kick)
    let bassSum = 0;
    const bassEnd = Math.min(8, len);
    for (let i = 0; i < bassEnd; i++) bassSum += bins[i];
    const rawBass = Math.min(1, bassSum / (bassEnd * 255) * 1.35);

    // Mid: bins 8..32 (melody, vocals, brass)
    let midSum = 0;
    const midEnd = Math.min(34, len);
    for (let i = bassEnd; i < midEnd; i++) midSum += bins[i];
    const rawMid = Math.min(1, midSum / ((midEnd - bassEnd) * 255) * 1.45);

    // Treble: bins 34..84 (jingle bells, chimes, hi-hats)
    let trebleSum = 0;
    const trebleEnd = Math.min(84, len);
    for (let i = midEnd; i < trebleEnd; i++) trebleSum += bins[i];
    const rawTreble = Math.min(1, trebleSum / ((trebleEnd - midEnd) * 255) * 1.85);

    const alpha = Math.min(1, delta * 18);
    this.smoothBass += (rawBass - this.smoothBass) * alpha;
    this.smoothMid += (rawMid - this.smoothMid) * alpha;
    this.smoothTreble += (rawTreble - this.smoothTreble) * alpha;

    // Transient beat detector
    this.rollingBass += (rawBass - this.rollingBass) * Math.min(1, delta * 2.5);
    if (rawBass > this.rollingBass * 1.22 && rawBass > 0.28) {
      this.beatHit = Math.min(1, Math.max(this.beatHit, (rawBass - this.rollingBass) * 3.2));
    } else {
      this.beatHit = Math.max(0, this.beatHit - delta * 4.5);
    }

    const energy = Math.min(1, this.smoothBass * 0.45 + this.smoothMid * 0.35 + this.smoothTreble * 0.2);

    return {
      bass: this.smoothBass,
      mid: this.smoothMid,
      treble: this.smoothTreble,
      energy,
      beatHit: this.beatHit,
      isLive: true,
    };
  }

  public dispose(): void {
    try {
      this.source?.disconnect();
      this.analyser?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.source = null;
    this.analyser = null;
    this.ctx = null;
    this.connectedAudio = null;
  }
}
