import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import { ProceduralBgmEngine, type BgmMode } from './bgm';
import { AppSettings, DEFAULT_APP_SETTINGS, DebugBgmOverride } from './types';

export type SfxKey =
  | 'land'
  | 'heal'
  | 'spring'
  | 'crumble'
  | 'spike'
  | 'poison'
  | 'fall_dmg'
  | 'coin'
  | 'heart'
  | 'chest'
  | 'artifact'
  | 'warning'
  | 'gameover'
  | 'victory'
  | 'ui'
  | 'upgrade';

const TRACKS: Record<string, string> = {
  land: 'assets/audio/sfx_land.wav',
  heal: 'assets/audio/sfx_heal.wav',
  spring: 'assets/audio/sfx_spring.wav',
  crumble: 'assets/audio/sfx_crumble.wav',
  spike: 'assets/audio/sfx_spike.wav',
  poison: 'assets/audio/sfx_poison.wav',
  fall_dmg: 'assets/audio/sfx_fall_dmg.wav',
  coin: 'assets/audio/sfx_coin.wav',
  heart: 'assets/audio/sfx_heart.wav',
  chest: 'assets/audio/sfx_chest.wav',
  artifact: 'assets/audio/sfx_artifact.wav',
  warning: 'assets/audio/sfx_warning.wav',
  gameover: 'assets/audio/sfx_gameover.wav',
  victory: 'assets/audio/sfx_victory.wav',
  ui: 'assets/audio/sfx_ui.wav',
  upgrade: 'assets/audio/sfx_upgrade.wav',
};

export class GameAudio {
  private mgr: AudioManager;
  private bgmEngine: ProceduralBgmEngine;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmPlaying = false;
  private currentMode: BgmMode = 'base';
  private currentBiomeTier = 0;
  private debugBgmOverride: DebugBgmOverride = 'auto';

  private bgmEnabled: boolean;
  private bgmVolume: number;
  private sfxEnabled: boolean;
  private sfxVolume: number;
  private voiceEnabled: boolean;
  private voiceVolume: number;
  private lastRandomSfxKey: SfxKey | null = null;

  private voiceRawCache = new Map<string, Promise<ArrayBuffer | null>>();
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceGain: GainNode | null = null;
  private activeVoiceDuration: number | null = null;
  private activeVoiceStartTime: number | null = null;
  private activeVoiceToken = 0;
  private voiceDucking = false;
  private backgroundSuspended = false;

  constructor(initialSettings: AppSettings = DEFAULT_APP_SETTINGS) {
    this.bgmEnabled = initialSettings.bgmEnabled;
    this.bgmVolume = initialSettings.bgmVolume;
    this.sfxEnabled = initialSettings.sfxEnabled;
    this.sfxVolume = initialSettings.sfxVolume;
    this.voiceEnabled = initialSettings.voiceEnabled;
    this.voiceVolume = initialSettings.voiceVolume;

    this.mgr = createAudio({
      bgmVolume: this.bgmEnabled ? this.bgmVolume * 0.55 : 0,
      sfxVolume: this.sfxEnabled ? this.sfxVolume * 0.8 : 0,
      muteStorageKey: 'rogue_last_dive_muted',
      defaultSfxMinGapMs: 45,
    });
    this.bgmEngine = new ProceduralBgmEngine();
  }

  unlock(): void {
    this.mgr.unlock();
    if (this.mgr.context && this.mgr.bgmGain) {
      if (!this.backgroundSuspended && this.mgr.context.state === 'suspended') {
        void this.mgr.context.resume().catch(() => undefined);
      }
      this.bgmEngine.bindContext(this.mgr.context, this.mgr.bgmGain);
      this.applyVolumes();
      if (this.bgmPlaying || this.debugBgmOverride !== 'auto') {
        this.syncBgmEngineState();
      }
    }
    if (!this.loaded && !this.loadingPromise) {
      this.loadingPromise = this.mgr.load(TRACKS).then(() => {
        this.loaded = true;
      });
    }
  }

  public suspendForBackground(): void {
    if (this.backgroundSuspended) return;
    this.backgroundSuspended = true;
    this.applyVolumes();
    const ctx = this.mgr.context;
    if (ctx && ctx.state === 'running') {
      void ctx.suspend().catch(() => undefined);
    }
  }

  public resumeFromBackground(): void {
    if (!this.backgroundSuspended) return;
    this.backgroundSuspended = false;
    this.applyVolumes();
    const ctx = this.mgr.context;
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  private getEffectiveVoiceGain(): number {
    if (this.backgroundSuspended || this.isMuted() || !this.voiceEnabled || this.voiceVolume <= 0.001) return 0;
    return this.voiceVolume * 1.35;
  }

  private applyVolumes(): void {
    if (this.backgroundSuspended) {
      this.mgr.setBgmVolume(0);
      this.mgr.setSfxVolume(0);
      if (this.activeVoiceGain) {
        this.activeVoiceGain.gain.value = 0;
      }
      return;
    }
    const duckMult = this.voiceDucking ? 0.35 : 1;
    const bgmActive = this.bgmEnabled && this.debugBgmOverride !== 'mute';
    this.mgr.setBgmVolume(bgmActive ? this.bgmVolume * 0.55 * duckMult : 0);
    this.mgr.setSfxVolume(this.sfxEnabled ? this.sfxVolume * 0.8 : 0);
    if (this.activeVoiceGain) {
      this.activeVoiceGain.gain.value = this.getEffectiveVoiceGain();
    }
  }

  preloadVoices(srcs: readonly string[]): void {
    for (const src of srcs) {
      this.fetchVoiceRaw(src);
    }
  }

  private fetchVoiceRaw(src: string): Promise<ArrayBuffer | null> {
    let pending = this.voiceRawCache.get(src);
    if (!pending) {
      pending = fetch(src)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
      this.voiceRawCache.set(src, pending);
    }
    return pending;
  }

  private async loadVoiceBuffer(src: string, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.voiceBufferCache.get(src);
    if (cached) return cached;
    const raw = await this.fetchVoiceRaw(src);
    if (!raw) return null;
    try {
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      this.voiceBufferCache.set(src, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  playVoice(src: string, onEnded?: () => void): void {
    this.stopVoice();
    const token = this.activeVoiceToken;
    this.unlock();

    if (this.isMuted() || !this.voiceEnabled || this.voiceVolume <= 0.001) {
      onEnded?.();
      return;
    }

    const ctx = this.mgr.context;
    if (!ctx) {
      onEnded?.();
      return;
    }

    this.voiceDucking = true;
    this.applyVolumes();

    void (async () => {
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }
      const buffer = await this.loadVoiceBuffer(src, ctx);
      if (token !== this.activeVoiceToken) return;
      if (!buffer) {
        this.voiceDucking = false;
        this.applyVolumes();
        onEnded?.();
        return;
      }

      try {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = this.getEffectiveVoiceGain();
        source.connect(gain);
        gain.connect(ctx.destination);

        this.activeVoiceSource = source;
        this.activeVoiceGain = gain;
        this.activeVoiceDuration = buffer.duration;
        this.activeVoiceStartTime = ctx.currentTime;

        source.onended = () => {
          if (token !== this.activeVoiceToken) return;
          this.activeVoiceSource = null;
          if (this.activeVoiceGain) {
            try {
              this.activeVoiceGain.disconnect();
            } catch {
              // ignore
            }
            this.activeVoiceGain = null;
          }
          this.activeVoiceDuration = null;
          this.activeVoiceStartTime = null;
          this.voiceDucking = false;
          this.applyVolumes();
          onEnded?.();
        };

        source.start(0);
      } catch {
        if (token === this.activeVoiceToken) {
          this.activeVoiceDuration = null;
          this.activeVoiceStartTime = null;
          this.voiceDucking = false;
          this.applyVolumes();
          onEnded?.();
        }
      }
    })();
  }

  stopVoice(): void {
    this.activeVoiceToken += 1;
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.activeVoiceGain) {
      try {
        this.activeVoiceGain.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceGain = null;
    }
    this.activeVoiceDuration = null;
    this.activeVoiceStartTime = null;
    if (this.voiceDucking) {
      this.voiceDucking = false;
      this.applyVolumes();
    }
  }

  getActiveVoiceDuration(): number | null {
    return this.activeVoiceDuration;
  }

  getActiveVoiceElapsed(): number | null {
    const ctx = this.mgr.context;
    if (!ctx || this.activeVoiceStartTime === null || this.activeVoiceDuration === null) {
      return null;
    }
    return Math.max(0, ctx.currentTime - this.activeVoiceStartTime);
  }

  private syncBgmEngineState(): void {
    if (this.debugBgmOverride === 'mute') {
      this.applyVolumes();
      return;
    }

    let targetMode: BgmMode = this.currentMode;
    let targetTier = this.currentBiomeTier;

    if (this.debugBgmOverride === 'base') {
      targetMode = 'base';
      targetTier = 0;
    } else if (this.debugBgmOverride.startsWith('dive_')) {
      const parsed = Number(this.debugBgmOverride.slice(5));
      targetMode = 'dive';
      targetTier = Number.isFinite(parsed) ? Math.max(0, Math.min(9, parsed)) : 0;
    }

    this.bgmEngine.setMode(targetMode, targetTier);
    this.applyVolumes();
    if (this.mgr.context && this.mgr.bgmGain && (this.bgmPlaying || this.debugBgmOverride !== 'auto')) {
      this.bgmEngine.bindContext(this.mgr.context, this.mgr.bgmGain);
      this.bgmEngine.start(targetMode, targetTier);
    }
  }

  setDebugBgmOverride(override: DebugBgmOverride): void {
    this.debugBgmOverride = override;
    if (override !== 'auto' && override !== 'mute') {
      this.bgmPlaying = true;
      this.unlock();
    }
    this.syncBgmEngineState();
  }

  getDebugBgmOverride(): DebugBgmOverride {
    return this.debugBgmOverride;
  }

  applySettings(settings: AppSettings): void {
    this.bgmEnabled = settings.bgmEnabled;
    this.bgmVolume = settings.bgmVolume;
    this.sfxEnabled = settings.sfxEnabled;
    this.sfxVolume = settings.sfxVolume;
    this.voiceEnabled = settings.voiceEnabled;
    this.voiceVolume = settings.voiceVolume;
    this.applyVolumes();
    if (this.bgmEnabled && (this.bgmPlaying || this.debugBgmOverride !== 'auto') && this.mgr.context && this.mgr.bgmGain) {
      this.syncBgmEngineState();
    }
  }

  startBaseBgm(): void {
    this.currentMode = 'base';
    this.currentBiomeTier = 0;
    this.bgmPlaying = true;
    this.unlock();
    this.syncBgmEngineState();
  }

  startDiveBgm(floor = 0): void {
    const tier = Math.max(0, Math.min(9, Math.floor(Math.max(0, floor) / 100)));
    this.currentMode = 'dive';
    this.currentBiomeTier = tier;
    this.bgmPlaying = true;
    this.unlock();
    this.syncBgmEngineState();
  }

  setDiveFloor(floor: number): void {
    if (this.currentMode !== 'dive') return;
    const tier = Math.max(0, Math.min(9, Math.floor(Math.max(0, floor) / 100)));
    if (tier !== this.currentBiomeTier) {
      this.currentBiomeTier = tier;
      if (this.debugBgmOverride === 'auto') {
        this.bgmEngine.setBiomeTier(tier);
      }
    }
  }

  getCurrentBgmThemeName(): string {
    if (this.debugBgmOverride === 'mute') return '無音（強制ミュート）';
    return this.bgmEngine.getCurrentThemeName();
  }

  startBgm(): void {
    this.startDiveBgm(0);
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    this.bgmEngine.stop();
    this.mgr.stopBgm(200);
  }

  playSfx(key: SfxKey, opts?: { volume?: number; rate?: number; jitter?: number; minGapMs?: number }): void {
    if (!this.loaded || !this.sfxEnabled || this.sfxVolume <= 0.001) return;
    this.mgr.playSfx(key, opts);
  }

  playRandomSfx(): { key: SfxKey; label: string } {
    const pool: Array<{ key: SfxKey; label: string }> = [
      { key: 'land', label: '着地' },
      { key: 'coin', label: '記憶の琥珀取得' },
      { key: 'spring', label: 'バネ足場' },
      { key: 'heal', label: '回復' },
      { key: 'heart', label: 'ハート取得' },
      { key: 'chest', label: '宝箱' },
      { key: 'artifact', label: '遺物獲得' },
      { key: 'upgrade', label: '強化・工房' },
      { key: 'spike', label: 'トゲ被弾' },
      { key: 'fall_dmg', label: '落下ダメージ' },
      { key: 'crumble', label: '崩れ足場' },
      { key: 'poison', label: '毒沼' },
      { key: 'warning', label: '警戒音' },
      { key: 'ui', label: '操作音' },
    ];
    const candidates =
      this.lastRandomSfxKey && pool.length > 1
        ? pool.filter((item) => item.key !== this.lastRandomSfxKey)
        : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastRandomSfxKey = picked.key;

    this.unlock();
    if (!this.sfxEnabled || this.sfxVolume <= 0.001 || this.isMuted()) {
      return picked;
    }
    if (this.loaded) {
      this.mgr.playSfx(picked.key, { minGapMs: 0 });
    } else if (this.loadingPromise) {
      void this.loadingPromise.then(() => {
        if (this.sfxEnabled && this.sfxVolume > 0.001 && !this.isMuted()) {
          this.mgr.playSfx(picked.key, { minGapMs: 0 });
        }
      });
    }
    return picked;
  }

  playHeartbeat(urgency = 0.5): void {
    if (this.isMuted() || !this.sfxEnabled || this.sfxVolume <= 0.001) return;
    const ctx = this.mgr.context;
    const bus = this.mgr.sfxGain;
    if (!ctx || !bus || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const baseGain = 0.28 + Math.max(0, Math.min(1, urgency)) * 0.34;
    const thump = (offset: number, startFreq: number, endFreq: number, amp: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.12);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(amp, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    };
    thump(0, 78, 36, baseGain);
    thump(0.13, 66, 32, baseGain * 0.72);
  }

  playWormRoar(): void {
    if (this.isMuted() || !this.sfxEnabled || this.sfxVolume <= 0.001) return;
    const ctx = this.mgr.context;
    const bus = this.mgr.sfxGain;
    if (!ctx || !bus || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(140, now);
    osc1.frequency.exponentialRampToValueAtTime(52, now + 0.45);
    osc2.frequency.setValueAtTime(95, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 0.45);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.45);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.5);
    osc2.stop(now + 0.5);
  }

  toggleMute(): boolean {
    this.unlock();
    return this.mgr.toggleMute();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }
}
