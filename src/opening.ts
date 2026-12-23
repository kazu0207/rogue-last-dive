import {
  BRIAR_LOGICAL_W,
  createBriarCanopyMassCanvas,
  renderLivingBriarFrontier,
} from './livingBriar';

export interface OpeningVoiceController {
  isMuted: () => boolean;
  preloadVoices: (srcs: readonly string[]) => void;
  playVoice: (src: string, onEnded: () => void) => void;
  stopVoice: () => void;
  getActiveVoiceDuration: () => number | null;
  getActiveVoiceElapsed?: () => number | null;
}

type OpeningSceneKind = 'dream' | 'travelers' | 'briars' | 'edge' | 'leap';

interface OpeningSceneDef {
  title: string;
  subtitle: string;
  voiceSrc: string;
  minDurationSec: number;
  maxDurationSec: number;
  bgSrc: string;
  accentColor: string;
  tintColor: string;
  kind: OpeningSceneKind;
}

const POST_SPEECH_PAUSE_SEC = 0.85;

const OPENING_SCENES: readonly OpeningSceneDef[] = [
  {
    title: '第一章：夢に響く呼び声',
    subtitle:
      '幾夜もの夢の奥で、誰かが静かに名を呼んでいた。古き森の果てに口を開ける大穴の底から響く、懐かしくも不思議な呼び声。灯火の狐旅人は、自らが何者なのかを知るため、その声に導かれるように旅立った。',
    voiceSrc: 'assets/audio/vo_opening_1.mp3',
    minDurationSec: 7.0,
    maxDurationSec: 36.0,
    bgSrc: 'assets/opening_bg_dream.jpg',
    accentColor: '#f4d58d',
    tintColor: 'rgba(14, 12, 30, 0.22)',
    kind: 'dream',
  },
  {
    title: '第二章：還らぬ先人たち',
    subtitle:
      'かつて同じ呼び声を聴いた旅人たちが、次々とこの大穴へ身を投じた。本来、穴で力尽きた魂は呪いによって地上へ押し戻され、手元には記憶の琥珀と共鳴石だけが残る。けれど先人たちの魂は還らぬまま、深い霧の奥へと囚われてしまったという。',
    voiceSrc: 'assets/audio/vo_opening_2.mp3',
    minDurationSec: 7.5,
    maxDurationSec: 40.0,
    bgSrc: 'assets/opening_bg_mist.jpg',
    accentColor: '#a9c4ff',
    tintColor: 'rgba(14, 18, 38, 0.30)',
    kind: 'travelers',
  },
  {
    title: '第三章：生きた茨の封印',
    subtitle:
      '大穴の口には、災厄を封じるための生きた茨が幾重にも絡み合っている。ひとたび踏み込めば茨の意思が目覚め、逃げ道も先への道も塞ぐように、容赦なく頭上から迫り来る。',
    voiceSrc: 'assets/audio/vo_opening_3.mp3',
    minDurationSec: 6.5,
    maxDurationSec: 28.0,
    bgSrc: 'assets/bg_df_citadel.png',
    accentColor: '#f47a84',
    tintColor: 'rgba(28, 10, 18, 0.42)',
    kind: 'briars',
  },
  {
    title: '第四章：深淵の縁に立ちて',
    subtitle:
      '深く潜るほど闇は濃く、足場は脆く険しさを増していく。それでも、手にした小さな灯火のぬくもりと、夢に聴いた呼び声が背中を押す。狐旅人は大穴の縁に立ち、静かに深淵を見下ろした。',
    voiceSrc: 'assets/audio/vo_opening_4.mp3',
    minDurationSec: 7.0,
    maxDurationSec: 34.0,
    bgSrc: 'assets/opening_bg_edge.jpg',
    accentColor: '#f6d186',
    tintColor: 'rgba(12, 14, 32, 0.20)',
    kind: 'edge',
  },
  {
    title: '終章：未知なる降下',
    subtitle:
      '幾度倒れても、持ち帰った記憶の琥珀と共鳴石を糧に、再び闇へと挑み続ける。呼び声の先に待つものは何か、自分が何者なのか。さあ、灯火を掲げ、未知なる降下を始めよう。',
    voiceSrc: 'assets/audio/vo_opening_5.mp3',
    minDurationSec: 7.0,
    maxDurationSec: 32.0,
    bgSrc: 'assets/bg_df_void.png',
    accentColor: '#fde68a',
    tintColor: 'rgba(12, 10, 28, 0.24)',
    kind: 'leap',
  },
];

interface MovieMote {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  warm: boolean;
}

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  phase: number;
  hue: 'leaf' | 'ember' | 'star';
}

interface MistRibbon {
  y: number;
  speed: number;
  amp: number;
  thickness: number;
  phase: number;
  alpha: number;
}

type FoxPoseMode =
  | 'walk'
  | 'listen'
  | 'sprint'
  | 'brace'
  | 'peer'
  | 'resolve'
  | 'leap'
  | 'fall';

const LOST_TRAVELER_SRCS = [
  {
    src: 'assets/char_cyber_ninja.png',
    tint: '#233254',
    glow: 'rgba(116, 168, 255, 0.78)',
    ember: '#8dbaff',
  },
  {
    src: 'assets/char_mystic_scholar.png',
    tint: '#32285a',
    glow: 'rgba(176, 146, 255, 0.78)',
    ember: '#c6adff',
  },
  {
    src: 'assets/char_steampunk.png',
    tint: '#3f2c44',
    glow: 'rgba(232, 184, 118, 0.75)',
    ember: '#f4c886',
  },
  {
    src: 'assets/char_elf_knight.png',
    tint: '#203c44',
    glow: 'rgba(116, 218, 178, 0.75)',
    ember: '#86e2be',
  },
] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export class OpeningMovie {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private chapterEl: HTMLElement;
  private subtitleEl: HTMLElement;
  private progressFillEl: HTMLElement;
  private counterEl: HTMLElement;
  private voice: OpeningVoiceController;

  private active = false;
  private sceneIdx = 0;
  private sceneElapsed = 0;
  private speechDone = false;
  private speechDoneAt = 0;
  private speechToken = 0;
  private lastTimestamp = 0;
  private rafId: number | null = null;
  private onCompleteCb: (() => void) | null = null;

  private images = new Map<string, HTMLImageElement>();
  private silhouetteCache = new Map<string, HTMLCanvasElement>();
  private spiritSilhouetteCanvas: HTMLCanvasElement | null = null;
  private paperPatternCanvas: HTMLCanvasElement | null = null;
  private briarCanopyMass: HTMLCanvasElement | null = null;
  private motes: MovieMote[] = [];
  private leaves: LeafParticle[] = [];
  private mistRibbons: MistRibbon[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    chapterEl: HTMLElement,
    subtitleEl: HTMLElement,
    progressFillEl: HTMLElement,
    counterEl: HTMLElement,
    voice: OpeningVoiceController
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.chapterEl = chapterEl;
    this.subtitleEl = subtitleEl;
    this.progressFillEl = progressFillEl;
    this.counterEl = counterEl;
    this.voice = voice;

    this.preloadAssets();
    this.initMotes();
    this.initLeaves();
    this.initMistRibbons();
    this.buildPaperTexture();
  }

  private preloadAssets(): void {
    const srcs: string[] = [
      'assets/opening_bg_dream.jpg',
      'assets/opening_bg_mist.jpg',
      'assets/opening_bg_edge.jpg',
      'assets/bg_df_citadel.png',
      'assets/bg_df_void.png',
      'assets/ceiling_spikes.png',
      'assets/player_base.png',
      'assets/char_cyber_ninja.png',
      'assets/char_mystic_scholar.png',
      'assets/char_steampunk.png',
      'assets/char_elf_knight.png',
      'assets/char_star_spirit.png',
      'assets/item_amber.png',
      'assets/item_shard.png',
    ];

    for (const src of srcs) {
      const img = new Image();
      img.src = src;
      this.images.set(src, img);
    }

    this.voice.preloadVoices(OPENING_SCENES.map((s) => s.voiceSrc));
  }

  private initMotes(): void {
    this.motes = [];
    for (let i = 0; i < 64; i++) {
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.2 + Math.random() * 3.0,
        vy: -(0.022 + Math.random() * 0.055),
        vx: (Math.random() - 0.5) * 0.022,
        alpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        warm: i % 3 !== 0,
      });
    }
  }

  private initLeaves(): void {
    this.leaves = [];
    for (let i = 0; i < 22; i++) {
      this.leaves.push({
        x: Math.random(),
        y: Math.random(),
        vx: 0.03 + Math.random() * 0.055,
        vy: 0.04 + Math.random() * 0.065,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.2,
        size: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        hue: i % 3 === 0 ? 'ember' : i % 3 === 1 ? 'star' : 'leaf',
      });
    }
  }

  private initMistRibbons(): void {
    this.mistRibbons = [];
    for (let i = 0; i < 6; i++) {
      this.mistRibbons.push({
        y: 0.24 + i * 0.115,
        speed: 0.26 + i * 0.09,
        amp: 0.018 + (i % 2) * 0.013,
        thickness: 0.072 + (i % 3) * 0.028,
        phase: i * 1.35,
        alpha: 0.09 + (i % 2) * 0.06,
      });
    }
  }

  private buildPaperTexture(): void {
    try {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const g = c.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, 160, 160);
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * 160;
        const y = Math.random() * 160;
        const r = 0.6 + Math.random() * 1.8;
        g.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 232, 0.05)' : 'rgba(20, 16, 36, 0.05)';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      this.paperPatternCanvas = c;
    } catch {
      this.paperPatternCanvas = null;
    }
  }

  private getSilhouetteCanvas(src: string, tintHex: string): HTMLCanvasElement | null {
    const key = `${src}|${tintHex}`;
    const existing = this.silhouetteCache.get(key);
    if (existing) return existing;

    const img = this.images.get(src);
    if (!img || !img.complete || img.naturalWidth === 0) return null;

    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;

    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = tintHex;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';

    this.silhouetteCache.set(key, c);
    return c;
  }

  /**
   * Builds a heavily blurred, ethereal luminous silhouette of the Star Spirit
   * using browser-independent multi-pass downscale/upscale smoothing plus soft mist fade,
   * ensuring its exact identity and contours stay completely shrouded in moonlight fog.
   */
  private getBlurredSpiritSilhouette(): HTMLCanvasElement | null {
    if (this.spiritSilhouetteCanvas) return this.spiritSilhouetteCanvas;

    const img = this.images.get('assets/char_star_spirit.png');
    if (!img || !img.complete || img.naturalWidth === 0) return null;

    const pad = 96;
    const w = img.naturalWidth + pad * 2;
    const h = img.naturalHeight + pad * 2;

    // 1. Build a soft moonlight silhouette mask first
    const mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const mg = mask.getContext('2d');
    if (!mg) return null;
    mg.drawImage(img, pad, pad);
    mg.globalCompositeOperation = 'source-in';
    const maskGrad = mg.createLinearGradient(0, pad, 0, h - pad);
    maskGrad.addColorStop(0, 'rgba(244, 240, 255, 0.96)');
    maskGrad.addColorStop(0.55, 'rgba(184, 182, 255, 0.88)');
    maskGrad.addColorStop(1, 'rgba(110, 114, 214, 0.48)');
    mg.fillStyle = maskGrad;
    mg.fillRect(0, 0, w, h);

    // 2. Browser-independent heavy blur via multi-step downscale/upscale pyramid
    //    This physically removes sharp facial/horn/cloak contours even if ctx.filter is ignored.
    const stepA = document.createElement('canvas');
    stepA.width = 48;
    stepA.height = 48;
    const ga = stepA.getContext('2d');
    if (!ga) return null;
    ga.imageSmoothingEnabled = true;
    ga.imageSmoothingQuality = 'high';
    ga.drawImage(mask, 0, 0, 48, 48);

    const stepB = document.createElement('canvas');
    stepB.width = 20;
    stepB.height = 20;
    const gb = stepB.getContext('2d');
    if (!gb) return null;
    gb.imageSmoothingEnabled = true;
    gb.imageSmoothingQuality = 'high';
    gb.drawImage(stepA, 0, 0, 20, 20);

    const stepC = document.createElement('canvas');
    stepC.width = 14;
    stepC.height = 14;
    const gc = stepC.getContext('2d');
    if (!gc) return null;
    gc.imageSmoothingEnabled = true;
    gc.imageSmoothingQuality = 'high';
    gc.drawImage(stepB, 0, 0, 14, 14);

    // 3. Reconstruct onto full padded canvas with extra radial mist blur
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const og = out.getContext('2d');
    if (!og) return null;
    og.imageSmoothingEnabled = true;
    og.imageSmoothingQuality = 'high';

    const hasFilter = typeof og.filter === 'string';
    if (hasFilter) {
      og.save();
      og.filter = 'blur(26px)';
      og.globalAlpha = 0.82;
      og.drawImage(stepC, 0, 0, w, h);
      og.restore();

      og.save();
      og.filter = 'blur(16px)';
      og.globalAlpha = 0.58;
      og.drawImage(stepB, 0, 0, w, h);
      og.restore();
    } else {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        og.globalAlpha = 0.08;
        og.drawImage(stepC, Math.cos(a) * 14, Math.sin(a) * 14, w, h);
      }
      og.globalAlpha = 0.42;
      og.drawImage(stepB, 0, 0, w, h);
    }

    // 4. Soft radial edge dissolution so the spirit melts seamlessly into surrounding mist
    og.save();
    og.globalCompositeOperation = 'destination-in';
    const fade = og.createRadialGradient(w * 0.5, h * 0.48, w * 0.14, w * 0.5, h * 0.48, w * 0.47);
    fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
    fade.addColorStop(0.62, 'rgba(255, 255, 255, 0.72)');
    fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
    og.fillStyle = fade;
    og.fillRect(0, 0, w, h);
    og.restore();

    this.spiritSilhouetteCanvas = out;
    return out;
  }

  public start(onComplete: () => void): void {
    this.stopSpeech();
    this.onCompleteCb = onComplete;
    this.active = true;
    this.sceneIdx = 0;
    this.beginScene(0);
    this.resizeCanvas();

    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (!this.active) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.rafId = window.requestAnimationFrame(tick);
  }

  public advanceOrFinish(): void {
    if (!this.active) return;
    this.stopSpeech();
    if (this.sceneIdx + 1 < OPENING_SCENES.length) {
      this.sceneIdx += 1;
      this.beginScene(this.sceneIdx);
    } else {
      this.finish();
    }
  }

  public skip(): void {
    if (!this.active) return;
    this.finish();
  }

  public cancel(): void {
    this.active = false;
    this.stopSpeech();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onCompleteCb = null;
  }

  public isActive(): boolean {
    return this.active;
  }

  public seekSceneForTest(sceneIdx: number, elapsedSec: number): void {
    if (!this.active) return;
    const clampedIdx = Math.max(0, Math.min(OPENING_SCENES.length - 1, Math.floor(sceneIdx)));
    this.stopSpeech();
    this.sceneIdx = clampedIdx;
    this.beginScene(clampedIdx);
    this.sceneElapsed = Math.max(0, elapsedSec);
    this.render();
  }

  public resizeCanvas(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    // Supersample at least 2x so hero watercolor linework stays razor-sharp even on 1x displays
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2.0), 3.0);
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(360, Math.round(rect.height));
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private finish(): void {
    this.active = false;
    this.stopSpeech();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const cb = this.onCompleteCb;
    this.onCompleteCb = null;
    cb?.();
  }

  private beginScene(idx: number): void {
    const scene = OPENING_SCENES[idx];
    this.sceneElapsed = 0;
    this.speechDone = false;
    this.speechDoneAt = 0;
    this.chapterEl.textContent = scene.title;
    this.chapterEl.style.color = scene.accentColor;
    this.subtitleEl.textContent = '';
    this.counterEl.textContent = `${idx + 1} / ${OPENING_SCENES.length}`;
    this.speak(scene);
  }

  private markSpeechDone(token: number): void {
    if (token !== this.speechToken) return;
    this.speechDone = true;
    this.speechDoneAt = this.sceneElapsed;
  }

  private speak(scene: OpeningSceneDef): void {
    this.stopSpeech();
    const token = this.speechToken;
    if (this.voice.isMuted()) {
      this.markSpeechDone(token);
      return;
    }
    this.voice.playVoice(scene.voiceSrc, () => {
      this.markSpeechDone(token);
    });
  }

  private stopSpeech(): void {
    this.speechToken += 1;
    this.voice.stopVoice();
  }

  private update(dt: number): void {
    const scene = OPENING_SCENES[this.sceneIdx];
    this.sceneElapsed += dt;

    // Typewriter subtitle reveal synced directly to active voice playback clock
    const voiceDur = this.voice.getActiveVoiceDuration();
    const voiceElapsed = this.voice.getActiveVoiceElapsed?.() ?? null;
    let charsVisible: number;
    if (this.speechDone) {
      charsVisible = scene.subtitle.length;
    } else if (voiceDur && voiceDur > 0 && voiceElapsed !== null) {
      const ratio = clamp01((voiceElapsed + 0.08) / (voiceDur * 0.92));
      charsVisible = Math.min(
        scene.subtitle.length,
        Math.max(1, Math.ceil(ratio * scene.subtitle.length))
      );
    } else if (voiceDur && voiceDur > 0) {
      const charsPerSec = Math.max(3.6, scene.subtitle.length / (voiceDur * 0.92));
      charsVisible = Math.min(
        scene.subtitle.length,
        Math.floor(this.sceneElapsed * charsPerSec) + 1
      );
    } else if (this.voice.isMuted()) {
      const charsPerSec = Math.max(5.5, scene.subtitle.length / Math.max(4.5, scene.minDurationSec - 1.2));
      charsVisible = Math.min(
        scene.subtitle.length,
        Math.floor(this.sceneElapsed * charsPerSec) + 1
      );
    } else {
      // Waiting briefly for audio buffer decode before speech starts
      charsVisible = Math.min(scene.subtitle.length, Math.max(1, Math.floor(this.sceneElapsed * 4.2) + 1));
    }
    const shownText = scene.subtitle.slice(0, charsVisible);
    if (this.subtitleEl.textContent !== shownText) {
      this.subtitleEl.textContent = shownText;
    }

    // Progress bar across total movie
    const audioDur =
      voiceDur && Number.isFinite(voiceDur) && voiceDur > 0
        ? voiceDur + POST_SPEECH_PAUSE_SEC
        : scene.minDurationSec;
    const targetDuration = Math.max(scene.minDurationSec, audioDur);
    const sceneProgress = Math.min(1, this.sceneElapsed / targetDuration);
    const totalPct = ((this.sceneIdx + sceneProgress) / OPENING_SCENES.length) * 100;
    this.progressFillEl.style.width = `${Math.min(100, totalPct).toFixed(1)}%`;

    // Update drifting light motes
    const isDiving = scene.kind === 'leap' && this.sceneElapsed > 1.7;
    const speedBoost = isDiving ? 5.2 : scene.kind === 'edge' ? 1.8 : 1.0;
    for (const m of this.motes) {
      m.y += m.vy * dt * speedBoost;
      m.x += m.vx * dt * (scene.kind === 'edge' ? 2.2 : 1.0);
      if (m.y < -0.05) {
        m.y = 1.05;
        m.x = Math.random();
      }
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;
    }

    // Update drifting leaves / crimson embers / updraft petals
    for (const lf of this.leaves) {
      lf.rot += lf.vrot * dt;
      if (scene.kind === 'briars') {
        // Embers rising erratically
        lf.x += Math.sin(this.sceneElapsed * 2.5 + lf.phase) * 0.03 * dt;
        lf.y -= (lf.vy * 1.35) * dt;
        if (lf.y < -0.06) {
          lf.y = 1.06;
          lf.x = Math.random();
        }
      } else if (scene.kind === 'edge' || isDiving) {
        // Strong abyssal updraft sweeping upward & left
        lf.x -= lf.vx * 0.8 * dt;
        lf.y -= lf.vy * (isDiving ? 4.8 : 1.8) * dt;
        if (lf.y < -0.06) {
          lf.y = 1.06;
          lf.x = Math.random();
        }
        if (lf.x < -0.06) lf.x = 1.06;
      } else {
        // Gentle forest breeze drifting diagonally downward
        lf.x += (lf.vx + Math.sin(this.sceneElapsed * 1.6 + lf.phase) * 0.025) * dt;
        lf.y += lf.vy * 0.72 * dt;
        if (lf.y > 1.06) {
          lf.y = -0.06;
          lf.x = Math.random();
        }
        if (lf.x > 1.06) lf.x = -0.06;
      }
    }

    // Advance scene automatically once minDuration passed & speech finished + pause
    const pauseRequired = this.voice.isMuted() ? 0 : POST_SPEECH_PAUSE_SEC;
    const readyBySpeech =
      this.speechDone &&
      this.sceneElapsed >= scene.minDurationSec &&
      this.sceneElapsed >= this.speechDoneAt + pauseRequired;
    const readyByTimeout = this.sceneElapsed >= scene.maxDurationSec;
    if (readyBySpeech || readyByTimeout) {
      this.advanceOrFinish();
    }
  }

  private drawCoverImage(
    img: HTMLImageElement | undefined,
    w: number,
    h: number,
    scale: number,
    panX: number,
    panY: number,
    alpha = 1
  ): void {
    if (!img || !img.complete || img.naturalWidth === 0 || alpha <= 0.001) return;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const baseScale = Math.max(w / iw, h / ih) * scale;
    const dw = iw * baseScale;
    const dh = ih * baseScale;
    const dx = (w - dw) * 0.5 + panX;
    const dy = (h - dh) * 0.5 + panY;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(img, dx, dy, dw, dh);
    this.ctx.restore();
  }

  /**
   * Maps a normalized point (nx, ny) in [0..1] of a background image drawn via `drawCoverImage`
   * to its exact canvas pixel coordinates, keeping characters locked to painted ground/cliffs
   * across any camera zoom or pan.
   */
  private getCoverImagePoint(
    img: HTMLImageElement | undefined,
    w: number,
    h: number,
    scale: number,
    panX: number,
    panY: number,
    nx: number,
    ny: number
  ): { x: number; y: number } {
    if (!img || !img.complete || img.naturalWidth === 0) {
      return { x: w * nx + panX, y: h * ny + panY };
    }
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const baseScale = Math.max(w / iw, h / ih) * scale;
    const dw = iw * baseScale;
    const dh = ih * baseScale;
    const dx = (w - dw) * 0.5 + panX;
    const dy = (h - dh) * 0.5 + panY;
    return {
      x: dx + nx * dw,
      y: dy + ny * dh,
    };
  }

  /**
   * Draws a soft elliptical contact shadow strictly when the character is grounded on a surface.
   */
  private drawGroundShadow(
    x: number,
    y: number,
    rx: number,
    ry: number,
    alpha = 0.46
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = `rgba(8, 6, 16, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a weathered dark-fantasy watercolor stone ledge protruding from either shaft wall,
   * giving the character a solid, visible platform surface to stand and run on.
   */
  private drawWatercolorStoneLedge(
    xLeft: number,
    xRight: number,
    topY: number,
    thickness: number,
    anchoredSide: 'left' | 'right'
  ): void {
    const ctx = this.ctx;
    const ledgeW = xRight - xLeft;
    if (ledgeW <= 4) return;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Irregular craggy underside silhouette tapering toward the broken tip
    const tipX = anchoredSide === 'left' ? xRight : xLeft;
    const rootX = anchoredSide === 'left' ? xLeft : xRight;
    const dir = anchoredSide === 'left' ? 1 : -1;

    ctx.beginPath();
    ctx.moveTo(rootX, topY);
    ctx.lineTo(tipX, topY);
    ctx.lineTo(tipX - dir * ledgeW * 0.05, topY + thickness * 0.52);
    ctx.lineTo(tipX - dir * ledgeW * 0.16, topY + thickness * 0.85);
    ctx.lineTo(rootX + dir * ledgeW * 0.55, topY + thickness * 1.15);
    ctx.lineTo(rootX + dir * ledgeW * 0.25, topY + thickness * 1.48);
    ctx.lineTo(rootX, topY + thickness * 1.75);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(0, topY, 0, topY + thickness * 1.75);
    bodyGrad.addColorStop(0, '#463b4d');
    bodyGrad.addColorStop(0.32, '#2d2334');
    bodyGrad.addColorStop(1, '#160f1d');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Dark watercolor ink outline
    ctx.strokeStyle = '#0c0712';
    ctx.lineWidth = Math.max(1.8, thickness * 0.09);
    ctx.stroke();

    // 2. Top flagstone slab with subtle highlight rim
    const slabH = Math.max(6, thickness * 0.34);
    const slabGrad = ctx.createLinearGradient(0, topY, 0, topY + slabH);
    slabGrad.addColorStop(0, '#6a5b72');
    slabGrad.addColorStop(0.55, '#473a50');
    slabGrad.addColorStop(1, '#2b2133');
    ctx.fillStyle = slabGrad;
    ctx.beginPath();
    ctx.moveTo(rootX, topY);
    ctx.lineTo(tipX, topY);
    ctx.lineTo(tipX - dir * 4, topY + slabH);
    ctx.lineTo(rootX, topY + slabH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 7, 18, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 3. Masonry vertical joints & warm subtle top-edge light catch
    const blockCount = Math.max(3, Math.floor(ledgeW / 44));
    ctx.strokeStyle = 'rgba(14, 9, 20, 0.55)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < blockCount; i++) {
      const bx = xLeft + (ledgeW * i) / blockCount;
      ctx.beginPath();
      ctx.moveTo(bx, topY + 1);
      ctx.lineTo(bx + (i % 2 === 0 ? 2 : -2), topY + slabH - 1);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(218, 198, 224, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xLeft + 2, topY + 1);
    ctx.lineTo(xRight - 3, topY + 1);
    ctx.stroke();

    ctx.restore();
  }

  private drawAnimatedSprite(
    source: HTMLImageElement | HTMLCanvasElement | undefined | null,
    cx: number,
    cy: number,
    size: number,
    opts?: {
      alpha?: number;
      glowColor?: string;
      glowBlur?: number;
      scaleX?: number;
      scaleY?: number;
      rotation?: number;
      anchorBottom?: boolean;
    }
  ): void {
    if (!source) return;
    const iw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const ih = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (iw === 0 || ih === 0) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = opts?.alpha ?? 1;
    ctx.translate(cx, cy);
    if (opts?.rotation) ctx.rotate(opts.rotation);
    ctx.scale(opts?.scaleX ?? 1, opts?.scaleY ?? 1);
    if (opts?.glowColor) {
      ctx.shadowColor = opts.glowColor;
      ctx.shadowBlur = opts.glowBlur ?? 22;
    }
    const aspect = iw / ih;
    const drawH = size;
    const drawW = size * aspect;
    const drawY = opts?.anchorBottom ? -drawH : -drawH * 0.5;
    ctx.drawImage(source, -drawW * 0.5, drawY, drawW, drawH);
    ctx.restore();
  }

  /**
   * Draws the fox heroine using the crisp high-resolution 512x512 watercolor illustration
   * (assets/player_base.png) with situation-specific animation: grounded walking stride,
   * attentive listening posture, defensive crouching brace, cliff-edge peering,
   * determined resolve, parabolic leap, and wind-swept dive.
   */
  private drawHeroFox(
    pose: FoxPoseMode,
    t: number,
    cx: number,
    cy: number,
    heightPx: number,
    opts?: {
      facing?: 1 | -1;
      alpha?: number;
      rotation?: number;
      scaleX?: number;
      scaleY?: number;
      windStrength?: number;
      windUp?: number;
      lanternGlow?: number;
      scarfTrail?: boolean;
      stepPhase?: number;
    }
  ): void {
    const ctx = this.ctx;
    const facing = opts?.facing ?? 1;
    const alpha = opts?.alpha ?? 1;
    if (alpha <= 0.01) return;

    const baseImg = this.images.get('assets/player_base.png');
    const phase = opts?.stepPhase ?? t;

    // Derive natural, non-hopping pose offsets per situation
    let offsetY = 0;
    let poseRot = 0;
    let poseSX = 1;
    let poseSY = 1;

    if (pose === 'walk') {
      // Grounded, gentle walking gait (tiny soft footfall rise, zero hopping)
      const stride = Math.sin(phase * 5.2);
      const lift = Math.abs(Math.sin(phase * 5.2));
      offsetY = -lift * heightPx * 0.022;
      poseRot = 0.032 + stride * 0.024;
      poseSX = 1 + (1 - lift) * 0.014;
      poseSY = 1 - (1 - lift) * 0.012;
    } else if (pose === 'sprint') {
      // Urgent forward-leaning dash
      const stride = Math.sin(phase * 9.0);
      const lift = Math.abs(Math.sin(phase * 9.0));
      offsetY = -lift * heightPx * 0.036;
      poseRot = 0.11 + stride * 0.035;
      poseSX = 1.03 - lift * 0.02;
      poseSY = 0.96 + lift * 0.03;
    } else if (pose === 'listen') {
      // Completely still on the ground, calm breathing & subtle attentive head-tilt
      const breath = Math.sin(phase * 2.0);
      poseSX = 1 - breath * 0.012;
      poseSY = 1 + breath * 0.016;
      poseRot = -0.025 + Math.sin(phase * 1.1) * 0.018;
    } else if (pose === 'brace') {
      // Firmly planted low crouch bracing against overhead tremor
      const tremor = Math.sin(phase * 22) * 0.008;
      poseSX = 1.08 + tremor;
      poseSY = 0.87 - tremor;
      poseRot = -0.06;
    } else if (pose === 'peer') {
      // Leaning cautiously forward over the abyss edge, steady stance
      const breath = Math.sin(phase * 1.8);
      poseSX = 1.01;
      poseSY = 0.965 + breath * 0.01;
      poseRot = 0.095 + Math.sin(phase * 0.9) * 0.014;
    } else if (pose === 'resolve') {
      // Straightening posture with a deep steadying breath
      const breath = Math.sin(phase * 2.2);
      poseSX = 0.99 - breath * 0.012;
      poseSY = 1.02 + breath * 0.018;
      poseRot = -0.015;
    } else if (pose === 'leap') {
      // Stretched graceful airborne arc
      poseSX = 0.94;
      poseSY = 1.08;
      poseRot = 0.06;
    } else if (pose === 'fall') {
      // Wind-swept plunging posture
      const sway = Math.sin(phase * 3.4);
      poseSX = 0.95 + sway * 0.015;
      poseSY = 1.06 - sway * 0.012;
      poseRot = 0.05 + sway * 0.04;
    }

    const finalX = cx;
    const finalY = cy + offsetY;
    const finalSX = (opts?.scaleX ?? 1) * poseSX * facing;
    const finalSY = (opts?.scaleY ?? 1) * poseSY;
    const finalRot = (opts?.rotation ?? 0) + poseRot * facing;

    // 1. Dynamic warm lantern glow radiating around the fox
    const glowStrength = opts?.lanternGlow ?? 0.44;
    if (glowStrength > 0.01) {
      const flicker = 0.92 + 0.08 * Math.sin(t * 9.5) + 0.05 * Math.cos(t * 15.3);
      const lx = finalX + facing * heightPx * 0.12;
      const ly = finalY - heightPx * 0.34;
      const lr = heightPx * (1.28 + 0.12 * flicker);
      ctx.save();
      const grad = ctx.createRadialGradient(lx, ly, heightPx * 0.05, lx, ly, lr);
      grad.addColorStop(0, `rgba(255, 234, 168, ${(glowStrength * alpha * flicker).toFixed(3)})`);
      grad.addColorStop(
        0.45,
        `rgba(244, 192, 102, ${(glowStrength * 0.36 * alpha * flicker).toFixed(3)})`
      );
      grad.addColorStop(1, 'rgba(244, 192, 102, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Subtle flowing watercolor cloak/scarf wind ribbon behind the fox
    if (opts?.scarfTrail !== false) {
      const wind =
        opts?.windStrength ??
        (pose === 'sprint' ? 1.45 : pose === 'fall' || pose === 'leap' ? 1.65 : pose === 'walk' ? 0.78 : 0.42);
      const windUp = opts?.windUp ?? (pose === 'fall' ? -1.45 : pose === 'leap' ? -0.95 : -0.15);
      const anchorX = finalX - facing * heightPx * 0.08;
      const anchorY = finalY - heightPx * 0.48;
      const len = heightPx * (0.26 + wind * 0.18);
      const dirX = -facing;
      const wave1 = Math.sin(t * (4.8 + wind * 3.2)) * heightPx * (0.04 + wind * 0.028);
      const wave2 = Math.cos(t * (6.2 + wind * 3.8) + 1.1) * heightPx * (0.055 + wind * 0.032);
      const endX = anchorX + dirX * len;
      const endY = anchorY + windUp * len * 0.72 + wave1 * 0.7;

      ctx.save();
      ctx.globalAlpha = alpha * 0.56;
      ctx.lineCap = 'round';
      const scarfGrad = ctx.createLinearGradient(anchorX, anchorY, endX, endY);
      scarfGrad.addColorStop(0, 'rgba(92, 52, 84, 0.65)');
      scarfGrad.addColorStop(0.55, 'rgba(136, 86, 124, 0.32)');
      scarfGrad.addColorStop(1, 'rgba(136, 86, 124, 0)');
      ctx.strokeStyle = scarfGrad;
      ctx.lineWidth = Math.max(2.5, heightPx * 0.04);
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.bezierCurveTo(
        anchorX + dirX * len * 0.42,
        anchorY + windUp * len * 0.22 + wave1,
        anchorX + dirX * len * 0.75,
        anchorY + windUp * len * 0.50 + wave2,
        endX,
        endY
      );
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw the crisp high-resolution fox artwork (512x512) without muddy shadowBlur
    if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
      const isStationary = pose === 'listen' || pose === 'brace' || pose === 'peer' || pose === 'resolve';
      const drawCX = isStationary ? Math.round(finalX) : finalX;
      const drawCY = isStationary ? Math.round(finalY) : finalY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(drawCX, drawCY);
      if (finalRot) ctx.rotate(finalRot);
      ctx.scale(finalSX, finalSY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const aspect = baseImg.naturalWidth / baseImg.naturalHeight;
      const drawH = heightPx;
      const drawW = heightPx * aspect;
      ctx.drawImage(baseImg, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    }

    // 4. Subtle footstep dust puffs during walking / sprinting
    if (pose === 'walk' || pose === 'sprint') {
      const rate = pose === 'sprint' ? 3.2 : 1.7;
      for (let i = 0; i < 2; i++) {
        const cycle = (t * rate + i * 0.5) % 1;
        const dustX = cx - facing * (heightPx * 0.08 + cycle * heightPx * 0.24);
        const dustY = cy - cycle * heightPx * 0.07;
        const dustR = Math.max(2, heightPx * (0.025 + cycle * 0.032));
        ctx.save();
        ctx.globalAlpha = alpha * (1 - cycle) * (pose === 'sprint' ? 0.34 : 0.20);
        ctx.fillStyle = pose === 'sprint' ? 'rgba(220, 175, 168, 0.85)' : 'rgba(228, 220, 200, 0.8)';
        ctx.beginPath();
        ctx.arc(dustX, dustY, dustR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /**
   * Draws the mysterious Star Spirit (月影の星霊) as a hazy, blurred luminous silhouette
   * shrouded in moonlight mist so its true identity remains hidden in the opening.
   */
  private drawStarSpirit(
    cx: number,
    cy: number,
    size: number,
    t: number,
    alpha: number,
    facing: 1 | -1 = 1
  ): void {
    if (alpha <= 0.01) return;
    const ctx = this.ctx;
    const pulse = 0.84 + 0.16 * Math.sin(t * 2.8);

    // 1. Wide celestial mist halo concealing silhouette contours
    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 1.48);
    halo.addColorStop(0, `rgba(246, 240, 255, ${(0.44 * alpha * pulse).toFixed(3)})`);
    halo.addColorStop(0.35, `rgba(182, 176, 255, ${(0.30 * alpha * pulse).toFixed(3)})`);
    halo.addColorStop(0.70, `rgba(124, 120, 230, ${(0.12 * alpha * pulse).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(124, 120, 230, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 1.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Heavily blurred, hazy luminous silhouette (never crisp or recognizable)
    const blurredSil = this.getBlurredSpiritSilhouette();
    if (blurredSil) {
      const shimmerX = Math.sin(t * 2.1) * size * 0.032;
      const shimmerY = Math.cos(t * 1.7) * size * 0.024;
      // Wide misty afterimage veil
      this.drawAnimatedSprite(blurredSil, cx - shimmerX, cy + shimmerY, size * 1.52, {
        alpha: alpha * 0.36 * pulse,
        scaleX: facing * (1.06 + Math.sin(t * 1.6) * 0.045),
        scaleY: 1.06 - Math.sin(t * 1.6) * 0.045,
        rotation: Math.sin(t * 1.0) * 0.06,
      });

      // Primary misty blurred apparition
      this.drawAnimatedSprite(blurredSil, cx + shimmerX * 0.5, cy, size * 1.38, {
        alpha: alpha * (0.56 + 0.14 * pulse),
        scaleX: facing * (1 + Math.sin(t * 2.0) * 0.035),
        scaleY: 1 - Math.sin(t * 2.0) * 0.035,
        rotation: Math.sin(t * 1.3) * 0.07,
      });
    }

    // 3. Swirling moonlight fog wisps drifting across the blurred figure
    ctx.save();
    for (let wIdx = 0; wIdx < 3; wIdx++) {
      const wAngle = t * (0.85 + wIdx * 0.25) + wIdx * 2.1;
      const wx = cx + Math.sin(wAngle) * size * 0.22;
      const wy = cy + (wIdx - 1) * size * 0.22 + Math.cos(wAngle * 1.2) * size * 0.08;
      const wr = size * (0.48 + wIdx * 0.09);
      const mist = ctx.createRadialGradient(wx, wy, size * 0.04, wx, wy, wr);
      mist.addColorStop(0, `rgba(240, 236, 255, ${(0.24 * alpha * pulse).toFixed(3)})`);
      mist.addColorStop(0.55, `rgba(196, 192, 255, ${(0.12 * alpha * pulse).toFixed(3)})`);
      mist.addColorStop(1, 'rgba(196, 192, 255, 0)');
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 6; i++) {
      const a = t * 1.7 + (i * Math.PI * 2) / 6;
      const rx = Math.cos(a) * size * 0.58;
      const ry = Math.sin(a) * size * 0.30;
      const sa = alpha * (0.35 + 0.52 * (0.5 + 0.5 * Math.sin(t * 4.0 + i)));
      ctx.fillStyle =
        i % 2 === 0 ? `rgba(255, 244, 198, ${sa.toFixed(3)})` : `rgba(202, 196, 255, ${sa.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + rx, cy + ry, Math.max(1.4, size * 0.026), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLightRays(
    w: number,
    h: number,
    t: number,
    colorRgb: string,
    baseAlpha: number
  ): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(t * 0.55 + i * 1.7) * w * 0.04;
      const xTop = w * (0.18 + i * 0.22) + sway;
      const xBot = xTop - w * 0.18;
      const rayW = w * (0.09 + (i % 2) * 0.05);
      const a = baseAlpha * (0.65 + 0.35 * Math.sin(t * 1.1 + i * 2.0));
      const grad = ctx.createLinearGradient(xTop, 0, xBot, h * 0.85);
      grad.addColorStop(0, `rgba(${colorRgb}, ${a.toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(${colorRgb}, ${(a * 0.35).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${colorRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(xTop - rayW * 0.4, 0);
      ctx.lineTo(xTop + rayW * 0.4, 0);
      ctx.lineTo(xBot + rayW * 1.15, h * 0.88);
      ctx.lineTo(xBot - rayW * 0.75, h * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawForegroundFoliage(w: number, h: number, t: number, parallaxX: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 24, 0.76)';
    for (const side of [-1, 1]) {
      const baseX = side < 0 ? -w * 0.04 + parallaxX : w * 1.04 + parallaxX;
      const baseY = h * 0.76;
      const sway = Math.sin(t * 1.5 + side) * w * 0.025;
      ctx.beginPath();
      ctx.moveTo(baseX, h);
      ctx.quadraticCurveTo(
        baseX - side * w * 0.12 + sway * 0.5,
        baseY + h * 0.04,
        baseX - side * w * 0.24 + sway,
        baseY - h * 0.08
      );
      ctx.quadraticCurveTo(
        baseX - side * w * 0.08 + sway * 0.3,
        baseY + h * 0.09,
        baseX,
        baseY + h * 0.14
      );
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMistLayer(w: number, h: number, t: number, tintRgb: string): void {
    const ctx = this.ctx;
    ctx.save();
    for (const r of this.mistRibbons) {
      const baseY = r.y * h;
      const bandH = r.thickness * h;
      const grad = ctx.createLinearGradient(0, baseY - bandH, 0, baseY + bandH);
      grad.addColorStop(0, `rgba(${tintRgb}, 0)`);
      grad.addColorStop(0.5, `rgba(${tintRgb}, ${r.alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${tintRgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + bandH);
      for (let x = 0; x <= w; x += 18) {
        const wave =
          Math.sin(x * 0.012 + t * r.speed + r.phase) * (r.amp * h) +
          Math.cos(x * 0.006 - t * r.speed * 0.7 + r.phase) * (r.amp * h * 0.5);
        ctx.lineTo(x, baseY - bandH * 0.45 + wave);
      }
      ctx.lineTo(w, baseY + bandH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWatercolorBriarCanopy(
    w: number,
    _h: number,
    t: number,
    drop: number,
    urgency: number
  ): void {
    const ctx = this.ctx;
    if (!this.briarCanopyMass) {
      this.briarCanopyMass = createBriarCanopyMassCanvas(420, 620);
    }
    const briarImg = this.images.get('assets/ceiling_spikes.png');
    const validImg =
      briarImg && briarImg.complete && briarImg.naturalWidth > 0 ? briarImg : null;

    const scale = w / BRIAR_LOGICAL_W;
    const frontierY = drop / scale;
    // Scroll monotonically with both the downward surge and steady horizontal sealing growth
    const scrollPx = frontierY + t * 24;

    ctx.save();
    ctx.scale(scale, scale);
    renderLivingBriarFrontier(ctx, {
      frontierY,
      scrollPx,
      time: t,
      urgency,
      briarImg: validImg,
      canopyMass: this.briarCanopyMass,
    });
    ctx.restore();
  }

  private drawDreamScene(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const cx = w * 0.5;
    const bgImg = this.images.get('assets/opening_bg_dream.jpg');

    // 1. Gentle vertical crane pan keeping the mossy forest ground in front of the glowing chasm
    //    clearly visible above the subtitle box
    const craneP = easeInOutCubic(t / 4.2);
    const zoom = 1.20 + Math.min(0.10, t * 0.008);
    const panX = Math.sin(t * 0.35) * (w * 0.016) - craneP * w * 0.010;
    const panY = -h * 0.055 - craneP * h * 0.065;
    this.drawCoverImage(bgImg, w, h, zoom, panX, panY);

    ctx.fillStyle = 'rgba(12, 11, 28, 0.22)';
    ctx.fillRect(0, 0, w, h);

    // 2. Slanting moonlight shafts through the ancient trees
    this.drawLightRays(w, h, t, '224, 214, 255', 0.11);

    // 3. Ethereal voice ribbons ascending from the painted pit toward the moon
    const pitAnchor = this.getCoverImagePoint(bgImg, w, h, zoom, panX, panY, 0.50, 0.72);
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const phase = t * 1.25 + i * 2.1;
      const alpha = 0.18 + 0.11 * Math.sin(phase);
      ctx.strokeStyle =
        i === 1 ? `rgba(196, 184, 255, ${alpha.toFixed(3)})` : `rgba(255, 232, 168, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(2, w * (0.0085 - i * 0.0016));
      ctx.beginPath();
      const topY = h * 0.12;
      const startY = Math.min(h * 0.74, pitAnchor.y);
      for (let py = startY; py >= topY; py -= 12) {
        const norm = (startY - py) / Math.max(1, startY - topY);
        const sway = Math.sin(norm * 6.5 - t * 2.4 + i * 1.4) * (w * 0.055 * (0.35 + norm));
        const px = pitAnchor.x + sway;
        if (py === startY) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Expanding whispering voice ripples from the hazy spirit silhouette
    const spiritGlide = easeOutCubic((t - 0.5) / 3.6);
    const spiritX = pitAnchor.x + Math.sin(t * 1.05) * w * 0.06;
    const spiritY = h * (0.48 - spiritGlide * 0.18) + Math.sin(t * 1.7) * h * 0.015;
    for (let ring = 0; ring < 3; ring++) {
      const cycle = (t * 0.48 + ring * 0.33) % 1;
      const r = w * (0.05 + cycle * 0.34);
      const a = (1 - cycle) * 0.30 * spiritGlide;
      ctx.strokeStyle = `rgba(232, 220, 255, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(spiritX, spiritY, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Mysterious blurred silhouette of the calling spirit ascending in moonlight mist
    const spiritAlpha = clamp01((t - 0.35) / 1.5) * 0.78;
    this.drawStarSpirit(
      spiritX,
      spiritY,
      h * 0.16,
      t,
      spiritAlpha,
      Math.cos(t * 1.05) >= 0 ? 1 : -1
    );

    // 5. Fox traveler walking along the mossy forest clearing path in front of the chasm,
    //    stopping squarely on the solid mossy rim before the pit via getCoverImagePoint
    const walkP = easeOutCubic(t / 2.8);
    const nx = 0.15 + walkP * 0.17; // mossy bank on left -> solid mossy rim right before the pit
    const ny = 0.805 + walkP * 0.022;
    const groundPt = this.getCoverImagePoint(bgImg, w, h, zoom, panX, panY, nx, ny);
    const foxX = groundPt.x;
    const foxY = groundPt.y;
    const isWalking = t < 2.75;
    let facing: 1 | -1 = 1;
    let extraTilt = 0;
    if (!isWalking) {
      if (t > 4.2 && t < 5.3) {
        // Gently glances left as if searching for the source of the whisper
        facing = -1;
        extraTilt = 0.03;
      } else {
        // Turns back toward the rising luminous silhouette, listening intently
        facing = 1;
        extraTilt = -0.045 * easeOutCubic(Math.min(1, (t - 2.75) / 1.1));
      }
    }

    // Grounded contact shadow locked directly to the mossy forest path
    this.drawGroundShadow(foxX, foxY, w * 0.082, h * 0.011, 0.46);

    this.drawHeroFox(isWalking ? 'walk' : 'listen', t, foxX, foxY, h * 0.20, {
      facing,
      rotation: extraTilt,
      windStrength: isWalking ? 0.82 : 0.36,
      lanternGlow: isWalking ? 0.44 : 0.54,
    });

    // 6. Swaying foreground forest silhouettes (1.4x parallax depth)
    this.drawForegroundFoliage(w, h, t, panX * 1.45);
  }

  private drawTravelersScene(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const cx = w * 0.5;
    const cy = h * 0.44;

    // 1. Slow dolly-in through misty subterranean ruins
    const zoom = 1.14 + Math.min(0.18, t * 0.012);
    const panX = Math.sin(t * 0.24) * (w * 0.036);
    const panY = -Math.min(h * 0.055, t * h * 0.005);
    this.drawCoverImage(this.images.get('assets/opening_bg_mist.jpg'), w, h, zoom, panX, panY);

    ctx.fillStyle = 'rgba(14, 18, 38, 0.30)';
    ctx.fillRect(0, 0, w, h);

    // 2. Back mist layer
    this.drawMistLayer(w, h, t, '196, 212, 248');

    // 3. Animated Lost Souls (4 other characters) descending, then drifting & reaching out in the mist
    const placements = [
      { idx: 0, startX: 0.08, endX: 0.23, startY: 0.56, endY: 0.45, size: 0.165, delay: 0.2, phase: 0.0 },
      { idx: 1, startX: 0.92, endX: 0.77, startY: 0.54, endY: 0.42, size: 0.175, delay: 0.9, phase: 1.5 },
      { idx: 2, startX: 0.24, endX: 0.37, startY: 0.68, endY: 0.55, size: 0.16, delay: 1.6, phase: 2.9 },
      { idx: 3, startX: 0.78, endX: 0.64, startY: 0.66, endY: 0.54, size: 0.175, delay: 2.2, phase: 4.2 },
    ];

    for (const p of placements) {
      const def = LOST_TRAVELER_SRCS[p.idx];
      const sil = this.getSilhouetteCanvas(def.src, def.tint);
      const localT = Math.max(0, t - p.delay);
      const arriveP = easeOutCubic(localT / 2.2);
      const appear = clamp01(localT / 1.0);

      const driftX = Math.sin(t * 0.95 + p.phase) * (w * 0.022);
      const driftY = Math.cos(t * 1.35 + p.phase) * (h * 0.015) - Math.max(0, localT - 2.0) * h * 0.004;
      const sxPos = (p.startX + (p.endX - p.startX) * arriveP) * w + driftX;
      const syPos = (p.startY + (p.endY - p.startY) * arriveP) * h + driftY;
      const reachTilt = Math.sin(t * 1.15 + p.phase) * 0.065 + (p.idx % 2 === 0 ? 0.04 : -0.04);
      const breath = Math.sin(t * 2.1 + p.phase);
      const alpha = appear * (0.62 + 0.18 * Math.sin(t * 1.7 + p.phase));

      if (appear > 0.1) {
        ctx.save();
        ctx.strokeStyle = def.glow;
        ctx.globalAlpha = appear * 0.34;
        ctx.lineWidth = Math.max(2, w * 0.007);
        ctx.beginPath();
        ctx.moveTo(sxPos, syPos + h * 0.04);
        ctx.quadraticCurveTo(
          sxPos + Math.sin(t * 2.0 + p.phase) * w * 0.045,
          syPos - h * 0.05,
          sxPos - Math.cos(t * 1.6 + p.phase) * w * 0.03,
          syPos - h * 0.14
        );
        ctx.stroke();
        ctx.restore();
      }

      this.drawAnimatedSprite(sil, sxPos, syPos, h * p.size, {
        alpha,
        glowColor: def.glow,
        glowBlur: 24,
        scaleX: (p.idx % 2 === 0 ? 1 : -1) * (1 - breath * 0.022),
        scaleY: 1 + breath * 0.03,
        rotation: reachTilt,
      });

      for (let e = 0; e < 2; e++) {
        const ec = (t * 0.55 + p.phase + e * 0.5) % 1;
        const ex = sxPos + Math.sin(ec * 5 + p.phase) * w * 0.035;
        const ey = syPos + h * 0.03 - ec * h * 0.16;
        ctx.save();
        ctx.globalAlpha = appear * (1 - ec) * 0.72;
        ctx.fillStyle = def.ember;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(1.6, w * 0.0055), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Memory Amber gems & glowing resonance shards spiraling upward like returning memories
    for (let i = 0; i < 6; i++) {
      const ang = t * 0.85 + (i / 6) * Math.PI * 2;
      const lift = ((t * 0.14 + i * 0.18) % 1) * h * 0.38;
      const ox = cx + Math.cos(ang) * (w * 0.28);
      const oy = cy + h * 0.14 - lift + Math.sin(ang * 1.3) * (h * 0.04);
      const fade = Math.sin(clamp01((h * 0.62 - oy) / (h * 0.42)) * Math.PI);
      const src = i % 2 === 0 ? 'assets/item_amber.png' : 'assets/item_shard.png';
      const glow = i % 2 === 0 ? '#f59e0b' : '#93c5fd';
      this.drawAnimatedSprite(this.images.get(src), ox, oy, h * 0.048, {
        alpha: Math.max(0.18, fade * 0.88),
        glowColor: glow,
        glowBlur: 16,
        rotation: Math.sin(t * 2.2 + i) * 0.24,
      });
    }

    // 5. Foreground rolling mist veil
    this.drawMistLayer(w, h, t * 1.35 + 2.2, '170, 188, 232');
  }

  private drawBriarsScene(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const cx = w * 0.5;
    const cy = h * 0.55;

    // 1. Dark citadel chasm backdrop panning gently with rhythmic tremor during briar lurch
    const lurch =
      t > 2.0 && t < 2.9 ? Math.sin((t - 2.0) * 38) * (1 - (t - 2.0) / 0.9) * w * 0.011 : 0;
    const zoom = 1.09 + Math.min(0.12, t * 0.011);
    const panY = Math.min(h * 0.055, t * h * 0.006);
    this.drawCoverImage(this.images.get('assets/bg_df_citadel.png'), w, h, zoom, lurch, panY);

    ctx.fillStyle = 'rgba(24, 9, 16, 0.42)';
    ctx.fillRect(0, 0, w, h);

    // 2. Watercolor Living Briar Canopy descending ominously
    const lurchDrop = t > 2.0 ? easeOutCubic((t - 2.0) / 1.1) * h * 0.075 : 0;
    const drop = h * 0.17 + Math.min(h * 0.11, t * h * 0.013) + lurchDrop;
    const urgency = clamp01(0.35 + t * 0.14);
    this.drawWatercolorBriarCanopy(w, h, t, drop, urgency);

    // 3. Crimson tension vignette
    const aura = ctx.createRadialGradient(cx, cy, w * 0.06, cx, cy, w * 0.70);
    aura.addColorStop(0, 'rgba(255, 200, 148, 0.14)');
    aura.addColorStop(1, 'rgba(92, 10, 24, 0.46)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // 4. Two visible weathered stone ledges protruding from the shaft walls (moving with tremor & pan)
    const upperTopY = h * 0.57 + panY * 0.8;
    const lowerTopY = h * 0.70 + panY * 0.8;
    const ledgeThick = Math.max(16, h * 0.032);
    const upperLeft = -14 + lurch;
    const upperRight = w * 0.61 + lurch;
    const lowerLeft = w * 0.44 + lurch;
    const lowerRight = w + 14 + lurch;

    this.drawWatercolorStoneLedge(upperLeft, upperRight, upperTopY, ledgeThick, 'left');
    this.drawWatercolorStoneLedge(lowerLeft, lowerRight, lowerTopY, ledgeThick, 'right');

    // 5. Fox traveler: walks along upper stone ledge -> braces against briar lurch ->
    //    sprints to ledge tip -> leaps down cleanly (no shadow while airborne!) ->
    //    lands on lower stone ledge and holds defensive stance (never runs into a wall)
    let foxX = w * 0.16 + lurch;
    let foxY = upperTopY;
    let pose: FoxPoseMode = 'walk';
    let facing: 1 | -1 = 1;
    let extraRot = 0;
    let grounded = true;

    if (t < 1.9) {
      const p = easeOutCubic(t / 1.9);
      foxX = w * (0.14 + p * 0.25) + lurch;
      foxY = upperTopY;
      pose = 'walk';
      facing = 1;
      grounded = true;
    } else if (t < 3.2) {
      foxX = w * 0.39 + lurch;
      foxY = upperTopY;
      pose = 'brace';
      facing = t > 2.65 ? 1 : -1;
      extraRot = -0.04 * Math.sin(clamp01((t - 1.9) / 1.3) * Math.PI);
      grounded = true;
    } else if (t < 4.15) {
      const p = easeInOutCubic((t - 3.2) / 0.95);
      foxX = w * (0.39 + p * 0.17) + lurch;
      foxY = upperTopY;
      pose = 'sprint';
      facing = 1;
      grounded = true;
    } else if (t < 5.05) {
      // Airborne leap from upper ledge tip (0.56) down onto lower ledge (0.69)
      const p = clamp01((t - 4.15) / 0.90);
      foxX = w * (0.56 + p * 0.13) + lurch;
      const arcLift = Math.sin(p * Math.PI) * h * 0.055;
      foxY = upperTopY + (lowerTopY - upperTopY) * (p * p) - arcLift;
      pose = p < 0.45 ? 'leap' : 'fall';
      facing = 1;
      extraRot = -0.05 + p * 0.12;
      grounded = false;
    } else {
      // Landed cleanly on the lower stone ledge, turning back up toward the briars
      const landT = t - 5.05;
      foxX = w * 0.69 + lurch;
      foxY = lowerTopY;
      pose = landT < 0.45 ? 'brace' : 'resolve';
      facing = -1;
      grounded = true;
    }

    // Draw contact shadow strictly when grounded on a visible stone ledge
    if (grounded) {
      this.drawGroundShadow(foxX, foxY, w * 0.082, h * 0.011, 0.50);
    }

    this.drawHeroFox(pose, t, foxX, foxY, h * 0.20, {
      facing,
      rotation: extraRot,
      windStrength: pose === 'sprint' || pose === 'leap' ? 1.5 : pose === 'brace' ? 0.85 : 0.72,
      lanternGlow: 0.48,
    });
  }

  private drawEdgeScene(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const edgeImg = this.images.get('assets/opening_bg_edge.jpg');

    // 1. Sweeping pan across the mossy cliff edge overlooking the vast abyss
    const panP = easeInOutCubic(t / 5.2);
    const zoom = 1.16 + Math.min(0.10, t * 0.008);
    const panX = w * 0.025 - panP * w * 0.045;
    const panY = -h * 0.005 - panP * h * 0.035;
    this.drawCoverImage(edgeImg, w, h, zoom, panX, panY);

    ctx.fillStyle = 'rgba(12, 14, 32, 0.18)';
    ctx.fillRect(0, 0, w, h);

    // 2. Rising abyssal starlight shimmer & updraft wind ribbons from the chasm
    const chasmGlow = ctx.createRadialGradient(w * 0.68, h * 0.76, 8, w * 0.68, h * 0.76, w * 0.56);
    const glowPulse = 0.28 + 0.09 * Math.sin(t * 2.1);
    chasmGlow.addColorStop(0, `rgba(255, 224, 156, ${glowPulse.toFixed(3)})`);
    chasmGlow.addColorStop(0.5, 'rgba(156, 186, 255, 0.12)');
    chasmGlow.addColorStop(1, 'rgba(12, 14, 32, 0)');
    ctx.fillStyle = chasmGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const cycle = (t * 0.38 + i * 0.25) % 1;
      const rx = w * (0.52 + i * 0.12) - cycle * w * 0.18;
      const ry = h * (0.88 - cycle * 0.76);
      const a = Math.sin(cycle * Math.PI) * 0.22;
      ctx.strokeStyle = `rgba(220, 232, 255, ${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.beginPath();
      ctx.moveTo(rx, ry + h * 0.09);
      ctx.quadraticCurveTo(rx - w * 0.06, ry, rx + w * 0.03, ry - h * 0.09);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Distant blurred silhouette shimmering deep in the abyss
    const beaconAlpha = clamp01((t - 1.4) / 1.8) * (0.42 + 0.22 * Math.sin(t * 2.4));
    if (beaconAlpha > 0.02) {
      this.drawStarSpirit(
        w * 0.72 + Math.sin(t * 1.1) * w * 0.03,
        h * 0.66 + Math.cos(t * 1.5) * h * 0.015,
        h * 0.095,
        t,
        beaconAlpha,
        -1
      );
    }

    // 4. Fox traveler walking cautiously along the painted mossy cliff ledge,
    //    pixel-locked to opening_bg_edge.jpg via getCoverImagePoint
    const walkP = easeOutCubic(t / 2.25);
    let nx = 0.25 + walkP * 0.28; // walks from inner mossy ledge (0.25) to cliff edge (0.53)
    const ny = 0.466 + walkP * 0.004;
    let pose: FoxPoseMode = 'walk';
    let extraRot = 0;
    let glow = 0.50;

    if (t < 2.25) {
      pose = 'walk';
    } else if (t < 4.7) {
      pose = 'peer';
      const peerP = easeOutCubic((t - 2.25) / 1.2);
      nx = 0.53 + 0.015 * peerP;
      extraRot = 0.04 * peerP;
    } else {
      pose = 'resolve';
      const resP = easeOutCubic((t - 4.7) / 1.0);
      nx = 0.545 - 0.007 * resP;
      glow = 0.50 + resP * 0.16;
    }

    const cliffPt = this.getCoverImagePoint(edgeImg, w, h, zoom, panX, panY, nx, ny);
    // Grounded contact shadow on the mossy cliff ledge
    this.drawGroundShadow(cliffPt.x, cliffPt.y, w * 0.072, h * 0.009, 0.44);

    this.drawHeroFox(pose, t, cliffPt.x, cliffPt.y, h * 0.195, {
      facing: 1,
      rotation: extraRot,
      windStrength: 1.28,
      windUp: -0.58,
      lanternGlow: glow,
    });

    // 5. Foreground cliff foliage silhouette
    this.drawForegroundFoliage(w, h, t * 1.2, panX * 1.35);
  }

  private drawLeapScene(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const cx = w * 0.5;
    const cy = h * 0.42;
    const edgeImg = this.images.get('assets/opening_bg_edge.jpg');

    const leapStart = 1.45;
    const leapDuration = 2.0;
    const leapP = clamp01((t - leapStart) / leapDuration);
    const voidAlpha = clamp01((t - 2.0) / 1.8);

    const edgeZoom = 1.18 + leapP * 0.22;
    const edgePanY = -h * 0.02 - leapP * h * 0.34;

    // 1. Cliff edge receding swiftly upward as the camera plunges with the fox
    if (voidAlpha < 0.99) {
      this.drawCoverImage(edgeImg, w, h, edgeZoom, 0, edgePanY, 1 - voidAlpha);
    }

    // 2. Deep starlit abyssal void scrolling upward rapidly during the dive
    if (voidAlpha > 0.01) {
      const voidZoom = 1.12 + Math.min(0.16, Math.max(0, t - 2.0) * 0.014);
      const voidPanY = -Math.min(h * 0.14, Math.max(0, t - 1.8) * h * 0.022);
      this.drawCoverImage(
        this.images.get('assets/bg_df_void.png'),
        w,
        h,
        voidZoom,
        0,
        voidPanY,
        voidAlpha
      );
    }

    ctx.fillStyle = 'rgba(12, 10, 28, 0.24)';
    ctx.fillRect(0, 0, w, h);

    // 3. Dynamic anime vertical wind speedlines rushing upward during the plunge
    if (t > leapStart + 0.15) {
      const speedIntensity = clamp01((t - (leapStart + 0.15)) / 0.8);
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const lx = ((i * 0.067 + 0.03) % 1) * w;
        const cycle = (t * (1.8 + (i % 3) * 0.45) + i * 0.37) % 1;
        const ly = h * (1.1 - cycle * 1.25);
        const segLen = h * (0.09 + (i % 3) * 0.045);
        ctx.strokeStyle =
          i % 4 === 0
            ? `rgba(255, 232, 168, ${(0.24 * speedIntensity).toFixed(3)})`
            : `rgba(196, 212, 255, ${(0.18 * speedIntensity).toFixed(3)})`;
        ctx.lineWidth = i % 3 === 0 ? 2.0 : 1.2;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + segLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Fox traveler: poised on the exact cliff edge -> deep crouch anticipation -> graceful leap -> free-fall dive
    if (t < 5.6) {
      const takeoffPt = this.getCoverImagePoint(edgeImg, w, h, 1.18, 0, -h * 0.02, 0.54, 0.470);
      let fx = takeoffPt.x;
      let fy = takeoffPt.y;
      let rot = 0;
      let sx = 1;
      let sy = 1;
      let foxAlpha = 1;
      let pose: FoxPoseMode = 'resolve';
      let grounded = false;

      if (t < leapStart) {
        const prep = easeInOutCubic((t - (leapStart - 0.65)) / 0.65);
        sy = 1 - prep * 0.17;
        sx = 1 + prep * 0.11;
        rot = prep * 0.13;
        pose = 'resolve';
        grounded = true;
      } else if (t < leapStart + 1.35) {
        const p = easeInOutCubic((t - leapStart) / 1.35);
        fx = takeoffPt.x + (w * 0.54 - takeoffPt.x) * p + w * 0.06 * p;
        fy = takeoffPt.y - Math.sin(p * Math.PI * 0.72) * h * 0.13 + p * p * h * 0.12;
        rot = -0.06 + p * 0.24;
        sy = 1 + Math.sin(p * Math.PI) * 0.08;
        pose = 'leap';
        grounded = false;
      } else {
        const diveT = t - (leapStart + 1.35);
        fx = w * 0.54 + Math.sin(diveT * 2.0) * w * 0.025;
        fy = takeoffPt.y + h * 0.02 + diveT * h * 0.11;
        rot = 0.06 + Math.sin(diveT * 2.2) * 0.05;
        pose = 'fall';
        foxAlpha = clamp01(1 - Math.max(0, (t - 4.2) / 1.2));
        grounded = false;
      }

      // Contact shadow ONLY while feet are still planted on the cliff edge before takeoff
      if (grounded) {
        this.drawGroundShadow(fx, fy, w * 0.072, h * 0.009, 0.44);
      }

      if (t > leapStart && foxAlpha > 0.02) {
        ctx.save();
        const trailGrad = ctx.createLinearGradient(fx, fy - h * 0.28, fx, fy - h * 0.06);
        trailGrad.addColorStop(0, 'rgba(255, 232, 168, 0)');
        trailGrad.addColorStop(1, `rgba(255, 224, 146, ${(0.52 * foxAlpha).toFixed(3)})`);
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = Math.max(5, w * 0.024);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.02, fy - h * 0.30);
        ctx.quadraticCurveTo(
          fx + Math.sin(t * 5) * w * 0.03,
          fy - h * 0.17,
          fx,
          fy - h * 0.06
        );
        ctx.stroke();
        ctx.restore();
      }

      this.drawHeroFox(pose, t, fx, fy, h * 0.195, {
        facing: 1,
        alpha: foxAlpha,
        scaleX: sx,
        scaleY: sy,
        rotation: rot,
        windStrength: pose === 'fall' ? 1.85 : pose === 'leap' ? 1.5 : 1.0,
        windUp: pose === 'fall' ? -1.45 : pose === 'leap' ? -1.0 : -0.4,
        lanternGlow: 0.56,
      });

      // Mysterious blurred spirit silhouette orbiting loosely alongside the plunging fox
      if (t > 2.1 && t < 5.0) {
        const spAlpha = clamp01((t - 2.1) / 0.7) * clamp01((5.0 - t) / 0.9) * 0.76;
        const spAngle = (t - 2.1) * 2.2;
        const spX = fx + Math.cos(spAngle) * w * 0.22;
        const spY = fy - h * 0.08 + Math.sin(spAngle) * h * 0.07;
        this.drawStarSpirit(spX, spY, h * 0.105, t, spAlpha, Math.sin(spAngle) > 0 ? -1 : 1);
      }
    }

    // 5. Celestial compass crest & golden title reveal
    const titleAlpha = clamp01((t - 3.3) / 1.4);
    if (titleAlpha > 0.01) {
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.54);
      glow.addColorStop(0, `rgba(255, 246, 200, ${(0.44 * titleAlpha).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(180, 160, 255, ${(0.20 * titleAlpha).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(12, 10, 28, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = titleAlpha;
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.24);
      ctx.strokeStyle = 'rgba(244, 213, 141, 0.48)';
      ctx.lineWidth = 2;
      const rad = w * 0.26 * (0.9 + 0.1 * easeOutCubic(titleAlpha));
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 244, 204, 0.36)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * rad * 0.65, Math.sin(a) * rad * 0.65);
        ctx.lineTo(Math.cos(a) * rad * 1.18, Math.sin(a) * rad * 1.18);
      }
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = titleAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(244, 213, 141, 0.88)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff4d4';
      const fontSize = Math.round(Math.min(w * 0.095, 44));
      ctx.font = `700 ${fontSize}px SpectralStory, serif`;
      ctx.fillText('ROGUE LAST DIVE', cx, cy);
      ctx.restore();
    }
  }

  private drawAtmosphericParticles(w: number, h: number, t: number, scene: OpeningSceneDef): void {
    const ctx = this.ctx;

    for (const lf of this.leaves) {
      const px = lf.x * w;
      const py = lf.y * h;
      const s = lf.size * (w / 360);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(lf.rot);
      if (scene.kind === 'briars') {
        ctx.fillStyle = 'rgba(255, 118, 92, 0.72)';
        ctx.shadowColor = 'rgba(255, 68, 68, 0.75)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.55, s * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (scene.kind === 'dream' || scene.kind === 'edge') {
        ctx.fillStyle =
          lf.hue === 'leaf' ? 'rgba(134, 178, 148, 0.58)' : 'rgba(244, 216, 152, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(208, 218, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const m of this.motes) {
      const twinkle = 0.45 + 0.55 * Math.sin(t * 2.8 + m.phase);
      const px = m.x * w;
      const py = m.y * h;
      const radius = m.r * (w / 360);
      ctx.save();
      ctx.globalAlpha = m.alpha * twinkle;
      ctx.fillStyle = m.warm ? scene.accentColor : '#d6e4ff';
      ctx.shadowColor = m.warm ? scene.accentColor : '#a9c4ff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private render(): void {
    this.resizeCanvas();
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const scene = OPENING_SCENES[this.sceneIdx];
    const t = this.sceneElapsed;

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Render scene-specific animated storybook sequence
    if (scene.kind === 'dream') {
      this.drawDreamScene(w, h, t);
    } else if (scene.kind === 'travelers') {
      this.drawTravelersScene(w, h, t);
    } else if (scene.kind === 'briars') {
      this.drawBriarsScene(w, h, t);
    } else if (scene.kind === 'edge') {
      this.drawEdgeScene(w, h, t);
    } else {
      this.drawLeapScene(w, h, t);
    }

    // 2. Scene-matched watercolor leaves, embers & light motes
    this.drawAtmosphericParticles(w, h, t, scene);

    // 3. Subtle watercolor paper grain overlay for storybook cohesion
    if (this.paperPatternCanvas) {
      const pat = ctx.createPattern(this.paperPatternCanvas, 'repeat');
      if (pat) {
        ctx.save();
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    // 4. Soft storybook vignette
    const cx = w * 0.5;
    const vig = ctx.createRadialGradient(
      cx,
      h * 0.45,
      w * 0.24,
      cx,
      h * 0.45,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 4, 14, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 5. Smooth fade-in on chapter start
    if (t < 0.75) {
      const fadeA = 1 - easeOutCubic(t / 0.75);
      ctx.fillStyle = `rgba(8, 6, 16, ${fadeA.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
