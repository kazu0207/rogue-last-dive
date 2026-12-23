import Phaser from 'phaser';
import { GameAudio } from './audio';
import { SaveManager, loadAppSettings, saveAppSettings } from './storage';
import { GameUI } from './ui';
import { DiveScene } from './scenes/DiveScene';
import {
  AppSettings,
  CHARACTER_MAP,
  CharacterId,
  ENEMY_ENCYCLOPEDIA_DEFS,
  ENEMY_ENCYCLOPEDIA_MAP,
  UPGRADE_DEFS,
  UpgradeKey,
  getRequiredRebirthTier,
  getUpgradeCost,
  getUpgradeMaxLevel,
} from './types';

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as unknown as {
    renderNodes?: { getNode?: (k: string) => Record<string, unknown> | undefined };
  })?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite') as
    | { _renderOptions?: { wrapFrame?: boolean } }
    | undefined;
  const texturer = nodes?.getNode?.('TexturerTileSprite') as
    | {
        _hwRepeatPatched?: boolean;
        run?: (ctx: unknown, go: { isCropped?: boolean }, el: unknown) => void;
        frame?: {
          source?: { glTexture?: { wrapS?: number; wrapT?: number } };
          u0?: number;
          v0?: number;
          u1?: number;
          v1?: number;
        };
        uvMatrix?: { quad: number[] };
      }
    | undefined;

  if (!submitter || !texturer || texturer._hwRepeatPatched || !texturer.run) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (ctx: unknown, go: { isCropped?: boolean }, el: unknown) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f?.u0 === 0 &&
      f?.v0 === 1 &&
      f?.u1 === 1 &&
      f?.v1 === 0;
    if (submitter._renderOptions) {
      submitter._renderOptions.wrapFrame = !hwRepeat;
    }
    if (hwRepeat && this.uvMatrix) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

async function bootstrap(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  let appSettings: AppSettings = loadAppSettings();
  const audio = new GameAudio(appSettings);
  const saveMgr = new SaveManager();
  const diveScene = new DiveScene();

  const selectCharacter = (id: CharacterId): void => {
    if (!(id in CHARACTER_MAP)) return;
    if (!saveMgr.data.unlockedCharacters.includes(id)) return;
    audio.unlock();
    saveMgr.data.selectedCharacter = id;
    audio.playSfx('ui');
    void saveMgr.save();
    ui.renderShop(saveMgr.data);
    diveScene.refreshTitleCharacter();
  };

  const unlockCharacter = (id: CharacterId): void => {
    const def = CHARACTER_MAP[id];
    if (!def) return;
    if (saveMgr.data.unlockedCharacters.includes(id)) {
      selectCharacter(id);
      return;
    }
    if (saveMgr.data.coins < def.unlockCoins) return;
    audio.unlock();
    saveMgr.data.coins -= def.unlockCoins;
    saveMgr.data.unlockedCharacters.push(id);
    saveMgr.data.selectedCharacter = id;
    audio.playSfx('upgrade');
    void saveMgr.save();
    ui.renderShop(saveMgr.data);
    diveScene.refreshTitleCharacter();
    ui.queueToast(def.unlockStory, 3800);
  };

  const performRebirth = (): boolean => {
    const reqTier = getRequiredRebirthTier(saveMgr.data.rebirthCount);
    if ((saveMgr.data.flutesByTier[reqTier.tier] || 0) < 1) return false;
    audio.unlock();
    // Stone flutes are NOT consumed on rebirth
    saveMgr.data.rebirthCount += 1;
    for (const def of UPGRADE_DEFS) {
      saveMgr.data.upgrades[def.key] = 0;
    }
    audio.playSfx('artifact');
    void saveMgr.save();
    ui.renderShop(saveMgr.data);
    return true;
  };

  const applyAppSettings = (next: AppSettings): void => {
    appSettings = { ...next };
    saveAppSettings(appSettings);
    audio.applySettings(appSettings);
    ui.applySettingsExternal(appSettings);
  };

  const ui = new GameUI(
    {
      onSplashStart: () => {
        audio.unlock();
        audio.startBaseBgm();
        diveScene.handleSplashStart();
      },
      onAudioSetupContinue: () => {
        audio.unlock();
        audio.stopVoice();
        diveScene.completeAudioSetup();
      },
      onPlayRandomSfx: () => audio.playRandomSfx(),
      onUserInteractAudio: () => {
        audio.unlock();
        const scr = diveScene.getStateSnapshot().screen;
        if (scr === 'title' || scr === 'audio_setup' || scr === 'opening' || scr === 'base') {
          audio.startBaseBgm();
        }
      },
      onReplayOpening: () => {
        audio.unlock();
        audio.startBaseBgm();
        diveScene.startOpeningMovie();
      },
      onGoToSplash: () => {
        audio.playSfx('ui');
        audio.stopVoice();
        diveScene.returnToTitleSplash();
      },
      onUpdateSettings: (next) => {
        audio.unlock();
        applyAppSettings(next);
      },
      onResetSaveData: () => {
        audio.unlock();
        audio.playSfx('ui');
        void saveMgr.resetAllData().then((fresh) => {
          ui.renderShop(fresh);
          diveScene.returnToTitleSplash();
          ui.queueToast('セーブデータを初期化しました', 2600);
        });
      },
      isMuted: () => audio.isMuted(),
      preloadVoices: (srcs) => audio.preloadVoices(srcs),
      playVoice: (src, onEnded) => audio.playVoice(src, onEnded),
      stopVoice: () => audio.stopVoice(),
      getActiveVoiceDuration: () => audio.getActiveVoiceDuration(),
      getActiveVoiceElapsed: () => audio.getActiveVoiceElapsed(),
      onStartDive: () => diveScene.startNewDive(),
      onRetry: () => diveScene.startNewDive(),
      onBackToTitle: () => diveScene.returnToTitleFromResult(),
      onPause: () => diveScene.pauseGame(),
      onResume: () => diveScene.resumeGame(),
      onQuitToTitle: () => diveScene.quitToTitle(),
      onToggleMute: () => audio.toggleMute(),
      onBuyUpgrade: (key: UpgradeKey) => {
        audio.unlock();
        const def = UPGRADE_DEFS.find((u) => u.key === key);
        if (!def) return;
        const lv = saveMgr.data.upgrades[key] || 0;
        const maxLv = getUpgradeMaxLevel(def, saveMgr.data.rebirthCount);
        if (lv >= maxLv) return;
        const cost = getUpgradeCost(def, lv);
        if (saveMgr.data.coins < cost) return;

        saveMgr.data.coins -= cost;
        saveMgr.data.upgrades[key] = lv + 1;
        audio.playSfx('upgrade');
        void saveMgr.save();
        ui.renderShop(saveMgr.data);
      },
      onChooseArtifact: (id) => diveScene.chooseArtifact(id),
      onSelectCharacter: (id) => selectCharacter(id),
      onUnlockCharacter: (id) => unlockCharacter(id),
      onPerformRebirth: () => performRebirth(),
      onActivateSkill: () => diveScene.activateSkill(),
      onCraftFlute: (tier: number) => diveScene.craftFluteAtHut(tier),
      onLeaveHut: () => diveScene.leaveHut(),
    },
    appSettings
  );

  ui.setStartReady(false);
  ui.setMuteIcon(audio.isMuted());
  ui.renderShop(saveMgr.data);
  ui.setScreen('title');
  diveScene.setDependencies(audio, saveMgr, ui);

  const commitMetaMutation = (): void => {
    void saveMgr.save();
    ui.renderShop(saveMgr.data);
    diveScene.onMetaDataMutated();
  };

  ui.attachTestPanel({
    getState: () => diveScene.getTestPanelState(),
    onWarpFloor: (floor) => diveScene.warpToFloor(floor),
    onOpenWorkshop: (floor) => diveScene.openWorkshopDirect(floor),
    onSetHp: (hp, maxHp) => diveScene.setPlayerHp(hp, maxHp),
    onResetSkillCd: () => diveScene.resetSkillCooldown(),
    onSetCoins: (coins) => {
      saveMgr.data.coins = Math.max(0, Math.min(9_999_999, Math.floor(coins)));
      commitMetaMutation();
    },
    onAddCoins: (delta) => {
      saveMgr.data.coins = Math.max(0, Math.min(9_999_999, saveMgr.data.coins + Math.floor(delta)));
      commitMetaMutation();
    },
    onSetShard: (tier, count) => {
      if (tier < 0 || tier >= saveMgr.data.shardsByTier.length) return;
      saveMgr.data.shardsByTier[tier] = Math.max(0, Math.min(10, Math.floor(count)));
      diveScene.clearRunShardTier(tier);
      commitMetaMutation();
    },
    onSetAllShards: (count) => {
      const clamped = Math.max(0, Math.min(10, Math.floor(count)));
      for (let t = 0; t < saveMgr.data.shardsByTier.length; t++) {
        saveMgr.data.shardsByTier[t] = clamped;
        diveScene.clearRunShardTier(t);
      }
      commitMetaMutation();
    },
    onSetFlute: (tier, count) => {
      if (tier < 0 || tier >= saveMgr.data.flutesByTier.length) return;
      saveMgr.data.flutesByTier[tier] = Math.max(0, Math.min(99, Math.floor(count)));
      commitMetaMutation();
    },
    onSetAllFlutes: (count) => {
      const clamped = Math.max(0, Math.min(99, Math.floor(count)));
      for (let t = 0; t < saveMgr.data.flutesByTier.length; t++) {
        saveMgr.data.flutesByTier[t] = clamped;
      }
      commitMetaMutation();
    },
    onToggleArtifact: (id) => diveScene.toggleArtifact(id),
    onSetAllArtifacts: (grant) => diveScene.setAllArtifacts(grant),
    onToggleCharUnlock: (id) => {
      if (id === 'fox' || !(id in CHARACTER_MAP)) return;
      const idx = saveMgr.data.unlockedCharacters.indexOf(id);
      if (idx >= 0) {
        saveMgr.data.unlockedCharacters.splice(idx, 1);
        if (saveMgr.data.selectedCharacter === id) {
          saveMgr.data.selectedCharacter = 'fox';
        }
      } else {
        saveMgr.data.unlockedCharacters.push(id);
      }
      commitMetaMutation();
    },
    onUnlockAllChars: () => {
      const allIds = Object.keys(CHARACTER_MAP) as CharacterId[];
      saveMgr.data.unlockedCharacters = [...allIds];
      commitMetaMutation();
    },
    onSelectCharacter: (id) => {
      if (!(id in CHARACTER_MAP)) return;
      if (!saveMgr.data.unlockedCharacters.includes(id)) {
        saveMgr.data.unlockedCharacters.push(id);
      }
      saveMgr.data.selectedCharacter = id;
      diveScene.setCharacterInRun(id);
      commitMetaMutation();
    },
    onToggleEnemyDiscovery: (id) => {
      if (!(id in ENEMY_ENCYCLOPEDIA_MAP)) return;
      const idx = saveMgr.data.discoveredEnemies.indexOf(id);
      if (idx >= 0) {
        saveMgr.data.discoveredEnemies.splice(idx, 1);
      } else {
        saveMgr.data.discoveredEnemies.push(id);
      }
      commitMetaMutation();
    },
    onUnlockAllEnemies: () => {
      saveMgr.data.discoveredEnemies = ENEMY_ENCYCLOPEDIA_DEFS.map((e) => e.id);
      commitMetaMutation();
    },
    onResetEnemies: () => {
      saveMgr.data.discoveredEnemies = [];
      commitMetaMutation();
    },
    onSetRebirth: (count) => {
      const clamped = Math.max(0, Math.min(99, Math.floor(count)));
      saveMgr.data.rebirthCount = clamped;
      for (const def of UPGRADE_DEFS) {
        const maxLv = getUpgradeMaxLevel(def, clamped);
        if (saveMgr.data.upgrades[def.key] > maxLv) {
          saveMgr.data.upgrades[def.key] = maxLv;
        }
      }
      commitMetaMutation();
    },
    onSetUpgrade: (key, level) => {
      const def = UPGRADE_DEFS.find((u) => u.key === key);
      if (!def) return;
      const maxLv = getUpgradeMaxLevel(def, saveMgr.data.rebirthCount);
      saveMgr.data.upgrades[key] = Math.max(0, Math.min(maxLv, Math.floor(level)));
      commitMetaMutation();
    },
    onSetAllUpgrades: (toMax) => {
      for (const def of UPGRADE_DEFS) {
        saveMgr.data.upgrades[def.key] = toMax
          ? getUpgradeMaxLevel(def, saveMgr.data.rebirthCount)
          : 0;
      }
      commitMetaMutation();
    },
    onUpdateOverrides: (partial) => diveScene.applyDebugOverrides(partial),
    onResetCeiling: () => diveScene.resetCeilingPosition(),
    onOpenChange: (open) => {
      audio.playSfx('ui');
      diveScene.onTestPanelOpenChange(open);
    },
  });

  void saveMgr.init().then((data) => {
    ui.renderShop(data);
    diveScene.refreshTitleCharacter();
  });

  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target instanceof HTMLTextAreaElement) return true;
    if (target instanceof HTMLInputElement) {
      const t = (target.type || 'text').toLowerCase();
      return (
        t !== 'range' &&
        t !== 'button' &&
        t !== 'checkbox' &&
        t !== 'radio' &&
        t !== 'submit' &&
        t !== 'reset'
      );
    }
    return false;
  };

  const preventIfNotEditable = (e: Event): void => {
    if (!isEditableTarget(e.target) && e.cancelable) {
      e.preventDefault();
    }
  };

  const preventGestureZoom = (e: Event): void => {
    if (e.cancelable) {
      e.preventDefault();
    }
  };

  document.addEventListener('contextmenu', preventIfNotEditable, { passive: false });
  document.addEventListener('selectstart', preventIfNotEditable, { passive: false });
  document.addEventListener('dragstart', preventIfNotEditable, { passive: false });
  document.addEventListener('gesturestart', preventGestureZoom, { passive: false });
  document.addEventListener('gesturechange', preventGestureZoom, { passive: false });
  document.addEventListener('gestureend', preventGestureZoom, { passive: false });

  // Prevent iOS Safari double-tap zoom on non-interactive surfaces without breaking
  // rapid UI button clicks, range sliders, editable inputs, or modal scrolling.
  let lastTouchEndMs = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMoved = false;

  const isInteractiveOrSlider = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return target.closest('button, a, input, select, textarea, label, [role="button"]') !== null;
  };

  document.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchMoved = false;
      } else {
        touchMoved = true;
      }
    },
    { passive: true }
  );

  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (!touchMoved && e.touches.length === 1) {
        const dx = e.touches[0].clientX - touchStartX;
        const dy = e.touches[0].clientY - touchStartY;
        if (dx * dx + dy * dy > 100) {
          touchMoved = true;
        }
      }
    },
    { passive: true }
  );

  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      if (e.touches.length > 0) return;
      const now = Date.now();
      const delta = now - lastTouchEndMs;
      lastTouchEndMs = now;
      if (delta > 0 && delta <= 300 && !touchMoved) {
        if (!isInteractiveOrSlider(e.target) && !isEditableTarget(e.target) && e.cancelable) {
          e.preventDefault();
        }
      }
    },
    { passive: false }
  );

  const guardedCanvases = new WeakSet<HTMLCanvasElement>();
  const attachCanvasTouchGuards = (canvas: HTMLCanvasElement | null | undefined): void => {
    if (!canvas || guardedCanvases.has(canvas)) return;
    guardedCanvases.add(canvas);

    const preventTouchDefault = (e: TouchEvent): void => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };
    const preventTouchPointerDefault = (e: PointerEvent): void => {
      if (e.pointerType === 'touch' && e.cancelable) {
        e.preventDefault();
      }
    };
    const preventContextMenu = (e: Event): void => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    canvas.addEventListener('touchstart', preventTouchDefault, { passive: false });
    canvas.addEventListener('touchmove', preventTouchDefault, { passive: false });
    canvas.addEventListener('pointerdown', preventTouchPointerDefault, { passive: false });
    canvas.addEventListener('contextmenu', preventContextMenu, { passive: false });
  };

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#0e0d18',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    callbacks: {
      postBoot: (bootedGame: Phaser.Game) => {
        enableTileSpriteHardwareRepeat(bootedGame);
        attachCanvasTouchGuards(bootedGame.canvas);
      },
    },
    scene: [diveScene],
  });

  attachCanvasTouchGuards(game.canvas);

  // Handle WebGL context loss safely
  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  window.game = {
    get state() {
      return diveScene.getStateSnapshot();
    },
    sim(seconds: number) {
      diveScene.sim(seconds);
    },
    startDive() {
      diveScene.startNewDive();
    },
    openBase() {
      diveScene.enterBaseCamp();
    },
    pause() {
      diveScene.pauseGame();
    },
    resume() {
      diveScene.resumeGame();
    },
    triggerChestChoice() {
      diveScene.triggerChestChoice();
    },
    triggerSkill() {
      diveScene.activateSkill();
    },
    setAllArtifacts(grant: boolean) {
      diveScene.setAllArtifacts(grant);
    },
    openHutModal(floor?: number) {
      diveScene.openHutModalForTest(floor);
    },
    selectCharacter(id: CharacterId) {
      if (id in CHARACTER_MAP && !saveMgr.data.unlockedCharacters.includes(id)) {
        saveMgr.data.unlockedCharacters.push(id);
      }
      selectCharacter(id);
    },
    performRebirth() {
      return performRebirth();
    },
    previewFloor(floor: number) {
      diveScene.previewFloorForTest(floor);
    },
    warpToFloor(floor: number) {
      diveScene.warpToFloor(floor);
    },
    openTestPanel() {
      ui.openTestPanel();
    },
    closeTestPanel() {
      ui.closeTestPanel();
    },
    toggleTestPanel() {
      ui.toggleTestPanel();
    },
    getDebugOverrides() {
      return diveScene.getDebugOverrides();
    },
    seekOpeningScene(sceneIdx: number, elapsedSec: number) {
      ui.seekOpeningSceneForTest(sceneIdx, elapsedSec);
    },
    skipTutorial() {
      ui.skipSpiritTutorial();
    },
  };
}

void bootstrap();
