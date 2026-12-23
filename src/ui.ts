import {
  APP_VERSION,
  ARTIFACT_MAP,
  AppSettings,
  ArtifactDef,
  ArtifactId,
  CHARACTER_DEFS,
  CHARACTER_MAP,
  CORE_ARTIFACTS,
  CharacterId,
  DEFAULT_APP_SETTINGS,
  ENEMY_ENCYCLOPEDIA_DEFS,
  EnemyEncyclopediaId,
  FALLBACK_CHEST_BONUSES,
  GameScreen,
  HutModalState,
  MetaSaveData,
  RESONANCE_TIERS,
  ResonanceTierDef,
  ResultDisplayOptions,
  RunStats,
  SHARDS_PER_FLUTE,
  UPGRADE_DEFS,
  UpgradeKey,
  getRebirthCoinMultiplier,
  getRequiredRebirthTier,
  getTotalFlutesCount,
  getTotalShardsCount,
  getUpgradeCost,
  getUpgradeMaxLevel,
} from './types';
import { OpeningMovie } from './opening';
import { BaseCampStage } from './baseCampStage';
import { TestPanelBridge, TestPanelController } from './debugPanel';
import { AreaBannerInfo } from './biomes';

export type BaseTab = 'upgrades' | 'characters' | 'rebirth';
export type InventoryTab = 'artifacts' | 'enemies' | 'shards' | 'flutes';
export type HelpTab = 'controls' | 'platforms' | 'artifacts' | 'rebirth' | 'characters';

export interface UICallbacks {
  onSplashStart: () => void;
  onAudioSetupContinue: () => void;
  onPlayRandomSfx: () => { key: string; label: string };
  onUserInteractAudio: () => void;
  onReplayOpening: () => void;
  onGoToSplash: () => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onResetSaveData: () => void;
  isMuted: () => boolean;
  preloadVoices: (srcs: readonly string[]) => void;
  playVoice: (src: string, onEnded: () => void) => void;
  stopVoice: () => void;
  getActiveVoiceDuration: () => number | null;
  getActiveVoiceElapsed?: () => number | null;
  onStartDive: () => void;
  onRetry: () => void;
  onBackToTitle: () => void;
  onPause: () => void;
  onResume: () => void;
  onQuitToTitle: () => void;
  onToggleMute: () => boolean;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onChooseArtifact: (id: ArtifactId) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onUnlockCharacter: (id: CharacterId) => void;
  onPerformRebirth: () => boolean;
  onActivateSkill: () => void;
  onCraftFlute: (tier: number) => boolean;
  onLeaveHut: () => void;
}

function buildShardGemHtml(def: ResonanceTierDef): string {
  if (def.isDashed) {
    return `<span class="shard-gem-wrap"><span class="shard-gem dashed"></span></span>`;
  }
  const bg = def.fillHex ?? 'transparent';
  if (def.isPulsing) {
    return `<span class="shard-gem-wrap"><span class="shard-gem pulsing" style="background:${bg};"></span></span>`;
  }
  return `<span class="shard-gem-wrap"><span class="shard-gem" style="background:${bg};box-shadow:0 0 7px 1px ${bg};"></span></span>`;
}

function buildTierSwatchHtml(def: ResonanceTierDef): string {
  if (def.isDashed) {
    return `<span class="tier-swatch dashed"></span>`;
  }
  const bg = def.fillHex ?? 'transparent';
  if (def.isPulsing) {
    return `<span class="tier-swatch pulsing" style="background:${bg};"></span>`;
  }
  return `<span class="tier-swatch" style="background:${bg};box-shadow:0 0 5px ${bg};"></span>`;
}

export class GameUI {
  private uiFrame = document.getElementById('ui-frame') as HTMLElement;
  private dangerVignette = document.getElementById('danger-vignette') as HTMLElement;
  private skillOverlay = document.getElementById('skill-overlay') as HTMLElement;

  private topToast = document.getElementById('top-toast') as HTMLElement;
  private topToastText = document.getElementById('top-toast-text') as HTMLElement;

  private areaBanner = document.getElementById('area-banner') as HTMLElement;
  private areaBannerDepth = document.getElementById('area-banner-depth') as HTMLElement;
  private areaBannerTitle = document.getElementById('area-banner-title') as HTMLElement;
  private areaBannerSubtitle = document.getElementById('area-banner-subtitle') as HTMLElement;

  private beginnerTip = document.getElementById('beginner-tip') as HTMLElement;
  private beginnerTipStep = document.getElementById('beginner-tip-step') as HTMLElement;
  private beginnerTipText = document.getElementById('beginner-tip-text') as HTMLElement;

  private screenSpiritTutorial = document.getElementById('screen-spirit-tutorial') as HTMLElement;
  private tutZoneLeft = document.getElementById('tut-zone-left') as HTMLElement;
  private tutZoneRight = document.getElementById('tut-zone-right') as HTMLElement;
  private tutZoneLeftLabel = document.getElementById('tut-zone-left-label') as HTMLElement;
  private tutZoneRightLabel = document.getElementById('tut-zone-right-label') as HTMLElement;
  private btnTutSkip = document.getElementById('btn-tut-skip') as HTMLButtonElement;
  private spiritTutStepBadge = document.getElementById('spirit-tut-step') as HTMLElement;
  private spiritTutSubtitle = document.getElementById('spirit-tut-subtitle') as HTMLElement;
  private spiritTutTip = document.getElementById('spirit-tut-tip') as HTMLElement;
  private spiritTutProgressWrap = document.getElementById('spirit-tut-progress-wrap') as HTMLElement;
  private spiritTutProgressFill = document.getElementById('spirit-tut-progress-fill') as HTMLElement;
  private spiritTutRules = document.getElementById('spirit-tut-rules') as HTMLElement;
  private btnTutStart = document.getElementById('btn-tut-start') as HTMLButtonElement;

  private hud = document.getElementById('hud') as HTMLElement;
  private hudFloor = document.getElementById('hud-floor') as HTMLElement;
  private hudCombo = document.getElementById('hud-combo') as HTMLElement;
  private hudShards = document.getElementById('hud-shards') as HTMLElement;
  private hudCoins = document.getElementById('hud-coins') as HTMLElement;
  private hudHpFill = document.getElementById('hud-hp-fill') as HTMLElement;
  private hudHpText = document.getElementById('hud-hp-text') as HTMLElement;
  private hudArtifacts = document.getElementById('hud-artifacts') as HTMLElement;

  private skillBtnWrap = document.getElementById('skill-btn-wrap') as HTMLElement;
  private btnSkill = document.getElementById('btn-skill') as HTMLButtonElement;
  private skillBtnName = document.getElementById('skill-btn-name') as HTMLElement;
  private skillBtnStatus = document.getElementById('skill-btn-status') as HTMLElement;
  private skillKeyHint = document.getElementById('skill-key-hint') as HTMLElement;

  private touchGuides = document.getElementById('touch-guides') as HTMLElement;
  private touchLeftBadge = document.getElementById('touch-left-badge') as HTMLElement;
  private touchRightBadge = document.getElementById('touch-right-badge') as HTMLElement;

  // Splash, Audio Setup & Opening
  private screenSplash = document.getElementById('screen-splash') as HTMLElement;
  private btnSplashStart = document.getElementById('btn-splash-start') as HTMLButtonElement;
  private btnSplashHelp = document.getElementById('btn-splash-help') as HTMLButtonElement;
  private btnSplashSettings = document.getElementById('btn-splash-settings') as HTMLButtonElement;
  private btnSplashPrivacy = document.getElementById('btn-splash-privacy') as HTMLButtonElement;
  private btnSettingsSplash = document.getElementById('btn-settings-splash') as HTMLButtonElement;
  private btnMuteSplash = document.getElementById('btn-mute-splash') as HTMLButtonElement;

  private screenAudioSetup = document.getElementById('screen-audio-setup') as HTMLElement;
  private btnSetupBgm = document.getElementById('btn-setup-bgm') as HTMLButtonElement;
  private sliderSetupBgm = document.getElementById('slider-setup-bgm') as HTMLInputElement;
  private valSetupBgm = document.getElementById('val-setup-bgm') as HTMLElement;
  private setupBgmStatus = document.getElementById('setup-bgm-status') as HTMLElement;
  private btnSetupSfx = document.getElementById('btn-setup-sfx') as HTMLButtonElement;
  private sliderSetupSfx = document.getElementById('slider-setup-sfx') as HTMLInputElement;
  private valSetupSfx = document.getElementById('val-setup-sfx') as HTMLElement;
  private btnTestSfx = document.getElementById('btn-test-sfx') as HTMLButtonElement;
  private setupSfxStatus = document.getElementById('setup-sfx-status') as HTMLElement;
  private btnSetupVoice = document.getElementById('btn-setup-voice') as HTMLButtonElement;
  private sliderSetupVoice = document.getElementById('slider-setup-voice') as HTMLInputElement;
  private valSetupVoice = document.getElementById('val-setup-voice') as HTMLElement;
  private btnTestVoice = document.getElementById('btn-test-voice') as HTMLButtonElement;
  private setupVoiceStatus = document.getElementById('setup-voice-status') as HTMLElement;
  private btnAudioSetupNext = document.getElementById('btn-audio-setup-next') as HTMLButtonElement;

  private screenOpening = document.getElementById('screen-opening') as HTMLElement;
  private openingCanvas = document.getElementById('opening-canvas') as HTMLCanvasElement;
  private openingChapter = document.getElementById('opening-chapter') as HTMLElement;
  private openingCounter = document.getElementById('opening-counter') as HTMLElement;
  private openingSubtitle = document.getElementById('opening-subtitle') as HTMLElement;
  private openingProgressFill = document.getElementById('opening-progress-fill') as HTMLElement;
  private openingMovie: OpeningMovie;

  // Base Camp
  private screenTitle = document.getElementById('screen-title') as HTMLElement;
  private titleCharBadge = document.getElementById('title-char-badge') as HTMLElement;
  private titleCoins = document.getElementById('title-coins') as HTMLElement;
  private titleBest = document.getElementById('title-best') as HTMLElement;
  private titleShardsFlutes = document.getElementById('title-shards-flutes') as HTMLElement;
  private upgradeCapBadge = document.getElementById('upgrade-cap-badge') as HTMLElement;
  private shopGrid = document.getElementById('shop-grid') as HTMLElement;
  private charList = document.getElementById('char-list') as HTMLElement;
  private charUnlockCount = document.getElementById('char-unlock-count') as HTMLElement;
  private controlsHint = document.getElementById('controls-hint') as HTMLElement;
  private btnHelpTitle = document.getElementById('btn-help-title') as HTMLButtonElement;
  private btnSettingsTitle = document.getElementById('btn-settings-title') as HTMLButtonElement;

  private tabBtnUpgrades = document.getElementById('tab-btn-upgrades') as HTMLButtonElement;
  private tabBtnCharacters = document.getElementById('tab-btn-characters') as HTMLButtonElement;
  private tabBtnRebirth = document.getElementById('tab-btn-rebirth') as HTMLButtonElement;
  private tabUpgrades = document.getElementById('tab-upgrades') as HTMLElement;
  private tabCharacters = document.getElementById('tab-characters') as HTMLElement;
  private tabRebirth = document.getElementById('tab-rebirth') as HTMLElement;

  private rebirthCountEl = document.getElementById('rebirth-count') as HTMLElement;
  private rebirthCoinMultEl = document.getElementById('rebirth-coin-mult') as HTMLElement;
  private rebirthCapBonusEl = document.getElementById('rebirth-cap-bonus') as HTMLElement;
  private rebirthItemsEl = document.getElementById('rebirth-items') as HTMLElement;
  private btnRebirth = document.getElementById('btn-rebirth') as HTMLButtonElement;
  private rebirthFeedback = document.getElementById('rebirth-feedback') as HTMLElement;

  private screenInventory = document.getElementById('screen-inventory') as HTMLElement;
  private btnOpenInventory = document.getElementById('btn-open-inventory') as HTMLButtonElement;
  private btnCloseInventory = document.getElementById('btn-close-inventory') as HTMLButtonElement;
  private invTabBtnArtifacts = document.getElementById('inv-tab-btn-artifacts') as HTMLButtonElement;
  private invTabBtnEnemies = document.getElementById('inv-tab-btn-enemies') as HTMLButtonElement;
  private invTabBtnShards = document.getElementById('inv-tab-btn-shards') as HTMLButtonElement;
  private invTabBtnFlutes = document.getElementById('inv-tab-btn-flutes') as HTMLButtonElement;
  private invList = document.getElementById('inv-list') as HTMLElement;

  // Settings, Privacy & Reset Modals
  private screenSettings = document.getElementById('screen-settings') as HTMLElement;
  private btnToggleBgm = document.getElementById('btn-toggle-bgm') as HTMLButtonElement;
  private sliderBgmVol = document.getElementById('slider-bgm-vol') as HTMLInputElement;
  private valBgmVol = document.getElementById('val-bgm-vol') as HTMLElement;
  private btnSettingsTestBgm = document.getElementById('btn-settings-test-bgm') as HTMLButtonElement;
  private settingsBgmStatus = document.getElementById('settings-bgm-status') as HTMLElement;
  private btnToggleSfx = document.getElementById('btn-toggle-sfx') as HTMLButtonElement;
  private sliderSfxVol = document.getElementById('slider-sfx-vol') as HTMLInputElement;
  private valSfxVol = document.getElementById('val-sfx-vol') as HTMLElement;
  private btnSettingsTestSfx = document.getElementById('btn-settings-test-sfx') as HTMLButtonElement;
  private settingsSfxStatus = document.getElementById('settings-sfx-status') as HTMLElement;
  private btnToggleVoice = document.getElementById('btn-toggle-voice') as HTMLButtonElement;
  private sliderVoiceVol = document.getElementById('slider-voice-vol') as HTMLInputElement;
  private valVoiceVol = document.getElementById('val-voice-vol') as HTMLElement;
  private btnSettingsTestVoice = document.getElementById('btn-settings-test-voice') as HTMLButtonElement;
  private settingsVoiceStatus = document.getElementById('settings-voice-status') as HTMLElement;
  private settingsVoicePreviewActive = false;
  private btnSettingsSecretGear = document.getElementById('btn-settings-secret-gear') as HTMLElement;
  private btnReplayOpening = document.getElementById('btn-replay-opening') as HTMLButtonElement;
  private btnGoSplash = document.getElementById('btn-go-splash') as HTMLButtonElement;
  private btnOpenPrivacy = document.getElementById('btn-open-privacy') as HTMLButtonElement;
  private btnOpenResetConfirm = document.getElementById('btn-open-reset-confirm') as HTMLButtonElement;
  private btnCloseSettings = document.getElementById('btn-close-settings') as HTMLButtonElement;

  private screenPrivacy = document.getElementById('screen-privacy') as HTMLElement;
  private btnClosePrivacy = document.getElementById('btn-close-privacy') as HTMLButtonElement;

  private screenResetConfirm = document.getElementById('screen-reset-confirm') as HTMLElement;
  private btnResetCancel = document.getElementById('btn-reset-cancel') as HTMLButtonElement;
  private btnResetOk = document.getElementById('btn-reset-ok') as HTMLButtonElement;

  // Detailed Help Modal
  private screenHelp = document.getElementById('screen-help') as HTMLElement;
  private helpTabControls = document.getElementById('help-tab-controls') as HTMLButtonElement;
  private helpTabPlatforms = document.getElementById('help-tab-platforms') as HTMLButtonElement;
  private helpTabArtifacts = document.getElementById('help-tab-artifacts') as HTMLButtonElement;
  private helpTabRebirth = document.getElementById('help-tab-rebirth') as HTMLButtonElement;
  private helpTabCharacters = document.getElementById('help-tab-characters') as HTMLButtonElement;
  private helpBody = document.getElementById('help-body') as HTMLElement;
  private btnCloseHelp = document.getElementById('btn-close-help') as HTMLButtonElement;

  private screenRebirthConfirm = document.getElementById('screen-rebirth-confirm') as HTMLElement;
  private rebirthConfirmTitle = document.getElementById('rebirth-confirm-title') as HTMLElement;
  private rebirthConfirmList = document.getElementById('rebirth-confirm-list') as HTMLElement;
  private btnRebirthCancel = document.getElementById('btn-rebirth-cancel') as HTMLButtonElement;
  private btnRebirthOk = document.getElementById('btn-rebirth-ok') as HTMLButtonElement;

  private screenArtifact = document.getElementById('screen-artifact') as HTMLElement;
  private artifactChoices = document.getElementById('artifact-choices') as HTMLElement;

  private screenHut = document.getElementById('screen-hut') as HTMLElement;
  private hutTitle = document.getElementById('hut-title') as HTMLElement;
  private hutCraftList = document.getElementById('hut-craft-list') as HTMLElement;
  private hutFeedback = document.getElementById('hut-feedback') as HTMLElement;
  private btnLeaveHut = document.getElementById('btn-leave-hut') as HTMLButtonElement;

  private screenPause = document.getElementById('screen-pause') as HTMLElement;
  private btnHelpPause = document.getElementById('btn-help-pause') as HTMLButtonElement;
  private btnSettingsPause = document.getElementById('btn-settings-pause') as HTMLButtonElement;

  private screenResult = document.getElementById('screen-result') as HTMLElement;
  private resultModalPanel = document.getElementById('result-modal-panel') as HTMLElement;
  private resultTitle = document.getElementById('result-title') as HTMLElement;
  private resultSubtitle = document.getElementById('result-subtitle') as HTMLElement;
  private resultBadges = document.getElementById('result-badges') as HTMLElement;
  private resultNewBestBadge = document.getElementById('result-new-best-badge') as HTMLElement;
  private resultNewAreaBadge = document.getElementById('result-new-area-badge') as HTMLElement;
  private resultDeathBox = document.getElementById('result-death-box') as HTMLElement;
  private resultDeathCause = document.getElementById('result-death-cause') as HTMLElement;
  private resultDeathDmg = document.getElementById('result-death-dmg') as HTMLElement;
  private resultUnlockBanner = document.getElementById('result-unlock-banner') as HTMLElement;
  private resultFloor = document.getElementById('result-floor') as HTMLElement;
  private resultCoins = document.getElementById('result-coins') as HTMLElement;
  private resultMaxCombo = document.getElementById('result-max-combo') as HTMLElement;
  private resultShards = document.getElementById('result-shards') as HTMLElement;
  private resultBest = document.getElementById('result-best') as HTMLElement;

  private btnStart = document.getElementById('btn-start-dive') as HTMLButtonElement;
  private btnMuteHud = document.getElementById('btn-mute-hud') as HTMLButtonElement;
  private btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
  private btnPauseHud = document.getElementById('btn-pause-hud') as HTMLButtonElement;
  private btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
  private btnQuit = document.getElementById('btn-quit-to-title') as HTMLButtonElement;
  private btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
  private btnBackTitle = document.getElementById('btn-back-title') as HTMLButtonElement;

  private callbacks: UICallbacks;
  private settings: AppSettings = { ...DEFAULT_APP_SETTINGS };
  private lastArtifactKey = '';
  private currentTab: BaseTab = 'upgrades';
  private currentInvTab: InventoryTab = 'artifacts';
  private currentHelpTab: HelpTab = 'controls';
  private lastSaveSnapshot: MetaSaveData | null = null;
  private testPanel: TestPanelController | null = null;
  private settingsGearTapCount = 0;
  private settingsGearTapTimer: number | null = null;

  // Top notification toast queue
  private toastQueue: Array<{ text: string; durationMs: number }> = [];
  private activeToastText: string | null = null;
  private toastTimerId: number | null = null;

  // New area entry banner state
  private activeAreaBannerName: string | null = null;
  private areaBannerTimerId: number | null = null;

  // Non-blocking Voiced Tutorial state
  private spiritTutorialActive = false;
  private spiritTutorialStepIdx = 0;
  private spiritTutorialToken = 0;
  private spiritTutorialAdvanceTimer: number | null = null;
  private spiritTutorialOnComplete: (() => void) | null = null;

  // Base Camp animated campfire & character stage
  private baseCampCanvas = document.getElementById('base-camp-canvas') as HTMLCanvasElement | null;
  private baseCampStage: BaseCampStage | null = null;

  constructor(callbacks: UICallbacks, initialSettings: AppSettings) {
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    this.baseCampStage = this.baseCampCanvas ? new BaseCampStage(this.baseCampCanvas) : null;
    this.openingMovie = new OpeningMovie(
      this.openingCanvas,
      this.openingChapter,
      this.openingSubtitle,
      this.openingProgressFill,
      this.openingCounter,
      {
        isMuted: () => this.callbacks.isMuted() || !this.settings.voiceEnabled || this.settings.voiceVolume <= 0.001,
        preloadVoices: (srcs) => this.callbacks.preloadVoices(srcs),
        playVoice: (src, onEnded) => this.callbacks.playVoice(src, onEnded),
        stopVoice: () => this.callbacks.stopVoice(),
        getActiveVoiceDuration: () => this.callbacks.getActiveVoiceDuration(),
        getActiveVoiceElapsed: () => this.callbacks.getActiveVoiceElapsed?.() ?? null,
      }
    );
    this.bindEvents();
    this.updateControlCopy();
    this.syncSettingsUI();
    const splashVerEl = document.getElementById('splash-version');
    if (splashVerEl) splashVerEl.textContent = APP_VERSION;
    const settingsVerEl = document.getElementById('settings-version');
    if (settingsVerEl) settingsVerEl.textContent = `Rogue Last Dive  ${APP_VERSION}`;
  }

  private bindEvents(): void {
    const bindBtn = (btn: HTMLButtonElement, fn: () => void) => {
      btn.addEventListener('click', () => {
        btn.blur();
        fn();
      });
    };

    // Any gesture on Title Splash unlocks audio & starts Title/Base BGM immediately
    this.screenSplash.addEventListener('pointerdown', () => {
      this.callbacks.onUserInteractAudio();
    });

    bindBtn(this.btnSplashStart, () => this.callbacks.onSplashStart());
    bindBtn(this.btnSplashHelp, () => this.openHelpModal());
    bindBtn(this.btnSplashSettings, () => this.openSettingsModal());
    bindBtn(this.btnSplashPrivacy, () => this.openPrivacyModal());
    bindBtn(this.btnSettingsSplash, () => this.openSettingsModal());
    bindBtn(this.btnTutSkip, () => this.skipSpiritTutorial());
    bindBtn(this.btnTutStart, () => this.completeInteractiveTutorial());

    // Headphone Recommendation & Audio Setup screen controls
    bindBtn(this.btnSetupBgm, () => {
      this.settings.bgmEnabled = !this.settings.bgmEnabled;
      this.emitSettingsChange();
    });
    this.sliderSetupBgm.addEventListener('input', () => {
      this.settings.bgmVolume = Number(this.sliderSetupBgm.value) / 100;
      if (this.settings.bgmVolume > 0 && !this.settings.bgmEnabled) {
        this.settings.bgmEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnSetupSfx, () => {
      this.settings.sfxEnabled = !this.settings.sfxEnabled;
      this.emitSettingsChange();
    });
    this.sliderSetupSfx.addEventListener('input', () => {
      this.settings.sfxVolume = Number(this.sliderSetupSfx.value) / 100;
      if (this.settings.sfxVolume > 0 && !this.settings.sfxEnabled) {
        this.settings.sfxEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnTestSfx, () => {
      if (!this.settings.sfxEnabled) {
        this.settings.sfxEnabled = true;
        this.emitSettingsChange();
      }
      const res = this.callbacks.onPlayRandomSfx();
      this.setupSfxStatus.textContent = `♪ 再生中：${res.label}`;
    });
    bindBtn(this.btnSetupVoice, () => {
      this.settings.voiceEnabled = !this.settings.voiceEnabled;
      if (!this.settings.voiceEnabled) {
        this.callbacks.stopVoice();
      }
      this.emitSettingsChange();
    });
    this.sliderSetupVoice.addEventListener('input', () => {
      this.settings.voiceVolume = Number(this.sliderSetupVoice.value) / 100;
      if (this.settings.voiceVolume > 0 && !this.settings.voiceEnabled) {
        this.settings.voiceEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnTestVoice, () => {
      if (!this.settings.voiceEnabled) {
        this.settings.voiceEnabled = true;
        this.emitSettingsChange();
      }
      this.playHeadphoneNoticeVoice();
    });
    bindBtn(this.btnAudioSetupNext, () => this.callbacks.onAudioSetupContinue());

    // Opening movie: tap/click anywhere on screen to skip
    this.screenOpening.addEventListener('click', () => {
      this.openingMovie.skip();
    });

    // Base camp & gameplay buttons
    bindBtn(this.btnHelpTitle, () => this.openHelpModal());
    bindBtn(this.btnSettingsTitle, () => this.openSettingsModal());
    bindBtn(this.btnHelpPause, () => this.openHelpModal());
    bindBtn(this.btnSettingsPause, () => this.openSettingsModal());

    bindBtn(this.btnStart, () => this.callbacks.onStartDive());
    bindBtn(this.btnRetry, () => this.callbacks.onRetry());
    bindBtn(this.btnBackTitle, () => this.callbacks.onBackToTitle());
    bindBtn(this.btnPauseHud, () => this.callbacks.onPause());
    bindBtn(this.btnResume, () => this.callbacks.onResume());
    bindBtn(this.btnQuit, () => this.callbacks.onQuitToTitle());
    bindBtn(this.btnLeaveHut, () => this.callbacks.onLeaveHut());

    // Settings modal controls
    bindBtn(this.btnCloseSettings, () => this.closeSettingsModal());
    bindBtn(this.btnToggleBgm, () => {
      this.settings.bgmEnabled = !this.settings.bgmEnabled;
      this.emitSettingsChange();
    });
    this.sliderBgmVol.addEventListener('input', () => {
      this.settings.bgmVolume = Number(this.sliderBgmVol.value) / 100;
      if (this.settings.bgmVolume > 0 && !this.settings.bgmEnabled) {
        this.settings.bgmEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnSettingsTestBgm, () => {
      if (!this.settings.bgmEnabled) {
        this.settings.bgmEnabled = true;
      }
      if (this.settings.bgmVolume <= 0.001) {
        this.settings.bgmVolume = 0.7;
      }
      this.emitSettingsChange();
      this.callbacks.onUserInteractAudio();
      this.settingsBgmStatus.textContent = '♪ 試聴中';
    });
    bindBtn(this.btnToggleSfx, () => {
      this.settings.sfxEnabled = !this.settings.sfxEnabled;
      this.emitSettingsChange();
    });
    this.sliderSfxVol.addEventListener('input', () => {
      this.settings.sfxVolume = Number(this.sliderSfxVol.value) / 100;
      if (this.settings.sfxVolume > 0 && !this.settings.sfxEnabled) {
        this.settings.sfxEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnSettingsTestSfx, () => {
      if (!this.settings.sfxEnabled) {
        this.settings.sfxEnabled = true;
      }
      if (this.settings.sfxVolume <= 0.001) {
        this.settings.sfxVolume = 0.8;
      }
      this.emitSettingsChange();
      const res = this.callbacks.onPlayRandomSfx();
      this.settingsSfxStatus.textContent = `♪ 再生中：${res.label}`;
    });
    bindBtn(this.btnToggleVoice, () => {
      this.settings.voiceEnabled = !this.settings.voiceEnabled;
      if (!this.settings.voiceEnabled) {
        this.settingsVoicePreviewActive = false;
        this.callbacks.stopVoice();
      }
      this.emitSettingsChange();
    });
    this.sliderVoiceVol.addEventListener('input', () => {
      this.settings.voiceVolume = Number(this.sliderVoiceVol.value) / 100;
      if (this.settings.voiceVolume > 0 && !this.settings.voiceEnabled) {
        this.settings.voiceEnabled = true;
      }
      this.emitSettingsChange();
    });
    bindBtn(this.btnSettingsTestVoice, () => {
      if (!this.settings.voiceEnabled) {
        this.settings.voiceEnabled = true;
      }
      if (this.settings.voiceVolume <= 0.001) {
        this.settings.voiceVolume = 0.9;
      }
      this.emitSettingsChange();
      this.playSettingsHeadphoneNoticeVoice();
    });
    this.btnSettingsSecretGear.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleSettingsGearTap();
    });
    bindBtn(this.btnReplayOpening, () => {
      this.closeSettingsModal();
      this.callbacks.onReplayOpening();
    });
    bindBtn(this.btnGoSplash, () => {
      this.closeSettingsModal();
      this.callbacks.onGoToSplash();
    });
    bindBtn(this.btnOpenPrivacy, () => {
      this.openPrivacyModal();
    });
    bindBtn(this.btnClosePrivacy, () => {
      this.closePrivacyModal();
    });
    bindBtn(this.btnOpenResetConfirm, () => {
      this.screenResetConfirm.classList.add('visible');
    });
    bindBtn(this.btnResetCancel, () => {
      this.screenResetConfirm.classList.remove('visible');
    });
    bindBtn(this.btnResetOk, () => {
      this.screenResetConfirm.classList.remove('visible');
      this.closeSettingsModal();
      this.callbacks.onResetSaveData();
    });

    // Help modal controls
    bindBtn(this.btnCloseHelp, () => this.closeHelpModal());
    bindBtn(this.helpTabControls, () => this.setHelpTab('controls'));
    bindBtn(this.helpTabPlatforms, () => this.setHelpTab('platforms'));
    bindBtn(this.helpTabArtifacts, () => this.setHelpTab('artifacts'));
    bindBtn(this.helpTabRebirth, () => this.setHelpTab('rebirth'));
    bindBtn(this.helpTabCharacters, () => this.setHelpTab('characters'));

    // Rebirth button opens confirmation modal
    bindBtn(this.btnRebirth, () => this.openRebirthConfirm());
    bindBtn(this.btnRebirthCancel, () => this.closeRebirthConfirm());
    bindBtn(this.btnRebirthOk, () => {
      this.closeRebirthConfirm();
      const ok = this.callbacks.onPerformRebirth();
      if (ok && this.lastSaveSnapshot) {
        const nextCap = (this.lastSaveSnapshot.rebirthCount + 1) * 10;
        const nextMult = getRebirthCoinMultiplier(this.lastSaveSnapshot.rebirthCount);
        this.rebirthFeedback.textContent = `✨ 転生完了！強化上限Lv.${nextCap}・琥珀×${nextMult.toFixed(1)}！`;
      }
    });

    // Inventory modal
    bindBtn(this.btnOpenInventory, () => this.openInventoryModal());
    bindBtn(this.btnCloseInventory, () => this.closeInventoryModal());
    bindBtn(this.invTabBtnArtifacts, () => this.setInventoryTab('artifacts'));
    bindBtn(this.invTabBtnEnemies, () => this.setInventoryTab('enemies'));
    bindBtn(this.invTabBtnShards, () => this.setInventoryTab('shards'));
    bindBtn(this.invTabBtnFlutes, () => this.setInventoryTab('flutes'));

    // Base panel tab switching
    bindBtn(this.tabBtnUpgrades, () => this.setBaseTab('upgrades'));
    bindBtn(this.tabBtnCharacters, () => this.setBaseTab('characters'));
    bindBtn(this.tabBtnRebirth, () => this.setBaseTab('rebirth'));

    // Skill button: stop pointerdown propagation so tapping it doesn't steer right
    this.btnSkill.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.btnSkill.addEventListener('click', (e) => {
      e.stopPropagation();
      this.btnSkill.blur();
      this.callbacks.onActivateSkill();
    });

    const toggleMute = (btn: HTMLButtonElement) => {
      btn.blur();
      const muted = this.callbacks.onToggleMute();
      this.setMuteIcon(muted);
    };
    this.btnMuteHud.addEventListener('click', () => toggleMute(this.btnMuteHud));
    this.btnMuteTitle.addEventListener('click', () => toggleMute(this.btnMuteTitle));
    this.btnMuteSplash.addEventListener('click', () => toggleMute(this.btnMuteSplash));
  }

  public playHeadphoneNoticeVoice(): void {
    this.setupVoiceStatus.textContent = '♪ 「このゲームはヘッドフォンを推奨しています。」';
    this.callbacks.playVoice('assets/audio/vo_headphone_notice.mp3', () => {
      this.setupVoiceStatus.textContent = '「このゲームはヘッドフォンを推奨しています。」';
    });
  }

  public playSettingsHeadphoneNoticeVoice(): void {
    this.settingsVoicePreviewActive = true;
    this.settingsVoiceStatus.textContent = '♪ 「このゲームはヘッドフォンを推奨しています。」';
    this.callbacks.playVoice('assets/audio/vo_headphone_notice.mp3', () => {
      this.settingsVoicePreviewActive = false;
      this.settingsVoiceStatus.textContent = '「このゲームはヘッドフォンを推奨しています。」';
    });
  }

  private static readonly SPIRIT_TUTORIAL_RULE_VOICES = [
    {
      subtitle:
        '1層ずつ丁寧に降りれば、灯火の共鳴が重なって傷が癒えていくわ。焦らず、足元を確かめながら進んでね。',
      voiceSrc: 'assets/audio/vo_tutorial_2.mp3',
    },
    {
      subtitle:
        'でも、3層以上一気に落ちると痛手を受けて、灯火の共鳴も途切れてしまうの。気をつけて降りましょう。',
      voiceSrc: 'assets/audio/vo_tutorial_3.mp3',
    },
    {
      subtitle:
        '上からは生きた茨が迫ってくるわ。記憶の琥珀を集めながら、深淵の底を目指しましょう。',
      voiceSrc: 'assets/audio/vo_tutorial_4.mp3',
    },
  ] as const;

  private clearSpiritTutorialTimer(): void {
    if (this.spiritTutorialAdvanceTimer !== null) {
      window.clearTimeout(this.spiritTutorialAdvanceTimer);
      this.spiritTutorialAdvanceTimer = null;
    }
  }

  public isSpiritTutorialActive(): boolean {
    return this.spiritTutorialActive;
  }

  public startSpiritTutorial(onComplete: () => void): void {
    this.clearSpiritTutorialTimer();
    this.callbacks.preloadVoices([
      'assets/audio/vo_tutorial_1.mp3',
      ...GameUI.SPIRIT_TUTORIAL_RULE_VOICES.map((s) => s.voiceSrc),
    ]);
    this.spiritTutorialActive = true;
    this.spiritTutorialStepIdx = 0;
    this.spiritTutorialOnComplete = onComplete;
    this.screenSpiritTutorial.classList.add('visible');
    this.setInteractiveTutorialStep(1, 0);
  }

  public setInteractiveTutorialStep(step: 1 | 2 | 3, progress01 = 0): void {
    if (!this.spiritTutorialActive) return;
    this.clearSpiritTutorialTimer();
    this.spiritTutorialToken += 1;
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches ?? false;

    this.tutZoneLeft.classList.remove('active', 'dimmed');
    this.tutZoneRight.classList.remove('active', 'dimmed');
    this.spiritTutProgressWrap.classList.remove('visible');
    this.spiritTutRules.classList.remove('visible');
    this.btnTutStart.classList.remove('visible');

    this.tutZoneLeftLabel.textContent = isTouch ? '左側を長押し' : '左側を長押し / ←・A';
    this.tutZoneRightLabel.textContent = isTouch ? '右側を長押し' : '右側を長押し / →・D';

    if (step === 1) {
      this.tutZoneLeft.classList.add('active');
      this.tutZoneRight.classList.add('dimmed');
      this.spiritTutStepBadge.textContent = 'STEP 1 / 3　左へ移動';
      this.spiritTutSubtitle.textContent =
        'ようこそ、迷える旅人さん。まずは左へ動いてみましょう。';
      this.spiritTutTip.textContent = isTouch
        ? '画面の左側を長押しで左へ移動'
        : '画面の左側（または ← / Aキー）を長押しで左へ移動';
      this.spiritTutProgressWrap.classList.add('visible');
      this.setInteractiveTutorialProgress(progress01);

      const muted =
        this.callbacks.isMuted() ||
        !this.settings.voiceEnabled ||
        this.settings.voiceVolume <= 0.001;
      if (!muted) {
        this.callbacks.playVoice('assets/audio/vo_tutorial_1.mp3', () => {});
      }
    } else if (step === 2) {
      this.tutZoneLeft.classList.add('dimmed');
      this.tutZoneRight.classList.add('active');
      this.spiritTutStepBadge.textContent = 'STEP 2 / 3　右へ移動';
      this.spiritTutSubtitle.textContent =
        '次は右へ動いてみましょう。左右の操作で足場を選びます。';
      this.spiritTutTip.textContent = isTouch
        ? '画面の右側を長押しで右へ移動'
        : '画面の右側（または → / Dキー）を長押しで右へ移動';
      this.spiritTutProgressWrap.classList.add('visible');
      this.setInteractiveTutorialProgress(progress01);
    } else {
      this.spiritTutStepBadge.textContent = 'STEP 3 / 3　基本ルール';
      this.spiritTutTip.textContent = isTouch
        ? '準備ができたら画面をタップして探索開始'
        : '準備ができたら画面タップ または キーを押して探索開始';
      this.spiritTutRules.classList.add('visible');
      this.btnTutStart.classList.add('visible');
      this.spiritTutorialStepIdx = 0;
      this.playRuleVoiceSequence(0);
    }
  }

  public setInteractiveTutorialProgress(progress01: number): void {
    const pct = Math.max(0, Math.min(100, Math.round(progress01 * 100)));
    this.spiritTutProgressFill.style.width = `${pct}%`;
  }

  private playRuleVoiceSequence(idx: number): void {
    const steps = GameUI.SPIRIT_TUTORIAL_RULE_VOICES;
    const step = steps[idx];
    if (!step || !this.spiritTutorialActive) return;

    this.clearSpiritTutorialTimer();
    this.spiritTutorialStepIdx = idx;
    this.spiritTutSubtitle.textContent = step.subtitle;
    this.spiritTutorialToken += 1;
    const token = this.spiritTutorialToken;

    const scheduleNext = (delayMs: number) => {
      if (idx + 1 >= steps.length) return;
      this.clearSpiritTutorialTimer();
      this.spiritTutorialAdvanceTimer = window.setTimeout(() => {
        this.spiritTutorialAdvanceTimer = null;
        if (token !== this.spiritTutorialToken || !this.spiritTutorialActive) return;
        this.playRuleVoiceSequence(idx + 1);
      }, delayMs);
    };

    const muted =
      this.callbacks.isMuted() || !this.settings.voiceEnabled || this.settings.voiceVolume <= 0.001;
    if (muted) {
      scheduleNext(4600);
      return;
    }

    this.callbacks.playVoice(step.voiceSrc, () => {
      if (token !== this.spiritTutorialToken || !this.spiritTutorialActive) return;
      scheduleNext(750);
    });
  }

  public advanceSpiritTutorial(): void {
    if (!this.spiritTutorialActive) return;
    this.completeSpiritTutorial();
  }

  public completeInteractiveTutorial(): void {
    if (!this.spiritTutorialActive) return;
    this.completeSpiritTutorial();
  }

  public skipSpiritTutorial(): void {
    if (!this.spiritTutorialActive) return;
    this.completeSpiritTutorial();
  }

  public cancelSpiritTutorial(): void {
    this.clearSpiritTutorialTimer();
    this.screenSpiritTutorial.classList.remove('visible');
    this.tutZoneLeft.classList.remove('active', 'dimmed');
    this.tutZoneRight.classList.remove('active', 'dimmed');
    if (!this.spiritTutorialActive) return;
    this.spiritTutorialActive = false;
    this.spiritTutorialToken += 1;
    this.spiritTutorialOnComplete = null;
    this.callbacks.stopVoice();
  }

  private completeSpiritTutorial(): void {
    this.clearSpiritTutorialTimer();
    this.spiritTutorialActive = false;
    this.spiritTutorialToken += 1;
    this.screenSpiritTutorial.classList.remove('visible');
    this.tutZoneLeft.classList.remove('active', 'dimmed');
    this.tutZoneRight.classList.remove('active', 'dimmed');
    this.callbacks.stopVoice();
    const cb = this.spiritTutorialOnComplete;
    this.spiritTutorialOnComplete = null;
    cb?.();
  }

  private emitSettingsChange(): void {
    this.syncSettingsUI();
    this.callbacks.onUpdateSettings({ ...this.settings });
  }

  public applySettingsExternal(next: AppSettings): void {
    this.settings = { ...next };
    this.syncSettingsUI();
  }

  private syncSettingsUI(): void {
    const bgmPct = Math.round(this.settings.bgmVolume * 100);
    const sfxPct = Math.round(this.settings.sfxVolume * 100);
    const voicePct = Math.round(this.settings.voiceVolume * 100);

    // Settings modal
    this.btnToggleBgm.classList.toggle('on', this.settings.bgmEnabled);
    this.btnToggleBgm.textContent = this.settings.bgmEnabled ? 'ON' : 'OFF';
    this.sliderBgmVol.value = String(bgmPct);
    this.valBgmVol.textContent = `${bgmPct}%`;

    this.btnToggleSfx.classList.toggle('on', this.settings.sfxEnabled);
    this.btnToggleSfx.textContent = this.settings.sfxEnabled ? 'ON' : 'OFF';
    this.sliderSfxVol.value = String(sfxPct);
    this.valSfxVol.textContent = `${sfxPct}%`;

    this.btnToggleVoice.classList.toggle('on', this.settings.voiceEnabled);
    this.btnToggleVoice.textContent = this.settings.voiceEnabled ? 'ON' : 'OFF';
    this.sliderVoiceVol.value = String(voicePct);
    this.valVoiceVol.textContent = `${voicePct}%`;
    this.settingsBgmStatus.textContent = this.settings.bgmEnabled && bgmPct > 0 ? '♪ 試聴中' : '消音中';

    // Audio Setup screen (synced 1:1 with Settings modal)
    this.btnSetupBgm.classList.toggle('on', this.settings.bgmEnabled);
    this.btnSetupBgm.textContent = this.settings.bgmEnabled ? 'ON' : 'OFF';
    this.sliderSetupBgm.value = String(bgmPct);
    this.valSetupBgm.textContent = `${bgmPct}%`;
    this.setupBgmStatus.textContent = this.settings.bgmEnabled && bgmPct > 0 ? '♪ 試聴中' : '消音中';

    this.btnSetupSfx.classList.toggle('on', this.settings.sfxEnabled);
    this.btnSetupSfx.textContent = this.settings.sfxEnabled ? 'ON' : 'OFF';
    this.sliderSetupSfx.value = String(sfxPct);
    this.valSetupSfx.textContent = `${sfxPct}%`;

    this.btnSetupVoice.classList.toggle('on', this.settings.voiceEnabled);
    this.btnSetupVoice.textContent = this.settings.voiceEnabled ? 'ON' : 'OFF';
    this.sliderSetupVoice.value = String(voicePct);
    this.valSetupVoice.textContent = `${voicePct}%`;
  }

  public attachTestPanel(bridge: TestPanelBridge): void {
    this.testPanel = new TestPanelController(bridge);
  }

  public isTestPanelOpen(): boolean {
    return this.testPanel?.isOpen() ?? false;
  }

  public openTestPanel(): void {
    this.testPanel?.openPanel();
  }

  public closeTestPanel(): void {
    this.testPanel?.close();
  }

  public toggleTestPanel(): void {
    if (this.isTestPanelOpen()) {
      this.closeTestPanel();
    } else {
      this.openTestPanel();
    }
  }

  public refreshTestPanel(): void {
    this.testPanel?.refresh();
  }

  private resetSettingsGearTaps(): void {
    this.settingsGearTapCount = 0;
    if (this.settingsGearTapTimer !== null) {
      window.clearTimeout(this.settingsGearTapTimer);
      this.settingsGearTapTimer = null;
    }
  }

  private handleSettingsGearTap(): void {
    if (!this.screenSettings.classList.contains('visible')) return;
    this.settingsGearTapCount += 1;
    if (this.settingsGearTapTimer !== null) {
      window.clearTimeout(this.settingsGearTapTimer);
    }
    if (this.settingsGearTapCount >= 5) {
      this.resetSettingsGearTaps();
      this.closeSettingsModal();
      this.openTestPanel();
      this.queueToast('🛠 テストモードを起動しました', 2200);
      return;
    }
    this.settingsGearTapTimer = window.setTimeout(() => {
      this.resetSettingsGearTaps();
    }, 2000);
  }

  public isAnyModalOpen(): boolean {
    return (
      this.screenInventory.classList.contains('visible') ||
      this.screenSettings.classList.contains('visible') ||
      this.screenPrivacy.classList.contains('visible') ||
      this.screenResetConfirm.classList.contains('visible') ||
      this.screenHelp.classList.contains('visible') ||
      this.screenRebirthConfirm.classList.contains('visible') ||
      this.isTestPanelOpen()
    );
  }

  public closeTopModal(): boolean {
    if (this.screenResetConfirm.classList.contains('visible')) {
      this.screenResetConfirm.classList.remove('visible');
      return true;
    }
    if (this.screenPrivacy.classList.contains('visible')) {
      this.closePrivacyModal();
      return true;
    }
    if (this.screenRebirthConfirm.classList.contains('visible')) {
      this.closeRebirthConfirm();
      return true;
    }
    if (this.screenSettings.classList.contains('visible')) {
      this.closeSettingsModal();
      return true;
    }
    if (this.screenHelp.classList.contains('visible')) {
      this.closeHelpModal();
      return true;
    }
    if (this.screenInventory.classList.contains('visible')) {
      this.closeInventoryModal();
      return true;
    }
    return false;
  }

  public playOpeningMovie(onComplete: () => void): void {
    this.openingMovie.start(onComplete);
  }

  public skipOpeningMovie(): void {
    this.openingMovie.skip();
  }

  public cancelOpeningMovie(): void {
    this.openingMovie.cancel();
  }

  public seekOpeningSceneForTest(sceneIdx: number, elapsedSec: number): void {
    this.openingMovie.seekSceneForTest(sceneIdx, elapsedSec);
  }

  public openSettingsModal(): void {
    this.callbacks.onUserInteractAudio();
    this.callbacks.preloadVoices(['assets/audio/vo_headphone_notice.mp3']);
    this.resetSettingsGearTaps();
    this.syncSettingsUI();
    this.settingsSfxStatus.textContent = '再生ボタンを押すとゲーム内のSEをランダム試聴できます';
    this.settingsVoiceStatus.textContent = '「このゲームはヘッドフォンを推奨しています。」';
    this.screenSettings.classList.add('visible');
  }

  public closeSettingsModal(): void {
    this.resetSettingsGearTaps();
    if (this.settingsVoicePreviewActive) {
      this.settingsVoicePreviewActive = false;
      this.callbacks.stopVoice();
    }
    this.screenSettings.classList.remove('visible');
    this.screenResetConfirm.classList.remove('visible');
    this.screenPrivacy.classList.remove('visible');
  }

  public openPrivacyModal(): void {
    this.callbacks.onUserInteractAudio();
    this.screenPrivacy.classList.add('visible');
  }

  public closePrivacyModal(): void {
    this.screenPrivacy.classList.remove('visible');
  }

  public showBeginnerTip(stepLabel: string, text: string): void {
    this.beginnerTipStep.textContent = stepLabel;
    this.beginnerTipText.textContent = text;
    this.beginnerTip.classList.add('visible');
  }

  public hideBeginnerTip(): void {
    this.beginnerTip.classList.remove('visible');
  }

  public openHelpModal(): void {
    this.callbacks.onUserInteractAudio();
    this.renderHelpBody();
    this.screenHelp.classList.add('visible');
  }

  public closeHelpModal(): void {
    this.screenHelp.classList.remove('visible');
  }

  public setHelpTab(tab: HelpTab): void {
    this.currentHelpTab = tab;
    this.helpTabControls.classList.toggle('active', tab === 'controls');
    this.helpTabPlatforms.classList.toggle('active', tab === 'platforms');
    this.helpTabArtifacts.classList.toggle('active', tab === 'artifacts');
    this.helpTabRebirth.classList.toggle('active', tab === 'rebirth');
    this.helpTabCharacters.classList.toggle('active', tab === 'characters');
    this.renderHelpBody();
  }

  private renderHelpBody(): void {
    if (this.currentHelpTab === 'controls') {
      this.helpBody.innerHTML = `
        <div class="help-card">
          <div class="help-card-title">🎮 基本操作</div>
          <div class="help-card-text">
            <strong>PCキーボード：</strong> <code>← / →</code> または <code>A / D</code> で左右移動<br>
            <strong>スキル発動：</strong> <code>E</code> / <code>Space</code> / <code>Shift</code><br>
            <strong>一時停止：</strong> <code>Esc</code> / <code>P</code> ／ <strong>開始：</strong> <code>Enter</code><br>
            <strong>スマホ操作：</strong> 画面の左半分・右半分をタップ＆長押しで左右移動。右下のスキルボタンで固有スキル発動。<br>
            <strong>ゲームパッド：</strong> 左スティック / 十字キーで移動、A / Xボタンでスキル発動。
          </div>
        </div>
        <div class="help-card">
          <div class="help-card-title">🕯️ 落下ルールと「灯火の共鳴」</div>
          <div class="help-card-text">
            1層ずつ丁寧に足場を踏みしめることで、手にした灯火や呼び声とリズムが噛み合い、<strong>灯火の共鳴</strong>が重なって傷が癒えていきます。<br>
            • <strong>1層下の安全足場に着地：</strong> HP <strong>+1</strong> 回復＆灯火の共鳴が加算（10共鳴以上で <strong>+2</strong> 回復！）<br>
            • <strong>2層下の安全足場に着地：</strong> ノーダメージ＆灯火の共鳴を維持<br>
            • <strong>3層以上一気に落下：</strong> 落下ダメージを受け、灯火の共鳴が途切れます<br>
            • <strong>共鳴の持続：</strong> 2秒以内に次の足場へ乗り継ぐと継続します。
          </div>
        </div>
        <div class="help-card">
          <div class="help-card-title">🩸 生きた茨の天井と深層の敵</div>
          <div class="help-card-text">
            • 画面上部から<strong>生きた茨の天井</strong>が常に追いかけてきます。接触すると防御貫通で<strong>最大HPの35%</strong>ダメージを受けます（B990層以降は停止）。<br>
            • B100層以降は青白い燐光を放ち漂う<strong>迷い灯（まよいび）</strong>、B300層以降は赤い霧の予告と共に壁から突進する<strong>茨喰みの大蛇（いばらばみのおおじゃ）</strong>が出現します。<br>
            • 途中で力尽きても、魂を地上へ還す呪いにより記憶の琥珀と共鳴石ノ欠片は拠点へ持ち帰れます。
          </div>
        </div>
      `;
      return;
    }

    if (this.currentHelpTab === 'platforms') {
      const plats = [
        {
          img: 'assets/plat_normal.png',
          name: '通常足場（安全）',
          desc: '最も標準的な石の足場。1層下への着地で灯火の共鳴が重なり、HP回復が発生します。',
        },
        {
          img: 'assets/plat_crumble.png',
          name: '崩れ足場（注意）',
          desc: '着地すると震え始め、0.5秒後に崩壊します。安全足場扱いで灯火の共鳴は繋がりますが長居は禁物！',
        },
        {
          img: 'assets/plat_spring.png',
          name: 'バネ足場（特殊）',
          desc: '乗ると上空へ大きく跳ね返されます。天井のトゲにぶつからないよう注意。遺物「アイアンシューズ」で無効化可能。',
        },
        {
          img: 'assets/plat_white_spike.png',
          name: '白トゲ足場（危険・小）',
          desc: '鋭い白い棘が生えた足場。着地すると小ダメージ＆灯火の共鳴が途切れます。「スパイクシューズ」で無効化可能。',
        },
        {
          img: 'assets/plat_red_spike.png',
          name: '赤トゲ足場（危険・大）',
          desc: '真紅の棘が生えた高威力トラップ。深層ほど深度倍率で致命傷になりやすい。「スパイクシューズ」で無効化可能。',
        },
        {
          img: 'assets/plat_poison.png',
          name: '毒沼足場（危険・移動注意）',
          desc: '乗った状態で<strong>左右に移動すると継続ダメージ</strong>を受けます。立ち止まっていればダメージを受けません。',
        },
        {
          img: 'assets/plat_moving.png',
          name: '左右移動する足場（特殊）',
          desc: '淡い青緑の石板に左右の矢印が光る足場。着地すると左右どちらかへスライド移動します。安全足場扱いで灯火の共鳴も繋がります。',
        },
        {
          img: 'assets/plat_lantern.png',
          name: '灯火の足場（安全・特殊）',
          desc: 'ランタンと焚き火が灯る温かい足場。着地すると5秒間、周囲を照らす視界が大きく広がります。安全足場扱いで灯火の共鳴も繋がります。',
        },
      ];
      this.helpBody.innerHTML = `
        <div class="help-card">
          <div class="help-card-title">🪨 足場全8種類と対処法</div>
          <div class="help-card-text">B1〜10層は通常足場のみ。B11層以降は深度に応じて特殊足場の出現率が最大60%まで上昇します。</div>
          ${plats
            .map(
              (p) => `
            <div class="help-plat-row">
              <img class="help-plat-img" src="${p.img}" alt="${p.name}">
              <div>
                <div style="font-size:12px;font-weight:800;color:#f4d58d;">${p.name}</div>
                <div style="font-size:11px;color:#d6cce6;line-height:1.4;">${p.desc}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
      return;
    }

    if (this.currentHelpTab === 'artifacts') {
      const items = [...CORE_ARTIFACTS, ...FALLBACK_CHEST_BONUSES];
      this.helpBody.innerHTML = `
        <div class="help-card">
          <div class="help-card-title">🎁 宝箱とアーティファクト一覧</div>
          <div class="help-card-text">
            ダイブ中に発見した宝箱を開けると、未所持の遺物からランダムな3択で1つ獲得できます（1ダイブ最大2個まで）。効果は<strong>そのダイブ中のみ</strong>有効で、キャラによっては出現しない遺物もあります。
          </div>
          ${items
            .map(
              (a) => `
            <div class="help-plat-row">
              <div class="artifact-icon" style="width:32px;height:32px;min-width:32px;font-size:16px;">${a.icon}</div>
              <div>
                <div style="font-size:12px;font-weight:800;color:#f4d58d;">${a.name}</div>
                <div style="font-size:11px;color:#d6cce6;line-height:1.35;">${a.desc}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
      return;
    }

    if (this.currentHelpTab === 'rebirth') {
      this.helpBody.innerHTML = `
        <div class="help-card">
          <div class="help-card-title">💎 共鳴石ノ欠片（全10種）</div>
          <div class="help-card-text">
            地下100層ごとの各エリア（B0〜99層、B100〜199層…）には、そのエリア固有色の「共鳴石ノ欠片」が1ダイブにつき最大4個配置されます。<br>
            各色10個集めると、そのエリアの欠片はそれ以上出現しなくなります。
          </div>
        </div>
        <div class="help-card">
          <div class="help-card-title">🏠 職人の工房（100層ごと）</div>
          <div class="help-card-text">
            B100層、B200層…と100層ごとに「職人の工房」が佇んでいます。触れると、集めた<strong>共鳴石ノ欠片10個＋必要な記憶の琥珀</strong>を使って「輪廻ノ石笛」へ加工できます。
          </div>
        </div>
        <div class="help-card">
          <div class="help-card-title">🎵 輪廻ノ石笛と転生システム</div>
          <div class="help-card-text">
            拠点の「転生」タブで対応する色の石笛を吹くと転生できます。<br>
            • <strong>石笛は消費されません</strong>（記憶の琥珀・欠片・キャラ解放も維持）<br>
            • 恒久強化レベル（HP・防御力・明るさ・磁力）がLv.0に戻る代わり、<strong>強化レベル上限が (転生回数+1)×10 へ解放</strong>されます！<br>
            • さらに<strong>記憶の琥珀の獲得倍率が永続上昇</strong>（1 + 0.5×転生 + 0.2×転生²）します。
          </div>
        </div>
      `;
      return;
    }

    // Characters tab (3-stage progressive disclosure)
    const save = this.lastSaveSnapshot;
    const unlockedIds = save?.unlockedCharacters ?? ['fox'];
    this.helpBody.innerHTML = `
      <div class="help-card">
        <div class="help-card-title">🦊 冒険者・先人たち・呼び声の主（全6体）</div>
        <div class="help-card-text">
          深淵の階層へ到達すると手がかりが明かされ、道中で魂を解放することで仲間になります。
        </div>
        ${CHARACTER_DEFS.map((c) => {
          const isUnlocked = unlockedIds.includes(c.id);
          const hintUnlocked =
            isUnlocked ||
            c.hintFloor <= 0 ||
            (save ? save.bestFloor >= c.hintFloor : false) ||
            (typeof c.hintRebirth === 'number' && (save?.rebirthCount ?? 0) >= c.hintRebirth);
          const charBest = save?.characterBestFloors?.[c.id] || 0;
          const memoryUnlocked = isUnlocked && charBest >= c.memoryUnlockFloor;
          const tagCls =
            c.id === 'star_spirit'
              ? 'char-lore-tag tag-guide'
              : c.id === 'fox'
                ? 'char-lore-tag'
                : 'char-lore-tag tag-lost';
          if (!isUnlocked) {
            return `
            <div class="help-plat-row" style="align-items:flex-start;">
              <div class="char-portrait-box locked-box" style="width:44px;height:44px;min-width:44px;">
                <img class="char-portrait silhouette" src="${c.portrait}" alt="未解放キャラクター">
              </div>
              <div style="flex:1;">
                <div style="font-size:12px;font-weight:800;color:#b2a6c4;">？？？</div>
                <div style="font-size:11px;color:#d9c8a9;line-height:1.4;margin-top:3px;">
                  解放条件：${hintUnlocked ? c.unlockHint : '？？？'}
                </div>
              </div>
            </div>
          `;
          }
          return `
          <div class="help-plat-row" style="align-items:flex-start;">
            <div class="char-portrait-box" style="width:44px;height:44px;min-width:44px;">
              <img class="char-portrait" src="${c.portrait}" alt="${c.name}">
            </div>
            <div style="flex:1;">
              <div style="font-size:12px;font-weight:800;color:#f4d58d;"><span class="${tagCls}">${c.loreTag}</span>${c.nameRubyHtml} <span style="font-size:10px;color:#b2a6c4;">(${c.subtitle})</span></div>
              <div style="font-size:10.5px;color:#d6cce6;line-height:1.4;margin:3px 0 4px;">${c.loreDesc}</div>
              <div style="font-size:11px;color:#e6dcf4;line-height:1.4;">
                特性：${c.passiveDesc}<br>
                ${c.skillName ? `<span style="color:#7dc7f8;">スキル「${c.skillName}」：${c.skillDesc}</span><br>` : ''}
                ${c.drawbackDesc ? `<span style="color:#f47a84;">${c.drawbackDesc}</span><br>` : ''}
                <span style="color:${memoryUnlocked ? '#f4d58d' : '#9e93b3'};">記憶の断片：${memoryUnlocked ? c.memoryFragment : `？？？（このキャラでB${c.memoryUnlockFloor}層に到達すると解放）`}</span>
              </div>
            </div>
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  public queueToast(text: string, durationMs = 2800): void {
    this.toastQueue.push({ text, durationMs });
    if (!this.activeToastText) {
      this.showNextToast();
    }
  }

  public clearToasts(): void {
    this.toastQueue = [];
    this.activeToastText = null;
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    this.topToast.classList.remove('visible');
  }

  public getActiveToast(): string | null {
    return this.activeToastText;
  }

  public showAreaBanner(info: AreaBannerInfo): void {
    if (this.areaBannerTimerId !== null) {
      window.clearTimeout(this.areaBannerTimerId);
      this.areaBannerTimerId = null;
    }

    this.activeAreaBannerName = info.name;
    this.areaBanner.style.setProperty('--area-accent', info.accentHex);
    this.areaBannerDepth.textContent = info.floorLabel;
    this.areaBannerTitle.textContent = info.name;
    this.areaBannerSubtitle.textContent = info.subtitle;

    // Reset transition state cleanly when switching areas rapidly (e.g. test warp)
    this.areaBanner.classList.remove('visible', 'fading');
    void this.areaBanner.offsetWidth;
    this.areaBanner.classList.add('visible');

    this.areaBannerTimerId = window.setTimeout(() => {
      this.areaBanner.classList.remove('visible');
      this.areaBanner.classList.add('fading');
      this.areaBannerTimerId = window.setTimeout(() => {
        this.areaBanner.classList.remove('fading');
        this.activeAreaBannerName = null;
        this.areaBannerTimerId = null;
      }, 600);
    }, 1650);
  }

  public hideAreaBanner(): void {
    if (this.areaBannerTimerId !== null) {
      window.clearTimeout(this.areaBannerTimerId);
      this.areaBannerTimerId = null;
    }
    this.activeAreaBannerName = null;
    this.areaBanner.classList.remove('visible', 'fading');
  }

  public getActiveAreaBanner(): string | null {
    return this.activeAreaBannerName;
  }

  private showNextToast(): void {
    const next = this.toastQueue.shift();
    if (!next) {
      this.activeToastText = null;
      this.topToast.classList.remove('visible');
      this.toastTimerId = null;
      return;
    }

    this.activeToastText = next.text;
    this.topToastText.textContent = next.text;
    this.topToast.classList.add('visible');

    this.toastTimerId = window.setTimeout(() => {
      this.topToast.classList.remove('visible');
      this.toastTimerId = window.setTimeout(() => {
        this.showNextToast();
      }, 240);
    }, next.durationMs);
  }

  public setBaseTab(tab: BaseTab): void {
    this.currentTab = tab;
    this.tabBtnUpgrades.classList.toggle('active', tab === 'upgrades');
    this.tabBtnCharacters.classList.toggle('active', tab === 'characters');
    this.tabBtnRebirth.classList.toggle('active', tab === 'rebirth');

    this.tabUpgrades.classList.toggle('active', tab === 'upgrades');
    this.tabCharacters.classList.toggle('active', tab === 'characters');
    this.tabRebirth.classList.toggle('active', tab === 'rebirth');

    if (tab !== 'rebirth') {
      this.rebirthFeedback.textContent = '';
    }
  }

  public getBaseTab(): BaseTab {
    return this.currentTab;
  }

  public openInventoryModal(): void {
    this.renderInventoryList();
    this.screenInventory.classList.add('visible');
  }

  public closeInventoryModal(): void {
    this.screenInventory.classList.remove('visible');
  }

  public setInventoryTab(tab: InventoryTab): void {
    this.currentInvTab = tab;
    this.invTabBtnArtifacts.classList.toggle('active', tab === 'artifacts');
    this.invTabBtnEnemies.classList.toggle('active', tab === 'enemies');
    this.invTabBtnShards.classList.toggle('active', tab === 'shards');
    this.invTabBtnFlutes.classList.toggle('active', tab === 'flutes');
    this.renderInventoryList();
  }

  private renderInventoryList(): void {
    this.invList.innerHTML = '';
    const save = this.lastSaveSnapshot;

    if (this.currentInvTab === 'artifacts') {
      const discovered = new Set<ArtifactId>(save?.discoveredArtifacts ?? []);
      const visibleArts = CORE_ARTIFACTS.filter((art) => discovered.has(art.id));
      if (visibleArts.length === 0) {
        this.invList.innerHTML = `<div class="inv-empty">まだ発見した遺物はありません。<br>ダイブ中に宝箱から遺物を手に入れると記録されます。</div>`;
        return;
      }
      for (const art of visibleArts) {
        const row = document.createElement('div');
        row.className = 'inv-row owned';
        row.innerHTML = `
          <div class="inv-row-left">
            <div class="artifact-icon" style="width:32px;height:32px;min-width:32px;font-size:16px;">${art.icon}</div>
            <div>
              <div class="inv-row-title">${art.name}</div>
              <div class="inv-row-sub">${art.desc}</div>
            </div>
          </div>
        `;
        this.invList.appendChild(row);
      }
      return;
    }

    if (this.currentInvTab === 'enemies') {
      const discovered = new Set<EnemyEncyclopediaId>(save?.discoveredEnemies ?? []);
      const discoveredCount = ENEMY_ENCYCLOPEDIA_DEFS.filter((e) => discovered.has(e.id)).length;
      const progress = document.createElement('div');
      progress.className = 'inv-enemy-progress';
      progress.innerHTML = `<span>深淵の魔物・脅威</span><strong>遭遇済 ${discoveredCount} / ${ENEMY_ENCYCLOPEDIA_DEFS.length}</strong>`;
      this.invList.appendChild(progress);

      for (const enemy of ENEMY_ENCYCLOPEDIA_DEFS) {
        const isDiscovered = discovered.has(enemy.id);
        const card = document.createElement('div');
        card.className = `inv-enemy-card ${isDiscovered ? 'discovered' : 'locked'}`;
        const thumbClass = `inv-enemy-thumb${enemy.id === 'living_briar' ? ' briar' : ''}${isDiscovered ? '' : ' locked'}`;

        if (!isDiscovered) {
          card.innerHTML = `
            <div class="inv-enemy-head">
              <div class="${thumbClass}">
                <img src="${enemy.iconSrc}" alt="未遭遇の敵">
                <span class="inv-enemy-thumb-q">？</span>
              </div>
              <div class="inv-enemy-title-wrap">
                <div class="inv-enemy-name">？？？</div>
                <div class="inv-enemy-badges">
                  <span class="inv-enemy-badge muted">未遭遇</span>
                  <span class="inv-enemy-badge">出現：${enemy.appearanceFloors}</span>
                </div>
              </div>
            </div>
            <div class="inv-enemy-body">
              <div class="inv-enemy-lore">？？？（ダイブ中に遭遇すると図鑑に登録されます）</div>
            </div>
          `;
        } else {
          card.innerHTML = `
            <div class="inv-enemy-head">
              <div class="${thumbClass}" style="border-color:${enemy.accentColor};">
                <img src="${enemy.iconSrc}" alt="${enemy.name}">
              </div>
              <div class="inv-enemy-title-wrap">
                <div class="inv-enemy-name" style="color:${enemy.accentColor};">${enemy.nameRubyHtml}</div>
                <div class="inv-enemy-badges">
                  <span class="inv-enemy-badge">出現：${enemy.appearanceFloors}</span>
                  <span class="inv-enemy-badge danger">脅威</span>
                </div>
              </div>
            </div>
            <div class="inv-enemy-body">
              <div class="inv-enemy-stat">【ダメージ】${enemy.damageInfo}</div>
              <div>【行動・特徴】${enemy.behaviorSummary}</div>
              <div class="inv-enemy-lore">${enemy.loreDesc}</div>
            </div>
          `;
        }
        this.invList.appendChild(card);
      }
      return;
    }

    if (this.currentInvTab === 'shards') {
      const visibleShards = RESONANCE_TIERS.filter((def) => {
        const count = save ? save.shardsByTier[def.tier] || 0 : 0;
        const fluteCount = save ? save.flutesByTier[def.tier] || 0 : 0;
        return count > 0 || fluteCount > 0;
      });
      if (visibleShards.length === 0) {
        this.invList.innerHTML = `<div class="inv-empty">まだ入手した共鳴石ノ欠片はありません。<br>各エリアで欠片を拾うとここに記録されます。</div>`;
        return;
      }
      for (const def of visibleShards) {
        const count = save ? save.shardsByTier[def.tier] || 0 : 0;
        const isFull = count >= SHARDS_PER_FLUTE;
        const row = document.createElement('div');
        row.className = `inv-row${count > 0 ? ' owned' : ''}`;
        row.innerHTML = `
          <div class="inv-row-left">
            ${buildShardGemHtml(def)}
            <div>
              <div class="inv-row-title">${def.shardName}</div>
              <div class="inv-row-sub">出現エリア：B${def.minFloor}〜${def.maxFloor}層</div>
            </div>
          </div>
          <div class="inv-row-count${isFull ? ' full' : ''}">${count} / ${SHARDS_PER_FLUTE}</div>
        `;
        this.invList.appendChild(row);
      }
      return;
    }

    // Flutes tab
    const visibleFlutes = RESONANCE_TIERS.filter((def) => {
      const count = save ? save.flutesByTier[def.tier] || 0 : 0;
      return count > 0;
    });
    if (visibleFlutes.length === 0) {
      this.invList.innerHTML = `<div class="inv-empty">まだ所持している輪廻ノ石笛はありません。<br>欠片を10個集めて職人の工房で加工すると入手できます。</div>`;
      return;
    }
    for (const def of visibleFlutes) {
      const count = save ? save.flutesByTier[def.tier] || 0 : 0;
      const row = document.createElement('div');
      row.className = 'inv-row owned';
      row.innerHTML = `
        <div class="inv-row-left">
          ${buildShardGemHtml(def)}
          <div>
            <div class="inv-row-title">${def.fluteName}</div>
            <div class="inv-row-sub">B${def.workshopFloor}層 工房 ／ 加工：${def.craftCost}琥珀</div>
          </div>
        </div>
        <div class="inv-row-count full">所持 ${count}個</div>
      `;
      this.invList.appendChild(row);
    }
  }

  private openRebirthConfirm(): void {
    const save = this.lastSaveSnapshot;
    if (!save) return;
    const reqTier = getRequiredRebirthTier(save.rebirthCount);
    if ((save.flutesByTier[reqTier.tier] || 0) < 1) return;

    const nextRebirth = save.rebirthCount + 1;
    const nextMaxLv = (nextRebirth + 1) * 10;
    const nextMult = getRebirthCoinMultiplier(nextRebirth);

    this.rebirthConfirmTitle.textContent = `${reqTier.fluteName}を吹いて転生しますか？`;
    this.rebirthConfirmList.innerHTML = `
      <li>転生回数が <strong>${save.rebirthCount}回 → ${nextRebirth}回</strong> になります</li>
      <li>強化レベル（HP・防御力・明るさ・磁力）がすべて <strong>Lv.0</strong> にリセットされます</li>
      <li>記憶の琥珀・欠片・石笛・キャラ解放は引き継がれます（<strong>石笛は消費されません</strong>）</li>
      <li>各強化のレベル上限が <strong>Lv.${nextMaxLv}</strong> に上昇します</li>
      <li>記憶の琥珀の獲得倍率が <strong>×${nextMult.toFixed(1)}</strong> に永続上昇します</li>
    `;
    this.screenRebirthConfirm.classList.add('visible');
  }

  private closeRebirthConfirm(): void {
    this.screenRebirthConfirm.classList.remove('visible');
  }

  private updateControlCopy(): void {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    this.controlsHint.textContent = isCoarse
      ? '画面左右タップで移動 ／ 右下ボタンでスキル発動'
      : '◀ ▶ / A D で移動 ／ E / Space でスキル発動';
    this.skillKeyHint.style.display = isCoarse ? 'none' : 'inline-block';
  }

  setFrameWidth(px: number): void {
    this.uiFrame.style.width = `${Math.round(px)}px`;
    if (this.openingMovie.isActive()) {
      this.openingMovie.resizeCanvas();
    }
  }

  setMuteIcon(muted: boolean): void {
    const icon = muted ? '🔇' : '🔊';
    this.btnMuteHud.textContent = icon;
    this.btnMuteTitle.textContent = icon;
    this.btnMuteSplash.textContent = icon;
  }

  setStartReady(ready: boolean): void {
    this.btnStart.disabled = !ready;
    this.btnStart.textContent = ready ? 'ダイブ開始' : '読み込み中...';
    this.btnSplashStart.disabled = !ready;
    this.btnSplashStart.textContent = ready ? 'START（はじめる）' : '読み込み中...';
  }

  setScreen(screen: GameScreen): void {
    this.screenSplash.classList.toggle('visible', screen === 'title');
    this.screenAudioSetup.classList.toggle('visible', screen === 'audio_setup');
    this.screenOpening.classList.toggle('visible', screen === 'opening');
    this.screenTitle.classList.toggle('visible', screen === 'base');
    if (screen === 'base') {
      this.baseCampStage?.start();
    } else {
      this.baseCampStage?.stop();
    }
    if (
      screen === 'title' ||
      screen === 'audio_setup' ||
      screen === 'opening' ||
      screen === 'base' ||
      screen === 'gameover' ||
      screen === 'victory'
    ) {
      this.cancelSpiritTutorial();
    } else {
      this.screenSpiritTutorial.classList.toggle(
        'visible',
        screen === 'playing' && this.spiritTutorialActive
      );
    }
    this.screenArtifact.classList.toggle('visible', screen === 'artifact');
    this.screenHut.classList.toggle('visible', screen === 'hut');
    this.screenPause.classList.toggle('visible', screen === 'paused');
    this.screenResult.classList.toggle('visible', screen === 'gameover' || screen === 'victory');

    if (screen === 'audio_setup') {
      this.syncSettingsUI();
      this.setupSfxStatus.textContent = '再生ボタンを押すとゲーム内のSEをランダム試聴できます';
      this.setupVoiceStatus.textContent = '「このゲームはヘッドフォンを推奨しています。」';
    }

    if (screen !== 'base') {
      this.closeInventoryModal();
      this.closeRebirthConfirm();
    }
    if (screen === 'playing' || screen === 'tutorial' || screen === 'opening' || screen === 'audio_setup') {
      this.closeSettingsModal();
      this.closeHelpModal();
      this.closePrivacyModal();
    }

    const inRun =
      screen === 'playing' ||
      screen === 'tutorial' ||
      screen === 'artifact' ||
      screen === 'hut' ||
      screen === 'paused';
    this.hud.classList.toggle('visible', inRun);
    this.touchGuides.classList.toggle('visible', screen === 'playing');
    if (!inRun) {
      this.hideAreaBanner();
    }

    if (screen !== 'playing') {
      this.skillBtnWrap.classList.remove('visible');
      this.hideBeginnerTip();
      this.setDangerAlpha(0);
      this.setTouchInput(0);
      this.setSkillOverlay('none');
    }
  }

  setDangerAlpha(alpha: number): void {
    this.dangerVignette.style.opacity = alpha > 0.01 ? alpha.toFixed(2) : '0';
  }

  setSkillOverlay(kind: 'none' | 'flash' | 'timestop' | 'shield' | 'magnet'): void {
    this.skillOverlay.className = '';
    if (kind === 'flash') this.skillOverlay.classList.add('flash-active');
    else if (kind === 'timestop') this.skillOverlay.classList.add('timestop-active');
    else if (kind === 'shield') this.skillOverlay.classList.add('shield-active');
    else if (kind === 'magnet') this.skillOverlay.classList.add('magnet-active');
  }

  setTouchInput(dir: -1 | 0 | 1): void {
    this.touchLeftBadge.classList.toggle('active', dir === -1);
    this.touchRightBadge.classList.toggle('active', dir === 1);
  }

  renderShop(save: MetaSaveData): void {
    this.lastSaveSnapshot = save;
    const selChar = CHARACTER_MAP[save.selectedCharacter] ?? CHARACTER_DEFS[0];
    const coinMult = getRebirthCoinMultiplier(save.rebirthCount);
    const maxCap = (save.rebirthCount + 1) * 10;
    const totalShards = getTotalShardsCount(save.shardsByTier);
    const totalFlutes = getTotalFlutesCount(save.flutesByTier);

    const amberIcon = '<img class="amber-icon" src="assets/item_amber.png" alt="">';
    this.titleCharBadge.innerHTML = `選択中：${selChar.nameRubyHtml}`;
    this.baseCampStage?.setCharacter(selChar.id);
    this.titleCoins.innerHTML = `${amberIcon} ${save.coins}`;
    this.titleBest.textContent = `B${save.bestFloor}層`;
    this.titleShardsFlutes.textContent = `💎${totalShards} / 🎵${totalFlutes}`;
    this.upgradeCapBadge.textContent = `上限Lv.${maxCap} / 琥珀×${coinMult.toFixed(1)}`;

    // 1. Upgrades Grid
    this.shopGrid.innerHTML = '';
    for (const def of UPGRADE_DEFS) {
      const lv = save.upgrades[def.key] || 0;
      const maxLv = getUpgradeMaxLevel(def, save.rebirthCount);
      const isMax = lv >= maxLv;
      const cost = getUpgradeCost(def, lv);
      const canAfford = !isMax && save.coins >= cost;

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upgrade-top">
          <span class="upgrade-name">${def.name}</span>
          <span class="upgrade-lv">Lv.${lv}/${maxLv}</span>
        </div>
        <div class="upgrade-desc">${def.effectText(lv)}</div>
      `;

      const btn = document.createElement('button');
      btn.className = 'upgrade-btn';
      btn.disabled = !canAfford;
      btn.innerHTML = isMax ? '最大強化済' : `強化 ${amberIcon}${cost}`;
      btn.addEventListener('click', () => this.callbacks.onBuyUpgrade(def.key));
      card.appendChild(btn);

      this.shopGrid.appendChild(card);
    }

    // 2. Character Selection List (3-stage progressive disclosure)
    this.charUnlockCount.textContent = `${save.unlockedCharacters.length} / ${CHARACTER_DEFS.length} 解放済`;
    this.charList.innerHTML = '';
    for (const def of CHARACTER_DEFS) {
      const unlocked = save.unlockedCharacters.includes(def.id);
      const selected = save.selectedCharacter === def.id;
      const hintUnlocked =
        unlocked ||
        def.hintFloor <= 0 ||
        save.bestFloor >= def.hintFloor ||
        (typeof def.hintRebirth === 'number' && save.rebirthCount >= def.hintRebirth);
      const charBest = save.characterBestFloors?.[def.id] || 0;
      const memoryUnlocked = unlocked && charBest >= def.memoryUnlockFloor;

      const card = document.createElement('div');
      card.className = `char-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}`;

      const badgeHtml = selected
        ? '<span class="char-badge">選択中</span>'
        : unlocked
          ? '<span class="char-badge" style="background:#d1fae5;color:#1c5739;">解放済</span>'
          : '<span class="char-badge locked-badge">未解放</span>';

      if (!unlocked) {
        card.innerHTML = `
          <div class="char-card-top">
            <div class="char-portrait-box locked-box">
              <img class="char-portrait silhouette" src="${def.portrait}" alt="未解放キャラクター" loading="eager" decoding="sync">
            </div>
            <div class="char-meta">
              <div class="char-name-row">
                <span class="char-name">？？？</span>
                ${badgeHtml}
              </div>
              <div class="char-sub">？？？</div>
            </div>
          </div>
        `;
      } else {
        const skillLine = def.skillName
          ? `<div class="char-skill-line">${def.skillType === 'passive_auto' ? '自動スキル' : 'スキル'}「${def.skillName}」：${def.skillDesc}</div>`
          : '';
        const drawbackLine = def.drawbackDesc
          ? `<div class="char-drawback-line">${def.drawbackDesc}</div>`
          : '';

        const loreTagCls =
          def.id === 'star_spirit'
            ? 'char-lore-tag tag-guide'
            : def.id === 'fox'
              ? 'char-lore-tag'
              : 'char-lore-tag tag-lost';
        const loreDescCls = def.id === 'star_spirit' ? 'char-lore-desc guide-lore' : 'char-lore-desc';

        const memoryHtml = memoryUnlocked
          ? `<div class="char-memory-box"><div class="char-memory-label">✦ 記憶の断片</div><div>${def.memoryFragment}</div></div>`
          : `<div class="char-memory-box locked"><div class="char-memory-label">✦ 記憶の断片</div><div>？？？（このキャラでB${def.memoryUnlockFloor}層に到達すると解放）</div></div>`;

        card.innerHTML = `
          <div class="char-card-top">
            <div class="char-portrait-box">
              <img class="char-portrait" src="${def.portrait}" alt="${def.name}" loading="eager" decoding="sync">
            </div>
            <div class="char-meta">
              <div class="char-name-row">
                <span class="char-name">${def.nameRubyHtml}</span>
                ${badgeHtml}
              </div>
              <div class="char-sub"><span class="${loreTagCls}">${def.loreTag}</span>${def.subtitle}</div>
            </div>
          </div>
          <div class="${loreDescCls}">${def.loreDesc}</div>
          ${memoryHtml}
          <div class="char-details">
            <div>特性：${def.passiveDesc}</div>
            ${skillLine}
            ${drawbackLine}
          </div>
        `;
      }

      const actionRow = document.createElement('div');
      actionRow.className = 'char-action-row';

      const cond = document.createElement('div');
      cond.className = 'char-cond';
      if (unlocked) {
        cond.textContent = selected ? 'このキャラクターでダイブします' : 'クリックして選択';
      } else if (hintUnlocked) {
        cond.textContent = `解放条件：${def.unlockHint}`;
      } else {
        cond.textContent = '解放条件：？？？';
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      if (selected) {
        btn.className = 'char-btn';
        btn.disabled = true;
        btn.textContent = '選択中';
      } else if (unlocked) {
        btn.className = 'char-btn select-btn';
        btn.textContent = '選択する';
        btn.addEventListener('click', () => this.callbacks.onSelectCharacter(def.id));
      } else {
        btn.className = 'char-btn';
        btn.disabled = true;
        btn.textContent = !hintUnlocked
          ? '？？？'
          : def.id === 'star_spirit'
            ? '深層で啓示'
            : '道中で魂を解放';
      }

      actionRow.appendChild(cond);
      actionRow.appendChild(btn);
      card.appendChild(actionRow);
      this.charList.appendChild(card);
    }

    // 3. Rebirth Tab
    const reqTier = getRequiredRebirthTier(save.rebirthCount);
    const ownedReqFlutes = save.flutesByTier[reqTier.tier] || 0;
    this.rebirthCountEl.textContent = `${save.rebirthCount}回`;
    this.rebirthCoinMultEl.textContent = `×${coinMult.toFixed(1)}`;
    this.rebirthCapBonusEl.textContent = `Lv.${maxCap}`;
    this.rebirthItemsEl.innerHTML = `${buildTierSwatchHtml(reqTier)}${reqTier.fluteName} (${ownedReqFlutes})`;
    this.btnRebirth.disabled = ownedReqFlutes < 1;
    this.btnRebirth.textContent = `輪廻ノ${reqTier.colorName}笛を吹く（転生）`;

    if (this.screenInventory.classList.contains('visible')) {
      this.renderInventoryList();
    }
  }

  updateHud(stats: RunStats): void {
    this.hudFloor.textContent = `B${stats.floor}層`;
    this.hudShards.textContent = `💎 ${stats.runShards}`;
    this.hudCoins.innerHTML = `<img class="amber-icon" src="assets/item_amber.png" alt=""><span>${stats.runCoins}</span>`;

    const pct = Math.max(0, Math.min(100, (stats.hp / Math.max(1, stats.maxHp)) * 100));
    this.hudHpFill.style.width = `${pct}%`;
    this.hudHpText.textContent = `HP ${Math.max(0, Math.ceil(stats.hp))} / ${stats.maxHp}`;

    if (stats.combo > 0) {
      this.hudCombo.textContent =
        stats.combo >= 10 ? `🕯️ 共鳴 ${stats.combo} (+2)` : `🕯️ 共鳴 ${stats.combo}`;
      this.hudCombo.classList.add('active');
    } else {
      this.hudCombo.classList.remove('active');
    }

    // Artifacts + Star Spirit revive chip
    const artKey = `${stats.artifacts.join(',')}|${stats.characterId}|${stats.starSpiritReviveReady ? 1 : 0}`;
    if (artKey !== this.lastArtifactKey) {
      this.lastArtifactKey = artKey;
      this.hudArtifacts.innerHTML = '';
      if (stats.characterId === 'star_spirit' && stats.starSpiritReviveReady) {
        const chip = document.createElement('span');
        chip.className = 'artifact-chip revive-chip';
        chip.textContent = '⭐致死耐え';
        this.hudArtifacts.appendChild(chip);
      }
      for (const id of stats.artifacts) {
        const def = ARTIFACT_MAP[id];
        if (!def || !def.isRelic) continue;
        const chip = document.createElement('span');
        chip.className = 'artifact-chip';
        chip.textContent = `${def.icon}${def.shortName}`;
        chip.title = `${def.name}: ${def.desc}`;
        this.hudArtifacts.appendChild(chip);
      }
    }

    // Bottom-right Skill Button state
    const charDef = CHARACTER_MAP[stats.characterId];
    if (!charDef || charDef.skillType === 'none' || !charDef.skillName) {
      this.skillBtnWrap.classList.remove('visible');
    } else {
      this.skillBtnWrap.classList.add('visible');
      this.skillBtnName.textContent = charDef.skillName;
      this.btnSkill.className = '';

      if (charDef.skillType === 'passive_auto') {
        this.btnSkill.disabled = true;
        this.skillKeyHint.style.visibility = 'hidden';
        if (stats.skillCooldown > 0.05) {
          this.btnSkill.classList.add('skill-cooldown');
          this.skillBtnStatus.textContent = `${Math.ceil(stats.skillCooldown)}s`;
        } else {
          this.btnSkill.classList.add('skill-passive');
          this.skillBtnStatus.textContent = '自動待機';
        }
      } else {
        this.skillKeyHint.style.visibility = 'visible';
        if (stats.skillActiveTimer > 0.05) {
          this.btnSkill.disabled = true;
          this.btnSkill.classList.add('skill-active');
          this.skillBtnStatus.textContent = `発動 ${Math.ceil(stats.skillActiveTimer)}s`;
        } else if (stats.skillCooldown > 0.05) {
          this.btnSkill.disabled = true;
          this.btnSkill.classList.add('skill-cooldown');
          this.skillBtnStatus.textContent = `CD ${Math.ceil(stats.skillCooldown)}s`;
        } else {
          this.btnSkill.disabled = false;
          this.btnSkill.classList.add('skill-ready');
          this.skillBtnStatus.textContent = '発動OK';
        }
      }
    }
  }

  showArtifactChoices(choices: ArtifactDef[]): void {
    this.artifactChoices.innerHTML = '';
    for (const item of choices) {
      const btn = document.createElement('button');
      btn.className = 'artifact-card';
      btn.innerHTML = `
        <div class="artifact-icon">${item.icon}</div>
        <div class="artifact-info">
          <span class="artifact-name">${item.name}</span>
          <span class="artifact-desc">${item.desc}</span>
        </div>
      `;
      btn.addEventListener('click', () => this.callbacks.onChooseArtifact(item.id));
      this.artifactChoices.appendChild(btn);
    }
    this.setScreen('artifact');
  }

  showHutModal(state: HutModalState): void {
    this.hutFeedback.textContent = '';
    this.updateHutModal(state);
    this.setScreen('hut');
  }

  updateHutModal(state: HutModalState): void {
    this.hutTitle.textContent = `B${state.floor}層 職人の工房`;
    this.hutCraftList.innerHTML = '';

    for (const row of state.rows) {
      const def = RESONANCE_TIERS[row.tier];
      if (!def) continue;

      const hasShards = row.shards >= SHARDS_PER_FLUTE;
      const hasCoins = state.totalCoins >= row.cost;
      const canCraft = hasShards && hasCoins;

      const el = document.createElement('div');
      el.className = 'hut-craft-row';
      el.innerHTML = `
        <div class="hut-craft-row-top">
          <span class="hut-craft-name">
            ${buildShardGemHtml(def)}
            <span>${def.craftLabel}</span>
          </span>
          <span class="hut-owned-badge">所持：${row.flutes}個</span>
        </div>
        <div class="hut-craft-meta">
          <div>必要琥珀<br><strong><img class="amber-icon" src="assets/item_amber.png" alt="">${row.cost}</strong></div>
          <div>欠片：<br><span class="${hasShards ? 'ready-ok' : 'ready-no'}">${row.shards}/${SHARDS_PER_FLUTE}</span></div>
          <div>所持琥珀<br><span class="${hasCoins ? 'ready-ok' : 'ready-no'}"><img class="amber-icon" src="assets/item_amber.png" alt="">${state.totalCoins}</span></div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hut-craft-btn';
      btn.disabled = !canCraft;
      btn.textContent = '加工する';
      btn.addEventListener('click', () => {
        btn.blur();
        const ok = this.callbacks.onCraftFlute(row.tier);
        if (ok) {
          this.hutFeedback.textContent = `✨ ${def.fluteName} を1個加工しました！`;
        }
      });

      el.appendChild(btn);
      this.hutCraftList.appendChild(el);
    }
  }

  showResult(opts: ResultDisplayOptions): void {
    const {
      victory,
      floor,
      previousBestFloor,
      bestFloor,
      runCoins,
      runShards,
      maxCombo,
      isNewBest,
      newAreaLabel,
      newlyUnlockedIds = [],
      deathCauseHtml,
      lastDamage,
    } = opts;

    this.resultTitle.textContent = victory ? '最深部 到達！' : '魂は地上へ還った';
    this.resultTitle.style.color = victory ? '#48b885' : isNewBest ? '#f6d37f' : '#f47a84';
    this.resultSubtitle.textContent = victory
      ? '物語の最奥にたどり着きました！踏破ボーナスを獲得'
      : isNewBest
        ? '新たな深淵の記録を刻み、記憶の琥珀と共鳴石を持ち帰りました！'
        : '記憶の琥珀と共鳴石を地上の焚き火へ持ち帰りました';

    this.resultModalPanel.classList.toggle('new-best-panel', victory || isNewBest);

    // Achievement badges
    if (isNewBest) {
      const delta = floor - previousBestFloor;
      this.resultNewBestBadge.textContent =
        previousBestFloor > 0 && delta > 0
          ? `🎉 自己ベスト更新！（+${delta}層）`
          : '🎉 自己ベスト更新！';
      this.resultNewBestBadge.classList.add('visible');
    } else {
      this.resultNewBestBadge.classList.remove('visible');
    }

    if (newAreaLabel) {
      this.resultNewAreaBadge.textContent = `✨ 初到達エリア：${newAreaLabel}`;
      this.resultNewAreaBadge.classList.add('visible');
    } else {
      this.resultNewAreaBadge.classList.remove('visible');
    }

    this.resultBadges.classList.toggle('visible', isNewBest || Boolean(newAreaLabel));

    // Summary card values
    this.resultFloor.textContent = `B${floor}層`;
    this.resultBest.textContent = `B${bestFloor}層`;
    this.resultBest.classList.toggle('is-new-best', isNewBest);
    this.resultCoins.innerHTML = `<img class="amber-icon" src="assets/item_amber.png" alt="">+${runCoins}`;
    this.resultMaxCombo.textContent = `${maxCombo}`;
    this.resultShards.textContent = `💎+${runShards}`;

    if (!victory && deathCauseHtml) {
      this.resultDeathCause.innerHTML = `⚰ ${deathCauseHtml}`;
      this.resultDeathDmg.textContent =
        typeof lastDamage === 'number' && lastDamage > 0 ? `最終被ダメージ：-${lastDamage}` : '';
      this.resultDeathBox.classList.add('visible');
    } else {
      this.resultDeathBox.classList.remove('visible');
    }

    if (newlyUnlockedIds.length > 0) {
      const hasGuide = newlyUnlockedIds.includes('star_spirit');
      const lostTravelers = newlyUnlockedIds.filter((id) => id !== 'star_spirit');
      const lines: string[] = [];

      if (lostTravelers.length > 0) {
        const names = lostTravelers
          .map((id) => CHARACTER_MAP[id]?.nameRubyHtml ?? CHARACTER_MAP[id]?.name ?? id)
          .join('・');
        lines.push(`✨ 戻らぬ先人の魂と共鳴：${names} が解放されました`);
      }
      if (hasGuide) {
        const guideName = CHARACTER_MAP.star_spirit.nameRubyHtml;
        lines.push(
          `🌙 呼び声の主（導き手）${guideName} が真の姿を現し、力を貸してくれました！`
        );
      }

      this.resultUnlockBanner.innerHTML = lines.join('<br>');
      this.resultUnlockBanner.classList.add('visible');
    } else {
      this.resultUnlockBanner.classList.remove('visible');
    }

    this.setScreen(victory ? 'victory' : 'gameover');
  }
}
