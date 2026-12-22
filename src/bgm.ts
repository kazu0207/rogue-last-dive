export interface BgmThemeConfig {
  name: string;
  bpm: number;
  rootMidi: number;
  scale: readonly number[];
  chords: readonly (readonly number[])[];
  arpPattern: readonly number[];
  leadWave: OscillatorType;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  filterFreq: number;
  pulseIntensity: number; // 0..1 rhythmic low percussion/heartbeat in deeper zones
  shimmerChance: number;  // 0..1 high bell sparkle probability
}

// Peaceful, melancholic watercolor dark-fantasy waltz/arpeggio for Title, Opening & Base Camp
const BASE_THEME: BgmThemeConfig = {
  name: '拠点・静謐の灯火',
  bpm: 78,
  rootMidi: 50, // D3
  scale: [0, 2, 3, 5, 7, 9, 10], // D Dorian
  chords: [
    [0, 2, 4, 6], // Dm7
    [3, 5, 7, 9], // G7 / Gm-ish
    [5, 7, 9, 11], // Bbmaj7-like
    [4, 6, 8, 10], // Am7
  ],
  arpPattern: [0, 2, 4, 6, 4, 2, 5, 4],
  leadWave: 'triangle',
  padWave: 'sine',
  bassWave: 'sine',
  filterFreq: 1150,
  pulseIntensity: 0,
  shimmerChance: 0.35,
};

// 10 Depth-reactive BGM themes matching BIOME_THEMES (100 floors each)
const DIVE_THEMES: readonly BgmThemeConfig[] = [
  // Tier 0: 0-99F 朽ちた古遺跡 (Mysterious ruins)
  {
    name: '朽ちた古遺跡',
    bpm: 92,
    rootMidi: 50, // D3
    scale: [0, 2, 3, 5, 7, 8, 10], // D natural minor
    chords: [
      [0, 2, 4],
      [5, 7, 9],
      [2, 4, 6],
      [4, 6, 8],
    ],
    arpPattern: [0, 2, 4, 7, 4, 2, 5, 3],
    leadWave: 'triangle',
    padWave: 'sine',
    bassWave: 'triangle',
    filterFreq: 1300,
    pulseIntensity: 0.15,
    shimmerChance: 0.3,
  },
  // Tier 1: 100-199F 灰の回廊
  {
    name: '灰の回廊',
    bpm: 96,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 5, 7, 9, 10], // E Dorian
    chords: [
      [0, 2, 4, 6],
      [3, 5, 7, 9],
      [1, 3, 5, 7],
      [4, 6, 8, 10],
    ],
    arpPattern: [0, 4, 2, 6, 5, 2, 7, 4],
    leadWave: 'sine',
    padWave: 'triangle',
    bassWave: 'sine',
    filterFreq: 1500,
    pulseIntensity: 0.2,
    shimmerChance: 0.55,
  },
  // Tier 2: 200-299F 古樹の根脈
  {
    name: '古樹の根脈',
    bpm: 102,
    rootMidi: 54, // F#3
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 2, 4],
      [4, 6, 8],
      [5, 7, 9],
      [3, 5, 7],
    ],
    arpPattern: [0, 2, 4, 6, 7, 6, 4, 2],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    filterFreq: 1850,
    pulseIntensity: 0.28,
    shimmerChance: 0.7,
  },
  // Tier 3: 300-399F 幽翠の菌糸窟
  {
    name: '幽翠の菌糸窟',
    bpm: 108,
    rootMidi: 55, // G3
    scale: [0, 2, 3, 5, 7, 8, 11], // G harmonic minor
    chords: [
      [0, 2, 4],
      [5, 7, 9],
      [3, 5, 7],
      [4, 6, 8],
    ],
    arpPattern: [0, 3, 4, 6, 5, 3, 2, 6],
    leadWave: 'triangle',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    filterFreq: 1200,
    pulseIntensity: 0.4,
    shimmerChance: 0.35,
  },
  // Tier 4: 400-499F 琥珀の古鉱脈 (Heavy ancient vein)
  {
    name: '琥珀の古鉱脈',
    bpm: 112,
    rootMidi: 45, // A2
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 2, 4],
      [2, 4, 6],
      [5, 7, 9],
      [4, 6, 8],
    ],
    arpPattern: [0, 4, 2, 4, 5, 4, 3, 2],
    leadWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'sawtooth',
    filterFreq: 1050,
    pulseIntensity: 0.52,
    shimmerChance: 0.25,
  },
  // Tier 5: 500-599F 紅蓮の黒曜炉 (Obsidian furnace - tense & heavy)
  {
    name: '紅蓮の黒曜炉',
    bpm: 120,
    rootMidi: 48, // C3
    scale: [0, 1, 3, 5, 7, 8, 10], // C Phrygian
    chords: [
      [0, 2, 4],
      [1, 3, 5],
      [0, 2, 4],
      [6, 8, 10],
    ],
    arpPattern: [0, 1, 4, 3, 0, 5, 4, 1],
    leadWave: 'sawtooth',
    padWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterFreq: 980,
    pulseIntensity: 0.72,
    shimmerChance: 0.15,
  },
  // Tier 6: 600-699F 蒼穹の沈黙淵
  {
    name: '蒼穹の沈黙淵',
    bpm: 124,
    rootMidi: 49, // C#3
    scale: [0, 2, 3, 5, 7, 8, 11], // C# harmonic minor
    chords: [
      [0, 2, 4],
      [5, 7, 9],
      [6, 8, 10],
      [4, 6, 8],
    ],
    arpPattern: [0, 4, 6, 4, 2, 6, 5, 4],
    leadWave: 'sawtooth',
    padWave: 'triangle',
    bassWave: 'sawtooth',
    filterFreq: 1180,
    pulseIntensity: 0.78,
    shimmerChance: 0.25,
  },
  // Tier 7: 700-799F 紫煙の魔導廊
  {
    name: '紫煙の魔導廊',
    bpm: 114,
    rootMidi: 51, // D#3
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 2, 4, 6],
      [3, 5, 7, 9],
      [5, 7, 9, 11],
      [4, 6, 8, 10],
    ],
    arpPattern: [0, 7, 4, 6, 2, 7, 5, 3],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    filterFreq: 1950,
    pulseIntensity: 0.55,
    shimmerChance: 0.8,
  },
  // Tier 8: 800-899F 漆黒の虚無回廊 (Void corridor - ominous urgency)
  {
    name: '漆黒の虚無回廊',
    bpm: 128,
    rootMidi: 47, // B2
    scale: [0, 1, 3, 5, 6, 8, 10], // B Locrian
    chords: [
      [0, 2, 4],
      [1, 3, 5],
      [4, 6, 8],
      [3, 5, 7],
    ],
    arpPattern: [0, 4, 1, 5, 0, 6, 4, 3],
    leadWave: 'sawtooth',
    padWave: 'sawtooth',
    bassWave: 'sawtooth',
    filterFreq: 900,
    pulseIntensity: 0.88,
    shimmerChance: 0.2,
  },
  // Tier 9: 900-1000F 白銀の星屑聖域 (Grand celestial climax)
  {
    name: '白銀の星屑聖域',
    bpm: 132,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 5, 7, 9, 11], // E melodic minor (bright & solemn)
    chords: [
      [0, 2, 4, 6],
      [5, 7, 9, 11],
      [3, 5, 7, 9],
      [4, 6, 8, 10],
    ],
    arpPattern: [0, 2, 4, 7, 6, 4, 7, 5],
    leadWave: 'triangle',
    padWave: 'sine',
    bassWave: 'triangle',
    filterFreq: 2100,
    pulseIntensity: 0.82,
    shimmerChance: 0.9,
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function scaleDegreeToMidi(theme: BgmThemeConfig, degree: number, octaveOffset = 0): number {
  const len = theme.scale.length;
  const wrapped = ((degree % len) + len) % len;
  const extraOctaves = Math.floor(degree / len);
  return theme.rootMidi + (extraOctaves + octaveOffset) * 12 + theme.scale[wrapped];
}

export type BgmMode = 'base' | 'dive';

export class ProceduralBgmEngine {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private running = false;
  private mode: BgmMode = 'base';
  private biomeTier = 0;

  private timerId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  public bindContext(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx === ctx && this.outGain) return;
    this.ctx = ctx;
    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0.85;
    this.outGain.connect(destination);
  }

  public start(mode: BgmMode, biomeTier = 0): void {
    this.mode = mode;
    this.biomeTier = Math.max(0, Math.min(DIVE_THEMES.length - 1, biomeTier));
    if (this.running) return;
    this.running = true;

    if (this.ctx) {
      this.nextStepTime = Math.max(this.ctx.currentTime + 0.05, this.nextStepTime);
    }
    this.scheduleLoop();
  }

  public setMode(mode: BgmMode, biomeTier = 0): void {
    this.mode = mode;
    this.biomeTier = Math.max(0, Math.min(DIVE_THEMES.length - 1, biomeTier));
  }

  public setBiomeTier(tier: number): void {
    const clamped = Math.max(0, Math.min(DIVE_THEMES.length - 1, tier));
    if (this.biomeTier !== clamped) {
      this.biomeTier = clamped;
    }
  }

  public getCurrentThemeName(): string {
    return this.getActiveTheme().name;
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private getActiveTheme(): BgmThemeConfig {
    if (this.mode === 'base') return BASE_THEME;
    return DIVE_THEMES[this.biomeTier] ?? DIVE_THEMES[0];
  }

  private scheduleLoop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
    }
    this.timerId = window.setInterval(() => {
      if (!this.running || !this.ctx || !this.outGain) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      if (this.nextStepTime < now - 0.15) {
        this.nextStepTime = now + 0.04;
      }

      const lookAhead = 0.22;
      while (this.nextStepTime < now + lookAhead) {
        this.scheduleStep(this.stepIndex, this.nextStepTime);
        const theme = this.getActiveTheme();
        const eighthDur = 60 / theme.bpm / 2;
        this.nextStepTime += eighthDur;
        this.stepIndex = (this.stepIndex + 1) % 32;
      }
    }, 65);
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.outGain) return;
    const theme = this.getActiveTheme();
    const eighthDur = 60 / theme.bpm / 2;
    const barIndex = Math.floor(step / 8) % theme.chords.length;
    const stepInBar = step % 8;
    const chord = theme.chords[barIndex];

    // 1. Sustained Atmospheric Pad on bar start
    if (stepInBar === 0) {
      const padDur = eighthDur * 8.2;
      for (let i = 0; i < Math.min(3, chord.length); i++) {
        const midi = scaleDegreeToMidi(theme, chord[i], 0);
        this.playVoice({
          freq: midiToFreq(midi),
          wave: theme.padWave,
          start: time,
          dur: padDur,
          attack: 0.45,
          release: 0.75,
          gain: 0.048,
          filterFreq: Math.min(900, theme.filterFreq * 0.7),
        });
      }

      // Deep Bass Root
      const bassMidi = scaleDegreeToMidi(theme, chord[0], -1);
      this.playVoice({
        freq: midiToFreq(bassMidi),
        wave: theme.bassWave,
        start: time,
        dur: eighthDur * 7.6,
        attack: 0.06,
        release: 0.5,
        gain: 0.105,
        filterFreq: 320,
      });
    }

    // Secondary Bass movement on beat 5 (step 4)
    if (stepInBar === 4) {
      const bassDeg = chord[chord.length > 2 ? 2 : 0];
      const bassMidi = scaleDegreeToMidi(theme, bassDeg, -1);
      this.playVoice({
        freq: midiToFreq(bassMidi),
        wave: theme.bassWave,
        start: time,
        dur: eighthDur * 3.8,
        attack: 0.04,
        release: 0.35,
        gain: 0.085,
        filterFreq: 340,
      });
    }

    // 2. Arpeggio / Harp Melody
    const arpDeg = theme.arpPattern[stepInBar % theme.arpPattern.length];
    const melodicOffset = stepInBar === 0 ? chord[0] : chord[0] + arpDeg;
    const arpMidi = scaleDegreeToMidi(theme, melodicOffset, 1);
    const accent = stepInBar % 2 === 0 ? 1.0 : 0.74;
    this.playVoice({
      freq: midiToFreq(arpMidi),
      wave: theme.leadWave,
      start: time,
      dur: eighthDur * 1.9,
      attack: 0.015,
      release: eighthDur * 1.4,
      gain: 0.072 * accent,
      filterFreq: theme.filterFreq,
    });

    // 3. Occasional Shimmering Bell Overtone (watercolor fairy/crystal feel)
    if (
      (stepInBar === 2 || stepInBar === 6) &&
      ((step * 7 + barIndex * 3) % 10) / 10 < theme.shimmerChance
    ) {
      const bellMidi = scaleDegreeToMidi(theme, chord[1] + 7, 2);
      this.playVoice({
        freq: midiToFreq(bellMidi),
        wave: 'sine',
        start: time + 0.01,
        dur: eighthDur * 2.8,
        attack: 0.008,
        release: eighthDur * 2.4,
        gain: 0.042,
        filterFreq: 3200,
      });
    }

    // 4. Deep Depth Tension Pulse (low percussive thump in mid/deep layers)
    if (theme.pulseIntensity > 0.05 && (stepInBar === 0 || stepInBar === 3 || stepInBar === 6)) {
      const thumpGain = (stepInBar === 0 ? 0.13 : 0.075) * theme.pulseIntensity;
      this.playThump(time, thumpGain);
    }
  }

  private playVoice(opts: {
    freq: number;
    wave: OscillatorType;
    start: number;
    dur: number;
    attack: number;
    release: number;
    gain: number;
    filterFreq: number;
  }): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = opts.wave;
    osc.frequency.setValueAtTime(opts.freq, opts.start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, opts.start);
    filter.Q.value = 0.8;

    const end = opts.start + opts.dur;
    const peakTime = Math.min(opts.start + opts.attack, end - 0.01);
    const relStart = Math.max(peakTime, end - opts.release);

    env.gain.setValueAtTime(0.0001, opts.start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0005, opts.gain), peakTime);
    env.gain.setValueAtTime(Math.max(0.0005, opts.gain * 0.72), relStart);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.outGain);

    osc.start(opts.start);
    osc.stop(end + 0.02);
  }

  private playThump(start: number, gainAmt: number): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.12);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gainAmt, start + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

    osc.connect(env);
    env.connect(this.outGain);
    osc.start(start);
    osc.stop(start + 0.18);
  }
}
