import { BIOME_THEMES } from './biomes';
import {
  ArtifactId,
  CHARACTER_DEFS,
  CORE_ARTIFACTS,
  CharacterId,
  DEFAULT_DEBUG_SPAWN_RATES,
  DebugBgmOverride,
  DebugOverrides,
  ENEMY_ENCYCLOPEDIA_DEFS,
  EnemyEncyclopediaId,
  GameScreen,
  MetaSaveData,
  RESONANCE_TIERS,
  SHARDS_PER_FLUTE,
  UPGRADE_DEFS,
  UpgradeKey,
  getRebirthCoinMultiplier,
  getUpgradeMaxLevel,
} from './types';

export type TestTab = 'warp' | 'player' | 'inventory' | 'growth' | 'env' | 'spawn';

export interface TestPanelStateView {
  screen: GameScreen;
  floor: number;
  hp: number;
  maxHp: number;
  runCoins: number;
  artifacts: ArtifactId[];
  characterId: CharacterId;
  skillCooldown: number;
  save: MetaSaveData;
  overrides: DebugOverrides;
}

export interface TestPanelBridge {
  getState: () => TestPanelStateView;
  onWarpFloor: (floor: number) => void;
  onOpenWorkshop: (floor: number) => void;
  onSetHp: (hp: number, maxHp?: number) => void;
  onResetSkillCd: () => void;
  onSetCoins: (coins: number) => void;
  onAddCoins: (delta: number) => void;
  onSetShard: (tier: number, count: number) => void;
  onSetAllShards: (count: number) => void;
  onSetFlute: (tier: number, count: number) => void;
  onSetAllFlutes: (count: number) => void;
  onToggleArtifact: (id: ArtifactId) => void;
  onSetAllArtifacts: (grant: boolean) => void;
  onToggleCharUnlock: (id: CharacterId) => void;
  onUnlockAllChars: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onToggleEnemyDiscovery: (id: EnemyEncyclopediaId) => void;
  onUnlockAllEnemies: () => void;
  onResetEnemies: () => void;
  onSetRebirth: (count: number) => void;
  onSetUpgrade: (key: UpgradeKey, level: number) => void;
  onSetAllUpgrades: (toMax: boolean) => void;
  onUpdateOverrides: (partial: Partial<DebugOverrides>) => void;
  onResetCeiling: () => void;
  onOpenChange?: (open: boolean) => void;
}

const WORKSHOP_FLOORS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;

const SCREEN_LABELS: Record<GameScreen, string> = {
  title: 'タイトル',
  audio_setup: '音量設定',
  opening: 'OPムービー',
  base: '拠点',
  tutorial: 'チュートリアル',
  playing: 'ダイブ中（一時停止）',
  artifact: '宝箱選択',
  hut: '職人の工房',
  paused: '一時停止',
  gameover: 'ゲームオーバー',
  victory: 'クリア',
};

const BGM_OPTIONS: Array<{ value: DebugBgmOverride; label: string }> = [
  { value: 'auto', label: '自動（現在エリア連動）' },
  { value: 'mute', label: '無音（BGM強制ミュート）' },
  { value: 'base', label: '拠点・静謐の灯火' },
  ...BIOME_THEMES.map((b) => ({
    value: `dive_${b.tier}` as DebugBgmOverride,
    label: `T${b.tier} B${b.tier * 100}F〜 ${b.name}`,
  })),
];

export class TestPanelController {
  private modalEl = document.getElementById('screen-test-panel') as HTMLElement;
  private statusBadgeEl = document.getElementById('test-panel-status') as HTMLElement;
  private bodyEl = document.getElementById('test-panel-body') as HTMLElement;
  private btnClose = document.getElementById('btn-close-test-panel') as HTMLButtonElement;
  private tabButtons: Record<TestTab, HTMLButtonElement>;

  private bridge: TestPanelBridge;
  private activeTab: TestTab = 'warp';
  private open = false;
  private warpTargetInput = 100;

  constructor(bridge: TestPanelBridge) {
    this.bridge = bridge;
    this.tabButtons = {
      warp: document.getElementById('test-tab-warp') as HTMLButtonElement,
      player: document.getElementById('test-tab-player') as HTMLButtonElement,
      inventory: document.getElementById('test-tab-inventory') as HTMLButtonElement,
      growth: document.getElementById('test-tab-growth') as HTMLButtonElement,
      env: document.getElementById('test-tab-env') as HTMLButtonElement,
      spawn: document.getElementById('test-tab-spawn') as HTMLButtonElement,
    };
    this.bindEvents();
  }

  private bindEvents(): void {
    // Prevent touch steering propagation on modal
    this.modalEl.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.btnClose.addEventListener('click', (e) => {
      e.stopPropagation();
      this.btnClose.blur();
      this.close();
    });

    (Object.keys(this.tabButtons) as TestTab[]).forEach((tab) => {
      const btn = this.tabButtons[tab];
      btn.addEventListener('click', () => {
        btn.blur();
        this.setTab(tab);
      });
    });
  }

  public isOpen(): boolean {
    return this.open;
  }

  public openPanel(): void {
    if (this.open) {
      this.render();
      return;
    }
    this.open = true;
    const st = this.bridge.getState();
    this.warpTargetInput = Math.min(1000, Math.max(0, st.floor));
    this.modalEl.classList.add('visible');
    this.render();
    this.bridge.onOpenChange?.(true);
  }

  public close(): void {
    if (!this.open) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && this.modalEl.contains(active) && typeof active.blur === 'function') {
      active.blur();
    }
    this.open = false;
    this.modalEl.classList.remove('visible');
    this.bridge.onOpenChange?.(false);
  }

  public toggle(): void {
    if (this.open) this.close();
    else this.openPanel();
  }

  public setTab(tab: TestTab): void {
    this.activeTab = tab;
    (Object.keys(this.tabButtons) as TestTab[]).forEach((k) => {
      this.tabButtons[k].classList.toggle('active', k === tab);
    });
    this.render();
  }

  public refresh(): void {
    if (!this.open) return;
    this.render();
  }

  private render(): void {
    const st = this.bridge.getState();
    this.statusBadgeEl.textContent = `${SCREEN_LABELS[st.screen]} ｜ B${st.floor}層`;

    if (this.activeTab === 'warp') {
      this.renderWarpTab(st);
    } else if (this.activeTab === 'player') {
      this.renderPlayerTab(st);
    } else if (this.activeTab === 'inventory') {
      this.renderInventoryTab(st);
    } else if (this.activeTab === 'growth') {
      this.renderGrowthTab(st);
    } else if (this.activeTab === 'env') {
      this.renderEnvTab(st);
    } else {
      this.renderSpawnTab(st);
    }
  }

  private renderWarpTab(st: TestPanelStateView): void {
    const nextWorkshop = Math.min(1000, (Math.floor(st.floor / 100) + 1) * 100);
    const val = Math.max(0, Math.min(1000, Math.floor(this.warpTargetInput)));

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-card-title">🌀 任意階層ワープ（B0〜B1000層）</div>
        <div class="tp-desc">どの画面からでも指定層へ即座にダイブ＆ワープします（足場・カメラ・天井を安全再配置）。</div>
        <div class="tp-row">
          <input type="range" id="tp-warp-slider" class="setting-slider" min="0" max="1000" step="1" value="${val}">
          <input type="number" id="tp-warp-num" class="tp-num-input" min="0" max="1000" value="${val}">
        </div>
        <div class="tp-btn-grid-2">
          <button type="button" class="tp-btn primary" id="tp-btn-warp-go">B${val}層へワープ</button>
          <button type="button" class="tp-btn accent" id="tp-btn-warp-next-hut">次の工房（B${nextWorkshop}層）</button>
        </div>
        <div class="tp-btn-grid-3" style="margin-top:4px;">
          <button type="button" class="tp-btn" data-warp="0">B0層</button>
          <button type="button" class="tp-btn" data-warp="10">B10層</button>
          <button type="button" class="tp-btn" data-warp="50">B50層</button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-card-title">🏠 100層ごと工房フロアへワープ</div>
        <div class="tp-btn-grid-5">
          ${WORKSHOP_FLOORS.map(
            (f) => `<button type="button" class="tp-btn" data-warp="${f}">${f}F</button>`
          ).join('')}
        </div>
        <button type="button" class="tp-btn accent" id="tp-btn-open-hut" style="margin-top:4px;">
          🔨 職人の工房モーダルを直接開く（B${Math.max(100, Math.min(1000, Math.ceil(Math.max(1, st.floor) / 100) * 100))}層）
        </button>
      </div>
    `;

    const slider = document.getElementById('tp-warp-slider') as HTMLInputElement;
    const numInput = document.getElementById('tp-warp-num') as HTMLInputElement;
    const goBtn = document.getElementById('tp-btn-warp-go') as HTMLButtonElement;

    const syncVal = (raw: number) => {
      const clamped = Math.max(0, Math.min(1000, Math.floor(Number.isFinite(raw) ? raw : 0)));
      this.warpTargetInput = clamped;
      slider.value = String(clamped);
      numInput.value = String(clamped);
      goBtn.textContent = `B${clamped}層へワープ`;
    };

    slider.addEventListener('input', () => syncVal(Number(slider.value)));
    numInput.addEventListener('input', () => syncVal(Number(numInput.value)));

    goBtn.addEventListener('click', () => {
      this.bridge.onWarpFloor(this.warpTargetInput);
      this.render();
    });

    document.getElementById('tp-btn-warp-next-hut')?.addEventListener('click', () => {
      this.warpTargetInput = nextWorkshop;
      this.bridge.onWarpFloor(nextWorkshop);
      this.render();
    });

    document.getElementById('tp-btn-open-hut')?.addEventListener('click', () => {
      const hutFloor = Math.max(100, Math.min(1000, Math.ceil(Math.max(1, st.floor) / 100) * 100));
      this.close();
      this.bridge.onOpenWorkshop(hutFloor);
    });

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-warp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = Number(btn.dataset.warp || 0);
        this.warpTargetInput = f;
        this.bridge.onWarpFloor(f);
        this.render();
      });
    });
  }

  private renderPlayerTab(st: TestPanelStateView): void {
    const ov = st.overrides;
    const hpInt = Math.max(0, Math.round(st.hp));
    const maxHpInt = Math.max(1, Math.round(st.maxHp));

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-row-between">
          <div>
            <div class="tp-card-title">🛡 無敵モード</div>
            <div class="tp-desc">トゲ・毒・落下・天井ダメージをすべて無効化</div>
          </div>
          <button type="button" class="toggle-pill${ov.invincible ? ' on' : ''}" id="tp-toggle-invincible">
            ${ov.invincible ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-card-title">❤️ HP・最大HP設定</div>
        <div class="tp-row">
          <span class="tp-mini-label">現在HP</span>
          <input type="number" id="tp-hp-num" class="tp-num-input" min="1" max="9999" value="${hpInt}">
          <span class="tp-mini-label">/ 最大HP</span>
          <input type="number" id="tp-maxhp-num" class="tp-num-input" min="1" max="9999" value="${maxHpInt}">
          <button type="button" class="tp-btn primary" id="tp-btn-apply-hp">適用</button>
        </div>
        <div class="tp-btn-grid-3">
          <button type="button" class="tp-btn accent" id="tp-btn-hp-full">HP全回復</button>
          <button type="button" class="tp-btn" id="tp-btn-hp-1">HPを1に</button>
          <button type="button" class="tp-btn" id="tp-btn-hp-999">HP 999</button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-card-title">⚡ 速度倍率調整</div>
        <div class="tp-slider-block">
          <div class="tp-row-between">
            <span class="tp-mini-label">横移動速度倍率</span>
            <span class="tp-val-badge" id="tp-move-val">×${ov.moveSpeedMult.toFixed(1)}</span>
          </div>
          <input type="range" id="tp-move-slider" class="setting-slider" min="0.2" max="3.0" step="0.1" value="${ov.moveSpeedMult.toFixed(1)}">
        </div>
        <div class="tp-slider-block">
          <div class="tp-row-between">
            <span class="tp-mini-label">落下速度倍率</span>
            <span class="tp-val-badge" id="tp-fall-val">×${ov.fallSpeedMult.toFixed(1)}</span>
          </div>
          <input type="range" id="tp-fall-slider" class="setting-slider" min="0.2" max="3.0" step="0.1" value="${ov.fallSpeedMult.toFixed(1)}">
        </div>
        <div class="tp-btn-grid-2">
          <button type="button" class="tp-btn" id="tp-btn-reset-speed">速度倍率を1.0×に戻す</button>
          <button type="button" class="tp-btn accent" id="tp-btn-reset-cd">スキルCDリセット（残${st.skillCooldown.toFixed(1)}s）</button>
        </div>
      </div>
    `;

    document.getElementById('tp-toggle-invincible')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({ invincible: !ov.invincible });
      this.render();
    });

    const hpNum = document.getElementById('tp-hp-num') as HTMLInputElement;
    const maxHpNum = document.getElementById('tp-maxhp-num') as HTMLInputElement;
    document.getElementById('tp-btn-apply-hp')?.addEventListener('click', () => {
      const m = Math.max(1, Math.min(9999, Math.floor(Number(maxHpNum.value) || maxHpInt)));
      const h = Math.max(1, Math.min(m, Math.floor(Number(hpNum.value) || hpInt)));
      this.bridge.onSetHp(h, m);
      this.render();
    });
    document.getElementById('tp-btn-hp-full')?.addEventListener('click', () => {
      this.bridge.onSetHp(st.maxHp, st.maxHp);
      this.render();
    });
    document.getElementById('tp-btn-hp-1')?.addEventListener('click', () => {
      this.bridge.onSetHp(1, st.maxHp);
      this.render();
    });
    document.getElementById('tp-btn-hp-999')?.addEventListener('click', () => {
      this.bridge.onSetHp(999, 999);
      this.render();
    });

    const moveSlider = document.getElementById('tp-move-slider') as HTMLInputElement;
    const moveVal = document.getElementById('tp-move-val') as HTMLElement;
    const applyMoveMult = () => {
      const raw = Number(moveSlider.value);
      const v = Number.isFinite(raw)
        ? Math.max(0.2, Math.min(3.0, Math.round(raw * 10) / 10))
        : 1.0;
      moveVal.textContent = `×${v.toFixed(1)}`;
      this.bridge.onUpdateOverrides({ moveSpeedMult: v });
    };
    moveSlider.addEventListener('input', applyMoveMult);
    moveSlider.addEventListener('change', applyMoveMult);

    const fallSlider = document.getElementById('tp-fall-slider') as HTMLInputElement;
    const fallVal = document.getElementById('tp-fall-val') as HTMLElement;
    const applyFallMult = () => {
      const raw = Number(fallSlider.value);
      const v = Number.isFinite(raw)
        ? Math.max(0.2, Math.min(3.0, Math.round(raw * 10) / 10))
        : 1.0;
      fallVal.textContent = `×${v.toFixed(1)}`;
      this.bridge.onUpdateOverrides({ fallSpeedMult: v });
    };
    fallSlider.addEventListener('input', applyFallMult);
    fallSlider.addEventListener('change', applyFallMult);

    document.getElementById('tp-btn-reset-speed')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({ moveSpeedMult: 1.0, fallSpeedMult: 1.0 });
      this.render();
    });

    document.getElementById('tp-btn-reset-cd')?.addEventListener('click', () => {
      this.bridge.onResetSkillCd();
      this.render();
    });
  }

  private renderInventoryTab(st: TestPanelStateView): void {
    const save = st.save;
    const ownedArts = new Set<ArtifactId>(st.artifacts);

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title"><img class="amber-icon" src="assets/item_amber.png" alt=""> 所持琥珀操作</div>
          <span class="tp-val-badge">拠点:${save.coins} / 今回:${st.runCoins}</span>
        </div>
        <div class="tp-row">
          <input type="number" id="tp-coins-num" class="tp-num-input" style="flex:1;" min="0" max="9999999" value="${save.coins}">
          <button type="button" class="tp-btn primary" id="tp-btn-coins-set">設定</button>
        </div>
        <div class="tp-btn-grid-4">
          <button type="button" class="tp-btn" data-add-coins="100">+100</button>
          <button type="button" class="tp-btn" data-add-coins="1000">+1000</button>
          <button type="button" class="tp-btn" data-add-coins="10000">+1万</button>
          <button type="button" class="tp-btn danger" id="tp-btn-coins-zero">0にする</button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">💎 共鳴石ノ欠片（0〜10）</div>
          <div class="tp-mini-actions">
            <button type="button" class="tp-chip-btn" id="tp-shards-all-10">全10</button>
            <button type="button" class="tp-chip-btn" id="tp-shards-all-0">全0</button>
          </div>
        </div>
        <div class="tp-tier-list">
          ${RESONANCE_TIERS.map((t) => {
            const cnt = save.shardsByTier[t.tier] || 0;
            const swatch = t.isDashed
              ? `<span class="tier-swatch dashed"></span>`
              : `<span class="tier-swatch${t.isPulsing ? ' pulsing' : ''}" style="background:${t.fillHex ?? 'transparent'};"></span>`;
            return `
              <div class="tp-tier-row">
                <span class="tp-tier-name">${swatch}T${t.tier} ${t.colorName}</span>
                <div class="tp-stepper">
                  <button type="button" class="tp-step-btn" data-shard-tier="${t.tier}" data-shard-val="${Math.max(0, cnt - 1)}">−</button>
                  <span class="tp-step-val">${cnt}/${SHARDS_PER_FLUTE}</span>
                  <button type="button" class="tp-step-btn" data-shard-tier="${t.tier}" data-shard-val="${Math.min(SHARDS_PER_FLUTE, cnt + 1)}">+</button>
                  <button type="button" class="tp-step-btn accent" data-shard-tier="${t.tier}" data-shard-val="${cnt >= SHARDS_PER_FLUTE ? 0 : SHARDS_PER_FLUTE}">${cnt >= SHARDS_PER_FLUTE ? '0' : '10'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">🎵 輪廻ノ石笛（全10種）</div>
          <div class="tp-mini-actions">
            <button type="button" class="tp-chip-btn" id="tp-flutes-all-1">全所持</button>
            <button type="button" class="tp-chip-btn" id="tp-flutes-all-0">全解除</button>
          </div>
        </div>
        <div class="tp-btn-grid-5">
          ${RESONANCE_TIERS.map((t) => {
            const owned = (save.flutesByTier[t.tier] || 0) > 0;
            return `<button type="button" class="tp-btn${owned ? ' active-on' : ''}" data-flute-tier="${t.tier}">${t.colorName}笛${owned ? '✓' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">🎁 アーティファクト（遺物）</div>
          <div class="tp-mini-actions">
            <button type="button" class="tp-chip-btn" id="tp-arts-all-on">全付与</button>
            <button type="button" class="tp-chip-btn" id="tp-arts-all-off">全解除</button>
          </div>
        </div>
        <div class="tp-btn-grid-2">
          ${CORE_ARTIFACTS.map((a) => {
            const on = ownedArts.has(a.id);
            return `<button type="button" class="tp-btn${on ? ' active-on' : ''}" data-art-id="${a.id}">${a.icon} ${a.shortName}${on ? ' ✓' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">🦊 キャラクター解放・切替（全6体）</div>
          <button type="button" class="tp-chip-btn" id="tp-chars-all-unlock">全解放</button>
        </div>
        <div class="tp-tier-list">
          ${CHARACTER_DEFS.map((c) => {
            const unlocked = save.unlockedCharacters.includes(c.id);
            const selected = save.selectedCharacter === c.id;
            const isDefault = c.id === 'fox';
            return `
              <div class="tp-tier-row">
                <span class="tp-tier-name" style="color:${selected ? '#f4d58d' : '#efe6d5'};">${c.name}</span>
                <div class="tp-stepper">
                  <button type="button" class="tp-step-btn${selected ? ' active-on' : ''}" data-char-select="${c.id}" ${!unlocked ? 'disabled' : ''}>${selected ? '使用中' : '選択'}</button>
                  <button type="button" class="tp-step-btn${unlocked ? ' accent' : ''}" data-char-unlock="${c.id}" ${isDefault ? 'disabled' : ''}>${isDefault ? '初期' : unlocked ? '解放済' : '未解放'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">👁 敵図鑑（全${ENEMY_ENCYCLOPEDIA_DEFS.length}種）</div>
          <div class="tp-stepper">
            <button type="button" class="tp-chip-btn" id="tp-enemies-all-unlock">全敵解放</button>
            <button type="button" class="tp-chip-btn" id="tp-enemies-all-reset">未遭遇化</button>
          </div>
        </div>
        <div class="tp-tier-list">
          ${ENEMY_ENCYCLOPEDIA_DEFS.map((en) => {
            const discovered = (save.discoveredEnemies ?? []).includes(en.id);
            return `
              <div class="tp-tier-row">
                <span class="tp-tier-name" style="color:${discovered ? '#fca5a5' : '#9f96b6'};">${en.name}（${en.appearanceFloors}）</span>
                <button type="button" class="tp-step-btn${discovered ? ' active-on' : ''}" data-enemy-toggle="${en.id}">${discovered ? '登録済' : '未遭遇'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const coinsInput = document.getElementById('tp-coins-num') as HTMLInputElement;
    document.getElementById('tp-btn-coins-set')?.addEventListener('click', () => {
      const val = Math.max(0, Math.min(9_999_999, Math.floor(Number(coinsInput.value) || 0)));
      this.bridge.onSetCoins(val);
      this.render();
    });
    document.getElementById('tp-btn-coins-zero')?.addEventListener('click', () => {
      this.bridge.onSetCoins(0);
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-add-coins]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.bridge.onAddCoins(Number(btn.dataset.addCoins || 0));
        this.render();
      });
    });

    document.getElementById('tp-shards-all-10')?.addEventListener('click', () => {
      this.bridge.onSetAllShards(SHARDS_PER_FLUTE);
      this.render();
    });
    document.getElementById('tp-shards-all-0')?.addEventListener('click', () => {
      this.bridge.onSetAllShards(0);
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-shard-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = Number(btn.dataset.shardTier);
        const val = Number(btn.dataset.shardVal);
        this.bridge.onSetShard(tier, val);
        this.render();
      });
    });

    document.getElementById('tp-flutes-all-1')?.addEventListener('click', () => {
      this.bridge.onSetAllFlutes(1);
      this.render();
    });
    document.getElementById('tp-flutes-all-0')?.addEventListener('click', () => {
      this.bridge.onSetAllFlutes(0);
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-flute-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = Number(btn.dataset.fluteTier);
        const owned = (save.flutesByTier[tier] || 0) > 0;
        this.bridge.onSetFlute(tier, owned ? 0 : 1);
        this.render();
      });
    });

    document.getElementById('tp-arts-all-on')?.addEventListener('click', () => {
      this.bridge.onSetAllArtifacts(true);
      this.render();
    });
    document.getElementById('tp-arts-all-off')?.addEventListener('click', () => {
      this.bridge.onSetAllArtifacts(false);
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-art-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.artId as ArtifactId;
        this.bridge.onToggleArtifact(id);
        this.render();
      });
    });

    document.getElementById('tp-chars-all-unlock')?.addEventListener('click', () => {
      this.bridge.onUnlockAllChars();
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-char-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.charUnlock as CharacterId;
        this.bridge.onToggleCharUnlock(id);
        this.render();
      });
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-char-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.charSelect as CharacterId;
        this.bridge.onSelectCharacter(id);
        this.render();
      });
    });

    document.getElementById('tp-enemies-all-unlock')?.addEventListener('click', () => {
      this.bridge.onUnlockAllEnemies();
      this.render();
    });
    document.getElementById('tp-enemies-all-reset')?.addEventListener('click', () => {
      this.bridge.onResetEnemies();
      this.render();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-enemy-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.enemyToggle as EnemyEncyclopediaId;
        this.bridge.onToggleEnemyDiscovery(id);
        this.render();
      });
    });
  }

  private renderGrowthTab(st: TestPanelStateView): void {
    const save = st.save;
    const rc = save.rebirthCount;
    const mult = getRebirthCoinMultiplier(rc);
    const maxCap = (rc + 1) * 10;

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">✨ 転生回数設定</div>
          <span class="tp-val-badge">上限Lv.${maxCap} / 琥珀×${mult.toFixed(1)}</span>
        </div>
        <div class="tp-row">
          <button type="button" class="tp-step-btn" id="tp-rebirth-dec">−</button>
          <input type="number" id="tp-rebirth-num" class="tp-num-input" style="flex:1;" min="0" max="99" value="${rc}">
          <button type="button" class="tp-step-btn" id="tp-rebirth-inc">+</button>
          <button type="button" class="tp-btn primary" id="tp-rebirth-set">設定</button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div class="tp-card-title">📈 恒久強化レベル設定</div>
          <div class="tp-mini-actions">
            <button type="button" class="tp-chip-btn" id="tp-upg-all-max">全MAX</button>
            <button type="button" class="tp-chip-btn" id="tp-upg-all-0">全0</button>
          </div>
        </div>
        <div class="tp-tier-list">
          ${UPGRADE_DEFS.map((def) => {
            const lv = save.upgrades[def.key] || 0;
            const maxLv = getUpgradeMaxLevel(def, rc);
            return `
              <div class="tp-upg-block">
                <div class="tp-row-between">
                  <span class="tp-mini-label">${def.name}（${def.effectText(lv)}）</span>
                  <span class="tp-val-badge" id="tp-upg-val-${def.key}">Lv.${lv}/${maxLv}</span>
                </div>
                <div class="tp-row">
                  <button type="button" class="tp-step-btn" data-upg-key="${def.key}" data-upg-val="${Math.max(0, lv - 1)}">−</button>
                  <input type="range" class="setting-slider" data-upg-slider="${def.key}" min="0" max="${maxLv}" step="1" value="${lv}">
                  <button type="button" class="tp-step-btn" data-upg-key="${def.key}" data-upg-val="${Math.min(maxLv, lv + 1)}">+</button>
                  <button type="button" class="tp-step-btn accent" data-upg-key="${def.key}" data-upg-val="${maxLv}">MAX</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const rbInput = document.getElementById('tp-rebirth-num') as HTMLInputElement;
    document.getElementById('tp-rebirth-dec')?.addEventListener('click', () => {
      this.bridge.onSetRebirth(Math.max(0, rc - 1));
      this.render();
    });
    document.getElementById('tp-rebirth-inc')?.addEventListener('click', () => {
      this.bridge.onSetRebirth(Math.min(99, rc + 1));
      this.render();
    });
    document.getElementById('tp-rebirth-set')?.addEventListener('click', () => {
      const v = Math.max(0, Math.min(99, Math.floor(Number(rbInput.value) || 0)));
      this.bridge.onSetRebirth(v);
      this.render();
    });

    document.getElementById('tp-upg-all-max')?.addEventListener('click', () => {
      this.bridge.onSetAllUpgrades(true);
      this.render();
    });
    document.getElementById('tp-upg-all-0')?.addEventListener('click', () => {
      this.bridge.onSetAllUpgrades(false);
      this.render();
    });

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-upg-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.upgKey as UpgradeKey;
        const val = Number(btn.dataset.upgVal || 0);
        this.bridge.onSetUpgrade(key, val);
        this.render();
      });
    });

    this.bodyEl.querySelectorAll<HTMLInputElement>('[data-upg-slider]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.dataset.upgSlider as UpgradeKey;
        const val = Number(slider.value || 0);
        this.bridge.onSetUpgrade(key, val);
        const valEl = document.getElementById(`tp-upg-val-${key}`);
        if (valEl) valEl.textContent = `Lv.${val}/${maxCap}`;
      });
    });
  }

  private renderEnvTab(st: TestPanelStateView): void {
    const ov = st.overrides;

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-row-between">
          <div>
            <div class="tp-card-title">🩸 天井トゲ停止</div>
            <div class="tp-desc">迫り来るイバラ天井の下降と危険演出を停止</div>
          </div>
          <button type="button" class="toggle-pill${ov.freezeCeiling ? ' on' : ''}" id="tp-toggle-ceiling">
            ${ov.freezeCeiling ? 'ON' : 'OFF'}
          </button>
        </div>
        <button type="button" class="tp-btn" id="tp-btn-reset-ceiling" style="margin-top:4px;">⬆ 天井トゲを安全な高さへ戻す</button>
      </div>

      <div class="tp-card">
        <div class="tp-row-between">
          <div>
            <div class="tp-card-title">💡 暗闇無効</div>
            <div class="tp-desc">深層の暗闇マスクを完全に無効化し常時視界クリア</div>
          </div>
          <button type="button" class="toggle-pill${ov.disableDarkness ? ' on' : ''}" id="tp-toggle-darkness">
            ${ov.disableDarkness ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div class="tp-card">
        <div class="tp-card-title">🎵 強制BGMエリア切替</div>
        <div class="tp-desc">現在の階層に関係なく任意のエリアBGMまたは無音を強制適用します。</div>
        <select id="tp-bgm-select" class="tp-select" aria-label="強制BGMエリア選択">
          ${BGM_OPTIONS.map(
            (opt) =>
              `<option value="${opt.value}"${ov.bgmOverride === opt.value ? ' selected' : ''}>${opt.label}</option>`
          ).join('')}
        </select>
        <div class="tp-btn-grid-3" style="margin-top:4px;">
          <button type="button" class="tp-btn${ov.bgmOverride === 'auto' ? ' active-on' : ''}" data-bgm="auto">自動連動</button>
          <button type="button" class="tp-btn${ov.bgmOverride === 'base' ? ' active-on' : ''}" data-bgm="base">拠点BGM</button>
          <button type="button" class="tp-btn${ov.bgmOverride === 'mute' ? ' active-on' : ''}" data-bgm="mute">無音</button>
        </div>
      </div>
    `;

    document.getElementById('tp-toggle-ceiling')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({ freezeCeiling: !ov.freezeCeiling });
      this.render();
    });
    document.getElementById('tp-btn-reset-ceiling')?.addEventListener('click', () => {
      this.bridge.onResetCeiling();
      this.render();
    });
    document.getElementById('tp-toggle-darkness')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({ disableDarkness: !ov.disableDarkness });
      this.render();
    });

    const bgmSel = document.getElementById('tp-bgm-select') as HTMLSelectElement;
    bgmSel.addEventListener('change', () => {
      this.bridge.onUpdateOverrides({ bgmOverride: bgmSel.value as DebugBgmOverride });
      this.render();
    });

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-bgm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.bridge.onUpdateOverrides({ bgmOverride: btn.dataset.bgm as DebugBgmOverride });
        this.render();
      });
    });
  }

  private renderSpawnTab(st: TestPanelStateView): void {
    const sr = st.overrides.spawnRates;

    const items: Array<{
      key: keyof typeof sr;
      label: string;
      baseNote: string;
    }> = [
      { key: 'coin', label: '🔶 記憶の琥珀出現率倍率', baseNote: '通常 30%/層' },
      { key: 'heart', label: '❤️ 回復ハート出現率倍率', baseNote: '通常 約3.5%/層' },
      { key: 'chest', label: '🎁 宝箱出現率倍率', baseNote: '通常 2%(0個)/0.5%(1個)' },
      { key: 'shard', label: '💎 共鳴石ノ欠片出現率倍率', baseNote: '通常 4個/100層' },
    ];

    this.bodyEl.innerHTML = `
      <div class="tp-card">
        <div class="tp-card-title">🎲 各アイテム出現率コントロール</div>
        <div class="tp-desc">0.0×で出現停止、5.0×で大幅アップ。今後生成される階層に即時反映されます。</div>
        ${items
          .map(
            (it) => `
          <div class="tp-slider-block">
            <div class="tp-row-between">
              <span class="tp-mini-label">${it.label} <small style="color:#b2a6c4;">(${it.baseNote})</small></span>
              <span class="tp-val-badge" id="tp-sr-val-${it.key}">×${sr[it.key].toFixed(1)}</span>
            </div>
            <input type="range" class="setting-slider" data-sr-key="${it.key}" min="0" max="5" step="0.1" value="${sr[it.key].toFixed(1)}">
          </div>
        `
          )
          .join('')}
        <div class="tp-btn-grid-2" style="margin-top:6px;">
          <button type="button" class="tp-btn accent" id="tp-sr-max-all">すべて最大（5.0×）</button>
          <button type="button" class="tp-btn primary" id="tp-sr-reset">デフォルトに戻す（1.0×）</button>
        </div>
      </div>
    `;

    this.bodyEl.querySelectorAll<HTMLInputElement>('[data-sr-key]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.dataset.srKey as keyof typeof sr;
        const val = Number(slider.value);
        const valEl = document.getElementById(`tp-sr-val-${key}`);
        if (valEl) valEl.textContent = `×${val.toFixed(1)}`;
        this.bridge.onUpdateOverrides({
          spawnRates: {
            ...this.bridge.getState().overrides.spawnRates,
            [key]: val,
          },
        });
      });
    });

    document.getElementById('tp-sr-max-all')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({
        spawnRates: { coin: 5.0, heart: 5.0, chest: 5.0, shard: 5.0 },
      });
      this.render();
    });

    document.getElementById('tp-sr-reset')?.addEventListener('click', () => {
      this.bridge.onUpdateOverrides({
        spawnRates: { ...DEFAULT_DEBUG_SPAWN_RATES },
      });
      this.render();
    });
  }
}
