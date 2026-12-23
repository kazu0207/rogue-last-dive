import { loadState, saveState, deleteState, registerAutoSave } from '@pillowfort/web-kit/platform';
import {
  ARTIFACT_MAP,
  AppSettings,
  ArtifactId,
  CHARACTER_DEFS,
  CHARACTER_MAP,
  CharacterId,
  DEFAULT_APP_SETTINGS,
  DEFAULT_SAVE,
  ENEMY_ENCYCLOPEDIA_MAP,
  EnemyEncyclopediaId,
  MetaSaveData,
  RESONANCE_TIER_COUNT,
  SHARDS_PER_FLUTE,
  UPGRADE_DEFS,
  getUpgradeMaxLevel,
} from './types';

const SAVE_KEY = 'rogue_last_dive_meta_v1';
const SETTINGS_KEY = 'rogue_last_dive_settings_v1';
const AUDIO_SETUP_DONE_KEY = 'rogue_last_dive_audio_setup_done_v1';

export function loadAudioSetupDone(): boolean {
  try {
    return window.localStorage?.getItem(AUDIO_SETUP_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAudioSetupDone(done: boolean): void {
  try {
    if (done) {
      window.localStorage?.setItem(AUDIO_SETUP_DONE_KEY, '1');
    } else {
      window.localStorage?.removeItem(AUDIO_SETUP_DONE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function resetAudioSetupDone(): void {
  saveAudioSetupDone(false);
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage?.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : DEFAULT_APP_SETTINGS.bgmEnabled,
      bgmVolume:
        typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)
          ? Math.max(0, Math.min(1, parsed.bgmVolume))
          : DEFAULT_APP_SETTINGS.bgmVolume,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_APP_SETTINGS.sfxEnabled,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_APP_SETTINGS.sfxVolume,
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : DEFAULT_APP_SETTINGS.voiceEnabled,
      voiceVolume:
        typeof parsed.voiceVolume === 'number' && Number.isFinite(parsed.voiceVolume)
          ? Math.max(0, Math.min(1, parsed.voiceVolume))
          : DEFAULT_APP_SETTINGS.voiceVolume,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    window.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

export function hydrateSave(raw: unknown): MetaSaveData {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SAVE);
  }
  const obj = raw as Record<string, unknown>;
  const rawUpg = (obj.upgrades && typeof obj.upgrades === 'object'
    ? obj.upgrades
    : {}) as Record<string, unknown>;

  const bestFloor = clampInt(obj.bestFloor, 0, 1000, 0);
  const rebirthCount = clampInt(obj.rebirthCount, 0, 99, 0);

  const upgrades = { ...DEFAULT_SAVE.upgrades };
  for (const def of UPGRADE_DEFS) {
    upgrades[def.key] = clampInt(rawUpg[def.key], 0, getUpgradeMaxLevel(def, rebirthCount), 0);
  }

  const unlockedSet = new Set<CharacterId>(['fox']);
  if (Array.isArray(obj.unlockedCharacters)) {
    for (const entry of obj.unlockedCharacters) {
      if (typeof entry === 'string' && entry in CHARACTER_MAP) {
        unlockedSet.add(entry as CharacterId);
      }
    }
  }
  // Star Spirit unlocks when reaching 800F+ with 7+ rebirths
  if (bestFloor >= 800 && rebirthCount >= 7) {
    unlockedSet.add('star_spirit');
  }

  const rawSelected = typeof obj.selectedCharacter === 'string' ? obj.selectedCharacter : 'fox';
  const selectedCharacter: CharacterId =
    rawSelected in CHARACTER_MAP && unlockedSet.has(rawSelected as CharacterId)
      ? (rawSelected as CharacterId)
      : 'fox';

  const shardsByTier = Array(RESONANCE_TIER_COUNT).fill(0) as number[];
  if (Array.isArray(obj.shardsByTier)) {
    for (let i = 0; i < RESONANCE_TIER_COUNT; i++) {
      shardsByTier[i] = clampInt(obj.shardsByTier[i], 0, SHARDS_PER_FLUTE, 0);
    }
  } else if (typeof obj.stoneShards === 'number' && obj.stoneShards > 0) {
    shardsByTier[0] = clampInt(obj.stoneShards, 0, SHARDS_PER_FLUTE, 0);
  }

  const flutesByTier = Array(RESONANCE_TIER_COUNT).fill(0) as number[];
  if (Array.isArray(obj.flutesByTier)) {
    for (let i = 0; i < RESONANCE_TIER_COUNT; i++) {
      flutesByTier[i] = clampInt(obj.flutesByTier[i], 0, 999, 0);
    }
  } else if (typeof obj.stoneFlutes === 'number' && obj.stoneFlutes > 0) {
    flutesByTier[0] = clampInt(obj.stoneFlutes, 0, 999, 0);
  }

  const notifiedSet = new Set<number>();
  if (Array.isArray(obj.notifiedShard10Tiers)) {
    for (const entry of obj.notifiedShard10Tiers) {
      if (typeof entry === 'number' && Number.isInteger(entry) && entry >= 0 && entry < RESONANCE_TIER_COUNT) {
        notifiedSet.add(entry);
      }
    }
  }

  const discoveredArtifactsSet = new Set<ArtifactId>();
  if (Array.isArray(obj.discoveredArtifacts)) {
    for (const entry of obj.discoveredArtifacts) {
      if (typeof entry === 'string' && entry in ARTIFACT_MAP && ARTIFACT_MAP[entry as ArtifactId].isRelic) {
        discoveredArtifactsSet.add(entry as ArtifactId);
      }
    }
  }

  const discoveredEnemiesSet = new Set<EnemyEncyclopediaId>();
  if (Array.isArray(obj.discoveredEnemies)) {
    for (const entry of obj.discoveredEnemies) {
      if (typeof entry === 'string' && entry in ENEMY_ENCYCLOPEDIA_MAP) {
        discoveredEnemiesSet.add(entry as EnemyEncyclopediaId);
      }
    }
  }

  const characterBestFloors: Partial<Record<CharacterId, number>> = {};
  if (obj.characterBestFloors && typeof obj.characterBestFloors === 'object') {
    const rawMap = obj.characterBestFloors as Record<string, unknown>;
    for (const def of CHARACTER_DEFS) {
      const f = clampInt(rawMap[def.id], 0, 1000, 0);
      if (f > 0) {
        characterBestFloors[def.id] = f;
      }
    }
  }

  return {
    schemaVersion: 3,
    coins: clampInt(obj.coins, 0, 9_999_999, 0),
    bestFloor,
    totalDives: clampInt(obj.totalDives, 0, 999_999, 0),
    upgrades,
    selectedCharacter,
    unlockedCharacters: Array.from(unlockedSet),
    discoveredArtifacts: Array.from(discoveredArtifactsSet),
    discoveredEnemies: Array.from(discoveredEnemiesSet),
    characterBestFloors,
    shardsByTier,
    flutesByTier,
    notifiedShard10Tiers: Array.from(notifiedSet),
    hasCraftedFluteOnce: Boolean(obj.hasCraftedFluteOnce),
    hasSeenInitialGuide: Boolean(obj.hasSeenInitialGuide),
    hasSeenBeginnerTips: Boolean(obj.hasSeenBeginnerTips),
    audioSetupDone: Boolean(obj.audioSetupDone),
    hasSeenOpening: Boolean(obj.hasSeenOpening),
    hasSeenSpiritTutorial: Boolean(obj.hasSeenSpiritTutorial),
    rebirthCount,
  };
}

export class SaveManager {
  public data: MetaSaveData = structuredClone(DEFAULT_SAVE);
  private unsubscribeAutoSave: (() => void) | null = null;

  async init(): Promise<MetaSaveData> {
    try {
      const loaded = await loadState<MetaSaveData | null>(SAVE_KEY, null);
      this.data = hydrateSave(loaded);
    } catch {
      this.data = structuredClone(DEFAULT_SAVE);
    }

    this.unsubscribeAutoSave?.();
    this.unsubscribeAutoSave = registerAutoSave(
      () => ({ [SAVE_KEY]: this.data }),
      { intervalMs: 12000 }
    );
    return this.data;
  }

  async save(): Promise<void> {
    try {
      await saveState(SAVE_KEY, this.data);
    } catch {
      // ignore storage quota or iframe errors safely
    }
  }

  async resetAllData(): Promise<MetaSaveData> {
    this.data = structuredClone(DEFAULT_SAVE);
    resetAudioSetupDone();
    try {
      await deleteState(SAVE_KEY);
    } catch {
      // ignore
    }
    try {
      window.localStorage?.removeItem(SAVE_KEY);
      // Also clear any fallback keys written by web-kit
      const keysToRemove: string[] = [];
      for (let i = 0; i < (window.localStorage?.length || 0); i++) {
        const k = window.localStorage.key(i);
        if (k && (k.includes(SAVE_KEY) || k === AUDIO_SETUP_DONE_KEY)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
    try {
      await saveState(SAVE_KEY, this.data);
    } catch {
      // ignore
    }
    return this.data;
  }

  unlockCharacter(id: CharacterId): boolean {
    if (this.data.unlockedCharacters.includes(id)) return false;
    this.data.unlockedCharacters.push(id);
    void this.save();
    return true;
  }

  discoverArtifact(id: ArtifactId): boolean {
    const def = ARTIFACT_MAP[id];
    if (!def || !def.isRelic) return false;
    if (this.data.discoveredArtifacts.includes(id)) return false;
    this.data.discoveredArtifacts.push(id);
    void this.save();
    return true;
  }

  discoverEnemy(id: EnemyEncyclopediaId): boolean {
    if (!(id in ENEMY_ENCYCLOPEDIA_MAP)) return false;
    if (this.data.discoveredEnemies.includes(id)) return false;
    this.data.discoveredEnemies.push(id);
    void this.save();
    return true;
  }

  recordCharacterFloor(id: CharacterId, floor: number): boolean {
    const def = CHARACTER_MAP[id];
    if (!def) return false;
    const prev = this.data.characterBestFloors[id] || 0;
    const clamped = Math.max(0, Math.min(1000, Math.floor(floor)));
    if (clamped <= prev) return false;
    this.data.characterBestFloors[id] = clamped;
    const crossedMemory = prev < def.memoryUnlockFloor && clamped >= def.memoryUnlockFloor;
    return crossedMemory;
  }

  unlockByFloorAchievement(floor: number): CharacterId[] {
    const newlyUnlocked: CharacterId[] = [];
    if (
      floor >= 800 &&
      this.data.rebirthCount >= 7 &&
      !this.data.unlockedCharacters.includes('star_spirit')
    ) {
      this.data.unlockedCharacters.push('star_spirit');
      newlyUnlocked.push('star_spirit');
    }
    return newlyUnlocked;
  }

  dispose(): void {
    this.unsubscribeAutoSave?.();
    this.unsubscribeAutoSave = null;
  }
}
