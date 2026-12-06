// Procedural Retro Web Audio Engine:
// - Title Screen: Haunting MGS1 PSX-inspired Shadow Moses ambient soundtrack (ethereal flute + choir pad + winter wind)
//   (also supports an optional local file at src/assets/title-theme.{mp3,ogg,wav} if added by the user)
// - In-Game: Soft random Minecraft C418-style Background Music (Felt Piano + Warm Pad + Gentle Echo)
// - MGS PSX + Minecraft SFX

type ResolvedTrack = 'c418' | 'mgs1' | 'mgs2' | 'marcha';
export type MusicMode = 'title' | 'gameplay';

const customTitleModules = import.meta.glob('./assets/title-theme.{mp3,ogg,wav}', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>;
const CUSTOM_TITLE_URL: string | null = Object.values(customTitleModules)[0] ?? null;

const ALL_TRACKS: ResolvedTrack[] = ['c418', 'mgs1', 'mgs2', 'marcha'];

interface MusicStep {
  melody?: number; // MIDI note number
  harmony?: number[]; // Soft pad / chord MIDI notes
  bass?: number; // Soft warm bass MIDI note
  vel?: number; // 0..1 softness
  dur?: number; // Duration in beats
}

interface TrackPattern {
  bpm: number;
  stepsPerBeat: number;
  steps: MusicStep[];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Four original, calm, ambient Minecraft/C418-styled instrumental compositions
const PATTERNS: Record<ResolvedTrack, TrackPattern> = {
  // 1. Dreamy, sparse warm felt-piano chords (Minecraft C418 vibe: Fmaj7 -> Cmaj7 -> Am7 -> G6)
  c418: {
    bpm: 74,
    stepsPerBeat: 2,
    steps: [
      { harmony: [53, 57, 60, 64], melody: 69, vel: 0.65, dur: 2.5 },
      {},
      { melody: 72, vel: 0.5, dur: 1.5 },
      {},
      { melody: 76, vel: 0.58, dur: 2.0 },
      {},
      { melody: 72, vel: 0.42, dur: 1.4 },
      {},
      { harmony: [48, 55, 60, 64], melody: 67, vel: 0.62, dur: 2.5 },
      {},
      {},
      { melody: 71, vel: 0.48, dur: 1.6 },
      { melody: 72, vel: 0.55, dur: 2.0 },
      {},
      {},
      {},
      { harmony: [45, 52, 57, 60], melody: 64, vel: 0.6, dur: 2.5 },
      {},
      { melody: 69, vel: 0.5, dur: 1.5 },
      {},
      { melody: 72, vel: 0.55, dur: 2.0 },
      {},
      { melody: 69, vel: 0.42, dur: 1.5 },
      {},
      { harmony: [43, 50, 55, 59], melody: 67, vel: 0.58, dur: 2.8 },
      {},
      { melody: 64, vel: 0.44, dur: 1.6 },
      {},
      { melody: 62, vel: 0.45, dur: 2.2 },
      {},
      {},
      {}
    ]
  },

  // 2. Cold Alaskan Shadow Moses stealth atmosphere (gentle D-minor felt piano + cool pad)
  mgs1: {
    bpm: 80,
    stepsPerBeat: 2,
    steps: [
      { harmony: [50, 57, 62], bass: 38, melody: 65, vel: 0.62, dur: 2.2 },
      {},
      { melody: 64, vel: 0.45, dur: 1.2 },
      {},
      { melody: 62, vel: 0.56, dur: 2.0 },
      {},
      { melody: 57, vel: 0.42, dur: 1.5 },
      {},
      { harmony: [46, 53, 58], bass: 34, melody: 62, vel: 0.58, dur: 2.2 },
      {},
      { melody: 65, vel: 0.5, dur: 1.4 },
      {},
      { melody: 69, vel: 0.55, dur: 2.2 },
      {},
      {},
      {},
      { harmony: [48, 55, 60], bass: 36, melody: 67, vel: 0.6, dur: 2.0 },
      {},
      { melody: 64, vel: 0.46, dur: 1.4 },
      {},
      { melody: 60, vel: 0.5, dur: 1.8 },
      {},
      { melody: 62, vel: 0.44, dur: 1.4 },
      {},
      { harmony: [45, 52, 57], bass: 33, melody: 64, vel: 0.56, dur: 2.4 },
      {},
      {},
      { melody: 61, vel: 0.45, dur: 1.6 },
      { melody: 62, vel: 0.52, dur: 2.2 },
      {},
      {},
      {}
    ]
  },

  // 3. Soft heroic tactical espionage motif in E minor (gentle MGS2-inspired mood on C418 keys)
  mgs2: {
    bpm: 92,
    stepsPerBeat: 2,
    steps: [
      { harmony: [52, 59, 64], bass: 40, melody: 64, vel: 0.62, dur: 1.6 },
      {},
      { melody: 67, vel: 0.52, dur: 1.2 },
      { melody: 71, vel: 0.58, dur: 1.5 },
      { bass: 40, melody: 72, vel: 0.62, dur: 1.8 },
      {},
      { melody: 71, vel: 0.5, dur: 1.2 },
      { melody: 67, vel: 0.48, dur: 1.2 },
      { harmony: [48, 55, 60], bass: 36, melody: 69, vel: 0.6, dur: 2.0 },
      {},
      { melody: 67, vel: 0.46, dur: 1.2 },
      {},
      { melody: 64, vel: 0.54, dur: 1.8 },
      {},
      {},
      {},
      { harmony: [50, 57, 62], bass: 38, melody: 66, vel: 0.6, dur: 1.8 },
      {},
      { melody: 69, vel: 0.52, dur: 1.2 },
      { melody: 71, vel: 0.56, dur: 1.4 },
      { bass: 38, melody: 74, vel: 0.6, dur: 1.8 },
      {},
      { melody: 71, vel: 0.48, dur: 1.4 },
      {},
      { harmony: [47, 54, 59], bass: 35, melody: 71, vel: 0.58, dur: 2.0 },
      {},
      { melody: 66, vel: 0.48, dur: 1.4 },
      {},
      { melody: 64, vel: 0.52, dur: 2.2 },
      {},
      {},
      {}
    ]
  },

  // 4. Chill instrumental minor-key melodic march in A minor (soft Minecraft-styled keys, no lyrics!)
  marcha: {
    bpm: 96,
    stepsPerBeat: 2,
    steps: [
      { harmony: [45, 52, 57], bass: 33, melody: 69, vel: 0.6, dur: 1.4 },
      {},
      { melody: 69, vel: 0.48, dur: 0.9 },
      { melody: 72, vel: 0.56, dur: 1.2 },
      { bass: 33, melody: 71, vel: 0.58, dur: 1.5 },
      {},
      { melody: 69, vel: 0.46, dur: 1.1 },
      {},
      { harmony: [41, 48, 53], bass: 29, melody: 65, vel: 0.58, dur: 1.5 },
      {},
      { melody: 69, vel: 0.5, dur: 1.1 },
      { melody: 72, vel: 0.56, dur: 1.3 },
      { bass: 29, melody: 74, vel: 0.6, dur: 1.8 },
      {},
      { melody: 72, vel: 0.46, dur: 1.2 },
      {},
      { harmony: [48, 55, 60], bass: 36, melody: 76, vel: 0.6, dur: 1.6 },
      {},
      { melody: 74, vel: 0.5, dur: 1.1 },
      { melody: 72, vel: 0.54, dur: 1.2 },
      { bass: 36, melody: 71, vel: 0.56, dur: 1.6 },
      {},
      { melody: 67, vel: 0.46, dur: 1.2 },
      {},
      { harmony: [40, 47, 52], bass: 28, melody: 68, vel: 0.55, dur: 1.8 },
      {},
      { melody: 71, vel: 0.48, dur: 1.3 },
      {},
      { melody: 69, vel: 0.54, dur: 2.2 },
      {},
      {},
      {}
    ]
  }
};

// Original melancholic Shadow Moses PSX-style Title Screen soundtrack (D Dorian / D Minor)
// Ethereal flute/whistle lead + lush choir-like synth pads + soft harp arpeggios
const TITLE_PATTERN: TrackPattern = {
  bpm: 64,
  stepsPerBeat: 2,
  steps: [
    // Bar 1-2: Dm9 (cold, haunting opening)
    { harmony: [50, 57, 60, 64], bass: 38, melody: 69, vel: 0.72, dur: 3.0 },
    {},
    {},
    { melody: 72, vel: 0.58, dur: 1.5 },
    { melody: 74, vel: 0.68, dur: 2.5 },
    {},
    { melody: 72, vel: 0.52, dur: 1.4 },
    { melody: 69, vel: 0.5, dur: 1.4 },
    // Bar 3-4: Bbmaj7 (nostalgic emotional lift)
    { harmony: [46, 53, 57, 62], bass: 34, melody: 65, vel: 0.68, dur: 2.8 },
    {},
    { melody: 69, vel: 0.56, dur: 1.6 },
    {},
    { melody: 72, vel: 0.65, dur: 2.6 },
    {},
    { melody: 69, vel: 0.48, dur: 1.5 },
    {},
    // Bar 5-6: C6 (open winter horizon)
    { harmony: [48, 55, 60, 64], bass: 36, melody: 67, vel: 0.68, dur: 2.6 },
    {},
    { melody: 69, vel: 0.56, dur: 1.4 },
    { melody: 72, vel: 0.62, dur: 1.8 },
    { bass: 36, melody: 76, vel: 0.7, dur: 2.8 },
    {},
    { melody: 74, vel: 0.54, dur: 1.4 },
    { melody: 72, vel: 0.5, dur: 1.4 },
    // Bar 7-8: Asus4 -> A7sus -> gentle resolution back to Dm9
    { harmony: [45, 52, 57, 62], bass: 33, melody: 69, vel: 0.66, dur: 2.8 },
    {},
    {},
    { melody: 67, vel: 0.52, dur: 1.6 },
    { harmony: [45, 52, 57, 61], bass: 33, melody: 64, vel: 0.6, dur: 3.0 },
    {},
    {},
    {}
  ]
};

const INITIAL_TRACK: ResolvedTrack = ALL_TRACKS[Math.floor(Math.random() * ALL_TRACKS.length)];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicEchoIn: DelayNode | null = null;
  private windGain: GainNode | null = null;
  private customTitleAudio: HTMLAudioElement | null = null;

  private muted = false;
  private musicVolume = 0.5; // 0..1 user slider (kept intentionally gentle in background)
  private musicMode: MusicMode = 'title';
  private alertMode = false;
  private pulseTimer = 0;

  // Sequencer state
  private stepTimer = 0.25;
  private stepIndex = 0;
  private loopsPlayed = 0;
  private activeResolved: ResolvedTrack = INITIAL_TRACK;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      // Gentle background music bus with warm lowpass + soft Minecraft-style ambient echo!
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.computeMusicGain();

      const musicWarmFilter = this.ctx.createBiquadFilter();
      musicWarmFilter.type = 'lowpass';
      musicWarmFilter.frequency.value = 1850;
      musicWarmFilter.Q.value = 0.6;

      this.musicGain.connect(musicWarmFilter);
      musicWarmFilter.connect(this.masterGain);

      // Soft ambient echo / pseudo-reverb tail (C418 atmospheric feel)
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.36;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.3;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;
      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1200;

      delay.connect(echoFilter);
      echoFilter.connect(fb);
      fb.connect(delay);
      echoFilter.connect(wet);
      wet.connect(this.musicGain);
      this.musicEchoIn = delay;

      // Subtle Shadow Moses winter wind bed (active gently on Title Screen!)
      this.setupWinterWind();

      // Optional custom title theme audio file if user placed one in src/assets/title-theme.*
      if (CUSTOM_TITLE_URL) {
        this.customTitleAudio = new Audio(CUSTOM_TITLE_URL);
        this.customTitleAudio.loop = true;
        this.customTitleAudio.volume = this.muted ? 0 : this.musicVolume * 0.55;
        if (this.musicMode === 'title') {
          this.customTitleAudio.play().catch(() => {});
        }
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncCustomTitlePlayback();
  }

  private setupWinterWind() {
    if (!this.ctx || !this.musicGain) return;
    const len = this.ctx.sampleRate * 4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Soft pink-ish smoothed noise for gentle Arctic wind
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      d[i] = last * 3.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.8;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const wGain = this.ctx.createGain();
    wGain.gain.value = this.musicMode === 'title' && !CUSTOM_TITLE_URL ? 0.12 : 0;

    src.connect(filter);
    filter.connect(wGain);
    wGain.connect(this.musicGain);
    src.start();
    this.windGain = wGain;
  }

  private syncCustomTitlePlayback() {
    if (!this.customTitleAudio) return;
    this.customTitleAudio.volume = this.muted ? 0 : this.musicVolume * 0.55;
    if (this.musicMode === 'title' && !this.muted && this.musicVolume > 0.01) {
      if (this.customTitleAudio.paused) {
        this.customTitleAudio.play().catch(() => {});
      }
    } else if (!this.customTitleAudio.paused) {
      this.customTitleAudio.pause();
    }
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.stepIndex = 0;
    this.loopsPlayed = 0;
    this.stepTimer = 0.25;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(
        mode === 'title' && !CUSTOM_TITLE_URL ? 0.12 : 0,
        this.ctx.currentTime,
        0.5
      );
    }
    this.syncCustomTitlePlayback();
  }

  private computeMusicGain(): number {
    // Soft, cozy background level so SFX always stay clear and music is never intense
    return this.musicVolume * 0.34;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
    this.syncCustomTitlePlayback();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Pick a random track different from the current one (called on phase start & after loops)
  public pickRandomTrack() {
    const others = ALL_TRACKS.filter((t) => t !== this.activeResolved);
    this.activeResolved = others[Math.floor(Math.random() * others.length)];
    this.stepIndex = 0;
    this.loopsPlayed = 0;
    this.stepTimer = 0.6;
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.computeMusicGain(), this.ctx.currentTime, 0.08);
    }
    this.syncCustomTitlePlayback();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setAlertMode(alert: boolean) {
    this.alertMode = alert;
  }

  public tickAmbient(dt: number) {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;

    // Background music sequencer (Title Screen MGS1 PSX homage vs Gameplay random Minecraft themes)
    if (this.musicVolume > 0.01) {
      if (this.musicMode === 'title') {
        if (!CUSTOM_TITLE_URL) {
          const pat = TITLE_PATTERN;
          const stepSec = 60 / pat.bpm / pat.stepsPerBeat;
          this.stepTimer -= dt;
          if (this.stepTimer <= 0) {
            this.stepTimer += stepSec;
            const step = pat.steps[this.stepIndex];
            this.triggerTitleStep(step, stepSec * pat.stepsPerBeat);
            this.stepIndex = (this.stepIndex + 1) % pat.steps.length;
          }
        }
      } else {
        const pat = PATTERNS[this.activeResolved];
        const stepSec = 60 / pat.bpm / pat.stepsPerBeat;
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer += stepSec;
          const step = pat.steps[this.stepIndex];
          this.triggerMusicStep(step, stepSec * pat.stepsPerBeat);
          this.stepIndex++;
          if (this.stepIndex >= pat.steps.length) {
            this.stepIndex = 0;
            this.loopsPlayed++;
            // After 2 calm loops, pause gently like Minecraft and switch to another random theme!
            if (this.loopsPlayed >= 2) {
              this.pickRandomTrack();
              this.stepTimer = 2.8;
            }
          }
        }
      }
    }

    // Subtle tactical heartbeat pulse during ALERT (kept gentle)
    if (this.alertMode) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) {
        this.pulseTimer = 0.42;
        this.playBassPulse();
      }
    }
  }

  private triggerTitleStep(step: MusicStep, beatSec: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const dur = (step.dur ?? 2.0) * beatSec;
    const vel = step.vel ?? 0.62;

    // Ethereal Celtic flute / whistle lead with gentle vibrato (MGS1 PSX title mood)
    if (step.melody !== undefined) {
      this.playEtherealFluteNote(midiToHz(step.melody), now, dur, vel * 0.38);
    }

    // Lush haunting choir-like chord pad
    if (step.harmony && step.harmony.length > 0) {
      step.harmony.forEach((midi, idx) => {
        // Gentle harp pluck + sustained choir voice
        this.playFeltPianoNote(midiToHz(midi), now + idx * 0.08, dur * 0.85, 0.14);
        this.playChoirPadNote(midiToHz(midi), now, dur * 1.6, 0.075);
      });
    }

    // Deep warm sub-drone bass
    if (step.bass !== undefined) {
      this.playSoftPadNote(midiToHz(step.bass), now, dur * 1.4, 0.16);
    }
  }

  private playEtherealFluteNote(freq: number, startTime: number, dur: number, volume: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const oscAir = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    const airGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    oscAir.type = 'triangle';
    oscAir.frequency.setValueAtTime(freq * 2, startTime);
    airGain.gain.value = 0.06;

    // Expressive slow Celtic vibrato swelling in after attack
    vib.frequency.value = 4.8;
    vibGain.gain.setValueAtTime(0.01, startTime);
    vibGain.gain.linearRampToValueAtTime(freq * 0.0085, startTime + Math.min(0.45, dur * 0.4));
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.16);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.55), startTime + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.45);

    osc.connect(gain);
    oscAir.connect(airGain);
    airGain.connect(gain);
    gain.connect(this.musicGain);
    if (this.musicEchoIn) gain.connect(this.musicEchoIn);

    osc.start(startTime);
    oscAir.start(startTime);
    vib.start(startTime);
    osc.stop(startTime + dur + 0.5);
    oscAir.stop(startTime + dur + 0.5);
    vib.stop(startTime + dur + 0.5);
  }

  private playChoirPadNote(freq: number, startTime: number, dur: number, volume: number) {
    if (!this.ctx || !this.musicGain) return;
    // Two slightly detuned sines through warm formant bandpass -> haunting PSX synth choir!
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq * 0.997, startTime);
    o2.frequency.setValueAtTime(freq * 1.003, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780, startTime);
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.75, dur * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.6);

    o1.connect(filter);
    o2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    o1.start(startTime);
    o2.start(startTime);
    o1.stop(startTime + dur + 0.65);
    o2.stop(startTime + dur + 0.65);
  }

  private triggerMusicStep(step: MusicStep, beatSec: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const dur = (step.dur ?? 1.5) * beatSec;
    const vel = step.vel ?? 0.55;

    // Warm C418 Felt Piano melody note
    if (step.melody !== undefined) {
      this.playFeltPianoNote(midiToHz(step.melody), now, dur, vel * 0.42);
    }

    // Soft floating background pad chord
    if (step.harmony && step.harmony.length > 0) {
      for (const midi of step.harmony) {
        this.playSoftPadNote(midiToHz(midi), now, dur * 1.35, 0.085);
      }
    }

    // Subtle warm sub-bass root
    if (step.bass !== undefined) {
      this.playSoftPadNote(midiToHz(step.bass), now, dur * 1.15, 0.14);
    }
  }

  private playFeltPianoNote(freq: number, startTime: number, dur: number, volume: number) {
    if (!this.ctx || !this.musicGain) return;

    // Fundamental sine + very gentle triangle overtone for cozy felt-piano warmth
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    overtoneGain.gain.value = 0.12;

    // Soft attack & dreamy long C418 decay
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0008, volume * 0.28), startTime + dur * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.35);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.musicGain);
    if (this.musicEchoIn) gain.connect(this.musicEchoIn);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.4);
    osc2.stop(startTime + dur + 0.4);
  }

  private playSoftPadNote(freq: number, startTime: number, dur: number, volume: number) {
    if (!this.ctx || !this.musicGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.45, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur + 0.5);

    osc.connect(gain);
    gain.connect(this.musicGain);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.55);
  }

  private playBassPulse() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Iconic MGS-inspired "!" Alert chime
  public playAlert() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [987.77, 1318.51, 1567.98];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.025);
      gain.gain.setValueAtTime(0.22, now + i * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.025);
      osc.stop(now + 0.45);
    });
  }

  // Qubit purple cube pickup chime
  public playQubit(combo = 0) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 523.25 * Math.pow(1.06, Math.min(combo, 10));
    [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.13, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.2);
    });
  }

  // Weapon / Item pickup fanfare
  public playItemPickup() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      gain.gain.setValueAtTime(0.2, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.22);
    });
  }

  // Sword slash
  public playSwordSwing() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.13;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  // SOCOM Pistol silenced crisp shot
  public playSocomShot() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    oscGain.gain.setValueAtTime(0.36, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playEmptyClick() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playReload() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((offset, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 520 : 780, now + offset);
      gain.gain.setValueAtTime(0.12, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  public playEnemyHit() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.1);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playPlayerHurt() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(55, now + 0.22);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playCreeperHiss() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playExplosion() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.65);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 0.6);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.52, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playBowTwang() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playStep(snow: boolean) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = snow ? 1600 : 520;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playCodecBeep() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.065);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.07);
    });
  }

  public playPlatePress(count: number) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clack = this.ctx.createOscillator();
    const clackGain = this.ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(220, now);
    clack.frequency.exponentialRampToValueAtTime(90, now + 0.05);
    clackGain.gain.setValueAtTime(0.22, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    clack.connect(clackGain);
    clackGain.connect(this.sfxGain);
    clack.start(now);
    clack.stop(now + 0.065);

    const base = 360 * Math.pow(1.09, Math.min(count, 8));
    [base, base * 1.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.04 + i * 0.06);
      gain.gain.setValueAtTime(0.2, now + 0.04 + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04 + i * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + 0.04 + i * 0.06);
      osc.stop(now + 0.04 + i * 0.06 + 0.24);
    });
  }

  public playSecretDoor() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 659.25, 783.99, 1046.5, 1174.66];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.065);
      gain.gain.setValueAtTime(0.22, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.3);
    });
  }

  public playGadgetActivate() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playWolfBark() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playLavaSplash() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.55);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.5);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public playPhaseClear() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(0.2, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }

  public dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
  }
}
