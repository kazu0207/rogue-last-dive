import Phaser from 'phaser';
import {
  ARTIFACT_MAP,
  ArtifactDef,
  ArtifactId,
  CHARACTER_MAP,
  CHARACTER_RESTRICTED_ARTIFACTS,
  CORE_ARTIFACTS,
  CharacterId,
  DEFAULT_DEBUG_OVERRIDES,
  DebugOverrides,
  DebugSnapshot,
  ENEMY_ENCYCLOPEDIA_MAP,
  EnemyEncyclopediaId,
  FALLBACK_CHEST_BONUSES,
  GameScreen,
  GameStateSnapshot,
  HutModalState,
  PlatformKind,
  RESONANCE_TIERS,
  RESONANCE_TIER_COUNT,
  SHARDS_PER_AREA_SPAWN,
  SHARDS_PER_FLUTE,
  WorkshopRowState,
  getMaxHp,
  getRebirthCoinMultiplier,
  getTotalFlutesCount,
  getTotalShardsCount,
} from '../types';
import { GameAudio } from '../audio';
import { SaveManager, loadAudioSetupDone, saveAudioSetupDone } from '../storage';
import { GameUI } from '../ui';
import {
  BIOME_THEMES,
  BlendedBiome,
  getAreaBannerIndexForFloor,
  getAreaBannerInfo,
  sampleBiomeAtFloor,
} from '../biomes';
import {
  BRIAR_BLEED_X,
  BRIAR_CANVAS_W,
  BRIAR_FRONTIER_BOT_PAD,
  BRIAR_FRONTIER_H,
  BRIAR_FRONTIER_TOP_PAD,
  createBriarCanopyMassCanvas,
  getLivingBriarHitY,
  renderLivingBriarFrontier,
} from '../livingBriar';

const WORLD_W = 360;
const WALL_MARGIN = 20;
const PLAY_LEFT = WALL_MARGIN;
const PLAY_RIGHT = WORLD_W - WALL_MARGIN;
const PLAY_W = PLAY_RIGHT - PLAY_LEFT; // 320px
const LANE_COUNT = 5;
const LANE_W = PLAY_W / LANE_COUNT; // 64px
const BG_TEX_W = 1024;
const BG_TEX_H = 2048;
const BG_SHAFT_TEX_W = 620;
const BG_TILE_SCALE = PLAY_W / BG_SHAFT_TEX_W;
const BG_TILE_POS_X = (BG_TEX_W - WORLD_W / BG_TILE_SCALE) / 2;
const BG_PARALLAX_WORLD = 0.52;
const BG_WALL_PARALLAX_WORLD = 1.0;
const WALL_DRAW_W = WALL_MARGIN + 2; // 22px: overlaps outer 1px of lane 0 / lane 4 platforms cleanly
const WALL_TILE_SCALE = 0.24;
const WALL_RIGHT_TEX_X = BG_TEX_W - WALL_DRAW_W / WALL_TILE_SCALE;
const PLAT_GAP = 120;
const PLAT_THICKNESS = 12;
const TARGET_FLOOR = 1000;

const PLAYER_BODY_W = 24;
const PLAYER_BODY_H = 44;
const BASE_MOVE_SPEED = 220;
const BASE_GRAVITY = 752;
const BASE_MAX_FALL = 640;
const CHAR_STATIC_SCALE = 56 / 256;

const CHAR_RUN_ANIM: Record<CharacterId, string> = {
  fox: 'player_run',
  cyber_ninja: 'char_cyber_ninja_run',
  mystic_scholar: 'char_mystic_scholar_run',
  steampunk_adventurer: 'char_steampunk_run',
  elf_knight: 'char_elf_knight_run',
  star_spirit: 'char_star_spirit_run',
};

// All valid 5-lane configurations: 1 to 3 platforms, never adjacent (|a - b| >= 2)
const VALID_LAYER_CONFIGS: readonly (readonly number[])[] = [
  [0], [1], [2], [3], [4],
  [0, 2], [0, 3], [0, 4], [1, 3], [1, 4], [2, 4],
  [0, 2, 4],
];

interface PlatformEntity {
  floor: number;
  lane: number;
  kind: PlatformKind;
  x: number;
  y: number;
  w: number;
  h: number;
  sprite: Phaser.GameObjects.Image;
  crumbling: boolean;
  crumbleTimer: number;
  destroyed: boolean;
  baseX: number;
  bounceAnim: number;
  golden: boolean;
  moveState?: 'idle' | 'moving' | 'done';
  moveDir?: -1 | 1;
  moveTargetX?: number;
  moveSpeed?: number;
  lanternLit?: boolean;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  kind: 'dust' | 'spark' | 'star' | 'ember' | 'wind_mote';
  swayPhase?: number;
  swayAmp?: number;
}

interface FxRing {
  x: number;
  y: number;
  rx: number;
  ry: number;
  maxRx: number;
  maxRy: number;
  color: number;
  lineWidth: number;
  life: number;
  maxLife: number;
}

interface FallTrailNode {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  intensity: number;
  textureKey: string;
  frameName: string | number;
  flipX: boolean;
  angle: number;
  scaleX: number;
  scaleY: number;
  originX: number;
  originY: number;
  swayPhase: number;
  danger: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  size: number;
  alpha: number;
  phase: number;
  speedMult: number;
  driftAmp: number;
  parallax: number;
}

type ItemKind = 'coin' | 'heart' | 'chest' | 'shard';

interface ItemEntity {
  kind: ItemKind;
  floor: number;
  x: number;
  y: number;
  baseY: number;
  value: number;
  bobPhase: number;
  sprite: Phaser.GameObjects.Image;
  pulseSprite?: Phaser.GameObjects.Image;
  collected: boolean;
  shardTier?: number;
}

type SoulNpcKind = 'cat_mist' | 'owl_memory' | 'tanuki_workshop' | 'stag_briar';

interface SoulNpcEntity {
  kind: SoulNpcKind;
  charId: CharacterId;
  floor: number;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  progress: number;
  requiredSec: number;
  liberated: boolean;
  hintCooldown: number;
}

interface SoulStardustEntity {
  floor: number;
  x: number;
  y: number;
  baseY: number;
  bobPhase: number;
  collected: boolean;
}

type EnemyKind = 'wisp' | 'serpent';
type SerpentPhase = 'dormant' | 'warning' | 'attack';

interface EnemyEntity {
  kind: EnemyKind;
  floor: number;
  x: number;
  y: number;
  spawnY: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  dir: -1 | 1;
  phase: SerpentPhase;
  phaseTimer: number;
  wavePhase: number;
  alive: boolean;
  sprite?: Phaser.GameObjects.Image;
}

interface LogEffect {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  vRot: number;
  life: number;
  maxLife: number;
}

interface HutEntity {
  floor: number;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  visited: boolean;
}

interface FloatingText {
  text: Phaser.GameObjects.Text;
  vy: number;
  life: number;
  maxLife: number;
}

interface AnimMeta {
  origin: [number, number];
  cycleSeconds?: number;
  strideHeights?: number;
}

export class DiveScene extends Phaser.Scene {
  private audio!: GameAudio;
  private saveMgr!: SaveManager;
  private ui!: GameUI;

  private screen: GameScreen = 'title';
  private ready = false;
  private animsLoaded = false;
  private animMeta: Record<string, AnimMeta> = {};

  // World visuals (dark fantasy dual-layer crossfade background + foreground stone walls + atmosphere)
  private bgTileA!: Phaser.GameObjects.TileSprite;
  private bgTileB!: Phaser.GameObjects.TileSprite;
  private wallLeftA!: Phaser.GameObjects.TileSprite;
  private wallLeftB!: Phaser.GameObjects.TileSprite;
  private wallRightA!: Phaser.GameObjects.TileSprite;
  private wallRightB!: Phaser.GameObjects.TileSprite;
  private wallTrimGfx!: Phaser.GameObjects.Graphics;
  private bgAtmosphereGfx!: Phaser.GameObjects.Graphics;
  private ambientGfx!: Phaser.GameObjects.Graphics;
  private ambientMotes: AmbientMote[] = [];
  private currentBiome: BlendedBiome = sampleBiomeAtFloor(0);
  private lastOuterBgCss = '';
  private lastCamScrollY = 0;

  private playerSprite!: Phaser.GameObjects.Sprite;
  private fallMistSprites: Phaser.GameObjects.Image[] = [];
  private fallGhostSprites: Phaser.GameObjects.Image[] = [];
  private playerFxBackGfx!: Phaser.GameObjects.Graphics;
  private playerFxFrontGfx!: Phaser.GameObjects.Graphics;
  private worldFxGfx!: Phaser.GameObjects.Graphics;
  private ceilingContainer!: Phaser.GameObjects.Container;
  private ceilingCanopyImg!: Phaser.GameObjects.Image;
  private ceilingFrontierImg!: Phaser.GameObjects.Image;
  private ceilingFrontierCanvas!: Phaser.Textures.CanvasTexture;
  private enemyGfx!: Phaser.GameObjects.Graphics;
  private soulGfx!: Phaser.GameObjects.Graphics;
  private poisonFxGfx!: Phaser.GameObjects.Graphics;
  private darknessImg!: Phaser.GameObjects.Image;
  private darknessCanvas!: Phaser.Textures.CanvasTexture;
  private floorMarkers: Phaser.GameObjects.Text[] = [];

  // Entities
  private platforms: PlatformEntity[] = [];
  private items: ItemEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private logEffects: LogEffect[] = [];
  private fxParticles: FxParticle[] = [];
  private fxRings: FxRing[] = [];
  private fallTrail: FallTrailNode[] = [];
  private fallTrailTimer = 0;
  private fallParticleTimer = 0;
  private lanternBoostTimer = 0;
  private springAscentActive = false;
  private springRingTimer = 0;
  private springSparkTimer = 0;
  private huts: HutEntity[] = [];
  private soulNpcs: SoulNpcEntity[] = [];
  private soulStardusts: SoulStardustEntity[] = [];
  private floats: FloatingText[] = [];
  private generatedUpToFloor = 0;
  private lastChestFloor = 0;
  private reservedShardFloors = new Map<number, number>();
  private owlStardustCount = 0;
  private reservedCatFloor = 0;
  private reservedOwlStardustFloors = new Set<number>();
  private reservedOwlSoulFloor = 0;
  private reservedStagFloor = 0;
  private activeHutFloor = 100;

  // Player physics & state
  private selectedChar: CharacterId = 'fox';
  private px = WORLD_W / 2;
  private py = 120;
  private vx = 0;
  private vy = 0;
  private grounded = false;
  private standingPlat: PlatformEntity | null = null;
  private facing = 1; // 1 right, -1 left
  private currentAnim = '';
  private playerLeanAngle = 0;
  private hurtAnimTimer = 0;
  private airDebounce = 0;

  // Character skills
  private skillCooldown = 0;
  private skillActiveTimer = 0;
  private starSpiritReviveReady = false;
  private prevPadSkillDown = false;

  // Run stats
  private hp = 10;
  private maxHp = 10;
  private currentFloor = 0;
  private lastAnnouncedAreaIndex = -1;
  private runStartBestFloor = 0;
  private lastStandFloor = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private runCoins = 0;
  private runShards = 0;
  private runShardsByTier: number[] = Array(RESONANCE_TIER_COUNT).fill(0);
  private artifacts = new Set<ArtifactId>();
  private artifactList: ArtifactId[] = [];
  private invulnTimer = 0;
  private runTime = 0;
  private poisonAnimTime = 0;
  private lastDamageTaken = 0;
  private lastDeathCauseVerb = '深淵の罠に倒れた';
  private isSideScrollMode = false;

  // Initial dive guide (rebirth 0, floor 0)
  private initialGuideActive = false;
  private initialGuideStep = 0;

  // Short beginner onboarding tips (first dive / low bestFloor < 15)
  private beginnerTipActive = false;
  private beginnerTipStep = 0;
  private beginnerTipTimer = 0;

  // Interactive step-by-step tutorial state (first dive / post-reset)
  private interactiveTutorialActive = false;
  private interactiveTutorialStep: 1 | 2 | 3 = 1;
  private interactiveTutorialHold = 0;
  private interactiveTutorialStep3Delay = 0;

  // Ceiling spikes (living briar hazard)
  private ceilingY = -120;
  private ceilingDmgCooldown = 0;
  private warningSfxTimer = 0;
  private ceilingUrgency = 0;

  // Camera & viewport
  private camScrollY = 0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private shaftW = 360;
  private shaftX = 0;
  private viewWorldH = 800;

  // Input
  private keyLeft!: Phaser.Input.Keyboard.Key;
  private keyRight!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private pressedKeys = new Set<string>();
  private activePointers = new Map<number, -1 | 1>();
  private onResizeBound?: () => void;
  private onKeyDownBound?: (e: KeyboardEvent) => void;
  private onKeyUpBound?: (e: KeyboardEvent) => void;
  private onWindowBlurBound?: () => void;
  private onWindowFocusBound?: () => void;
  private onVisibilityChangeBound?: () => void;
  private onWindowPointerUpBound?: (e: PointerEvent) => void;

  // Particle texture
  private hasDotTex = false;

  // Test mode overrides
  private fpsEstimate = 60;
  private debugOverrides: DebugOverrides = structuredClone(DEFAULT_DEBUG_OVERRIDES);

  constructor() {
    super({ key: 'DiveScene' });
  }

  setDependencies(audio: GameAudio, saveMgr: SaveManager, ui: GameUI): void {
    this.audio = audio;
    this.saveMgr = saveMgr;
    this.ui = ui;
  }

  preload(): void {
    this.load.image('bg_df_ruins', 'assets/bg_df_ruins.png');
    this.load.image('bg_df_crystal', 'assets/bg_df_crystal.png');
    this.load.image('bg_df_citadel', 'assets/bg_df_citadel.png');
    this.load.image('bg_df_void', 'assets/bg_df_void.png');
    this.load.image('player_fallback', 'assets/player_idle.png');
    this.load.image('char_cyber_ninja', 'assets/char_cyber_ninja.png');
    this.load.image('char_mystic_scholar', 'assets/char_mystic_scholar.png');
    this.load.image('char_steampunk', 'assets/char_steampunk.png');
    this.load.image('char_elf_knight', 'assets/char_elf_knight.png');
    this.load.image('char_star_spirit', 'assets/char_star_spirit.png');
    this.load.image('plat_normal', 'assets/plat_normal.png');
    this.load.image('plat_crumble', 'assets/plat_crumble.png');
    this.load.image('plat_spring', 'assets/plat_spring.png');
    this.load.image('plat_white_spike', 'assets/plat_white_spike.png');
    this.load.image('plat_red_spike', 'assets/plat_red_spike.png');
    this.load.image('plat_poison', 'assets/plat_poison.png');
    this.load.image('plat_moving', 'assets/plat_moving.png');
    this.load.image('plat_lantern', 'assets/plat_lantern.png');
    this.load.image('ceiling_spikes', 'assets/ceiling_spikes.png');
    this.load.image('item_coin', 'assets/item_amber.png');
    this.load.image('item_heart', 'assets/item_heart.png');
    this.load.image('item_chest', 'assets/item_chest.png');
    this.load.image('item_shard', 'assets/item_shard.png');
    this.load.image('item_flute', 'assets/item_flute.png');
    this.load.image('prop_hut', 'assets/prop_hut.png');
    this.load.image('enemy_wisp', 'assets/enemy_wisp.png');
    this.load.image('enemy_serpent_head', 'assets/enemy_serpent_head.png');

    // Load animated sprite packs for the default fox heroine
    this.load.pack('player_idle_pack', 'assets/player_idle/pack.json');
    this.load.pack('player_run_pack', 'assets/player_run/pack.json');
    this.load.pack('player_fall_pack', 'assets/player_fall/pack.json');
    this.load.pack('player_hurt_pack', 'assets/player_hurt/pack.json');

    // Load animated run sprite packs for the other 5 characters
    this.load.pack('char_cyber_ninja_run_pack', 'assets/char_cyber_ninja_run/pack.json');
    this.load.pack('char_mystic_scholar_run_pack', 'assets/char_mystic_scholar_run/pack.json');
    this.load.pack('char_steampunk_run_pack', 'assets/char_steampunk_run/pack.json');
    this.load.pack('char_elf_knight_run_pack', 'assets/char_elf_knight_run/pack.json');
    this.load.pack('char_star_spirit_run_pack', 'assets/char_star_spirit_run/pack.json');
  }

  create(): void {
    this.readAnimMetadata();
    this.createShardTextures();
    this.createEffectTextures();

    if (!this.textures.exists('fx_dot')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 6);
      g.generateTexture('fx_dot', 12, 12);
      g.destroy();
    }
    this.hasDotTex = true;

    this.bgTileA = this.add.tileSprite(0, 0, WORLD_W, 1200, 'bg_df_ruins');
    this.bgTileA.setOrigin(0, 0);
    this.bgTileA.setScrollFactor(0);
    this.bgTileA.setTileScale(BG_TILE_SCALE, BG_TILE_SCALE);
    this.bgTileA.tilePositionX = BG_TILE_POS_X;
    this.bgTileA.setDepth(0);

    this.bgTileB = this.add.tileSprite(0, 0, WORLD_W, 1200, 'bg_df_crystal');
    this.bgTileB.setOrigin(0, 0);
    this.bgTileB.setScrollFactor(0);
    this.bgTileB.setTileScale(BG_TILE_SCALE, BG_TILE_SCALE);
    this.bgTileB.tilePositionX = BG_TILE_POS_X;
    this.bgTileB.setAlpha(0);
    this.bgTileB.setVisible(false);
    this.bgTileB.setDepth(1);

    this.bgAtmosphereGfx = this.add.graphics();
    this.bgAtmosphereGfx.setScrollFactor(0);
    this.bgAtmosphereGfx.setDepth(2);

    this.wallLeftA = this.add.tileSprite(0, 0, WALL_DRAW_W, 1200, 'bg_df_ruins');
    this.wallLeftA.setOrigin(0, 0);
    this.wallLeftA.setScrollFactor(0);
    this.wallLeftA.setTileScale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    this.wallLeftA.tilePositionX = 0;
    this.wallLeftA.setDepth(12);

    this.wallLeftB = this.add.tileSprite(0, 0, WALL_DRAW_W, 1200, 'bg_df_crystal');
    this.wallLeftB.setOrigin(0, 0);
    this.wallLeftB.setScrollFactor(0);
    this.wallLeftB.setTileScale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    this.wallLeftB.tilePositionX = 0;
    this.wallLeftB.setAlpha(0);
    this.wallLeftB.setVisible(false);
    this.wallLeftB.setDepth(13);

    this.wallRightA = this.add.tileSprite(
      WORLD_W - WALL_DRAW_W,
      0,
      WALL_DRAW_W,
      1200,
      'bg_df_ruins'
    );
    this.wallRightA.setOrigin(0, 0);
    this.wallRightA.setScrollFactor(0);
    this.wallRightA.setTileScale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    this.wallRightA.tilePositionX = WALL_RIGHT_TEX_X;
    this.wallRightA.setDepth(12);

    this.wallRightB = this.add.tileSprite(
      WORLD_W - WALL_DRAW_W,
      0,
      WALL_DRAW_W,
      1200,
      'bg_df_crystal'
    );
    this.wallRightB.setOrigin(0, 0);
    this.wallRightB.setScrollFactor(0);
    this.wallRightB.setTileScale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    this.wallRightB.tilePositionX = WALL_RIGHT_TEX_X;
    this.wallRightB.setAlpha(0);
    this.wallRightB.setVisible(false);
    this.wallRightB.setDepth(13);

    this.wallTrimGfx = this.add.graphics();
    this.wallTrimGfx.setScrollFactor(0);
    this.wallTrimGfx.setDepth(14);

    this.ambientGfx = this.add.graphics();
    this.ambientGfx.setScrollFactor(0);
    this.ambientGfx.setDepth(4);
    this.initAmbientMotes();

    this.playerFxBackGfx = this.add.graphics();
    this.playerFxBackGfx.setDepth(27);

    const initTex = this.animsLoaded && this.textures.exists('player_idle__f000')
      ? 'player_idle__f000'
      : 'player_fallback';
    const mistKey = this.textures.exists('fx_watercolor_mist') ? 'fx_watercolor_mist' : 'fx_dot';
    this.fallMistSprites = [];
    this.fallGhostSprites = [];
    for (let i = 0; i < 6; i++) {
      const mist = this.add.image(this.px, this.py, mistKey);
      mist.setDepth(28);
      mist.setOrigin(0.5, 0.5);
      mist.setVisible(false);
      this.fallMistSprites.push(mist);

      const ghost = this.add.image(this.px, this.py, initTex);
      ghost.setDepth(29);
      ghost.setVisible(false);
      this.fallGhostSprites.push(ghost);
    }

    this.playerSprite = this.add.sprite(this.px, this.py, initTex);
    this.playerSprite.setDepth(30);

    this.playerFxFrontGfx = this.add.graphics();
    this.playerFxFrontGfx.setDepth(32);

    this.worldFxGfx = this.add.graphics();
    this.worldFxGfx.setDepth(33);

    this.enemyGfx = this.add.graphics();
    this.enemyGfx.setDepth(35);

    this.soulGfx = this.add.graphics();
    this.soulGfx.setDepth(26);

    this.poisonFxGfx = this.add.graphics();
    this.poisonFxGfx.setDepth(16);

    this.ensureBriarCanopyTexture();
    this.ceilingCanopyImg = this.add
      .image(WORLD_W * 0.5, -10, 'briar_canopy_mass')
      .setOrigin(0.5, 1.0);
    this.ceilingFrontierImg = this.add
      .image(WORLD_W * 0.5, BRIAR_FRONTIER_BOT_PAD, 'briar_frontier_canvas')
      .setOrigin(0.5, 1.0)
      .setScale(1 / 1.5);
    this.ceilingContainer = this.add.container(0, -200, [
      this.ceilingCanopyImg,
      this.ceilingFrontierImg,
    ]);
    this.ceilingContainer.setDepth(60);

    if (!this.textures.exists('darkness_mask')) {
      this.darknessCanvas = this.textures.createCanvas('darkness_mask', 180, 400)!;
    } else {
      this.darknessCanvas = this.textures.get('darkness_mask') as Phaser.Textures.CanvasTexture;
    }
    this.darknessImg = this.add.image(0, 0, 'darkness_mask');
    this.darknessImg.setOrigin(0, 0);
    this.darknessImg.setScrollFactor(0);
    this.darknessImg.setDepth(80);
    this.darknessImg.setVisible(false);

    if (this.game.canvas) {
      this.game.canvas.setAttribute('tabindex', '0');
    }

    if (this.input.keyboard) {
      this.keyLeft = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
      this.keyRight = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    }

    this.pressedKeys.clear();
    this.onKeyDownBound = (e: KeyboardEvent) => {
      const code = e.code || e.key;

      if (this.ui.isTestPanelOpen()) {
        if (!e.repeat && code === 'Escape') {
          e.preventDefault();
          this.ui.closeTestPanel();
        }
        return;
      }

      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space' ||
        e.key === ' '
      ) {
        e.preventDefault();
      }

      this.pressedKeys.add(code);
      if (e.key) this.pressedKeys.add(e.key.toLowerCase());

      if (!e.repeat) {
        if (this.screen === 'playing' && this.interactiveTutorialActive) {
          if (code === 'Escape') {
            e.preventDefault();
            this.ui.skipSpiritTutorial();
            return;
          }
          if (
            this.interactiveTutorialStep === 3 &&
            this.interactiveTutorialStep3Delay <= 0 &&
            (code === 'Enter' ||
              code === 'Space' ||
              e.key === ' ' ||
              code === 'ArrowLeft' ||
              code === 'ArrowRight' ||
              code === 'KeyA' ||
              code === 'KeyD')
          ) {
            e.preventDefault();
            this.ui.completeInteractiveTutorial();
            return;
          }
        }

        if (code === 'Escape' || code === 'KeyP' || e.key === 'p' || e.key === 'P') {
          if (code === 'Escape' && this.ui.closeTopModal()) {
            e.preventDefault();
          } else if (this.screen === 'opening' && code === 'Escape') {
            this.ui.skipOpeningMovie();
          } else if (this.screen === 'tutorial' && code === 'Escape') {
            this.ui.skipSpiritTutorial();
          } else if (!this.ui.isAnyModalOpen()) {
            this.togglePauseFromKey();
          }
        } else if (
          this.screen === 'playing' &&
          !this.interactiveTutorialActive &&
          (code === 'KeyE' ||
            e.key === 'e' ||
            e.key === 'E' ||
            code === 'Space' ||
            e.key === ' ' ||
            code === 'ShiftLeft' ||
            code === 'ShiftRight')
        ) {
          this.activateSkill();
        } else if (code === 'Enter' || code === 'Space' || e.key === ' ') {
          if (!this.ready) return;
          if (this.screen === 'title' && !this.ui.isAnyModalOpen()) {
            this.handleSplashStart();
          } else if (this.screen === 'audio_setup' && !this.ui.isAnyModalOpen()) {
            this.completeAudioSetup();
          } else if (this.screen === 'tutorial' && !this.ui.isAnyModalOpen()) {
            this.ui.advanceSpiritTutorial();
          } else if (
            (this.screen === 'base' && !this.ui.isAnyModalOpen()) ||
            this.screen === 'gameover' ||
            this.screen === 'victory'
          ) {
            this.startNewDive();
          }
        }
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      const code = e.code || e.key;
      this.pressedKeys.delete(code);
      if (e.key) this.pressedKeys.delete(e.key.toLowerCase());
    };
    const handleBackgrounded = () => {
      this.clearAllInputs();
      if (this.screen === 'playing') {
        this.pauseGame(true);
      }
      this.audio.suspendForBackground();
    };
    const handleForegrounded = () => {
      if (!document.hidden) {
        this.audio.resumeFromBackground();
      }
    };
    this.onWindowBlurBound = () => {
      handleBackgrounded();
    };
    this.onWindowFocusBound = () => {
      handleForegrounded();
    };
    this.onVisibilityChangeBound = () => {
      if (document.hidden) {
        handleBackgrounded();
      } else {
        handleForegrounded();
      }
    };
    this.onWindowPointerUpBound = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size > 0 && e.buttons === 0) {
        this.activePointers.clear();
      }
    };

    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    window.addEventListener('focus', this.onWindowFocusBound);
    window.addEventListener('pointerup', this.onWindowPointerUpBound);
    window.addEventListener('pointercancel', this.onWindowPointerUpBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.input.addPointer(2);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (this.ui.isTestPanelOpen()) return;
      this.focusCanvas();
      if (this.screen !== 'playing') return;
      if (
        this.interactiveTutorialActive &&
        this.interactiveTutorialStep === 3 &&
        this.interactiveTutorialStep3Delay <= 0
      ) {
        this.ui.completeInteractiveTutorial();
        return;
      }
      const dir: -1 | 1 = pointer.x < this.scale.width * 0.5 ? -1 : 1;
      this.activePointers.set(pointer.id, dir);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || this.screen !== 'playing') return;
      if (this.activePointers.has(pointer.id)) {
        const dir: -1 | 1 = pointer.x < this.scale.width * 0.5 ? -1 : 1;
        this.activePointers.set(pointer.id, dir);
      }
    });
    const clearPtr = (pointer: Phaser.Input.Pointer) => {
      this.activePointers.delete(pointer.id);
    };
    this.input.on('pointerup', clearPtr);
    this.input.on('pointerupoutside', clearPtr);
    this.input.on('pointercancel', clearPtr);

    this.onResizeBound = () => this.applyViewportLayout();
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      if (this.onKeyDownBound) window.removeEventListener('keydown', this.onKeyDownBound);
      if (this.onKeyUpBound) window.removeEventListener('keyup', this.onKeyUpBound);
      if (this.onWindowBlurBound) window.removeEventListener('blur', this.onWindowBlurBound);
      if (this.onWindowFocusBound) window.removeEventListener('focus', this.onWindowFocusBound);
      if (this.onWindowPointerUpBound) {
        window.removeEventListener('pointerup', this.onWindowPointerUpBound);
        window.removeEventListener('pointercancel', this.onWindowPointerUpBound);
      }
      if (this.onVisibilityChangeBound) {
        document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
      }
    });
    this.applyViewportLayout();

    this.setupTitleDemo();
    this.ready = true;
    this.ui.setStartReady(true);
  }

  public refreshTitleCharacter(): void {
    if (!this.ready || !this.playerSprite) return;
    this.selectedChar = this.saveMgr.data.selectedCharacter || 'fox';
    if (this.screen === 'title' || this.screen === 'base') {
      this.applyCharacterVisual();
    }
  }

  private applyCharacterVisual(): void {
    this.currentAnim = '';
    this.playerLeanAngle = 0;
    this.playerSprite.setFlipX(this.facing < 0);
    this.playerSprite.setAngle(0);
    if (this.selectedChar === 'fox') {
      this.playPlayerAnim('player_idle');
    } else {
      const def = CHARACTER_MAP[this.selectedChar];
      this.playerSprite.stop();
      if (def && this.textures.exists(def.textureKey)) {
        this.playerSprite.setTexture(def.textureKey);
      }
      this.playerSprite.setOrigin(0.5, 0.94);
      this.playerSprite.setScale(CHAR_STATIC_SCALE);
    }
  }

  private focusCanvas(): void {
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== this.game.canvas && typeof active.blur === 'function') {
      active.blur();
    }
    this.game.canvas?.focus?.({ preventScroll: true });
  }

  private readAnimMetadata(): void {
    const names = [
      'player_idle',
      'player_run',
      'player_fall',
      'player_hurt',
      'char_cyber_ninja_run',
      'char_mystic_scholar_run',
      'char_steampunk_run',
      'char_elf_knight_run',
      'char_star_spirit_run',
    ];
    let anyFound = false;
    for (const name of names) {
      const json = this.cache.json.get(`${name}__anims`) as Record<string, unknown> | undefined;
      if (json && this.anims.exists(name)) {
        anyFound = true;
        const orig = Array.isArray(json.origin) && json.origin.length >= 2
          ? ([Number(json.origin[0]), Number(json.origin[1])] as [number, number])
          : ([0.5, 0.92] as [number, number]);
        this.animMeta[name] = {
          origin: orig,
          cycleSeconds: typeof json.cycleSeconds === 'number' ? json.cycleSeconds : undefined,
          strideHeights: typeof json.strideHeights === 'number' ? json.strideHeights : undefined,
        };
      }
    }
    this.animsLoaded = anyFound;
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    for (let i = 0; i < 34; i++) {
      const depth = i / 33; // 0 = far, 1 = near
      this.ambientMotes.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * 820,
        size: 0.9 + depth * 1.4 + Math.random() * 0.5,
        alpha: 0.18 + depth * 0.34 + Math.random() * 0.16,
        phase: Math.random() * Math.PI * 2,
        speedMult: 0.65 + Math.random() * 0.85,
        driftAmp: 5 + (1 - depth) * 10 + Math.random() * 6,
        parallax: 0.36 + depth * 0.48,
      });
    }
  }

  private syncBackgroundScroll(scrollY: number): void {
    const rawTexY = (scrollY * BG_PARALLAX_WORLD) / BG_TILE_SCALE;
    const wrappedTexY = ((rawTexY % BG_TEX_H) + BG_TEX_H) % BG_TEX_H;
    this.bgTileA.tilePositionY = wrappedTexY;
    this.bgTileB.tilePositionY = wrappedTexY;

    const rawWallTexY = (scrollY * BG_WALL_PARALLAX_WORLD) / WALL_TILE_SCALE;
    const wrappedWallTexY = ((rawWallTexY % BG_TEX_H) + BG_TEX_H) % BG_TEX_H;
    this.wallLeftA.tilePositionY = wrappedWallTexY;
    this.wallLeftB.tilePositionY = wrappedWallTexY;
    this.wallRightA.tilePositionY = wrappedWallTexY;
    this.wallRightB.tilePositionY = wrappedWallTexY;
  }

  private getTitleBiomeFloor(): number {
    const best = Math.max(0, Math.floor(this.saveMgr?.data?.bestFloor ?? 0));
    const tier = Math.min(BIOME_THEMES.length - 1, Math.floor(best / 100));
    return tier * 100;
  }

  private getContinuousFloor(): number {
    if (this.screen === 'title' || this.screen === 'audio_setup') {
      return this.getTitleBiomeFloor();
    }
    if (this.screen === 'opening' || this.screen === 'base') return 0;
    const refY = this.camScrollY + this.viewWorldH * 0.36;
    return Math.max(0, (refY - 185) / PLAT_GAP);
  }

  private updateBiomeVisuals(exactFloor: number, dt: number, camDeltaY = 0): void {
    const biome = sampleBiomeAtFloor(exactFloor);
    this.currentBiome = biome;

    // 1. Smoothly crossfade and tint the dual TileSprite layers (shaft background + foreground stone walls)
    if (this.bgTileA.texture.key !== biome.bgKeyA) {
      this.bgTileA.setTexture(biome.bgKeyA);
      this.wallLeftA.setTexture(biome.bgKeyA);
      this.wallRightA.setTexture(biome.bgKeyA);
    }
    this.bgTileA.setAlpha(1);
    this.wallLeftA.setAlpha(1);
    this.wallRightA.setAlpha(1);

    if (biome.bgKeyA !== biome.bgKeyB && biome.blend > 0.002) {
      if (this.bgTileB.texture.key !== biome.bgKeyB) {
        this.bgTileB.setTexture(biome.bgKeyB);
        this.wallLeftB.setTexture(biome.bgKeyB);
        this.wallRightB.setTexture(biome.bgKeyB);
      }
      this.bgTileA.setTint(biome.bgTintA);
      this.bgTileB.setTint(biome.bgTintB);
      this.bgTileB.setAlpha(biome.blend);
      this.bgTileB.setVisible(true);

      this.wallLeftA.setTint(biome.bgTintA);
      this.wallRightA.setTint(biome.bgTintA);
      this.wallLeftB.setTint(biome.bgTintB);
      this.wallRightB.setTint(biome.bgTintB);
      this.wallLeftB.setAlpha(biome.blend);
      this.wallRightB.setAlpha(biome.blend);
      this.wallLeftB.setVisible(true);
      this.wallRightB.setVisible(true);
    } else {
      this.bgTileA.setTint(biome.blendedBgTint);
      this.bgTileB.setVisible(false);

      this.wallLeftA.setTint(biome.blendedBgTint);
      this.wallRightA.setTint(biome.blendedBgTint);
      this.wallLeftB.setVisible(false);
      this.wallRightB.setVisible(false);
    }

    // 2. Smoothly update outer camera backdrop
    if (biome.outerBgCss !== this.lastOuterBgCss) {
      this.lastOuterBgCss = biome.outerBgCss;
      this.cameras.main.setBackgroundColor(biome.outerBgCss);
    }

    // 3. Draw watercolor dark-fantasy atmospheric wash on the shaft background
    const g = this.bgAtmosphereGfx;
    const h = this.viewWorldH + 16;
    const edgeColor = biome.mistBotHex;
    if (g) {
      g.clear();
      const a = biome.mistAlpha;
      g.fillGradientStyle(biome.mistTopHex, biome.mistTopHex, biome.mistBotHex, biome.mistBotHex, a, a, a + 0.16, a + 0.16);
      g.fillRect(0, 0, WORLD_W, h);
    }

    // 3b. Render cohesive foreground gothic stone wall framing, masonry joints & soft shaft drop shadow
    //     flush with PLAY_LEFT (lane 0) and PLAY_RIGHT (lane 4)
    const wg = this.wallTrimGfx;
    if (wg) {
      wg.clear();

      // Subtle atmospheric tint wash over the stone wall strips so they blend with biome depth
      wg.fillStyle(edgeColor, 0.22);
      wg.fillRect(0, 0, WALL_DRAW_W, h);
      wg.fillRect(WORLD_W - WALL_DRAW_W, 0, WALL_DRAW_W, h);

      // Inner bevel shading darkening toward the outer screen edge for carved cylindrical pillar depth
      wg.fillGradientStyle(edgeColor, edgeColor, edgeColor, edgeColor, 0.42, 0.06, 0.42, 0.06);
      wg.fillRect(0, 0, WALL_MARGIN, h);
      wg.fillGradientStyle(edgeColor, edgeColor, edgeColor, edgeColor, 0.06, 0.42, 0.06, 0.42);
      wg.fillRect(PLAY_RIGHT, 0, WALL_MARGIN, h);

      // Soft watercolor drop shadow cast by the stone walls inward into the shaft
      const shadowW = 10;
      wg.fillGradientStyle(edgeColor, edgeColor, edgeColor, edgeColor, 0.42, 0.0, 0.42, 0.0);
      wg.fillRect(PLAY_LEFT, 0, shadowW, h);
      wg.fillGradientStyle(edgeColor, edgeColor, edgeColor, edgeColor, 0.0, 0.42, 0.0, 0.42);
      wg.fillRect(PLAY_RIGHT - shadowW, 0, shadowW, h);

      // World-locked gothic stone masonry courses & carved pillar corbels matching PLAT_GAP rhythm
      const blockStep = 60;
      const wallScroll =
        this.screen === 'playing'
          ? this.camScrollY * BG_WALL_PARALLAX_WORLD
          : this.wallLeftA.tilePositionY * WALL_TILE_SCALE;
      const offset = ((wallScroll % blockStep) + blockStep) % blockStep;
      const inkHex = 0x0b0814;

      for (let y = -offset; y < h + blockStep; y += blockStep) {
        // Left wall stone course mortar seam + subtle highlight ridge
        wg.fillStyle(inkHex, 0.56);
        wg.fillRect(0, y, PLAY_LEFT + 1, 2);
        wg.fillStyle(biome.particleHex, 0.16);
        wg.fillRect(1, y + 2, PLAY_LEFT - 2, 1.2);

        // Staggered corbel stone projection on alternating courses
        const yAlt = y + blockStep * 0.5;
        wg.fillStyle(inkHex, 0.45);
        wg.fillRect(0, yAlt, PLAY_LEFT, 1.5);
        wg.fillStyle(edgeColor, 0.36);
        wg.fillRect(PLAY_LEFT - 5, yAlt - 4, 5, 8);
        wg.fillStyle(biome.particleHex, 0.14);
        wg.fillRect(PLAY_LEFT - 4, yAlt - 4, 4, 1.2);

        // Right wall stone course mortar seam + highlight ridge (staggered by half-step)
        wg.fillStyle(inkHex, 0.56);
        wg.fillRect(PLAY_RIGHT - 1, yAlt, WALL_MARGIN + 1, 2);
        wg.fillStyle(biome.particleHex, 0.16);
        wg.fillRect(PLAY_RIGHT + 1, yAlt + 2, WALL_MARGIN - 2, 1.2);

        wg.fillStyle(inkHex, 0.45);
        wg.fillRect(PLAY_RIGHT, y, WALL_MARGIN, 1.5);
        wg.fillStyle(edgeColor, 0.36);
        wg.fillRect(PLAY_RIGHT, y - 4, 5, 8);
        wg.fillStyle(biome.particleHex, 0.14);
        wg.fillRect(PLAY_RIGHT, y - 4, 4, 1.2);
      }

      // Crisp hand-inked vertical stone wall face edge right at PLAY_LEFT & PLAY_RIGHT
      wg.fillStyle(biome.particleHex, 0.24);
      wg.fillRect(PLAY_LEFT - 2, 0, 1.5, h);
      wg.fillRect(PLAY_RIGHT + 0.5, 0, 1.5, h);

      wg.fillStyle(inkHex, 0.82);
      wg.fillRect(PLAY_LEFT - 0.5, 0, 2, h);
      wg.fillRect(PLAY_RIGHT - 1.5, 0, 2, h);
    }

    // 4. Update & render multi-depth drifting dark fantasy motes (spores, dust, embers, frost, starlight)
    const ag = this.ambientGfx;
    if (ag) {
      ag.clear();
      const h = Math.max(400, this.viewWorldH + 24);
      const t = this.time.now * 0.001;
      const streakFactor = camDeltaY > 0.35 ? Math.min(14, camDeltaY * 1.15) : 0;
      for (const m of this.ambientMotes) {
        if (dt > 0) {
          m.y += biome.particleVy * m.speedMult * dt - camDeltaY * m.parallax;
        }
        while (m.y < -12) m.y += h + 20;
        while (m.y > h + 12) m.y -= h + 20;

        const mx = (m.x + Math.sin(t * 0.9 + m.phase) * m.driftAmp + WORLD_W) % WORLD_W;
        const twinkle = 0.55 + 0.45 * Math.sin(t * 2.4 + m.phase * 1.7);
        const alpha = m.alpha * twinkle;

        if (streakFactor > 0.8 && m.parallax > 0.55) {
          const streakLen = streakFactor * m.parallax * 1.15;
          const halfW = m.size * 0.55;
          ag.fillStyle(biome.particleHex, alpha * 0.14);
          ag.fillTriangle(
            mx - halfW * 1.4,
            m.y,
            mx + halfW * 1.4,
            m.y,
            mx,
            m.y + streakLen
          );
          ag.fillStyle(biome.particleHex, alpha * 0.24);
          ag.fillTriangle(
            mx - halfW * 0.65,
            m.y,
            mx + halfW * 0.65,
            m.y,
            mx,
            m.y + streakLen * 0.68
          );
        }

        ag.fillStyle(biome.particleHex, alpha * 0.32);
        ag.fillCircle(mx, m.y, m.size * 2.1);
        ag.fillStyle(biome.particleHex, alpha);
        ag.fillCircle(mx, m.y, m.size);
      }
    }
  }

  public previewFloorForTest(floor: number): void {
    if (!this.ready || !this.ceilingContainer) return;
    const f = Math.max(0, Math.min(TARGET_FLOOR, floor));
    this.ensureFloorsGenerated(Math.min(TARGET_FLOOR, Math.ceil(f) + 14));
    this.currentFloor = Math.floor(f);
    this.lastStandFloor = Math.floor(f);
    this.py = this.floorY(f);
    this.px = WORLD_W / 2;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.standingPlat = null;
    this.ceilingY = this.py - 280;
    this.ceilingContainer.setY(this.ceilingY);
    this.camScrollY = this.py - this.viewWorldH * 0.36;
    this.lastCamScrollY = this.camScrollY;
    this.cameras.main.setScroll(0, this.camScrollY);
    this.syncBackgroundScroll(this.camScrollY);
    this.playerSprite.setPosition(this.px, this.py);
    this.updateBiomeVisuals(f, 0, 0);
    this.audio.setDiveFloor(f);
    this.updateDarknessMask();
    this.syncHud();
  }

  public getDebugOverrides(): DebugOverrides {
    return {
      ...this.debugOverrides,
      spawnRates: { ...this.debugOverrides.spawnRates },
    };
  }

  private clearAllInputs(): void {
    this.pressedKeys.clear();
    this.activePointers.clear();
    this.input?.keyboard?.resetKeys();
    this.ui?.setTouchInput(0);
  }

  public onTestPanelOpenChange(open: boolean): void {
    this.clearAllInputs();
    if (this.input?.keyboard) {
      this.input.keyboard.enabled = !open;
    }
    if (!open && this.screen === 'playing') {
      this.focusCanvas();
    }
  }

  public applyDebugOverrides(partial: Partial<DebugOverrides>): void {
    const prevShardRate = this.debugOverrides.spawnRates.shard;
    if (partial.spawnRates) {
      const nextRates = { ...this.debugOverrides.spawnRates };
      for (const k of ['coin', 'heart', 'chest', 'shard'] as const) {
        const raw = partial.spawnRates[k];
        if (typeof raw === 'number' && Number.isFinite(raw)) {
          nextRates[k] = Phaser.Math.Clamp(raw, 0, 5.0);
        }
      }
      this.debugOverrides.spawnRates = nextRates;
    }

    if (typeof partial.invincible === 'boolean') {
      this.debugOverrides.invincible = partial.invincible;
    }
    if (typeof partial.moveSpeedMult === 'number' && Number.isFinite(partial.moveSpeedMult)) {
      this.debugOverrides.moveSpeedMult = Phaser.Math.Clamp(partial.moveSpeedMult, 0.2, 3.0);
    }
    if (typeof partial.fallSpeedMult === 'number' && Number.isFinite(partial.fallSpeedMult)) {
      this.debugOverrides.fallSpeedMult = Phaser.Math.Clamp(partial.fallSpeedMult, 0.2, 3.0);
    }
    if (typeof partial.freezeCeiling === 'boolean') {
      this.debugOverrides.freezeCeiling = partial.freezeCeiling;
    }
    if (typeof partial.disableDarkness === 'boolean') {
      this.debugOverrides.disableDarkness = partial.disableDarkness;
    }
    if (partial.bgmOverride !== undefined) {
      this.debugOverrides.bgmOverride = partial.bgmOverride;
      this.audio.setDebugBgmOverride(partial.bgmOverride);
    }
    if (partial.disableDarkness !== undefined && this.ready) {
      this.updateDarknessMask();
    }
    if (partial.freezeCeiling) {
      this.ui.setDangerAlpha(0);
    }
    if (
      partial.spawnRates &&
      Math.abs(this.debugOverrides.spawnRates.shard - prevShardRate) > 0.001
    ) {
      this.reserveShardSpawns(this.generatedUpToFloor + 1);
    }
    if (this.screen === 'playing' || this.screen === 'paused') {
      this.syncHud();
    }
  }

  public warpToFloor(targetFloor: number): void {
    if (!this.ready || !this.ceilingContainer) return;
    const f = Math.max(0, Math.min(TARGET_FLOOR, Math.floor(targetFloor)));

    if (this.screen === 'opening') {
      this.ui.cancelOpeningMovie();
    }

    const inDive =
      this.screen === 'playing' ||
      this.screen === 'paused' ||
      this.screen === 'artifact' ||
      this.screen === 'hut';

    if (!inDive) {
      this.startNewDive();
    } else if (this.screen !== 'playing') {
      this.screen = 'playing';
      this.ui.setScreen('playing');
    }

    if (this.interactiveTutorialActive) {
      this.ui.cancelSpiritTutorial();
      this.interactiveTutorialActive = false;
    }

    this.clearWorld();
    this.reserveShardSpawns();
    this.reserveSoulEvents(f);

    const startF = Math.max(0, f - 4);
    const endF = Math.min(TARGET_FLOOR, f + 16);
    this.lastChestFloor = Math.max(0, f - 10);
    for (let fl = startF; fl <= endF; fl++) {
      if (fl === 0) {
        this.spawnPlatform(0, 2, 'normal');
      } else {
        this.generateFloor(fl);
      }
    }
    this.generatedUpToFloor = endF;

    const hasHutHere = this.huts.some((h) => h.floor === f);
    const preferredLane = hasHutHere ? 1 : 2;
    let landingPlat =
      this.platforms.find((p) => p.floor === f && p.lane === preferredLane && !p.destroyed) ||
      this.platforms.find((p) => p.floor === f && !p.destroyed) ||
      null;

    if (!landingPlat) {
      this.spawnPlatform(f, preferredLane, 'normal');
      landingPlat = this.platforms[this.platforms.length - 1];
    } else if (
      landingPlat.kind === 'white_spike' ||
      landingPlat.kind === 'red_spike' ||
      landingPlat.kind === 'spring'
    ) {
      landingPlat.kind = 'normal';
      this.applyPlatformSpriteStyle(landingPlat.sprite, 'normal', landingPlat.golden);
    }

    this.currentFloor = f;
    this.lastStandFloor = f;
    this.px = landingPlat.x;
    this.py = landingPlat.y;
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.standingPlat = landingPlat;
    this.invulnTimer = Math.max(this.invulnTimer, 1.5);
    this.activePointers.clear();

    this.ceilingY = this.py - this.viewWorldH * 0.3;
    this.ceilingUrgency = 0;
    this.ceilingContainer.setVisible(true);
    this.ceilingContainer.setY(this.ceilingY);
    this.renderCeilingBriar();
    this.renderEnemies();
    this.ui.setDangerAlpha(0);

    this.camScrollY = this.py - this.viewWorldH * 0.36;
    this.lastCamScrollY = this.camScrollY;
    this.cameras.main.setScroll(0, this.camScrollY);
    this.syncBackgroundScroll(this.camScrollY);
    this.playerSprite.setVisible(true);
    this.playerSprite.setPosition(this.px, this.py);

    this.updateBiomeVisuals(f, 0, 0);
    this.audio.setDiveFloor(f);
    this.updateDarknessMask();
    this.syncSkillOverlay();
    this.syncHud();
    this.checkAndAnnounceArea(f);
    this.ui.queueToast(`🌀 B${f}層へワープしました`, 1800);
  }

  public openWorkshopDirect(floor: number): void {
    if (!this.ready) return;
    const clamped = Math.max(100, Math.min(TARGET_FLOOR, Math.floor(floor / 100) * 100 || 100));
    if (this.screen === 'opening') {
      this.ui.cancelOpeningMovie();
    }
    const inDive =
      this.screen === 'playing' ||
      this.screen === 'paused' ||
      this.screen === 'artifact' ||
      this.screen === 'hut';
    if (!inDive) {
      this.warpToFloor(clamped);
    }
    this.openHutModal(clamped);
  }

  public setPlayerHp(hp: number, maxHp?: number): void {
    if (typeof maxHp === 'number' && Number.isFinite(maxHp)) {
      this.maxHp = Math.max(1, Math.min(9999, Math.floor(maxHp)));
    }
    this.hp = Math.max(1, Math.min(this.maxHp, Math.floor(hp)));
    this.syncHud();
  }

  public resetSkillCooldown(): void {
    this.skillCooldown = 0;
    if (this.selectedChar === 'star_spirit') {
      this.starSpiritReviveReady = true;
    }
    this.syncHud();
  }

  public toggleArtifact(id: ArtifactId): void {
    if (!(id in ARTIFACT_MAP)) return;
    if (this.artifacts.has(id)) {
      this.artifacts.delete(id);
      this.artifactList = this.artifactList.filter((a) => a !== id);
    } else {
      this.artifacts.add(id);
      if (!this.artifactList.includes(id)) {
        this.artifactList.push(id);
      }
      if (this.saveMgr.discoverArtifact(id)) {
        this.ui.renderShop(this.saveMgr.data);
      }
    }
    this.updateDarknessMask();
    this.renderPlayerArtifactEffects();
    this.syncHud();
  }

  public setAllArtifacts(grant: boolean): void {
    this.artifacts.clear();
    this.artifactList = [];
    if (grant) {
      let anyNew = false;
      for (const a of CORE_ARTIFACTS) {
        this.artifacts.add(a.id);
        this.artifactList.push(a.id);
        if (this.saveMgr.discoverArtifact(a.id)) anyNew = true;
      }
      if (anyNew) {
        this.ui.renderShop(this.saveMgr.data);
      }
    }
    this.updateDarknessMask();
    this.renderPlayerArtifactEffects();
    this.syncHud();
  }

  public setCharacterInRun(id: CharacterId): void {
    if (!(id in CHARACTER_MAP)) return;
    this.selectedChar = id;
    this.skillCooldown = 0;
    this.skillActiveTimer = 0;
    this.starSpiritReviveReady = id === 'star_spirit';
    if (this.ready && this.playerSprite) {
      this.applyCharacterVisual();
      this.updateDarknessMask();
      this.syncSkillOverlay();
      this.syncHud();
    }
  }

  public resetCeilingPosition(): void {
    if (!this.ready || !this.ceilingContainer) return;
    this.ceilingY = this.py - this.viewWorldH * 0.3;
    this.ceilingContainer.setY(this.ceilingY);
    this.renderCeilingBriar();
    this.ui.setDangerAlpha(0);
  }

  public onMetaDataMutated(): void {
    const upg = this.saveMgr.data.upgrades;
    const nextMaxHp = getMaxHp(upg.hp || 0);
    this.maxHp = nextMaxHp;
    this.hp = Math.min(this.hp, this.maxHp);
    if (this.hp <= 0) this.hp = this.maxHp;

    this.selectedChar = this.saveMgr.data.selectedCharacter || 'fox';
    if (this.ready && this.playerSprite) {
      this.applyCharacterVisual();
      this.updateDarknessMask();
      this.syncHud();
    }
    if (this.screen === 'hut') {
      this.ui.updateHutModal(this.buildHutModalState(this.activeHutFloor));
    }
  }

  public clearRunShardTier(tier: number): void {
    if (tier >= 0 && tier < this.runShardsByTier.length) {
      this.runShards = Math.max(0, this.runShards - (this.runShardsByTier[tier] || 0));
      this.runShardsByTier[tier] = 0;
      this.syncHud();
    }
  }

  public getTestPanelState() {
    return {
      screen: this.screen,
      floor: this.currentFloor,
      hp: this.hp,
      maxHp: this.maxHp,
      runCoins: this.runCoins,
      artifacts: [...this.artifactList],
      characterId: this.selectedChar,
      skillCooldown: this.skillCooldown,
      save: this.saveMgr.data,
      overrides: this.getDebugOverrides(),
    };
  }

  private applyViewportLayout(): void {
    const vw = this.scale.width;
    const vh = this.scale.height;
    const idealW = Math.round(vh * (9 / 20));
    if (vw <= vh) {
      this.shaftW = vw;
      this.shaftX = 0;
    } else {
      this.shaftW = Math.min(vw, Math.max(idealW, Math.min(vw, 356)));
      this.shaftX = Math.round((vw - this.shaftW) / 2);
    }

    const zoom = this.shaftW / WORLD_W;
    this.viewWorldH = vh / zoom;

    const cam = this.cameras.main;
    cam.setOrigin(0, 0);
    cam.setViewport(this.shaftX, 0, this.shaftW, vh);
    cam.setZoom(zoom);
    cam.setBackgroundColor(this.currentBiome.outerBgCss);

    this.bgTileA.setSize(WORLD_W, this.viewWorldH + 16);
    this.bgTileB.setSize(WORLD_W, this.viewWorldH + 16);
    this.bgTileA.tilePositionX = BG_TILE_POS_X;
    this.bgTileB.tilePositionX = BG_TILE_POS_X;

    this.wallLeftA.setSize(WALL_DRAW_W, this.viewWorldH + 16);
    this.wallLeftB.setSize(WALL_DRAW_W, this.viewWorldH + 16);
    this.wallLeftA.tilePositionX = 0;
    this.wallLeftB.tilePositionX = 0;

    this.wallRightA.setSize(WALL_DRAW_W, this.viewWorldH + 16);
    this.wallRightB.setSize(WALL_DRAW_W, this.viewWorldH + 16);
    this.wallRightA.tilePositionX = WALL_RIGHT_TEX_X;
    this.wallRightB.tilePositionX = WALL_RIGHT_TEX_X;

    this.darknessImg.setDisplaySize(WORLD_W, this.viewWorldH);
    this.updateBiomeVisuals(this.getContinuousFloor(), 0, 0);

    this.ui.setFrameWidth(this.shaftW);
  }

  private setupTitleDemo(targetScreen: 'title' | 'base' = 'title'): void {
    this.clearWorld();
    this.screen = targetScreen;
    this.selectedChar = this.saveMgr.data.selectedCharacter || 'fox';
    this.px = WORLD_W / 2;
    this.py = 220;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.standingPlat = null;
    this.camScrollY = 0;
    this.lastCamScrollY = 0;
    this.ceilingContainer.setVisible(false);
    this.darknessImg.setVisible(false);
    this.playerSprite.setPosition(this.px, this.py);
    this.playerSprite.setVisible(true);
    this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.playerFxBackGfx?.clear();
    this.playerFxFrontGfx?.clear();
    this.hideFallTrailSprites();
    this.applyCharacterVisual();

    if (targetScreen !== 'title') {
      for (let f = 1; f <= 9; f++) {
        this.generateFloor(f);
      }
    }
    this.cameras.main.setScroll(0, 0);
    this.updateBiomeVisuals(targetScreen === 'title' ? this.getTitleBiomeFloor() : 0, 0, 0);
  }

  public handleSplashStart(): void {
    if (!this.ready) return;
    const setupDone = loadAudioSetupDone() || this.saveMgr.data.audioSetupDone;
    if (!setupDone) {
      this.openAudioSetup();
      return;
    }
    this.audio.unlock();
    this.audio.startBaseBgm();
    if (!this.saveMgr.data.hasSeenOpening) {
      this.startOpeningMovie();
    } else {
      this.audio.playSfx('ui');
      this.enterBaseCamp();
    }
  }

  public openAudioSetup(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.startBaseBgm();
    this.audio.playSfx('ui');
    this.audio.preloadVoices(['assets/audio/vo_headphone_notice.mp3']);
    this.screen = 'audio_setup';
    this.ui.setScreen('audio_setup');
    this.ui.playHeadphoneNoticeVoice();
  }

  public completeAudioSetup(): void {
    if (!this.ready) return;
    saveAudioSetupDone(true);
    this.saveMgr.data.audioSetupDone = true;
    void this.saveMgr.save();
    this.startOpeningMovie();
  }

  public startOpeningMovie(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.stopVoice();
    this.audio.startBaseBgm();
    this.audio.playSfx('ui');
    this.screen = 'opening';
    this.ui.setScreen('opening');
    this.ui.playOpeningMovie(() => {
      if (!this.saveMgr.data.hasSeenOpening) {
        this.saveMgr.data.hasSeenOpening = true;
        void this.saveMgr.save();
      }
      this.enterBaseCamp();
    });
  }

  public enterBaseCamp(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.startBaseBgm();
    this.setupTitleDemo('base');
    this.ui.renderShop(this.saveMgr.data);
    this.ui.setScreen('base');
  }

  public returnToTitleSplash(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.stopVoice();
    this.ui.cancelSpiritTutorial();
    this.audio.startBaseBgm();
    this.ui.clearToasts();
    this.setupTitleDemo('title');
    this.ui.renderShop(this.saveMgr.data);
    this.ui.setScreen('title');
  }

  private createShardTextures(): void {
    const size = 64;
    const cx = size / 2;
    const cy = size / 2;
    const rx = 17;
    const ry = 21;

    const traceDiamond = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
    };

    for (const def of RESONANCE_TIERS) {
      const key = `shard_tier_${def.tier}`;
      if (this.textures.exists(key)) continue;
      const tex = this.textures.createCanvas(key, size, size);
      if (!tex) continue;
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, size, size);

      if (def.isDashed) {
        // Tier 0 (透): transparent interior + white dashed border
        ctx.save();
        traceDiamond(ctx);
        ctx.strokeStyle = 'rgba(20, 14, 34, 0.55)';
        ctx.lineWidth = 5;
        ctx.stroke();

        traceDiamond(ctx);
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
        ctx.shadowBlur = 5;
        ctx.stroke();
        ctx.restore();
      } else {
        const fill = def.fillHex ?? '#ffffff';
        ctx.save();
        traceDiamond(ctx);
        ctx.shadowColor = def.isPulsing ? '#ffffff' : fill;
        ctx.shadowBlur = def.isPulsing ? 8 : 12;
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.restore();

        // Subtle crystal facet sheen
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry + 3);
        ctx.lineTo(cx + rx - 4, cy);
        ctx.lineTo(cx, cy - 2);
        ctx.lineTo(cx - rx + 4, cy);
        ctx.closePath();
        ctx.fillStyle = def.tier === 8 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.30)';
        ctx.fill();
        ctx.restore();

        // Crisp white border
        ctx.save();
        traceDiamond(ctx);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();
      }
      tex.refresh();
    }

    // Shared white glowing outline overlay for pulsing Tier 8 (黒) and Tier 9 (白)
    if (!this.textures.exists('shard_pulse_glow')) {
      const tex = this.textures.createCanvas('shard_pulse_glow', size, size);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        traceDiamond(ctx);
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.8;
        ctx.stroke();
        ctx.stroke();
        ctx.restore();
        tex.refresh();
      }
    }
  }

  private createEffectTextures(): void {
    // 1. Wooden hexagonal coffin with golden cross (death visual)
    if (!this.textures.exists('player_coffin')) {
      const cw = 44;
      const ch = 60;
      const tex = this.textures.createCanvas('player_coffin', cw, ch);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, cw, ch);

        const traceHex = (inset = 0) => {
          ctx.beginPath();
          ctx.moveTo(14 + inset * 0.6, 3 + inset);
          ctx.lineTo(cw - 14 - inset * 0.6, 3 + inset);
          ctx.lineTo(cw - 4 - inset, 19);
          ctx.lineTo(cw - 10 - inset * 0.7, ch - 3 - inset);
          ctx.lineTo(10 + inset * 0.7, ch - 3 - inset);
          ctx.lineTo(4 + inset, 19);
          ctx.closePath();
        };

        // Dark outer wood body
        ctx.save();
        traceHex(0);
        const grad = ctx.createLinearGradient(4, 0, cw - 4, 0);
        grad.addColorStop(0, '#5a351c');
        grad.addColorStop(0.5, '#7c4c29');
        grad.addColorStop(1, '#4a2a14');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#261409';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Inner beveled lid
        traceHex(4);
        ctx.fillStyle = '#6c4022';
        ctx.fill();
        ctx.strokeStyle = '#9c663b';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Subtle vertical wood grain lines
        ctx.strokeStyle = 'rgba(38, 20, 9, 0.35)';
        ctx.lineWidth = 1;
        for (const gx of [15, 22, 29]) {
          ctx.beginPath();
          ctx.moveTo(gx, 9);
          ctx.lineTo(gx, ch - 9);
          ctx.stroke();
        }

        // Golden cross in center
        ctx.shadowColor = 'rgba(255, 215, 90, 0.65)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = '#f5c542';
        ctx.strokeStyle = '#7a520b';
        ctx.lineWidth = 1.2;
        // Vertical bar
        ctx.fillRect(cw / 2 - 2.5, 14, 5, 28);
        ctx.strokeRect(cw / 2 - 2.5, 14, 5, 28);
        // Horizontal bar
        ctx.fillRect(cw / 2 - 9.5, 22, 19, 5);
        ctx.strokeRect(cw / 2 - 9.5, 22, 19, 5);
        // Bright highlight
        ctx.fillStyle = '#fff0a8';
        ctx.fillRect(cw / 2 - 1, 16, 2, 24);
        ctx.fillRect(cw / 2 - 7.5, 23.5, 15, 2);
        ctx.restore();

        tex.refresh();
      }
    }

    // 2. Spinning wooden log for Cyber Ninja's Substitution Jutsu
    if (!this.textures.exists('fx_ninja_log')) {
      const lw = 34;
      const lh = 18;
      const tex = this.textures.createCanvas('fx_ninja_log', lw, lh);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, lw, lh);
        ctx.save();
        // Bark cylinder
        const bark = ctx.createLinearGradient(0, 2, 0, lh - 2);
        bark.addColorStop(0, '#8b5a2b');
        bark.addColorStop(0.5, '#6b3e1b');
        bark.addColorStop(1, '#4a2810');
        ctx.fillStyle = bark;
        ctx.beginPath();
        ctx.roundRect(3, 2, lw - 6, lh - 4, 4);
        ctx.fill();
        ctx.strokeStyle = '#2d1607';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Bark texture lines
        ctx.strokeStyle = 'rgba(35, 16, 5, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(8, 6);
        ctx.lineTo(24, 6);
        ctx.moveTo(10, 11);
        ctx.lineTo(26, 11);
        ctx.stroke();

        // Pale wood cut end on right
        ctx.fillStyle = '#e6c79c';
        ctx.beginPath();
        ctx.ellipse(lw - 5, lh / 2, 3.2, lh / 2 - 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6b3e1b';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        tex.refresh();
      }
    }

    // 3. Soft warm honey-amber aura texture behind Memory Amber crystal drops
    if (!this.textures.exists('amber_glow')) {
      const sz = 48;
      const tex = this.textures.createCanvas('amber_glow', sz, sz);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, sz, sz);
        const grad = ctx.createRadialGradient(sz / 2, sz / 2, 2, sz / 2, sz / 2, sz / 2);
        grad.addColorStop(0, 'rgba(255, 240, 178, 0.85)');
        grad.addColorStop(0.45, 'rgba(245, 166, 35, 0.38)');
        grad.addColorStop(1, 'rgba(245, 166, 35, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, sz, sz);
        tex.refresh();
      }
    }

    // 4. Soft painterly watercolor mist puff for falling trail wisps
    if (!this.textures.exists('fx_watercolor_mist')) {
      const sz = 64;
      const tex = this.textures.createCanvas('fx_watercolor_mist', sz, sz);
      if (tex) {
        const ctx = tex.getContext();
        ctx.clearRect(0, 0, sz, sz);
        const puffs: Array<[number, number, number, number]> = [
          [32, 34, 24, 0.58],
          [26, 28, 17, 0.34],
          [38, 30, 16, 0.32],
          [32, 22, 18, 0.28],
          [31, 40, 15, 0.24],
        ];
        for (const [cx, cy, r, a] of puffs) {
          const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
          g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
          g.addColorStop(0.48, `rgba(242, 248, 255, ${a * 0.48})`);
          g.addColorStop(0.82, `rgba(224, 236, 255, ${a * 0.14})`);
          g.addColorStop(1, 'rgba(224, 236, 255, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, sz, sz);
        }
        tex.refresh();
      }
    }
  }

  private getTotalShards(tier: number): number {
    const saved = this.saveMgr.data.shardsByTier[tier] || 0;
    const inRun = this.runShardsByTier[tier] || 0;
    return Math.min(SHARDS_PER_FLUTE, saved + inRun);
  }

  private reserveShardSpawns(minFloorOverride = 1): void {
    this.reservedShardFloors.clear();
    const shardMult = Math.max(0, this.debugOverrides.spawnRates.shard);
    const countPerArea = Math.min(80, Math.round(SHARDS_PER_AREA_SPAWN * shardMult));
    if (countPerArea <= 0) return;

    for (let tier = 0; tier < RESONANCE_TIER_COUNT; tier++) {
      const ownedShards = this.getTotalShards(tier);
      const ownedFlutes = this.saveMgr.data.flutesByTier[tier] || 0;
      if (ownedShards >= SHARDS_PER_FLUTE || ownedFlutes > 0) continue;

      const areaStart = tier * 100;
      const minF = Math.max(minFloorOverride, areaStart + 2);
      const maxF = areaStart + 96;
      if (minF > maxF) continue;
      const maxPossible = maxF - minF + 1;
      const targetCount = Math.min(countPerArea, maxPossible);
      const chosen = new Set<number>();
      let guard = 0;
      while (chosen.size < targetCount && guard < 400) {
        guard++;
        const f = minF + Math.floor(Math.random() * (maxF - minF + 1));
        if (f > 0 && f < TARGET_FLOOR) {
          chosen.add(f);
        }
      }
      for (const f of chosen) {
        this.reservedShardFloors.set(f, tier);
      }
    }
  }

  private despawnShardsOfTier(tier: number): void {
    for (const it of this.items) {
      if (it.kind === 'shard' && !it.collected && it.shardTier === tier) {
        it.collected = true;
        it.sprite.setVisible(false);
        it.pulseSprite?.setVisible(false);
        this.emitBurst(it.x, it.y, 0xffffff, 6);
      }
    }
    for (const [floor, t] of this.reservedShardFloors.entries()) {
      if (t === tier) {
        this.reservedShardFloors.delete(floor);
      }
    }
  }

  public startNewDive(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.startDiveBgm(0);
    this.audio.playSfx('ui');

    this.clearWorld();
    this.ui.clearToasts();
    this.ui.hideAreaBanner();
    this.screen = 'playing';
    this.selectedChar = this.saveMgr.data.selectedCharacter || 'fox';

    const upg = this.saveMgr.data.upgrades;
    this.maxHp = getMaxHp(upg.hp);
    this.hp = this.maxHp;
    this.currentFloor = 0;
    this.lastAnnouncedAreaIndex = -1;
    this.runStartBestFloor = this.saveMgr.data.bestFloor;
    this.lastStandFloor = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.runCoins = 0;
    this.runShards = 0;
    this.runShardsByTier = Array(RESONANCE_TIER_COUNT).fill(0);
    this.artifacts.clear();
    this.artifactList = [];
    this.invulnTimer = 0;
    this.hurtAnimTimer = 0;
    this.airDebounce = 0;
    this.runTime = 0;
    this.poisonAnimTime = 0;
    this.ceilingDmgCooldown = 0;
    this.warningSfxTimer = 0;
    this.lastDamageTaken = 0;
    this.lastDeathCauseVerb = '深淵の罠に倒れた';
    this.isSideScrollMode = false;
    this.skillCooldown = 0;
    this.skillActiveTimer = 0;
    this.starSpiritReviveReady = this.selectedChar === 'star_spirit';
    this.activePointers.clear();

    // First-time dive guide (rebirth 0, starting at 0F)
    if (this.saveMgr.data.rebirthCount === 0 && !this.saveMgr.data.hasSeenInitialGuide) {
      this.initialGuideActive = true;
      this.initialGuideStep = 0;
    } else {
      this.initialGuideActive = false;
      this.initialGuideStep = 3;
    }

    const willRunInteractiveTutorial = !this.saveMgr.data.hasSeenSpiritTutorial;

    // Short beginner onboarding tips (only if tutorial was already seen and bestFloor < 15)
    this.ui.hideBeginnerTip();
    if (!willRunInteractiveTutorial && !this.saveMgr.data.hasSeenBeginnerTips && this.saveMgr.data.bestFloor < 15) {
      this.beginnerTipActive = true;
      this.beginnerTipStep = 0;
      this.beginnerTipTimer = 0;
    } else {
      this.beginnerTipActive = false;
      this.beginnerTipStep = 3;
      this.beginnerTipTimer = 0;
    }

    this.interactiveTutorialActive = willRunInteractiveTutorial;
    this.interactiveTutorialStep = 1;
    this.interactiveTutorialHold = 0;
    this.interactiveTutorialStep3Delay = 0;

    this.px = WORLD_W / 2;
    this.py = willRunInteractiveTutorial ? this.floorY(0) : 140;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.standingPlat = null;
    this.facing = 1;

    this.reserveShardSpawns();
    this.reserveSoulEvents();

    this.spawnPlatform(0, 2, 'normal');
    if (willRunInteractiveTutorial && this.platforms.length > 0) {
      this.grounded = true;
      this.standingPlat = this.platforms[0];
    }
    this.generatedUpToFloor = 0;
    this.lastChestFloor = 0;
    this.ensureFloorsGenerated(16);

    this.camScrollY = this.py - this.viewWorldH * 0.34;
    this.lastCamScrollY = this.camScrollY;
    this.cameras.main.setScroll(0, this.camScrollY);

    // During interactive tutorial, hold the Living Briar safely above the top edge of the screen
    this.ceilingY = willRunInteractiveTutorial
      ? this.camScrollY - 96
      : this.py - this.viewWorldH * 0.3;
    this.ceilingUrgency = 0;
    this.ceilingContainer.setVisible(true);
    this.ceilingContainer.setY(this.ceilingY);
    this.renderCeilingBriar();

    this.syncBackgroundScroll(this.camScrollY);
    this.updateBiomeVisuals(0, 0, 0);

    this.playerSprite.setVisible(true);
    this.playerSprite.setPosition(this.px, this.py);
    this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.applyCharacterVisual();

    this.darknessImg.setVisible(true);
    this.updateDarknessMask();

    this.saveMgr.data.totalDives += 1;
    void this.saveMgr.save();

    this.screen = 'playing';
    this.ui.setScreen('playing');
    this.ui.setSkillOverlay('none');
    this.syncHud();
    this.focusCanvas();

    if (willRunInteractiveTutorial) {
      this.ui.startSpiritTutorial(() => {
        this.finishSpiritTutorial();
      });
    } else {
      this.checkAndAnnounceArea(0);
    }
  }

  private checkAndAnnounceArea(floor: number): void {
    const areaIdx = getAreaBannerIndexForFloor(floor);
    if (areaIdx === this.lastAnnouncedAreaIndex) return;
    this.lastAnnouncedAreaIndex = areaIdx;
    this.ui.showAreaBanner(getAreaBannerInfo(floor));
  }

  public finishSpiritTutorial(): void {
    this.audio.stopVoice();
    this.interactiveTutorialActive = false;
    this.interactiveTutorialStep = 3;
    this.interactiveTutorialHold = 0;
    this.interactiveTutorialStep3Delay = 0;
    this.runTime = 0;
    this.activePointers.clear();
    this.vx = 0;
    this.vy = 0;
    this.ceilingY = Math.min(this.ceilingY, this.camScrollY - 96);
    this.ceilingContainer.setY(this.ceilingY);
    this.ceilingUrgency = 0;
    this.ui.setDangerAlpha(0);
    this.ui.setTouchInput(0);

    this.saveMgr.data.hasSeenSpiritTutorial = true;
    this.saveMgr.data.hasSeenBeginnerTips = true;
    this.beginnerTipActive = false;
    this.beginnerTipStep = 3;
    this.beginnerTipTimer = 0;
    void this.saveMgr.save();
    this.checkAndAnnounceArea(this.currentFloor);
  }

  public activateSkill(): void {
    if (this.screen !== 'playing' || this.interactiveTutorialActive) return;
    const def = CHARACTER_MAP[this.selectedChar];
    if (!def || def.skillType !== 'active') return;
    if (this.skillCooldown > 0.05 || this.skillActiveTimer > 0.05) return;

    this.skillActiveTimer = def.skillDuration;
    this.skillCooldown = def.skillCooldown;
    this.audio.playSfx('artifact', { volume: 0.9, rate: 1.08 });

    if (this.selectedChar === 'mystic_scholar') {
      this.ui.setSkillOverlay('flash');
      this.emitBurst(this.px, this.py - 22, 0xfef08a, 18);
      this.spawnFloatText(this.px, this.py - 56, '✨ 閃光！最大輝度', '#fef08a', 15);
    } else if (this.selectedChar === 'steampunk_adventurer') {
      this.ui.setSkillOverlay('magnet');
      this.emitBurst(this.px, this.py - 22, 0xf59e0b, 16);
      this.spawnFloatText(this.px, this.py - 56, '🧲 超磁力発動！', '#fcd34d', 15);
    } else if (this.selectedChar === 'elf_knight') {
      this.ui.setSkillOverlay('shield');
      this.emitBurst(this.px, this.py - 22, 0x34d399, 16);
      this.spawnFloatText(this.px, this.py - 56, '🛡 聖なる盾！無敵', '#6ee7b7', 15);
    } else if (this.selectedChar === 'star_spirit') {
      this.ui.setSkillOverlay('timestop');
      this.emitBurst(this.px, this.py - 22, 0x818cf8, 20);
      this.spawnFloatText(this.px, this.py - 56, '⏳ 時間停止！', '#c7d2fe', 15);
    }
    this.syncHud();
  }

  private isTimeStopActive(): boolean {
    return this.selectedChar === 'star_spirit' && this.skillActiveTimer > 0;
  }

  private isHolyShieldActive(): boolean {
    return this.selectedChar === 'elf_knight' && this.skillActiveTimer > 0;
  }

  private isSuperMagnetActive(): boolean {
    return this.selectedChar === 'steampunk_adventurer' && this.skillActiveTimer > 0;
  }

  private isFlashActive(): boolean {
    return this.selectedChar === 'mystic_scholar' && this.skillActiveTimer > 0;
  }

  public pauseGame(silent = false): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.clearAllInputs();
    if (!silent) {
      this.audio.playSfx('ui');
    }
    this.ui.setScreen('paused');
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.clearAllInputs();
    if (this.input?.keyboard) {
      this.input.keyboard.enabled = !this.ui.isTestPanelOpen();
    }
    this.audio.playSfx('ui');
    this.ui.setScreen('playing');
    this.syncSkillOverlay();
    this.syncHud();
    this.focusCanvas();
  }

  public quitToTitle(): void {
    this.interactiveTutorialActive = false;
    this.ui.cancelSpiritTutorial();
    this.audio.playSfx('ui');
    this.bankRunAndSave();
    this.audio.startBaseBgm();
    this.setupTitleDemo('base');
    this.ui.renderShop(this.saveMgr.data);
    this.ui.setScreen('base');
  }

  public returnToTitleFromResult(): void {
    this.audio.playSfx('ui');
    this.audio.startBaseBgm();
    this.setupTitleDemo('base');
    this.ui.renderShop(this.saveMgr.data);
    this.ui.setScreen('base');
  }

  private togglePauseFromKey(): void {
    if (this.screen === 'playing') this.pauseGame();
    else if (this.screen === 'paused') this.resumeGame();
  }

  public chooseArtifact(id: ArtifactId): void {
    if (this.screen !== 'artifact') return;
    this.audio.playSfx('artifact');

    const def = ARTIFACT_MAP[id];
    if (def.isRelic) {
      this.artifacts.add(id);
      if (!this.artifactList.includes(id)) {
        this.artifactList.push(id);
      }
      this.saveMgr.discoverArtifact(id);
      this.spawnFloatText(this.px, this.py - 36, `${def.icon} ${def.name}獲得!`, '#fde68a', 14);
    } else if (id === 'bonus_heal') {
      this.hp = this.maxHp;
      this.spawnFloatText(this.px, this.py - 36, 'HP全回復!', '#34d399', 15);
    } else if (id === 'bonus_coins') {
      const gain = this.computeCoinGain(40);
      this.runCoins += gain;
      this.spawnFloatText(this.px, this.py - 36, `+${gain} 琥珀!`, '#fbbf24', 15);
    }

    this.screen = 'playing';
    this.activePointers.clear();
    this.ui.setScreen('playing');
    this.syncSkillOverlay();
    this.updateDarknessMask();
    this.renderPlayerArtifactEffects();
    this.syncHud();
    this.focusCanvas();
  }

  public triggerChestChoice(): void {
    if (this.screen !== 'playing') return;
    this.openChestModal();
  }

  public openHutModalForTest(floor?: number): void {
    if (this.screen !== 'playing') return;
    const targetFloor =
      typeof floor === 'number' && floor >= 100
        ? floor
        : Math.max(100, Math.floor(this.currentFloor / 100) * 100 || 100);
    this.openHutModal(targetFloor);
  }

  private buildHutModalState(floor: number): HutModalState {
    const maxTier = Math.min(RESONANCE_TIER_COUNT - 1, Math.max(0, Math.floor(floor / 100) - 1));
    const rows: WorkshopRowState[] = [];
    for (let tier = 0; tier <= maxTier; tier++) {
      const def = RESONANCE_TIERS[tier];
      rows.push({
        tier,
        shards: this.getTotalShards(tier),
        flutes: this.saveMgr.data.flutesByTier[tier] || 0,
        cost: def.craftCost,
      });
    }
    return {
      floor,
      totalCoins: this.saveMgr.data.coins + this.runCoins,
      rows,
    };
  }

  private openHutModal(floor: number): void {
    this.screen = 'hut';
    this.activeHutFloor = floor;
    this.activePointers.clear();
    this.audio.playSfx('chest');

    // Warm rest heal on entering Craftsman's Workshop
    const heal = Math.max(8, Math.round(this.maxHp * 0.2));
    this.hp = Math.min(this.maxHp, this.hp + heal);

    this.ui.showHutModal(this.buildHutModalState(floor));
  }

  public craftFluteAtHut(tier: number): boolean {
    if (this.screen !== 'hut') return false;
    if (tier < 0 || tier >= RESONANCE_TIER_COUNT) return false;
    const def = RESONANCE_TIERS[tier];
    const totalShards = this.getTotalShards(tier);
    const totalCoins = this.saveMgr.data.coins + this.runCoins;
    if (totalShards < SHARDS_PER_FLUTE || totalCoins < def.craftCost) return false;

    // Deduct 10 shards of this tier from runShardsByTier first, then saved shardsByTier
    let remShards = SHARDS_PER_FLUTE;
    const fromRunShards = Math.min(this.runShardsByTier[tier] || 0, remShards);
    this.runShardsByTier[tier] = Math.max(0, (this.runShardsByTier[tier] || 0) - fromRunShards);
    this.runShards = Math.max(0, this.runShards - fromRunShards);
    remShards -= fromRunShards;
    if (remShards > 0) {
      this.saveMgr.data.shardsByTier[tier] = Math.max(
        0,
        (this.saveMgr.data.shardsByTier[tier] || 0) - remShards
      );
    }

    // Deduct coins from runCoins first, then saved coins
    let remCoins = def.craftCost;
    const fromRunCoins = Math.min(this.runCoins, remCoins);
    this.runCoins -= fromRunCoins;
    remCoins -= fromRunCoins;
    if (remCoins > 0) {
      this.saveMgr.data.coins = Math.max(0, this.saveMgr.data.coins - remCoins);
    }

    this.saveMgr.data.flutesByTier[tier] = (this.saveMgr.data.flutesByTier[tier] || 0) + 1;
    this.despawnShardsOfTier(tier);
    this.audio.playSfx('upgrade');

    if (!this.saveMgr.data.hasCraftedFluteOnce) {
      this.saveMgr.data.hasCraftedFluteOnce = true;
      this.ui.queueToast('見事だ。力尽き、魂が地上へ還った時…その笛を吹くが良い', 4200);
    }

    void this.saveMgr.save();
    this.ui.updateHutModal(this.buildHutModalState(this.activeHutFloor));
    this.syncHud();
    return true;
  }

  public leaveHut(): void {
    if (this.screen !== 'hut') return;
    this.audio.playSfx('ui');
    if (this.activeHutFloor >= TARGET_FLOOR) {
      this.triggerVictory();
      return;
    }
    this.screen = 'playing';
    this.invulnTimer = Math.max(this.invulnTimer, 1.0);
    this.activePointers.clear();
    this.ui.setScreen('playing');
    this.syncSkillOverlay();
    this.syncHud();
    this.focusCanvas();
  }

  private getHeldRelicCount(): number {
    let count = 0;
    for (const id of this.artifacts) {
      if (ARTIFACT_MAP[id]?.isRelic) count++;
    }
    return count;
  }

  private openChestModal(): void {
    this.screen = 'artifact';
    this.activePointers.clear();
    this.audio.playSfx('chest');

    const restricted = new Set(CHARACTER_RESTRICTED_ARTIFACTS[this.selectedChar] ?? []);
    const unowned = CORE_ARTIFACTS.filter(
      (a) => !this.artifacts.has(a.id) && !restricted.has(a.id)
    );
    Phaser.Utils.Array.Shuffle(unowned);
    const choices: ArtifactDef[] = unowned.slice(0, 3);

    let fi = 0;
    while (choices.length < 3) {
      choices.push(FALLBACK_CHEST_BONUSES[fi % FALLBACK_CHEST_BONUSES.length]);
      fi++;
    }

    this.ui.showArtifactChoices(choices);
  }

  private hasArtifact(id: ArtifactId): boolean {
    return this.artifacts.has(id);
  }

  private computeCoinGain(baseVal = 10): number {
    const base = baseVal * (this.hasArtifact('double_shoes') ? 2 : 1);
    const charMult =
      this.selectedChar === 'steampunk_adventurer' ? 1.2 + Math.random() * 0.5 : 1.0;
    const rebirthMult = getRebirthCoinMultiplier(this.saveMgr.data.rebirthCount);
    return Math.max(1, Math.floor(base * charMult * rebirthMult));
  }

  private syncSkillOverlay(): void {
    if (this.isFlashActive()) this.ui.setSkillOverlay('flash');
    else if (this.isTimeStopActive()) this.ui.setSkillOverlay('timestop');
    else if (this.isHolyShieldActive()) this.ui.setSkillOverlay('shield');
    else if (this.isSuperMagnetActive()) this.ui.setSkillOverlay('magnet');
    else this.ui.setSkillOverlay('none');
  }

  private clearWorld(): void {
    this.standingPlat = null;
    this.grounded = false;
    this.facing = 1;
    this.currentAnim = '';
    for (const p of this.platforms) p.sprite.destroy();
    this.platforms = [];
    for (const it of this.items) {
      it.sprite.destroy();
      it.pulseSprite?.destroy();
    }
    this.items = [];
    for (const e of this.enemies) e.sprite?.destroy();
    this.enemies = [];
    this.enemyGfx?.clear();
    for (const lg of this.logEffects) lg.sprite.destroy();
    this.logEffects = [];
    this.fxParticles = [];
    this.fxRings = [];
    this.fallTrail = [];
    this.fallTrailTimer = 0;
    this.fallParticleTimer = 0;
    this.hideFallTrailSprites();
    this.lanternBoostTimer = 0;
    this.springAscentActive = false;
    this.springRingTimer = 0;
    this.springSparkTimer = 0;
    this.worldFxGfx?.clear();
    for (const h of this.huts) {
      h.sprite.destroy();
      h.label.destroy();
    }
    this.huts = [];
    for (const s of this.soulNpcs) {
      s.sprite.destroy();
      s.label.destroy();
    }
    this.soulNpcs = [];
    this.soulStardusts = [];
    this.soulGfx?.clear();
    this.poisonFxGfx?.clear();
    for (const fl of this.floats) fl.text.destroy();
    this.floats = [];
    for (const m of this.floorMarkers) m.destroy();
    this.floorMarkers = [];
  }

  private floorY(floor: number): number {
    return 185 + floor * PLAT_GAP;
  }

  private laneCenterX(lane: number): number {
    return PLAY_LEFT + lane * LANE_W + LANE_W / 2;
  }

  private ensureFloorsGenerated(targetFloor: number): void {
    const cap = Math.min(TARGET_FLOOR, targetFloor);
    while (this.generatedUpToFloor < cap) {
      this.generatedUpToFloor++;
      this.generateFloor(this.generatedUpToFloor);
    }
  }

  private pickRandomLayerLanes(): number[] {
    const picked = VALID_LAYER_CONFIGS[Math.floor(Math.random() * VALID_LAYER_CONFIGS.length)];
    return [...picked];
  }

  private generateFloor(floor: number): void {
    const y = this.floorY(floor);

    const isEvery100Floor = floor > 0 && floor % 100 === 0 && floor < TARGET_FLOOR;
    const isWorkshopFloor =
      isEvery100Floor &&
      (this.saveMgr.data.flutesByTier[Math.floor(floor / 100) - 1] || 0) === 0;
    const isFinalWorkshop =
      floor === TARGET_FLOOR &&
      (this.saveMgr.data.flutesByTier[RESONANCE_TIER_COUNT - 1] || 0) === 0;

    if (floor > 0 && floor % 10 === 0) {
      const marker = this.add.text(
        PLAY_RIGHT - 6,
        y - 36,
        floor === TARGET_FLOOR
          ? isFinalWorkshop
            ? '★ 最深部・職人の工房 ★'
            : '★ 最深部 ★'
          : isWorkshopFloor
            ? `★ B${floor}層 職人の工房`
            : `B${floor}層`,
        {
          fontFamily: 'SpectralStory, Hiragino Maru Gothic ProN, sans-serif',
          fontSize: floor === TARGET_FLOOR || isWorkshopFloor ? '14px' : '12px',
          fontStyle: 'bold',
          color: floor === TARGET_FLOOR || isWorkshopFloor ? '#f4d58d' : '#c4bcd4',
          stroke: '#0b0914',
          strokeThickness: 4,
        }
      );
      marker.setOrigin(1, 0.5);
      marker.setDepth(5);
      this.floorMarkers.push(marker);
    }

    // Hidden bottom sanctuary at TARGET_FLOOR (with Tier 9 workshop if White Flute is not yet owned)
    if (floor === TARGET_FLOOR) {
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        this.spawnPlatform(floor, lane, 'normal', true);
      }
      if (isFinalWorkshop) {
        this.spawnHut(floor, WORLD_W / 2, y);
      }
      return;
    }

    // Workshop floors (100, 200, ... 900 when corresponding flute is unowned):
    // Center 3 lanes [1, 2, 3] safe normal platforms with the Craftsman's Workshop hut
    if (isWorkshopFloor) {
      for (const lane of [1, 2, 3]) {
        this.spawnPlatform(floor, lane, 'normal', true);
      }
      this.spawnHut(floor, WORLD_W / 2, y);
      // Relic Tanuki Alchemist soul appears beside the 400F or 500F workshop if not yet unlocked
      if (
        (floor === 400 || floor === 500) &&
        !this.saveMgr.data.unlockedCharacters.includes('steampunk_adventurer')
      ) {
        this.spawnSoulNpc('tanuki_workshop', 'steampunk_adventurer', floor, this.laneCenterX(1), y);
      }
      return;
    }

    const filledLanes = this.pickRandomLayerLanes();
    const filledSet = new Set<number>(filledLanes);
    const gapSet = new Set<number>([0, 1, 2, 3, 4].filter((l) => !filledSet.has(l)));

    // Check if a Soul Liberation NPC needs a safe normal platform on this floor
    const unlocked = this.saveMgr.data.unlockedCharacters;
    const isCatFloor = floor === this.reservedCatFloor && !unlocked.includes('cyber_ninja');
    const isOwlSoulFloor =
      floor === this.reservedOwlSoulFloor && !unlocked.includes('mystic_scholar');
    const isTanukiFloor =
      (floor === 400 || floor === 500) && !unlocked.includes('steampunk_adventurer');
    const isStagFloor = floor === this.reservedStagFloor && !unlocked.includes('elf_knight');
    const needsSafeSoulPlat = isCatFloor || isOwlSoulFloor || isTanukiFloor || isStagFloor;

    // All platforms on the same floor share the exact same PlatformKind (forced safe normal on soul floors)
    const layerKind = needsSafeSoulPlat ? 'normal' : this.pickLayerPlatformKind(floor);
    if (needsSafeSoulPlat && !filledSet.has(2)) {
      filledLanes.push(2);
      filledSet.add(2);
      gapSet.delete(2);
    }
    for (const lane of filledLanes) {
      this.spawnPlatform(floor, lane, layerKind);
    }

    if (isCatFloor) {
      this.spawnSoulNpc('cat_mist', 'cyber_ninja', floor, this.laneCenterX(2), y);
    } else if (isOwlSoulFloor) {
      this.spawnSoulNpc('owl_memory', 'mystic_scholar', floor, this.laneCenterX(2), y);
    } else if (isTanukiFloor) {
      this.spawnSoulNpc('tanuki_workshop', 'steampunk_adventurer', floor, this.laneCenterX(2), y);
    } else if (isStagFloor) {
      this.spawnSoulNpc('stag_briar', 'elf_knight', floor, this.laneCenterX(2), y);
    }

    const itemAnchorLane = filledLanes[Math.floor(Math.random() * filledLanes.length)];

    // Owl Sage 3 glowing stardust collectibles across 200-280F
    if (
      this.reservedOwlStardustFloors.has(floor) &&
      !unlocked.includes('mystic_scholar')
    ) {
      this.spawnSoulStardust(floor, this.laneCenterX(itemAnchorLane), y - 36);
    }

    // Reserved Resonance Stone Shard spawn (4 per 100-floor area, only if <10 shards & 0 flutes)
    const reservedTier = this.reservedShardFloors.get(floor);
    let shardSpawnedLane = -1;
    if (
      reservedTier !== undefined &&
      this.getTotalShards(reservedTier) < SHARDS_PER_FLUTE &&
      (this.saveMgr.data.flutesByTier[reservedTier] || 0) === 0
    ) {
      shardSpawnedLane = itemAnchorLane;
      this.spawnItem('shard', floor, this.laneCenterX(shardSpawnedLane), y - 34, 1, reservedTier);
    }

    // 1. Coin & Heart spawn (non-workshop & non-shard-reserved layers):
    // - Coin: 30% chance, 1 at random X, 15px above platform top
    // - Heart: 5% chance on layers where coin did NOT spawn (~3.5% overall), 1 at random X, 15px above platform top
    const sr = this.debugOverrides.spawnRates;
    const isShardReservedLayer = reservedTier !== undefined;
    if (!isShardReservedLayer) {
      const coinChance = Math.min(1, 0.30 * Math.max(0, sr.coin));
      const heartChance = Math.min(1, 0.05 * Math.max(0, sr.heart));
      const randX = PLAY_LEFT + 16 + Math.random() * (PLAY_W - 32);
      if (Math.random() < coinChance) {
        this.spawnItem('coin', floor, randX, y - 15, 10);
      } else if (Math.random() < heartChance) {
        this.spawnItem('heart', floor, randX, y - 15, 0);
      }
    }

    // 2. Treasure Chest spawn:
    // - Only when no uncollected chest exists in world AND character is NOT Star Spirit (月影の星霊)
    // - 0 artifacts held: 1/50 (2%) per layer; 1 artifact held: 1/200 (0.5%) per layer; 2+: stop spawning
    // - Placed at center top of 1 generated platform on this layer
    const heldRelicCount = this.getHeldRelicCount();
    const hasUncollectedChest = this.items.some((it) => it.kind === 'chest' && !it.collected);
    if (
      sr.chest > 0 &&
      floor >= 1 &&
      this.selectedChar !== 'star_spirit' &&
      !hasUncollectedChest &&
      heldRelicCount < 2
    ) {
      const baseChestChance = heldRelicCount === 0 ? 1 / 50 : 1 / 200;
      const chestChance = Math.min(1, baseChestChance * Math.max(0, sr.chest));
      if (Math.random() < chestChance) {
        this.lastChestFloor = floor;
        const chestLane = filledLanes[Math.floor(Math.random() * filledLanes.length)];
        this.spawnItem('chest', floor, this.laneCenterX(chestLane), y - 16, 0);
      }
    }

    // Spawn deep-floor enemies (Floor 100+: 25% for 1, 5% for 2, 70% for 0)
    if (floor >= 100 && floor < TARGET_FLOOR) {
      this.spawnFloorEnemies(floor, y);
    }
  }

  private spawnFloorEnemies(floor: number, floorYPos: number): void {
    const roll = Math.random();
    const count = roll < 0.05 ? 2 : roll < 0.30 ? 1 : 0;
    if (count === 0) return;

    for (let i = 0; i < count; i++) {
      const ey = floorYPos - 60 + (Math.random() * 30 - 15);
      const kind: EnemyKind = floor >= 300 && Math.random() < 0.4 ? 'serpent' : 'wisp';
      if (kind === 'wisp') {
        const ex = PLAY_LEFT + 20 + Math.random() * (PLAY_W - 40);
        const vx = Math.random() * 40 - 20;
        const vy = Math.random() * 20 - 10;
        const sprite = this.textures.exists('enemy_wisp')
          ? this.add.image(ex, ey, 'enemy_wisp').setScale(36 / 256).setDepth(36).setOrigin(0.5, 0.5)
          : undefined;
        this.enemies.push({
          kind: 'wisp',
          floor,
          x: ex,
          y: ey,
          spawnY: ey,
          vx,
          vy,
          w: 24,
          h: 24,
          dir: vx >= 0 ? 1 : -1,
          phase: 'attack',
          phaseTimer: 0,
          wavePhase: Math.random() * Math.PI * 2,
          alive: true,
          sprite,
        });
      } else {
        const dir: -1 | 1 = Math.random() < 0.5 ? 1 : -1;
        const serpentW = WORLD_W * 0.5;
        const serpentH = 25;
        const startX = dir === 1 ? -serpentW * 0.5 - 24 : WORLD_W + serpentW * 0.5 + 24;
        const sprite = this.textures.exists('enemy_serpent_head')
          ? this.add
              .image(startX, ey, 'enemy_serpent_head')
              .setScale(44 / 256)
              .setDepth(36)
              .setOrigin(0.45, 0.52)
              .setFlipX(dir < 0)
              .setVisible(false)
          : undefined;
        this.enemies.push({
          kind: 'serpent',
          floor,
          x: startX,
          y: ey,
          spawnY: ey,
          vx: 0,
          vy: 0,
          w: serpentW,
          h: serpentH,
          dir,
          phase: 'dormant',
          phaseTimer: 0,
          wavePhase: Math.random() * Math.PI * 2,
          alive: true,
          sprite,
        });
      }
    }
  }

  private spawnHut(floor: number, x: number, y: number): void {
    const sprite = this.add.image(x, y + 2, 'prop_hut');
    sprite.setOrigin(0.5, 0.96);
    sprite.setScale(72 / 256);
    sprite.setDepth(20);

    const label = this.add.text(x, y - 66, '工房', {
      fontFamily: 'VarelaStory, Hiragino Maru Gothic ProN, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fef3c7',
      stroke: '#3b2a1e',
      strokeThickness: 4,
    });
    label.setOrigin(0.5);
    label.setDepth(24);

    this.huts.push({ floor, x, y, sprite, label, visited: false });
  }

  private reserveSoulEvents(warpFloor?: number): void {
    const unlocked = this.saveMgr.data.unlockedCharacters;
    this.owlStardustCount = 0;

    // 1. Shadow-Stitch Black Cat: 50-95F (prefer near warpFloor if warping directly into range)
    if (!unlocked.includes('cyber_ninja')) {
      if (warpFloor !== undefined && warpFloor >= 50 && warpFloor <= 95) {
        this.reservedCatFloor = Math.min(95, warpFloor + 2);
      } else {
        this.reservedCatFloor = 55 + Math.floor(Math.random() * 36);
      }
    } else {
      this.reservedCatFloor = 0;
    }

    // 2. Star-Reading Owl Sage: 3 stardusts across 200-280F + Owl soul at 285-295F
    this.reservedOwlStardustFloors.clear();
    if (!unlocked.includes('mystic_scholar')) {
      this.reservedOwlStardustFloors.add(206 + Math.floor(Math.random() * 20));
      this.reservedOwlStardustFloors.add(236 + Math.floor(Math.random() * 20));
      this.reservedOwlStardustFloors.add(264 + Math.floor(Math.random() * 15));
      if (warpFloor !== undefined && warpFloor >= 280 && warpFloor <= 295) {
        this.reservedOwlSoulFloor = Math.min(295, Math.max(285, warpFloor + 2));
      } else {
        this.reservedOwlSoulFloor = 286 + Math.floor(Math.random() * 9);
      }
    } else {
      this.reservedOwlSoulFloor = 0;
    }

    // 4. Thorn-Crowned Stag Knight: 600-695F
    if (!unlocked.includes('elf_knight')) {
      if (warpFloor !== undefined && warpFloor >= 600 && warpFloor <= 695) {
        this.reservedStagFloor = Math.min(695, warpFloor + 2);
      } else {
        this.reservedStagFloor = 612 + Math.floor(Math.random() * 78);
      }
    } else {
      this.reservedStagFloor = 0;
    }
  }

  private spawnSoulNpc(
    kind: SoulNpcKind,
    charId: CharacterId,
    floor: number,
    x: number,
    y: number
  ): void {
    const def = CHARACTER_MAP[charId];
    const texKey = this.textures.exists(def.textureKey) ? def.textureKey : 'player_fallback';
    const sprite = this.add.image(x, y - 4, texKey);
    sprite.setOrigin(0.5, 0.94);
    const natH = Math.max(1, sprite.height);
    sprite.setScale(52 / natH);
    sprite.setDepth(27);
    sprite.setAlpha(0.76);

    const tintMap: Record<SoulNpcKind, number> = {
      cat_mist: 0x8bb4ff,
      owl_memory: 0xc2a6ff,
      tanuki_workshop: 0xf4c476,
      stag_briar: 0x76d6a8,
    };
    sprite.setTint(tintMap[kind]);

    const labelTextMap: Record<SoulNpcKind, string> = {
      cat_mist: '霧に囚われた魂（灯火で照らす）',
      owl_memory: `星詠みの魂（星屑 ${this.owlStardustCount}/3）`,
      tanuki_workshop: '彷徨う錬金術師の魂（触れて解放）',
      stag_briar: '茨に縛られた魂（傍に留まり解放）',
    };
    const label = this.add.text(x, y - 64, labelTextMap[kind], {
      fontFamily: 'VarelaStory, Hiragino Maru Gothic ProN, sans-serif',
      fontSize: '10.5px',
      fontStyle: 'bold',
      color: '#fef3c7',
      stroke: '#1a1228',
      strokeThickness: 4,
    });
    label.setOrigin(0.5);
    label.setDepth(28);

    const requiredSec = kind === 'cat_mist' ? 2.0 : kind === 'stag_briar' ? 2.5 : 0;
    this.soulNpcs.push({
      kind,
      charId,
      floor,
      x,
      y,
      sprite,
      label,
      progress: 0,
      requiredSec,
      liberated: false,
      hintCooldown: 0,
    });
  }

  private spawnSoulStardust(floor: number, x: number, y: number): void {
    this.soulStardusts.push({
      floor,
      x,
      y,
      baseY: y,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  private liberateCharacter(charId: CharacterId, x: number, y: number, floatMsg: string): void {
    const unlockedNow = this.saveMgr.unlockCharacter(charId);
    if (!unlockedNow) return;
    const def = CHARACTER_MAP[charId];
    this.audio.playSfx('victory');
    this.emitBurst(x, y, 0xfde68a, 18);
    this.triggerShake(0.28, 3.5);
    this.spawnFloatText(x, y - 28, floatMsg, '#fde68a', 14);
    this.ui.queueToast(def.unlockStory, 4800);
    this.ui.renderShop(this.saveMgr.data);
  }

  private updateSoulEvents(dt: number): void {
    const g = this.soulGfx;
    if (!g) return;
    g.clear();

    const t = this.runTime;
    const playerCenterY = this.py - PLAYER_BODY_H * 0.5;

    // 5. Moonshadow Star Spirit revelation: 800F+ with 7+ rebirths
    if (
      this.currentFloor >= 800 &&
      this.saveMgr.data.rebirthCount >= 7 &&
      !this.saveMgr.data.unlockedCharacters.includes('star_spirit')
    ) {
      this.liberateCharacter(
        'star_spirit',
        this.px,
        this.py - 46,
        '✦ 啓示：月影の星霊が解放された！ ✦'
      );
    }

    // Update & render Owl Sage's 3 glowing stardust collectibles (200-280F)
    const pullActive =
      this.hasArtifact('strong_magnet') ||
      this.selectedChar === 'mystic_scholar' ||
      this.isSuperMagnetActive();
    for (const sd of this.soulStardusts) {
      if (sd.collected) continue;
      sd.bobPhase += dt * 3.8;
      sd.y = sd.baseY + Math.sin(sd.bobPhase) * 4.5;

      const dx = this.px - sd.x;
      const dy = playerCenterY - sd.y;
      const dist = Math.hypot(dx, dy);

      if (pullActive && dist < 140 && dist > 1) {
        sd.x += (dx / dist) * 260 * dt;
        sd.baseY += (dy / dist) * 260 * dt;
        sd.y = sd.baseY;
      }

      if (dist < 42) {
        sd.collected = true;
        this.owlStardustCount = Math.min(3, this.owlStardustCount + 1);
        this.audio.playSfx('coin');
        this.emitBurst(sd.x, sd.y, 0xd8b4fe, 10);
        this.spawnFloatText(
          sd.x,
          sd.y - 16,
          `✦ 星屑の記憶 (${this.owlStardustCount}/3)`,
          '#d8b4fe',
          13
        );
        if (this.owlStardustCount >= 3) {
          this.ui.queueToast('✦ 星屑の記憶が3つ揃った！B285〜295層付近の梟の魂へ！', 3600);
        } else {
          this.ui.queueToast(`✦ 星屑の記憶を集めた (${this.owlStardustCount}/3)`, 2200);
        }
        continue;
      }

      // Draw glowing violet-gold 4-point star collectible
      const pulse = 0.78 + 0.22 * Math.sin(t * 4.5 + sd.bobPhase);
      g.fillStyle(0xb794f4, 0.22 * pulse);
      g.fillCircle(sd.x, sd.y, 18 * pulse);
      g.fillStyle(0xfef08a, 0.42 * pulse);
      g.fillCircle(sd.x, sd.y, 9 * pulse);

      const rOut = 10.5 * pulse;
      const rIn = 3.5;
      g.fillStyle(0xfffbeb, 0.96);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t * 0.9;
        const r = i % 2 === 0 ? rOut : rIn;
        const px = sd.x + Math.cos(a) * r;
        const py = sd.y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillPath();
    }

    // Update & render trapped Soul NPCs
    const lanternBonus =
      this.lanternBoostTimer > 0 ? 175 * Math.min(1, this.lanternBoostTimer / 1.0) : 0;
    const lanternRadius =
      Math.max(120, 300 + this.saveMgr.data.upgrades.light * 8 - this.currentFloor * 0.5) +
      lanternBonus;
    for (const npc of this.soulNpcs) {
      if (npc.liberated) continue;
      if (npc.hintCooldown > 0) npc.hintCooldown = Math.max(0, npc.hintCooldown - dt);

      const bob = Math.sin(t * 2.6 + npc.floor) * 3.5;
      npc.sprite.setY(npc.y - 4 + bob);
      npc.label.setY(npc.y - 64 + bob * 0.5);

      const cx = npc.x;
      const cy = npc.y - 28 + bob;
      const dist = Math.hypot(this.px - cx, playerCenterY - cy);

      // Base ethereal soul halo
      const haloColors: Record<SoulNpcKind, number> = {
        cat_mist: 0x6b8cc7,
        owl_memory: 0x9c7cd8,
        tanuki_workshop: 0xe6a84a,
        stag_briar: 0x4da07a,
      };
      const haloColor = haloColors[npc.kind];
      const pulse = 0.78 + 0.22 * Math.sin(t * 3.2 + npc.floor);
      g.fillStyle(haloColor, 0.18 * pulse);
      g.fillCircle(cx, cy, 34 * pulse);
      g.lineStyle(1.6, haloColor, 0.55 * pulse);
      g.strokeCircle(cx, cy, 26 + Math.sin(t * 2.4) * 2.5);

      if (npc.kind === 'cat_mist') {
        // Swirling translucent mist rings wrapping the Shadow-Stitch Black Cat
        const clearFrac = Math.min(1, npc.progress / npc.requiredSec);
        const mistAlpha = Math.max(0.08, (1 - clearFrac) * 0.55);
        for (let r = 0; r < 3; r++) {
          const rx = cx + Math.sin(t * (1.8 + r * 0.5) + r * 2.1) * 14;
          const ry = cy + Math.cos(t * (1.4 + r * 0.4) + r * 1.7) * 8;
          g.fillStyle(0xcbd5f5, mistAlpha);
          g.fillEllipse(rx, ry, 42 - clearFrac * 24, 18 - clearFrac * 8);
        }

        const illumRange = Math.max(115, lanternRadius * 0.72);
        if (dist <= illumRange) {
          npc.progress = Math.min(npc.requiredSec, npc.progress + dt);
          const pct = Math.round((npc.progress / npc.requiredSec) * 100);
          npc.label.setText(`霧を晴らしている… ${pct}%`);
          if (npc.progress >= npc.requiredSec) {
            npc.liberated = true;
            npc.sprite.destroy();
            npc.label.destroy();
            this.liberateCharacter('cyber_ninja', cx, cy, '✨ 魂解放：影縫いの黒猫！');
            continue;
          }
        } else {
          npc.progress = Math.max(0, npc.progress - dt * 0.4);
          npc.label.setText('霧に囚われた魂（灯火で照らす）');
        }
      } else if (npc.kind === 'owl_memory') {
        npc.label.setText(
          this.owlStardustCount >= 3
            ? '星詠みの魂（触れて記憶を戻す！）'
            : `星詠みの魂（星屑 ${this.owlStardustCount}/3）`
        );
        if (dist <= 58) {
          if (this.owlStardustCount >= 3) {
            npc.liberated = true;
            npc.sprite.destroy();
            npc.label.destroy();
            this.liberateCharacter('mystic_scholar', cx, cy, '✨ 記憶回復：星詠みの梟賢者！');
            continue;
          } else if (npc.hintCooldown <= 0) {
            npc.hintCooldown = 2.6;
            this.spawnFloatText(
              cx,
              cy - 26,
              `星屑の記憶が足りない (${this.owlStardustCount}/3)`,
              '#d8b4fe',
              12
            );
          }
        }
      } else if (npc.kind === 'tanuki_workshop') {
        // Golden alchemy sparkle ring
        for (let k = 0; k < 4; k++) {
          const a = t * 2.2 + (k * Math.PI) / 2;
          g.fillStyle(0xfde68a, 0.75);
          g.fillCircle(cx + Math.cos(a) * 24, cy + Math.sin(a) * 14, 2.4);
        }
        if (dist <= 62) {
          npc.liberated = true;
          npc.sprite.destroy();
          npc.label.destroy();
          this.liberateCharacter(
            'steampunk_adventurer',
            cx,
            cy,
            '✨ 魂解放：古遺物の狸錬金術師！'
          );
          continue;
        }
      } else if (npc.kind === 'stag_briar') {
        // Coiled dark-crimson living briar vines binding the Stag Knight
        const breakFrac = Math.min(1, npc.progress / npc.requiredSec);
        const shake = breakFrac > 0 ? Math.sin(t * 28) * 2.5 * breakFrac : 0;
        g.lineStyle(2.6, 0x6e1422, Math.max(0.2, 1 - breakFrac * 0.75));
        for (let v = -1; v <= 1; v++) {
          g.beginPath();
          g.moveTo(cx - 24 + shake, cy + v * 11 - 6);
          g.lineTo(cx + shake, cy + v * 11 + 4);
          g.lineTo(cx + 24 + shake, cy + v * 11 - 5);
          g.strokePath();
        }

        if (dist <= 96) {
          npc.progress = Math.min(npc.requiredSec, npc.progress + dt);
          const pct = Math.round((npc.progress / npc.requiredSec) * 100);
          npc.label.setText(`茨を断っている… ${pct}%`);
          if (npc.progress >= npc.requiredSec) {
            npc.liberated = true;
            npc.sprite.destroy();
            npc.label.destroy();
            this.liberateCharacter('elf_knight', cx, cy, '✨ 茨を断ち解放：茨冠の鹿騎士！');
            continue;
          }
        } else {
          npc.progress = Math.max(0, npc.progress - dt * 0.35);
          npc.label.setText('茨に縛られた魂（傍に留まり解放）');
        }
      }

      // Draw crisp radial progress arc for hold-near liberation events (Cat & Stag)
      if (npc.requiredSec > 0 && npc.progress > 0.02) {
        const frac = Math.min(1, npc.progress / npc.requiredSec);
        g.lineStyle(3.5, 0xfef08a, 0.95);
        g.beginPath();
        g.arc(cx, cy, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false);
        g.strokePath();
      }
    }
  }

  private pickLayerPlatformKind(floor: number): PlatformKind {
    // Floors 0-10 are always Normal platforms
    if (floor <= 10) return 'normal';

    // From floor 11 onward: special probability = min(0.6, 0.1 + floor / 1000)
    const specialProb = Math.min(0.6, 0.1 + floor / 1000);
    if (Math.random() >= specialProb) return 'normal';

    // Special breakdown:
    // RedSpike 12%, WhiteSpike 12%, Crumble 16%, Poison 15%, Spring 20%, Moving 14%, Lantern 11%
    const r = Math.random();
    if (r < 0.12) return 'red_spike';
    if (r < 0.24) return 'white_spike';
    if (r < 0.40) return 'crumble';
    if (r < 0.55) return 'poison';
    if (r < 0.75) return 'spring';
    if (r < 0.89) return 'moving';
    return 'lantern';
  }

  private applyPlatformSpriteStyle(
    sprite: Phaser.GameObjects.Image,
    kind: PlatformKind,
    golden: boolean
  ): void {
    const texKey = `plat_${kind}`;
    if (sprite.texture.key !== texKey) {
      sprite.setTexture(texKey);
    }
    const scaleX = (LANE_W * 0.96) / 500;
    let scaleY = scaleX;

    if (kind === 'white_spike') {
      scaleY = scaleX;
      sprite.setOrigin(0.5, 0.66);
    } else if (kind === 'red_spike') {
      scaleY = scaleX;
      sprite.setOrigin(0.5, 0.66);
    } else if (kind === 'spring') {
      scaleY = scaleX * 0.82;
      sprite.setOrigin(0.5, 0.22);
    } else if (kind === 'crumble') {
      scaleY = scaleX * 0.88;
      sprite.setOrigin(0.5, 0.37);
    } else if (kind === 'poison') {
      scaleY = scaleX * 0.85;
      sprite.setOrigin(0.5, 0.45);
    } else if (kind === 'moving') {
      scaleY = scaleX;
      sprite.setOrigin(0.5, 0.24);
    } else if (kind === 'lantern') {
      scaleY = scaleX;
      sprite.setOrigin(0.5, 0.54);
    } else {
      scaleY = scaleX;
      sprite.setOrigin(0.5, 0.32);
    }
    sprite.setScale(scaleX, scaleY);

    if (golden) {
      sprite.setTint(0xfde68a);
    } else {
      sprite.clearTint();
    }
  }

  private spawnPlatform(floor: number, lane: number, kind: PlatformKind, golden = false): void {
    const x = this.laneCenterX(lane);
    const y = this.floorY(floor);
    const sprite = this.add.image(x, y, `plat_${kind}`);
    this.applyPlatformSpriteStyle(sprite, kind, golden);
    sprite.setDepth(15);

    this.platforms.push({
      floor,
      lane,
      kind,
      x,
      y,
      w: LANE_W,
      h: PLAT_THICKNESS,
      sprite,
      crumbling: false,
      crumbleTimer: 0.5,
      destroyed: false,
      baseX: x,
      bounceAnim: 0,
      golden,
      moveState: kind === 'moving' ? 'idle' : undefined,
      moveDir: 1,
      moveTargetX: x,
      moveSpeed: BASE_MOVE_SPEED,
      lanternLit: false,
    });
  }

  private spawnItem(
    kind: ItemKind,
    floor: number,
    x: number,
    y: number,
    value: number,
    shardTier?: number
  ): void {
    let sprite: Phaser.GameObjects.Image;
    let pulseSprite: Phaser.GameObjects.Image | undefined;
    let resolvedTier = shardTier;

    if (kind === 'shard') {
      const tier =
        typeof shardTier === 'number'
          ? Math.max(0, Math.min(RESONANCE_TIER_COUNT - 1, shardTier))
          : Math.max(0, Math.min(RESONANCE_TIER_COUNT - 1, Math.floor(Math.max(0, floor) / 100)));
      resolvedTier = tier;
      const tierDef = RESONANCE_TIERS[tier];
      const texKey = `shard_tier_${tier}`;
      sprite = this.add.image(x, y, this.textures.exists(texKey) ? texKey : 'item_shard');
      sprite.setScale(this.textures.exists(texKey) ? 30 / 64 : 28 / 256);
      sprite.setDepth(23);

      if (tierDef.isPulsing && this.textures.exists('shard_pulse_glow')) {
        pulseSprite = this.add.image(x, y, 'shard_pulse_glow');
        pulseSprite.setScale(30 / 64);
        pulseSprite.setDepth(22);
      }
    } else {
      const tex = `item_${kind}`;
      sprite = this.add.image(x, y, tex);
      const targetSize = kind === 'chest' ? 32 : kind === 'heart' ? 24 : 25;
      sprite.setScale(targetSize / 256);
      sprite.setDepth(22);

      if (kind === 'coin' && this.textures.exists('amber_glow')) {
        pulseSprite = this.add.image(x, y, 'amber_glow');
        pulseSprite.setScale(0.86);
        pulseSprite.setAlpha(0.72);
        pulseSprite.setDepth(21);
      }
    }

    this.items.push({
      kind,
      floor,
      x,
      y,
      baseY: y,
      value,
      bobPhase: Math.random() * Math.PI * 2,
      sprite,
      pulseSprite,
      collected: false,
      shardTier: resolvedTier,
    });
  }

  update(_time: number, delta: number): void {
    if (delta > 0.5) {
      const instFps = 1000 / delta;
      this.fpsEstimate = this.fpsEstimate * 0.88 + instFps * 0.12;
    }
    const dt = Math.min(delta / 1000, 0.05);
    this.stepSimulation(dt);
  }

  public sim(seconds: number): void {
    const fixedDt = 1 / 60;
    let remaining = Math.max(0, seconds);
    while (remaining > 0.0001) {
      const step = Math.min(fixedDt, remaining);
      this.stepSimulation(step);
      remaining -= step;
    }
  }

  private stepSimulation(dt: number): void {
    if (!this.ready) return;
    if (
      this.screen === 'title' ||
      this.screen === 'audio_setup' ||
      this.screen === 'opening' ||
      this.screen === 'base'
    ) {
      const nextTexY = (this.bgTileA.tilePositionY + (24 / BG_TILE_SCALE) * dt) % BG_TEX_H;
      this.bgTileA.tilePositionY = nextTexY;
      this.bgTileB.tilePositionY = nextTexY;
      const nextWallTexY =
        (this.wallLeftA.tilePositionY + ((24 / BG_PARALLAX_WORLD) / WALL_TILE_SCALE) * dt) %
        BG_TEX_H;
      this.wallLeftA.tilePositionY = nextWallTexY;
      this.wallLeftB.tilePositionY = nextWallTexY;
      this.wallRightA.tilePositionY = nextWallTexY;
      this.wallRightB.tilePositionY = nextWallTexY;
      const demoBiomeFloor =
        this.screen === 'title' || this.screen === 'audio_setup'
          ? this.getTitleBiomeFloor()
          : 0;
      this.updateBiomeVisuals(demoBiomeFloor, dt, 0);
      this.playerSprite.y = 220 + Math.sin(this.time.now * 0.003) * 4;
      return;
    }

    if (this.screen !== 'playing' || this.ui?.isTestPanelOpen()) {
      return;
    }

    if (this.interactiveTutorialActive) {
      this.stepInteractiveTutorial(dt);
      return;
    }

    this.runTime += dt;
    if (this.initialGuideActive) {
      if (this.initialGuideStep === 0 && this.runTime >= 1.5) {
        this.initialGuideStep = 1;
        this.ui.queueToast('輝く記憶の琥珀を集めよ…', 2200);
      } else if (this.initialGuideStep === 1 && this.runTime >= 4.0) {
        this.initialGuideStep = 2;
        this.ui.queueToast('そして共鳴石の欠片を10個集めるのだ…', 2600);
      } else if (this.initialGuideStep === 2 && this.runTime >= 7.0) {
        this.initialGuideStep = 3;
        this.initialGuideActive = false;
        this.saveMgr.data.hasSeenInitialGuide = true;
        void this.saveMgr.save();
        this.ui.queueToast('一定の法則で階層に潜む『職人』を目指せ', 3200);
      }
    }

    if (this.beginnerTipActive) {
      if (this.currentFloor >= 15) {
        this.beginnerTipActive = false;
        this.beginnerTipStep = 3;
        this.beginnerTipTimer = 0;
        this.ui.hideBeginnerTip();
        this.saveMgr.data.hasSeenBeginnerTips = true;
        void this.saveMgr.save();
      } else if (this.beginnerTipStep === 0 && this.runTime >= 0.4) {
        this.beginnerTipStep = 1;
        this.beginnerTipTimer = 3.5;
        this.ui.showBeginnerTip('TIP 1/3', '左右タップ（または A/D・←/→キー）で移動');
      } else if (this.beginnerTipStep === 1 && (this.runTime >= 4.2 || this.currentFloor >= 2)) {
        this.beginnerTipStep = 2;
        this.beginnerTipTimer = 3.6;
        this.ui.showBeginnerTip('TIP 2/3', '1層ずつ降りると灯火の共鳴でHP回復！');
      } else if (this.beginnerTipStep === 2 && (this.runTime >= 8.2 || this.currentFloor >= 5)) {
        this.beginnerTipStep = 3;
        this.beginnerTipTimer = 3.8;
        this.ui.showBeginnerTip('TIP 3/3', '3層以上一気に落ちると落下ダメージに注意');
      } else if (this.beginnerTipTimer > 0) {
        this.beginnerTipTimer -= dt;
        if (this.beginnerTipTimer <= 0) {
          this.ui.hideBeginnerTip();
          if (this.beginnerTipStep >= 3) {
            this.beginnerTipActive = false;
            this.saveMgr.data.hasSeenBeginnerTips = true;
            void this.saveMgr.save();
          }
        }
      }
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hurtAnimTimer > 0) this.hurtAnimTimer = Math.max(0, this.hurtAnimTimer - dt);
    if (this.lanternBoostTimer > 0) this.lanternBoostTimer = Math.max(0, this.lanternBoostTimer - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillActiveTimer > 0) {
      this.skillActiveTimer = Math.max(0, this.skillActiveTimer - dt);
      if (this.skillActiveTimer <= 0) {
        this.ui.setSkillOverlay('none');
      }
    }
    if (this.combo > 0 && this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    const timeStopped = this.isTimeStopActive();
    if (!timeStopped) {
      this.poisonAnimTime += dt;
    }

    // Check gamepad skill trigger
    this.pollGamepadSkill();

    // 1. Read horizontal input
    const moveDir = this.readHorizontalInput();
    this.ui.setTouchInput(moveDir);

    const rollerMult = this.hasArtifact('roller_shoes') ? 1.5 : 1.0;
    let speedMult = rollerMult;
    if (this.selectedChar === 'cyber_ninja') speedMult *= 1.3;
    const safeMoveOverride = Number.isFinite(this.debugOverrides.moveSpeedMult)
      ? Phaser.Math.Clamp(this.debugOverrides.moveSpeedMult, 0.2, 3.0)
      : 1.0;
    speedMult *= safeMoveOverride;
    if (!Number.isFinite(this.vx)) this.vx = 0;
    const targetVx = moveDir * BASE_MOVE_SPEED * speedMult;
    const accel = (this.grounded ? 18 : 13) * rollerMult;
    this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
    if (Math.abs(this.vx) < 2 && moveDir === 0) this.vx = 0;

    if (moveDir !== 0) {
      this.facing = moveDir;
      this.playerSprite.setFlipX(this.facing < 0);
    }

    // 2. Apply gravity (Wing Shoes & Star Spirit reduce fall speed by 50%)
    const slowFall = this.hasArtifact('wing_shoes') || this.selectedChar === 'star_spirit';
    const doubleSlow = this.hasArtifact('wing_shoes') && this.selectedChar === 'star_spirit';
    const safeFallOverride = Number.isFinite(this.debugOverrides.fallSpeedMult)
      ? Phaser.Math.Clamp(this.debugOverrides.fallSpeedMult, 0.2, 3.0)
      : 1.0;
    const fallMult = (doubleSlow ? 0.35 : slowFall ? 0.5 : 1.0) * safeFallOverride;
    const gravMult = (doubleSlow ? 0.42 : slowFall ? 0.56 : 1.0) * safeFallOverride;
    const gravity = BASE_GRAVITY * gravMult;
    const maxFall = BASE_MAX_FALL * fallMult;

    if (!Number.isFinite(this.vy)) this.vy = 0;
    if (this.grounded && (!this.standingPlat || this.standingPlat.destroyed)) {
      this.grounded = false;
      this.standingPlat = null;
    }

    const prevY = this.py;
    if (!this.grounded) {
      this.vy = Math.min(maxFall, this.vy + gravity * dt);
    }

    this.px += this.vx * dt;
    const halfW = PLAYER_BODY_W / 2;
    if (this.px < PLAY_LEFT + halfW) {
      this.px = PLAY_LEFT + halfW;
      this.vx = 0;
    } else if (this.px > PLAY_RIGHT - halfW) {
      this.px = PLAY_RIGHT - halfW;
      this.vx = 0;
    }

    this.py += this.vy * dt;

    // 2b. Advance active Moving platforms and carry player while standing on them
    this.updateMovingPlatforms(dt, timeStopped, halfW);

    // 3. Platform collisions & standing checks
    if (this.grounded && this.standingPlat) {
      const p = this.standingPlat;
      const overX = Math.abs(this.px - p.x) <= p.w / 2 + halfW * 0.65;
      if (p.destroyed || !overX) {
        this.grounded = false;
        this.standingPlat = null;
      } else {
        this.py = p.y;
        this.vy = 0;
        // Poison swamp: damages only when horizontal move input is pressed (base 3, 1.0s invuln, disabled during Time Stop)
        if (p.kind === 'poison' && !timeStopped && moveDir !== 0 && this.invulnTimer <= 0) {
          this.applyNormalDamage(3, 'poison', 'poison', '毒沼の猛毒に侵された');
          this.emitBurst(this.px, this.py - 4, 0xaa00aa, 6);
        }
      }
    }

    // One-way swept landing check: only when moving downward and prev frame feet were at/above platform top
    if (!this.grounded && this.vy > 0) {
      let landed: PlatformEntity | null = null;
      for (const p of this.platforms) {
        if (p.destroyed) continue;
        if (Math.abs(this.px - p.x) > p.w / 2 + halfW * 0.65) continue;
        if (prevY <= p.y + 0.5 && this.py >= p.y) {
          if (!landed || p.y < landed.y) {
            landed = p;
          }
        }
      }
      if (landed) {
        this.handleLanding(landed, gravity);
      }
    }
    if (this.screen !== 'playing') return;

    if (this.springAscentActive && (this.grounded || this.vy >= 0)) {
      this.springAscentActive = false;
    }

    // 4. Update platforms (crumble timers frozen during Time Stop)
    for (const p of this.platforms) {
      if (p.destroyed) continue;
      if (p.crumbling && !timeStopped) {
        p.crumbleTimer -= dt;
        p.sprite.x = p.baseX + Math.sin(this.runTime * 68) * 2.5;
        p.sprite.alpha = Math.max(0.25, p.crumbleTimer / 0.5);
        if (p.crumbleTimer <= 0) {
          p.destroyed = true;
          p.sprite.setVisible(false);
          this.audio.playSfx('crumble', { volume: 0.7 });
          this.emitBurst(p.x, p.y + 4, 0xd97706, 10);
          if (this.standingPlat === p) {
            this.grounded = false;
            this.standingPlat = null;
          }
        }
      }
      if (p.bounceAnim > 0) {
        p.bounceAnim = Math.max(0, p.bounceAnim - dt * 5);
        const s = (LANE_W * 0.96) / 500;
        const baseSy = s * 0.82;
        if (p.bounceAnim > 0) {
          const stretch = 1 + Math.sin(p.bounceAnim * Math.PI) * 0.35;
          p.sprite.setScale(s * (2 - stretch * 0.95), baseSy * stretch);
        } else {
          p.sprite.setScale(s, baseSy);
        }
      }
    }

    // 5. Update items & magnet attraction
    this.updateItems(dt);

    // 5b. Check Craftsman's Hut interaction
    this.updateHuts();
    if (this.screen !== 'playing') return;

    // 5b2. Update & render in-run Soul Liberation NPCs, Owl stardusts, and Star Spirit revelation
    this.updateSoulEvents(dt);

    // 5c. Update deep-floor enemies (Deep Jellyfish & Deep Worm; frozen during Time Stop)
    this.updateEnemies(dt, timeStopped);
    if (this.screen !== 'playing') return;

    // 5d. Update Cyber Ninja spinning log effects
    this.updateLogEffects(dt);

    // 6. Rubber-band Living Briar Ceiling (frozen during Time Stop or Floor >= 990)
    this.updateCeilingSpikes(dt);
    if (this.screen !== 'playing') return;

    // 7. Generate upcoming floors & prune far-above entities
    const estFloor = Math.max(0, Math.floor((this.py - 185) / PLAT_GAP));
    if (estFloor > this.currentFloor) {
      this.currentFloor = Math.min(TARGET_FLOOR, estFloor);
      this.checkAndAnnounceArea(this.currentFloor);
      if (this.currentFloor > this.saveMgr.data.bestFloor) {
        this.saveMgr.data.bestFloor = this.currentFloor;
      }
      if (this.saveMgr.recordCharacterFloor(this.selectedChar, this.currentFloor)) {
        const charName = CHARACTER_MAP[this.selectedChar]?.name ?? '';
        this.ui.queueToast(`✦ 記憶の断片が解放されました！（${charName}）`, 3600);
        void this.saveMgr.save();
      }
    }
    this.ensureFloorsGenerated(this.currentFloor + 16);
    this.pruneOldEntities();

    // 8. Camera tracking, smooth 100-floor dark fantasy biome transition & parallax
    const targetCamY = this.py - this.viewWorldH * 0.36;
    this.camScrollY += (targetCamY - this.camScrollY) * Math.min(1, 9 * dt);
    const camDeltaY = this.camScrollY - this.lastCamScrollY;
    this.lastCamScrollY = this.camScrollY;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      shakeX = (Math.random() - 0.5) * 2 * this.shakeAmp;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeAmp;
    }
    this.cameras.main.setScroll(shakeX, this.camScrollY + shakeY);
    this.syncBackgroundScroll(this.camScrollY);
    this.updateBiomeVisuals(this.getContinuousFloor(), dt, camDeltaY);

    // 9. Update player sprite & animations, render artifact FX, world VFX, enemies & living briar ceiling
    this.playerSprite.setPosition(this.px, this.py);
    this.updatePlayerVisualState(dt);
    this.updateWorldEffects(dt);
    this.renderPlayerArtifactEffects();
    this.renderWorldEffects();
    this.renderEnemies();
    this.renderCeilingBriar();

    // 10. Floating texts & darkness mask
    this.updateFloatingTexts(dt);
    this.updateDarknessMask();
    this.syncHud();
  }

  private stepInteractiveTutorial(dt: number): void {
    const HOLD_REQUIRED_SEC = 0.35;
    const rawDir = this.readHorizontalInput();

    // Keep Living Briar parked safely above the top edge of the screen during tutorial
    this.ceilingY = this.camScrollY - 96;
    this.ceilingContainer.setY(this.ceilingY);
    this.ceilingUrgency = 0;
    this.ui.setDangerAlpha(0);
    this.warningSfxTimer = 0;

    // Keep player safely standing on floor 0 without falling or triggering hazards
    const baseY = this.floorY(0);
    this.py = baseY;
    this.vy = 0;
    this.grounded = true;

    const minStep1X = WORLD_W / 2 - 26;
    const maxStep2X = WORLD_W / 2 + 26;

    if (this.interactiveTutorialStep === 1) {
      if (rawDir < 0) {
        this.facing = -1;
        this.playerSprite.setFlipX(true);
        this.vx = -115;
        this.px = Math.max(minStep1X, this.px - 95 * dt);
        this.interactiveTutorialHold += dt;
        this.ui.setTouchInput(-1);
        const prog = Math.min(1, this.interactiveTutorialHold / HOLD_REQUIRED_SEC);
        this.ui.setInteractiveTutorialProgress(prog);

        if (this.interactiveTutorialHold >= HOLD_REQUIRED_SEC) {
          this.audio.playSfx('coin', { volume: 0.72, rate: 1.16 });
          this.emitBurst(this.px, this.py - 20, 0xfde68a, 10);
          this.interactiveTutorialStep = 2;
          this.interactiveTutorialHold = 0;
          this.vx = 0;
          this.ui.setTouchInput(0);
          this.ui.setInteractiveTutorialStep(2, 0);
        }
      } else {
        this.vx = 0;
        this.ui.setTouchInput(0);
      }
    } else if (this.interactiveTutorialStep === 2) {
      if (rawDir > 0) {
        this.facing = 1;
        this.playerSprite.setFlipX(false);
        this.vx = 115;
        this.px = Math.min(maxStep2X, this.px + 115 * dt);
        this.interactiveTutorialHold += dt;
        this.ui.setTouchInput(1);
        const prog = Math.min(1, this.interactiveTutorialHold / HOLD_REQUIRED_SEC);
        this.ui.setInteractiveTutorialProgress(prog);

        if (this.interactiveTutorialHold >= HOLD_REQUIRED_SEC) {
          this.audio.playSfx('coin', { volume: 0.78, rate: 1.3 });
          this.emitBurst(this.px, this.py - 20, 0xfde68a, 12);
          this.interactiveTutorialStep = 3;
          this.interactiveTutorialHold = 0;
          this.interactiveTutorialStep3Delay = 0.45;
          this.vx = 0;
          this.ui.setTouchInput(0);
          this.ui.setInteractiveTutorialStep(3, 1);
        }
      } else {
        this.vx = 0;
        this.ui.setTouchInput(0);
      }
    } else {
      // Step 3: Core rules explanation — gently recenter player on floor-0 ledge & wait for tap/key
      this.vx = 0;
      this.ui.setTouchInput(0);
      const centerTarget = WORLD_W / 2;
      this.px += (centerTarget - this.px) * Math.min(1, 8 * dt);
      if (this.interactiveTutorialStep3Delay > 0) {
        this.interactiveTutorialStep3Delay = Math.max(0, this.interactiveTutorialStep3Delay - dt);
      }
    }

    this.cameras.main.setScroll(0, this.camScrollY);
    this.syncBackgroundScroll(this.camScrollY);
    this.updateBiomeVisuals(0, dt, 0);
    this.playerSprite.setPosition(this.px, this.py);
    this.updatePlayerVisualState(dt);
    this.renderPlayerArtifactEffects();
    this.renderCeilingBriar();
    this.updateFloatingTexts(dt);
    this.updateDarknessMask();
    this.syncHud();
  }

  private pollGamepadSkill(): void {
    const pads = navigator.getGamepads?.();
    let down = false;
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) {
          down = true;
          break;
        }
      }
    }
    if (down && !this.prevPadSkillDown) {
      this.activateSkill();
    }
    this.prevPadSkillDown = down;
  }

  private updateHuts(): void {
    const playerCenterY = this.py - PLAYER_BODY_H * 0.5;
    for (const h of this.huts) {
      if (h.visited) continue;
      const dx = Math.abs(this.px - h.x);
      const dy = Math.abs(playerCenterY - (h.y - 26));
      if (dx <= 44 && dy <= 42) {
        h.visited = true;
        this.openHutModal(h.floor);
        return;
      }
    }
  }

  private getMovingPlatformBounds(plat: PlatformEntity): { minX: number; maxX: number } {
    let minX = PLAY_LEFT + plat.w * 0.5;
    let maxX = PLAY_RIGHT - plat.w * 0.5;
    const gap = 4;
    for (const other of this.platforms) {
      if (other === plat || other.destroyed || other.floor !== plat.floor) continue;
      const minCenterDist = (other.w + plat.w) * 0.5 + gap;
      if (other.x < plat.x) {
        minX = Math.max(minX, other.x + minCenterDist);
      } else if (other.x > plat.x) {
        maxX = Math.min(maxX, other.x - minCenterDist);
      }
    }
    if (minX > maxX) {
      return { minX: plat.x, maxX: plat.x };
    }
    return { minX, maxX };
  }

  private activateMovingPlatform(plat: PlatformEntity): void {
    const { minX, maxX } = this.getMovingPlatformBounds(plat);
    const availLeft = Math.max(0, plat.x - minX);
    const availRight = Math.max(0, maxX - plat.x);
    const minRoom = 8;

    let dir: -1 | 1;
    if (availLeft >= minRoom && availRight >= minRoom) {
      dir = Math.random() < 0.5 ? -1 : 1;
    } else if (availLeft >= minRoom) {
      dir = -1;
    } else if (availRight >= minRoom) {
      dir = 1;
    } else {
      plat.moveState = 'done';
      return;
    }

    const maxAvail = dir < 0 ? availLeft : availRight;
    const minDist = Math.min(maxAvail, 48);
    const dist = minDist + Math.random() * Math.max(0, maxAvail - minDist);

    plat.moveDir = dir;
    plat.moveTargetX = Phaser.Math.Clamp(plat.x + dir * dist, minX, maxX);
    plat.moveSpeed = BASE_MOVE_SPEED;
    plat.moveState = 'moving';

    this.audio.playSfx('ui', { volume: 0.42, rate: 1.28 });
    this.spawnMovingPlatformSparks(plat.x, plat.y + 8, dir, 7);
  }

  private updateMovingPlatforms(dt: number, timeStopped: boolean, halfW: number): void {
    if (timeStopped) return;
    for (const p of this.platforms) {
      if (p.destroyed || p.kind !== 'moving' || p.moveState !== 'moving') continue;
      const { minX, maxX } = this.getMovingPlatformBounds(p);
      const targetX = Phaser.Math.Clamp(p.moveTargetX ?? p.x, minX, maxX);
      const diff = targetX - p.x;
      const step = (p.moveSpeed ?? BASE_MOVE_SPEED) * dt;
      const oldX = p.x;

      if (Math.abs(diff) <= step) {
        p.x = targetX;
        p.moveState = 'done';
      } else {
        p.x += Math.sign(diff) * step;
      }

      p.baseX = p.x;
      p.sprite.x = p.x;

      const dxPlat = p.x - oldX;
      if (this.grounded && this.standingPlat === p && dxPlat !== 0) {
        this.px = Phaser.Math.Clamp(this.px + dxPlat, PLAY_LEFT + halfW, PLAY_RIGHT - halfW);
      }

      if (Math.abs(dxPlat) > 0.1 && Math.random() < dt * 22) {
        this.spawnMovingPlatformSparks(
          p.x - (p.moveDir ?? 1) * (p.w * 0.35),
          p.y + 8,
          p.moveDir ?? 1,
          1
        );
      }
    }
  }

  private handleLanding(plat: PlatformEntity, gravity: number): void {
    const impactVy = this.vy;
    this.py = plat.y;
    this.vy = 0;
    this.springAscentActive = false;
    for (const node of this.fallTrail) {
      node.life = Math.min(node.life, 0.14);
    }

    if (plat.floor > this.currentFloor) {
      this.currentFloor = plat.floor;
      this.checkAndAnnounceArea(this.currentFloor);
    }

    if (plat.floor >= TARGET_FLOOR) {
      this.grounded = true;
      this.standingPlat = plat;
      this.spawnLandingFx(this.px, plat.y, impactVy, 1, plat.kind);
      const finalHut = this.huts.find((h) => h.floor >= TARGET_FLOOR && !h.visited);
      if (finalHut) {
        finalHut.visited = true;
        this.openHutModal(finalHut.floor);
      } else {
        this.triggerVictory();
      }
      return;
    }

    const timeStopped = this.isTimeStopActive();

    // Iron Shoes or Time Stop disables Spring bounce and converts it into a Normal platform on step
    if (plat.kind === 'spring' && (this.hasArtifact('iron_shoes') || timeStopped)) {
      plat.kind = 'normal';
      this.applyPlatformSpriteStyle(plat.sprite, 'normal', plat.golden);
    }

    // Spike Shoes disables White/Red Spike damage and converts it into a Normal platform on step
    if (
      (plat.kind === 'white_spike' || plat.kind === 'red_spike') &&
      this.hasArtifact('spike_shoes')
    ) {
      plat.kind = 'normal';
      this.applyPlatformSpriteStyle(plat.sprite, 'normal', plat.golden);
    }

    // Active Spring platform: nullifies fall damage, launches up 1.2 floors (144px), no grounding/heal/combo
    if (plat.kind === 'spring') {
      this.grounded = false;
      this.standingPlat = null;
      this.lastStandFloor = plat.floor;
      this.vy = -Math.sqrt(2 * gravity * 1.2 * PLAT_GAP);
      plat.bounceAnim = 1.0;
      this.springAscentActive = true;
      this.springRingTimer = 0.08;
      this.springSparkTimer = 0;
      this.audio.playSfx('spring', { volume: 0.8 });
      this.emitBurst(plat.x, plat.y - 4, 0x34d399, 8);
      this.spawnSpringLaunchFx(this.px, plat.y);
      this.spawnFloatText(this.px, this.py - 36, 'バネ!', '#4ade80', 13);
      return;
    }

    // Grounded landing on Normal, Crumble, Moving, Lantern, WhiteSpike, RedSpike, or Poison
    this.grounded = true;
    this.standingPlat = plat;

    const lyrDiff = plat.floor - this.lastStandFloor;
    this.lastStandFloor = plat.floor;

    const isSafePlat =
      plat.kind === 'normal' ||
      plat.kind === 'crumble' ||
      plat.kind === 'moving' ||
      plat.kind === 'lantern';
    const isWhiteSpike = plat.kind === 'white_spike' && !timeStopped;
    const isRedSpike = plat.kind === 'red_spike' && !timeStopped;
    const spikeBaseDmg = isRedSpike ? 4 : isWhiteSpike ? 2 : 0;

    // Landing dust & velocity-scaled shockwave FX
    this.spawnLandingFx(this.px, plat.y, impactVy, lyrDiff, plat.kind);

    // Calculate fall damage for 3+ floors drop
    let fallBaseDmg = 0;
    if (lyrDiff >= 3) {
      this.combo = 0;
      this.comboTimer = 0;
      if (this.selectedChar === 'star_spirit') {
        // Star Spirit is completely immune to fall damage
        fallBaseDmg = 0;
        if (spikeBaseDmg === 0) {
          this.audio.playSfx('land', { volume: 0.55 });
          this.spawnFloatText(this.px, this.py - 44, '落下ダメ無効', '#c7d2fe', 12);
        }
      } else {
        let base = lyrDiff - 2;
        if (this.hasArtifact('wing_shoes')) {
          base = Math.floor(base / 2);
        }
        fallBaseDmg = base;
      }
    }

    // Apply landing damage / recovery / combo rules
    let playedHealSfx = false;
    if (spikeBaseDmg > 0) {
      const causeVerb = isRedSpike ? '赤トゲ足場に貫かれた' : '白トゲ足場に貫かれた';
      this.applyCombinedLandingDamage(spikeBaseDmg, fallBaseDmg, 'spike', causeVerb);
    } else if (lyrDiff >= 3 && fallBaseDmg > 0) {
      this.applyNormalDamage(fallBaseDmg, 'fall_dmg', 'fall', '高所からの落下で力尽きた');
    } else if (lyrDiff === 1 && isSafePlat) {
      this.combo += 1;
      this.comboTimer = 2.0;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const healAmt = this.combo >= 10 ? 2 : 1;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + healAmt);
      const healed = this.hp - before;
      this.audio.playSfx('heal', {
        volume: 0.5,
        rate: Math.min(1.45, 0.96 + this.combo * 0.03),
      });
      playedHealSfx = true;
      if (healed > 0) {
        this.spawnFloatText(this.px, this.py - 46, `+${healed} HP`, '#34d399', 13);
      } else if (this.combo >= 3) {
        this.spawnFloatText(this.px, this.py - 46, `共鳴 ${this.combo}`, '#6ee7b7', 12);
      }
    } else if (lyrDiff === 2 && isSafePlat) {
      this.combo += 1;
      this.comboTimer = 2.0;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.audio.playSfx('land', { volume: 0.65 });
      if (this.combo >= 3) {
        this.spawnFloatText(this.px, this.py - 46, `共鳴 ${this.combo}`, '#6ee7b7', 12);
      }
    } else if (lyrDiff === 0) {
      if (this.combo > 0) {
        this.comboTimer = 2.0;
      }
      this.audio.playSfx('land', { volume: 0.55 });
    } else {
      // Dangerous platform (poison / stopped spike) or bounce-up landing: no heal or combo gain
      this.audio.playSfx('land', { volume: 0.55 });
    }

    if (this.screen !== 'playing') return;

    // Trigger Crumble platform 0.5s countdown on first step
    if (plat.kind === 'crumble' && !plat.crumbling) {
      plat.crumbling = true;
      plat.crumbleTimer = 0.5;
    }

    // Trigger Moving platform immediately on first landing (slides once in random valid direction)
    if (plat.kind === 'moving' && plat.moveState === 'idle' && !timeStopped) {
      this.activateMovingPlatform(plat);
    }

    // Trigger Lantern platform: expand light radius brightly for 5 seconds
    if (plat.kind === 'lantern') {
      const firstLit = !plat.lanternLit;
      plat.lanternLit = true;
      this.lanternBoostTimer = Math.max(this.lanternBoostTimer, 5.0);
      if (firstLit) {
        if (!playedHealSfx) {
          this.audio.playSfx('heal', { volume: 0.45, rate: 1.22 });
        }
        this.spawnLanternIgniteFx(plat.x, plat.y);
        this.spawnFloatText(this.px, this.py - 58, '🕯 灯火の加護・視界拡大', '#fde68a', 12);
      }
    }
  }

  private spawnNinjaLogEffect(x: number, y: number): void {
    if (!this.textures.exists('fx_ninja_log')) return;
    const sprite = this.add.image(x, y, 'fx_ninja_log');
    sprite.setDepth(45);
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.logEffects.push({
      sprite,
      vx: dir * (110 + Math.random() * 55),
      vy: -240 - Math.random() * 60,
      vRot: dir * 14,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private updateLogEffects(dt: number): void {
    for (let i = this.logEffects.length - 1; i >= 0; i--) {
      const lg = this.logEffects[i];
      lg.life -= dt;
      lg.vy += 680 * dt;
      lg.sprite.x += lg.vx * dt;
      lg.sprite.y += lg.vy * dt;
      lg.sprite.rotation += lg.vRot * dt;
      lg.sprite.alpha = Math.max(0, Math.min(1, lg.life / (lg.maxLife * 0.45)));
      if (lg.life <= 0) {
        lg.sprite.destroy();
        this.logEffects.splice(i, 1);
      }
    }
  }

  private triggerSubstitutionEscape(fromCeiling = false): void {
    const oldX = this.px;
    const oldY = this.py - 20;
    this.skillCooldown = CHARACTER_MAP.cyber_ninja.skillCooldown;
    this.invulnTimer = 1.0;

    // Leave a spinning flying wooden log at the old position
    this.spawnNinjaLogEffect(oldX, oldY);
    this.emitBurst(oldX, oldY, 0x38bdf8, 12);
    this.emitBurst(oldX, oldY, 0xe2e8f0, 8);

    // Ensure enough floors are generated below for evacuation
    const minDropPx = fromCeiling ? 360 : 12;
    const targetMinY = this.py + minDropPx;
    const neededFloor = Math.min(TARGET_FLOOR, Math.ceil((targetMinY - 185) / PLAT_GAP) + 8);
    this.ensureFloorsGenerated(neededFloor);

    // Find nearest NORMAL platform below the threshold
    let bestPlat: PlatformEntity | null = null;
    let bestDist = Infinity;
    for (const p of this.platforms) {
      if (p.destroyed || p.kind !== 'normal') continue;
      if (p.y < targetMinY) continue;
      if (p.y < this.ceilingY + (fromCeiling ? 360 : 80)) continue;
      const d = Math.hypot(p.x - this.px, p.y - targetMinY);
      if (d < bestDist) {
        bestDist = d;
        bestPlat = p;
      }
    }

    // Fallback: any non-spike platform below threshold if no normal platform found nearby
    if (!bestPlat) {
      for (const p of this.platforms) {
        if (p.destroyed) continue;
        if (p.kind === 'white_spike' || p.kind === 'red_spike') continue;
        if (p.y < targetMinY) continue;
        const d = Math.hypot(p.x - this.px, p.y - targetMinY);
        if (d < bestDist) {
          bestDist = d;
          bestPlat = p;
        }
      }
    }

    if (bestPlat) {
      this.px = bestPlat.x;
      this.py = bestPlat.y;
      this.vx = 0;
      this.vy = 0;
      this.grounded = true;
      this.standingPlat = bestPlat;
      this.lastStandFloor = bestPlat.floor;
      if (bestPlat.floor > this.currentFloor) {
        this.currentFloor = Math.min(TARGET_FLOOR, bestPlat.floor);
        this.checkAndAnnounceArea(this.currentFloor);
      }
    } else {
      this.px = WORLD_W / 2;
      this.py = targetMinY;
      this.vy = 0;
      this.grounded = false;
      this.standingPlat = null;
    }

    this.emitBurst(this.px, this.py - 20, 0x38bdf8, 12);
    this.audio.playSfx('spring', { volume: 0.8, rate: 1.25 });
    this.spawnFloatText(this.px, this.py - 56, '🪵 かわり身の術！', '#38bdf8', 15);
  }

  private getCharDamageMult(source: 'fall' | 'spike' | 'poison' | 'enemy'): number {
    if (this.selectedChar === 'mystic_scholar') {
      return 1.2;
    }
    if (this.selectedChar === 'elf_knight') {
      return source === 'fall' || source === 'enemy' ? 0.7 : 1.0;
    }
    if (this.selectedChar === 'star_spirit') {
      if (source === 'fall') return 0;
      if (source === 'spike') return 0.5;
      if (source === 'enemy') return 2.0;
      return 1.0;
    }
    return 1.0;
  }

  private computeDepthMult(): number {
    return 1 + this.currentFloor * 0.05 + Math.pow(1.5, Math.floor(this.currentFloor / 100));
  }

  private computeDefReduction(): number {
    return Math.min(
      0.9,
      this.saveMgr.data.upgrades.defense * 0.006 + (this.hasArtifact('gold_ring') ? 0.3 : 0)
    );
  }

  private checkDamageAvoidance(fromCeiling: boolean): boolean {
    // Elf Knight active skill: Holy Shield (10s complete invincibility)
    if (this.isHolyShieldActive()) {
      this.emitBurst(this.px, this.py - 22, 0x34d399, 8);
      this.spawnFloatText(this.px, this.py - 52, '🛡 聖なる盾 無効', '#6ee7b7', 13);
      return true;
    }

    // Cyber Ninja auto-skill: Substitution Jutsu (CD 60s)
    if (this.selectedChar === 'cyber_ninja' && this.skillCooldown <= 0) {
      this.triggerSubstitutionEscape(fromCeiling);
      return true;
    }

    return false;
  }

  private commitFinalDamage(
    dmg: number,
    sfx: 'spike' | 'poison' | 'fall_dmg',
    causeVerb: string
  ): boolean {
    const finalDmg = Math.max(1, Math.floor(dmg));
    this.hp = Math.max(0, this.hp - finalDmg);
    this.lastDamageTaken = finalDmg;
    this.lastDeathCauseVerb = causeVerb;
    this.invulnTimer = 1.0;
    this.combo = 0;
    this.comboTimer = 0;
    this.hurtAnimTimer = 0.35;
    if (this.selectedChar === 'fox' && this.hp > 0) {
      this.playPlayerAnim('player_hurt');
    }

    this.audio.playSfx(sfx, { volume: 0.85 });
    this.triggerShake(finalDmg >= 15 ? 7 : 4, 0.22);
    this.spawnFloatText(this.px, this.py - 52, `HP -${finalDmg}`, '#ff3b3b', 15);
    this.emitBurst(this.px, this.py - 20, 0xef4444, 8);
    navigator.vibrate?.(finalDmg >= 15 ? 35 : 18);

    // Star Spirit passive: Star Spirit's Prayer (survive lethal damage once per dive at HP 1)
    if (this.hp <= 0 && this.selectedChar === 'star_spirit' && this.starSpiritReviveReady) {
      this.hp = 1;
      this.starSpiritReviveReady = false;
      this.invulnTimer = 1.0;
      this.audio.playSfx('heal', { volume: 0.9, rate: 1.2 });
      this.emitBurst(this.px, this.py - 22, 0xfef08a, 18);
      this.spawnFloatText(this.px, this.py - 68, '⭐ 星霊の祈り！', '#fef08a', 15);
      return true;
    }

    if (this.hp <= 0) {
      this.transformPlayerToCoffin();
      this.triggerGameOver();
    }
    return true;
  }

  private applyNormalDamage(
    baseDamage: number,
    sfx: 'spike' | 'poison' | 'fall_dmg',
    source: 'fall' | 'spike' | 'poison' | 'enemy',
    causeVerb: string
  ): boolean {
    if (this.screen !== 'playing' || this.debugOverrides.invincible) return false;
    if (this.invulnTimer > 0) return false;
    if (this.checkDamageAvoidance(false)) return false;

    const charMult = this.getCharDamageMult(source);
    if (charMult <= 0) return false;

    const depthMult = this.computeDepthMult();
    const defReduction = this.computeDefReduction();
    const dmg = Math.max(1, Math.floor(baseDamage * charMult * depthMult * (1 - defReduction)));
    return this.commitFinalDamage(dmg, sfx, causeVerb);
  }

  private applyCombinedLandingDamage(
    spikeBase: number,
    fallBase: number,
    sfx: 'spike' | 'fall_dmg',
    causeVerb: string
  ): boolean {
    if (this.screen !== 'playing' || this.debugOverrides.invincible) return false;
    if (this.invulnTimer > 0) return false;
    if (this.checkDamageAvoidance(false)) return false;

    const weightedBase =
      spikeBase * this.getCharDamageMult('spike') + fallBase * this.getCharDamageMult('fall');
    if (weightedBase <= 0) return false;

    const depthMult = this.computeDepthMult();
    const defReduction = this.computeDefReduction();
    const dmg = Math.max(1, Math.floor(weightedBase * depthMult * (1 - defReduction)));
    return this.commitFinalDamage(dmg, sfx, causeVerb);
  }

  public applyFixedDamage(
    rawFixedDamage: number,
    sfx: 'spike' | 'poison' | 'fall_dmg',
    causeVerb: string,
    fromCeiling = false,
    ignoreInvuln = false
  ): boolean {
    if (this.screen !== 'playing' || this.debugOverrides.invincible) return false;
    if (!ignoreInvuln && this.invulnTimer > 0) return false;
    if (this.checkDamageAvoidance(fromCeiling)) return false;

    const dmg = Math.max(1, Math.floor(rawFixedDamage));
    return this.commitFinalDamage(dmg, sfx, causeVerb);
  }

  public applyAbyssFallDamage(): boolean {
    return this.applyFixedDamage(
      Math.floor(this.maxHp * 10),
      'fall_dmg',
      '奈落の底へ落ちた',
      false,
      true
    );
  }

  private transformPlayerToCoffin(): void {
    if (!this.playerSprite || !this.textures.exists('player_coffin')) return;
    this.playerSprite.stop();
    this.currentAnim = '';
    this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.playerSprite.setTexture('player_coffin');
    this.playerSprite.setOrigin(0.5, 0.94);
    this.playerSprite.setScale(0.95);
    this.playerSprite.setAngle(0);
    this.playerSprite.setFlipX(false);
    this.playerSprite.setPosition(this.px, this.py);
  }

  private registerEnemyDiscovery(id: EnemyEncyclopediaId): void {
    if (!this.saveMgr) return;
    if (this.saveMgr.discoverEnemy(id)) {
      const def = ENEMY_ENCYCLOPEDIA_MAP[id];
      if (def) {
        this.ui?.queueToast(`📖 図鑑登録：${def.name}`, 2600);
      }
      this.ui?.renderShop(this.saveMgr.data);
    }
  }

  private updateEnemies(dt: number, timeStopped: boolean): void {
    const viewTop = this.camScrollY - 24;
    const viewBottom = this.camScrollY + this.viewWorldH + 24;

    if (timeStopped) {
      // Still register visible enemies even while time is stopped
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.kind === 'wisp' && e.y >= viewTop && e.y <= viewBottom) {
          this.registerEnemyDiscovery('wisp');
        } else if (e.kind === 'serpent' && e.phase !== 'dormant' && e.y >= viewTop && e.y <= viewBottom) {
          this.registerEnemyDiscovery('serpent');
        }
      }
      return;
    }

    const pLeft = this.px - PLAYER_BODY_W * 0.5;
    const pRight = this.px + PLAYER_BODY_W * 0.5;
    const pTop = this.py - PLAYER_BODY_H;
    const pBottom = this.py;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.wavePhase += dt * 4.5;

      if (e.kind === 'wisp') {
        if (e.y >= viewTop && e.y <= viewBottom) {
          this.registerEnemyDiscovery('wisp');
        }

        // Eerie irregular ghostly drift (same bounding box & average speed as before)
        const driftX = Math.sin(e.wavePhase * 0.42 + e.floor) * 14;
        const driftY = Math.cos(e.wavePhase * 0.65 + e.floor * 0.7) * 10;
        e.x += (e.vx + driftX) * dt;
        e.y += (e.vy + driftY) * dt;
        if (Math.abs(e.vx + driftX) > 2) {
          e.dir = e.vx + driftX >= 0 ? 1 : -1;
        }
        const halfW = e.w * 0.5;
        if (e.x < PLAY_LEFT + halfW) {
          e.x = PLAY_LEFT + halfW;
          e.vx = Math.abs(e.vx);
        } else if (e.x > PLAY_RIGHT - halfW) {
          e.x = PLAY_RIGHT - halfW;
          e.vx = -Math.abs(e.vx);
        }
        if (e.y < e.spawnY - 55) {
          e.y = e.spawnY - 55;
          e.vy = Math.abs(e.vy);
        } else if (e.y > e.spawnY + 55) {
          e.y = e.spawnY + 55;
          e.vy = -Math.abs(e.vy);
        }

        // Player contact check (24x24px)
        const eLeft = e.x - halfW;
        const eRight = e.x + halfW;
        const eTop = e.y - e.h * 0.5;
        const eBottom = e.y + e.h * 0.5;
        if (pRight > eLeft && pLeft < eRight && pBottom > eTop && pTop < eBottom) {
          this.registerEnemyDiscovery('wisp');
          if (this.invulnTimer <= 0) {
            const hit = this.applyNormalDamage(
              5,
              'spike',
              'enemy',
              '迷い灯に魂を焼かれた'
            );
            if (hit && this.screen === 'playing') {
              this.grounded = false;
              this.standingPlat = null;
              this.vy = -300;
              this.vx = this.px >= e.x ? 200 : -200;
            }
          }
        }
      } else {
        // Briar-Devouring Serpent 3-stage behavior: dormant -> warning (crimson mist) -> attack
        if (e.phase === 'dormant') {
          if (Math.abs(this.py - e.y) <= this.viewWorldH * 0.8) {
            e.phase = 'warning';
            e.phaseTimer = 1.8 + Math.random() * 0.7;
            this.registerEnemyDiscovery('serpent');
          }
        } else if (e.phase === 'warning') {
          this.registerEnemyDiscovery('serpent');
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0) {
            e.phase = 'attack';
            e.x = e.dir === 1 ? -e.w * 0.5 : WORLD_W + e.w * 0.5;
            this.audio.playWormRoar();
          }
        } else if (e.phase === 'attack') {
          this.registerEnemyDiscovery('serpent');
          e.x += e.dir * 600 * dt;
          if (
            (e.dir === 1 && e.x - e.w * 0.5 > WORLD_W + 30) ||
            (e.dir === -1 && e.x + e.w * 0.5 < -30)
          ) {
            e.alive = false;
            e.sprite?.destroy();
            e.sprite = undefined;
            continue;
          }

          // Contact check during charge
          const eLeft = e.x - e.w * 0.5;
          const eRight = e.x + e.w * 0.5;
          const eTop = e.y - e.h * 0.5;
          const eBottom = e.y + e.h * 0.5;
          if (pRight > eLeft && pLeft < eRight && pBottom > eTop && pTop < eBottom) {
            this.registerEnemyDiscovery('serpent');
            if (this.invulnTimer <= 0) {
              const hit = this.applyNormalDamage(
                20,
                'spike',
                'enemy',
                '茨喰みの大蛇に呑み込まれた'
              );
              if (hit && this.screen === 'playing') {
                this.grounded = false;
                this.standingPlat = null;
                this.vy = -300;
                this.vx = e.dir >= 0 ? 300 : -300;
              }
            }
          }
        }
      }
    }
  }

  private renderEnemies(): void {
    const g = this.enemyGfx;
    if (!g) return;
    g.clear();

    const viewTop = this.camScrollY - 120;
    const viewBottom = this.camScrollY + this.viewWorldH + 120;
    const t = this.runTime;

    for (const e of this.enemies) {
      if (!e.alive) {
        e.sprite?.setVisible(false);
        continue;
      }
      if (e.y < viewTop || e.y > viewBottom) {
        e.sprite?.setVisible(false);
        continue;
      }

      if (e.kind === 'wisp') {
        // 迷い灯（まよいび）: Pale phosphor aura + undulating spectral tendrils + watercolor wisp sprite
        const bobY = Math.sin(e.wavePhase * 0.85) * 3.2;
        const cx = e.x;
        const cy = e.y + bobY;
        const pulse = 0.72 + 0.28 * Math.sin(e.wavePhase * 1.15);

        // Soft outer moonlit-indigo & pale cyan phosphor halo
        g.fillStyle(0x5c78d6, 0.14 * pulse);
        g.fillCircle(cx, cy - 2, 24);
        g.fillStyle(0x9eeeff, 0.24 * pulse);
        g.fillCircle(cx, cy - 3, 14.5);

        // 4 wispy spectral tendrils reaching and trailing organically below
        const trailLean = -Math.max(-8, Math.min(8, e.vx * 0.25));
        for (let tIdx = 0; tIdx < 4; tIdx++) {
          const offset = (tIdx - 1.5) * 4.4;
          const phase = e.wavePhase * 1.25 + tIdx * 1.45;
          const reach = 14 + (tIdx % 2) * 5 + Math.sin(phase * 0.7) * 3.5;
          g.lineStyle(tIdx === 1 || tIdx === 2 ? 2.1 : 1.4, 0xb8f2ff, 0.52 * pulse);
          g.beginPath();
          g.moveTo(cx + offset, cy + 5);
          for (let step = 1; step <= 4; step++) {
            const p = step / 4;
            const sx =
              cx +
              offset +
              trailLean * p +
              Math.sin(phase - p * 3.1) * (4.2 * p + 1.2);
            const sy = cy + 5 + reach * p;
            g.lineTo(sx, sy);
          }
          g.strokePath();
        }

        // Orbiting pale phosphor motes
        for (let m = 0; m < 3; m++) {
          const ang = e.wavePhase * 0.55 + (m * Math.PI * 2) / 3;
          const mx = cx + Math.cos(ang) * 16;
          const my = cy + Math.sin(ang) * 9 - 2;
          const ma = (0.35 + 0.45 * Math.sin(e.wavePhase + m * 2.1)) * pulse;
          g.fillStyle(0xd8f8ff, ma);
          g.fillCircle(mx, my, 1.8);
        }

        if (e.sprite) {
          e.sprite.setVisible(true);
          e.sprite.setPosition(cx, cy);
          e.sprite.setAlpha(0.84 + 0.14 * pulse);
          e.sprite.setRotation(Math.sin(e.wavePhase * 0.6) * 0.12 + e.vx * 0.0025);
          e.sprite.setScale((36 / 256) * (0.96 + 0.06 * pulse));
        }
      } else if (e.kind === 'serpent') {
        if (e.phase === 'warning') {
          e.sprite?.setVisible(false);
          // Ominous billowing crimson-black mist + creeping briar thorns + peering serpent eyes at wall edge
          const urgency = Math.max(0, Math.min(1, 1 - e.phaseTimer / 2.2));
          const blink = 0.35 + 0.55 * Math.abs(Math.sin(t * (9 + urgency * 10)));
          const edgeX = e.dir === 1 ? 0 : WORLD_W;

          // Layered watercolor crimson mist plumes billowing from the shaft wall
          for (let p = 0; p < 5; p++) {
            const cycle = (t * (1.2 + urgency * 0.8) + p * 0.23) % 1;
            const px = edgeX + e.dir * (6 + cycle * (26 + urgency * 16));
            const py = e.y + Math.sin(t * 4.5 + p * 1.9) * (9 + cycle * 6);
            const pr = 9 + cycle * 11;
            const pa = (1 - cycle) * (0.32 + urgency * 0.28) * blink;
            g.fillStyle(p % 2 === 0 ? 0x6b0e1e : 0xb81d38, pa);
            g.fillCircle(px, py, pr);
          }

          // Dark crimson wall rift glow
          g.fillStyle(0x28060e, 0.72 * blink);
          g.fillCircle(edgeX + e.dir * 4, e.y, 18);
          g.fillStyle(0xc81e36, 0.36 * blink);
          g.fillCircle(edgeX + e.dir * 8, e.y, 13);

          // 3 creeping thorny tendrils probing out of the crimson mist
          for (let b = -1; b <= 1; b++) {
            const reach = 16 + urgency * 18 + Math.sin(t * 7 + b * 2) * 5;
            const midX = edgeX + e.dir * (reach * 0.55);
            const midY = e.y + b * 7 + Math.sin(t * 6 + b) * 4;
            const tipX = edgeX + e.dir * reach;
            const tipY = e.y + b * 9 + Math.cos(t * 5.5 + b) * 5;
            g.lineStyle(2.6, 0x1a050c, 0.9);
            g.beginPath();
            g.moveTo(edgeX, e.y + b * 5);
            g.lineTo(midX, midY);
            g.lineTo(tipX, tipY);
            g.strokePath();
            g.lineStyle(1.3, 0x8f1d32, 0.92);
            g.strokePath();
          }

          // Glowing amber-crimson serpent eyes peering from the mist
          const eyeX = edgeX + e.dir * (11 + urgency * 4);
          g.fillStyle(0xff5232, Math.min(1, blink + 0.25));
          g.fillCircle(eyeX, e.y - 4.5, 2.8);
          g.fillCircle(eyeX, e.y + 4.5, 2.8);
          g.fillStyle(0xffea85, Math.min(1, blink + 0.35));
          g.fillCircle(eyeX + e.dir * 0.5, e.y - 4.5, 1.3);
          g.fillCircle(eyeX + e.dir * 0.5, e.y + 4.5, 1.3);
        } else if (e.phase === 'attack') {
          // 茨喰みの大蛇（いばらばみのおおじゃ）: Sinuous bone-and-briar body + watercolor skull-serpent head
          const segCount = 9;
          const segRadius = e.h * 0.48;
          const span = e.w - segRadius * 2;
          const stepX = span / (segCount - 1);
          const headX = e.x + e.dir * (span * 0.5);

          // Precompute sinuous spine points
          const spine: Array<{ x: number; y: number; rad: number }> = [];
          for (let s = 0; s < segCount; s++) {
            const frac = s / (segCount - 1);
            const sx = headX - e.dir * s * stepX;
            const sy = e.y + Math.sin(e.wavePhase * 2.5 - s * 0.72) * (6.2 + frac * 2.2);
            const rad = segRadius * (1 - frac * 0.46);
            spine.push({ x: sx, y: sy, rad });
          }

          // Trailing dark crimson mist wisps behind the slithering tail
          const tail = spine[spine.length - 1];
          for (let m = 0; m < 3; m++) {
            const mx = tail.x - e.dir * (8 + m * 11);
            const my = tail.y + Math.sin(e.wavePhase * 2 + m * 1.8) * 5;
            g.fillStyle(0x7c1628, 0.30 - m * 0.08);
            g.fillCircle(mx, my, 7 - m * 1.5);
          }

          // Draw segments tail-to-head so front scales overlap rear cleanly
          for (let s = segCount - 1; s >= 1; s--) {
            const pt = spine[s];
            const rad = pt.rad;

            // Curved dark-crimson briar thorns bristling from dorsal & ventral edges
            const barbLen = 6.5 * (1 - (s / segCount) * 0.4);
            const curlX = -e.dir * 3.5;
            g.fillStyle(0x20070f, 0.95);
            g.fillTriangle(
              pt.x - 3.5,
              pt.y - rad + 2,
              pt.x + 3.5,
              pt.y - rad + 2,
              pt.x + curlX,
              pt.y - rad - barbLen
            );
            g.fillTriangle(
              pt.x - 3.5,
              pt.y + rad - 2,
              pt.x + 3.5,
              pt.y + rad - 2,
              pt.x + curlX,
              pt.y + rad + barbLen
            );
            g.fillStyle(0x9e2138, 0.92);
            g.fillTriangle(
              pt.x - 2,
              pt.y - rad + 2,
              pt.x + 2,
              pt.y - rad + 2,
              pt.x + curlX,
              pt.y - rad - barbLen + 1.5
            );

            // Dark plum-bark body core with ink outline
            g.fillStyle(s % 2 === 0 ? 0x3b1220 : 0x2b0e18, 1);
            g.fillCircle(pt.x, pt.y, rad);
            g.lineStyle(1.6, 0x14040a, 0.96);
            g.strokeCircle(pt.x, pt.y, rad);

            // Weathered pale-bone rib plate arc along the upper/outer body
            g.fillStyle(0xd8ccb8, 0.84);
            g.fillEllipse(pt.x + e.dir * 1.2, pt.y - rad * 0.24, rad * 1.25, rad * 0.62);
            g.lineStyle(1.1, 0x4c3c36, 0.75);
            g.strokeEllipse(pt.x + e.dir * 1.2, pt.y - rad * 0.24, rad * 1.25, rad * 0.62);

            // Gnarled briar vine wrapping diagonally across the segment
            g.lineStyle(1.8, 0x6b1a2a, 0.9);
            g.beginPath();
            g.moveTo(pt.x - rad * 0.7, pt.y - rad * 0.55);
            g.lineTo(pt.x + rad * 0.7, pt.y + rad * 0.65);
            g.strokePath();
          }

          // Position watercolor Briar Serpent head sprite at spine[0]
          const head = spine[0];
          const slope = Math.cos(e.wavePhase * 2.5) * 0.16 * e.dir;
          if (e.sprite) {
            e.sprite.setVisible(true);
            e.sprite.setPosition(head.x + e.dir * 4, head.y);
            e.sprite.setFlipX(e.dir < 0);
            e.sprite.setRotation(slope);
          }
        } else {
          e.sprite?.setVisible(false);
        }
      }
    }
  }

  private ensureBriarCanopyTexture(): void {
    if (!this.textures.exists('briar_canopy_mass')) {
      const cw = 420;
      const ch = 620;
      const tex = this.textures.createCanvas('briar_canopy_mass', cw, ch);
      if (tex) {
        const ctx = tex.getContext();
        const src = createBriarCanopyMassCanvas(cw, ch);
        if (ctx) {
          ctx.clearRect(0, 0, cw, ch);
          ctx.drawImage(src, 0, 0);
        }
        tex.refresh();
      }
    }

    const fw = Math.round(BRIAR_CANVAS_W * 1.5);
    const fh = Math.round(BRIAR_FRONTIER_H * 1.5);
    if (!this.textures.exists('briar_frontier_canvas')) {
      this.ceilingFrontierCanvas = this.textures.createCanvas('briar_frontier_canvas', fw, fh)!;
    } else {
      this.ceilingFrontierCanvas = this.textures.get(
        'briar_frontier_canvas'
      ) as Phaser.Textures.CanvasTexture;
    }
  }

  private getCeilingScrollPx(): number {
    return this.ceilingY + this.runTime * 16;
  }

  private renderCeilingBriar(): void {
    if (!this.ceilingFrontierCanvas || !this.ceilingContainer || !this.ceilingContainer.visible) {
      return;
    }
    const ctx = this.ceilingFrontierCanvas.getContext();
    if (!ctx) return;

    const ss = 1.5;
    const fw = this.ceilingFrontierCanvas.width;
    const fh = this.ceilingFrontierCanvas.height;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fw, fh);

    // Map logical x in [0, 360] centered with BRIAR_BLEED_X on each side,
    // and frontierY = BRIAR_FRONTIER_TOP_PAD aligned to y = 0 inside ceilingContainer.
    ctx.setTransform(ss, 0, 0, ss, BRIAR_BLEED_X * ss, 0);

    const briarImg = this.textures.exists('ceiling_spikes')
      ? (this.textures.get('ceiling_spikes').getSourceImage() as CanvasImageSource)
      : null;

    // World-anchored descent + gentle steady horizontal creep so branches always extend smoothly
    const scrollPx = this.getCeilingScrollPx();

    renderLivingBriarFrontier(ctx, {
      frontierY: BRIAR_FRONTIER_TOP_PAD,
      scrollPx,
      time: this.runTime,
      urgency: this.ceilingUrgency,
      briarImg,
      canopyMass: null,
    });

    ctx.restore();
    this.ceilingFrontierCanvas.refresh();
  }

  private updateCeilingSpikes(dt: number): void {
    if (this.ceilingDmgCooldown > 0) {
      this.ceilingDmgCooldown = Math.max(0, this.ceilingDmgCooldown - dt);
    }

    // Stop condition: Interactive tutorial, Floor >= 990, side-scroll mode (1000F+), Time Stop, or Debug freeze
    if (
      this.interactiveTutorialActive ||
      this.currentFloor >= 990 ||
      this.isSideScrollMode ||
      this.isTimeStopActive() ||
      this.debugOverrides.freezeCeiling
    ) {
      if (this.interactiveTutorialActive) {
        this.ceilingY = this.camScrollY - 96;
        this.ceilingContainer.setY(this.ceilingY);
      }
      this.ceilingUrgency = 0;
      this.ui.setDangerAlpha(0);
      return;
    }

    const screenH = Math.max(400, this.viewWorldH);

    // Rubber-band descent logic:
    // First 2.0s: hold at least 0.3 screens above player (never snap down if coming out of tutorial)
    if (this.runTime < 2.0) {
      this.ceilingY = Math.min(this.ceilingY, this.py - screenH * 0.3);
    } else {
      // Forgiving base descent speed (45..105 px/s, ~27% slower than 62..144)
      const baseSpeed = 45 + Math.min(60, Math.max(0, this.py) / 960);
      const dist = this.py - this.ceilingY;
      let speed = baseSpeed;
      if (dist > screenH * 0.32) {
        // Smooth, gentler catch-up when player plunges far ahead
        speed = baseSpeed + (dist - screenH * 0.32) * 1.75;
      } else if (dist < screenH * 0.18) {
        // Noticeable proximity deceleration when looming close to the player:
        // eases from 1.0x at 0.18 screens -> ~0.38x at 0.10 screens -> 0.28x right above contact
        const norm = Math.max(0, Math.min(1, (dist - screenH * 0.04) / (screenH * 0.14)));
        const slowFactor = 0.28 + norm * norm * 0.72;
        speed = baseSpeed * slowFactor;
      }
      this.ceilingY += speed * dt;

      // Never lag more than 1.5 screens above player
      if (this.py - this.ceilingY > screenH * 1.5) {
        this.ceilingY = this.py - screenH * 1.5;
      }
    }

    this.ceilingContainer.setY(this.ceilingY);

    // Proximity warning: dist < 0.2 screens -> faster heartbeat (min 0.3s) & full-screen red pulse
    const briarHitY = getLivingBriarHitY(this.ceilingY, this.getCeilingScrollPx(), this.px);
    if (briarHitY >= this.camScrollY - 12) {
      this.registerEnemyDiscovery('living_briar');
    }
    const playerTopY = this.py - PLAYER_BODY_H * 0.88;
    const newDist = Math.max(0, playerTopY - briarHitY);
    const warnDist = screenH * 0.2;
    if (newDist < warnDist) {
      const urgency = Math.max(0, Math.min(1, 1 - newDist / warnDist));
      this.ceilingUrgency = urgency;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(this.runTime * (5 + urgency * 8)));
      this.ui.setDangerAlpha(Math.min(0.95, (0.28 + urgency * 0.67) * pulse));

      this.warningSfxTimer -= dt;
      if (this.warningSfxTimer <= 0) {
        this.warningSfxTimer = Math.max(0.3, 0.85 - urgency * 0.55);
        this.audio.playHeartbeat(urgency);
      }
    } else {
      this.ceilingUrgency = 0;
      this.ui.setDangerAlpha(0);
      this.warningSfxTimer = 0;
    }

    // Contact damage: when player's head touches the growing briar edge -> 35% of max HP every 1.0s (defense-piercing)
    if (playerTopY <= briarHitY) {
      this.registerEnemyDiscovery('living_briar');
      if (this.ceilingDmgCooldown <= 0 && !this.debugOverrides.invincible) {
        this.ceilingDmgCooldown = 1.0;
        const fixedDmg = Math.max(1, Math.floor(this.maxHp * 0.35));
        const hit = this.applyFixedDamage(
          fixedDmg,
          'spike',
          '生きた茨の天井に押し潰された',
          true,
          true
        );
        if (hit && this.screen === 'playing') {
          this.grounded = false;
          this.standingPlat = null;
          this.vy = Math.max(this.vy, 220);
        }
      }
    }
  }

  private updateItems(dt: number): void {
    const superMagnet = this.isSuperMagnetActive();
    const isOwlSage = this.selectedChar === 'mystic_scholar';
    const baseMagnetRadius =
      80 + this.saveMgr.data.upgrades.magnet * 5 + (isOwlSage ? 50 : 0);
    const fullScreenCoins = this.hasArtifact('strong_magnet') || isOwlSage;
    const playerCenterY = this.py - PLAYER_BODY_H * 0.5;
    const camTop = this.camScrollY;
    const camBottom = this.camScrollY + this.viewWorldH;

    for (const it of this.items) {
      if (it.collected) continue;
      it.bobPhase += dt * 4;

      const isMagnetTarget =
        it.kind === 'coin' ||
        it.kind === 'shard' ||
        it.kind === 'heart' ||
        (it.kind === 'chest' && isOwlSage);

      let itemMagnetRadius = baseMagnetRadius;
      if (superMagnet && isMagnetTarget) {
        itemMagnetRadius = 9999;
      } else if (it.kind === 'coin' && fullScreenCoins) {
        itemMagnetRadius = 9999;
      }

      const onScreen = it.y >= camTop && it.y <= camBottom;
      const dx0 = this.px - it.x;
      const dy0 = playerCenterY - it.y;
      const dist0 = Math.hypot(dx0, dy0);

      const shouldPull = isMagnetTarget && onScreen && dist0 < itemMagnetRadius;

      if (shouldPull) {
        const pullSpeed = 400;
        const step = Math.min(dist0, pullSpeed * dt);
        if (dist0 > 0.1) {
          it.x += (dx0 / dist0) * step;
          it.baseY += (dy0 / dist0) * step;
          it.y = it.baseY;
        }
      } else {
        it.y = it.baseY + Math.sin(it.bobPhase) * 3.5;
      }

      it.sprite.setPosition(it.x, it.y);
      if (it.kind === 'coin') {
        const shimmer = 0.55 + 0.45 * Math.sin(this.runTime * 4.2 + it.bobPhase);
        it.sprite.setRotation(Math.sin(this.runTime * 2.1 + it.bobPhase) * 0.14);
        it.sprite.setScale((25 / 256) * (0.96 + shimmer * 0.08));
        if (it.pulseSprite) {
          it.pulseSprite.setPosition(it.x, it.y);
          it.pulseSprite.setAlpha(0.42 + shimmer * 0.44);
          it.pulseSprite.setScale(0.76 + shimmer * 0.24);
        }
      } else if (it.pulseSprite) {
        it.pulseSprite.setPosition(it.x, it.y);
        const pulse = 0.25 + 0.75 * Math.abs(Math.sin(this.runTime * 5.2 + it.bobPhase));
        it.pulseSprite.setAlpha(pulse);
        it.pulseSprite.setScale((30 / 64) * (1 + pulse * 0.08));
      }

      const dist = Math.hypot(this.px - it.x, playerCenterY - it.y);
      if (dist < 25) {
        it.collected = true;
        it.sprite.setVisible(false);
        it.pulseSprite?.setVisible(false);

        if (it.kind === 'coin') {
          const gain = this.computeCoinGain(it.value);
          this.runCoins += gain;
          this.audio.playSfx('coin', { volume: 0.6, jitter: 0.08 });
          this.emitBurst(it.x, it.y, 0xfbbf24, 5);
          this.spawnFloatText(it.x, it.y - 12, `+${gain}`, '#fde047', 12);
        } else if (it.kind === 'shard') {
          const tier = it.shardTier ?? 0;
          const tierDef = RESONANCE_TIERS[tier] ?? RESONANCE_TIERS[0];
          const ownedFlutes = this.saveMgr.data.flutesByTier[tier] || 0;
          if (this.getTotalShards(tier) < SHARDS_PER_FLUTE && ownedFlutes === 0) {
            this.runShardsByTier[tier] = (this.runShardsByTier[tier] || 0) + 1;
            this.runShards += 1;
            const nowCount = this.getTotalShards(tier);
            this.audio.playSfx('coin', { volume: 0.75, rate: 1.35 });
            this.emitBurst(it.x, it.y, tierDef.fillColor ?? 0xffffff, 10);
            this.spawnFloatText(
              it.x,
              it.y - 16,
              `${tierDef.shardName} (${nowCount}/${SHARDS_PER_FLUTE})`,
              '#e0f2fe',
              11
            );

            if (nowCount >= SHARDS_PER_FLUTE) {
              this.despawnShardsOfTier(tier);
              if (!this.saveMgr.data.notifiedShard10Tiers.includes(tier)) {
                this.saveMgr.data.notifiedShard10Tiers.push(tier);
                void this.saveMgr.save();
                this.ui.queueToast(`${tierDef.shardName}が10個集まった！`, 3000);
                this.ui.queueToast('一定の層ごとにあるという『職人』の元へ向かおう', 3400);
              }
            }
          }
        } else if (it.kind === 'heart') {
          const heal = 20;
          const before = this.hp;
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.audio.playSfx('heart', { volume: 0.75 });
          this.emitBurst(it.x, it.y, 0xfb7185, 8);
          this.spawnFloatText(it.x, it.y - 14, `HP +${this.hp - before}`, '#fb7185', 14);
        } else if (it.kind === 'chest') {
          this.emitBurst(it.x, it.y, 0xf59e0b, 14);
          this.openChestModal();
          return;
        }
      }
    }
  }

  private pruneOldEntities(): void {
    const cutoffY = Math.min(this.camScrollY, this.ceilingY) - 240;
    const itemCutoffY = this.camScrollY - 1000;
    if (this.platforms.length > 90) {
      this.platforms = this.platforms.filter((p) => {
        if (p.y < cutoffY || p.destroyed) {
          p.sprite.destroy();
          return false;
        }
        return true;
      });
    }
    if (this.items.length > 0) {
      this.items = this.items.filter((it) => {
        if (it.y < itemCutoffY || it.collected) {
          it.sprite.destroy();
          it.pulseSprite?.destroy();
          return false;
        }
        return true;
      });
    }
    if (this.huts.length > 6) {
      this.huts = this.huts.filter((h) => {
        if (h.y < cutoffY) {
          h.sprite.destroy();
          h.label.destroy();
          return false;
        }
        return true;
      });
    }
    if (this.soulNpcs.length > 0) {
      this.soulNpcs = this.soulNpcs.filter((s) => {
        if (s.liberated) return false;
        if (s.y < cutoffY) {
          s.sprite.destroy();
          s.label.destroy();
          return false;
        }
        return true;
      });
    }
    if (this.soulStardusts.length > 0) {
      this.soulStardusts = this.soulStardusts.filter((sd) => !sd.collected && sd.y >= cutoffY);
    }
    if (this.enemies.length > 40) {
      this.enemies = this.enemies.filter((e) => {
        if (!e.alive || e.y < cutoffY) {
          e.sprite?.destroy();
          e.sprite = undefined;
          return false;
        }
        return true;
      });
    }
    if (this.floorMarkers.length > 16) {
      this.floorMarkers = this.floorMarkers.filter((m) => {
        if (m.y < cutoffY) {
          m.destroy();
          return false;
        }
        return true;
      });
    }
  }

  private readHorizontalInput(): -1 | 0 | 1 {
    let dir = 0;
    const leftDown =
      this.keyLeft?.isDown ||
      this.keyA?.isDown ||
      this.pressedKeys.has('ArrowLeft') ||
      this.pressedKeys.has('KeyA') ||
      this.pressedKeys.has('a') ||
      this.pressedKeys.has('arrowleft');
    const rightDown =
      this.keyRight?.isDown ||
      this.keyD?.isDown ||
      this.pressedKeys.has('ArrowRight') ||
      this.pressedKeys.has('KeyD') ||
      this.pressedKeys.has('d') ||
      this.pressedKeys.has('arrowright');
    if (leftDown) dir -= 1;
    if (rightDown) dir += 1;

    if (this.activePointers.size > 0) {
      let ptrDir: -1 | 1 = 1;
      for (const v of this.activePointers.values()) ptrDir = v;
      dir = ptrDir;
    }

    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        const axis = pad.axes[0] ?? 0;
        if (axis < -0.25 || pad.buttons[14]?.pressed) dir = -1;
        else if (axis > 0.25 || pad.buttons[15]?.pressed) dir = 1;
      }
    }

    return dir < 0 ? -1 : dir > 0 ? 1 : 0;
  }

  private updatePlayerVisualState(dt: number): void {
    if (this.invulnTimer > 0) {
      const flash = Math.floor(this.invulnTimer * 16) % 2 === 0;
      if (flash) {
        this.playerSprite.setTint(0xffaaaa).setTintMode(Phaser.TintModes.FILL);
      } else {
        this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    } else if (this.isHolyShieldActive()) {
      this.playerSprite.setTint(0xa7f3d0).setTintMode(Phaser.TintModes.MULTIPLY);
    } else if (this.isTimeStopActive()) {
      this.playerSprite.setTint(0xc7d2fe).setTintMode(Phaser.TintModes.MULTIPLY);
    } else {
      this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }

    // Compute smooth forward-leaning angle based on movement speed & character traits
    const absVx = Math.abs(this.vx);
    const speedRatio = absVx / BASE_MOVE_SPEED;
    let targetLean = 0;
    if (!this.grounded) {
      targetLean = Phaser.Math.Clamp(this.vx * 0.032, -12, 12);
    } else if (absVx > 20) {
      // Speed-based forward lean when boosted by relics (e.g., Roller Shoes) or high base speed
      const speedBonusLean = Math.min(18, Math.max(0, speedRatio - 1.0) * 20);
      if (this.selectedChar === 'cyber_ninja') {
        // Cyber Ninja runs fast by nature with a crisp forward-leaning dash posture
        targetLean = this.facing * Math.max(8, speedBonusLean);
      } else if (this.selectedChar === 'star_spirit') {
        // Star Spirit bounds lightly on all fours with gentle speed lean
        targetLean = this.facing * (speedBonusLean * 0.65);
      } else {
        targetLean = this.facing * speedBonusLean;
      }
    }
    this.playerLeanAngle += (targetLean - this.playerLeanAngle) * Math.min(1, 14 * dt);
    if (Math.abs(this.playerLeanAngle) < 0.05 && targetLean === 0) {
      this.playerLeanAngle = 0;
    }

    if (this.selectedChar !== 'fox') {
      const def = CHARACTER_MAP[this.selectedChar];
      const runAnim = CHAR_RUN_ANIM[this.selectedChar];
      const hasRunAnim = this.anims.exists(runAnim);

      if (this.grounded && absVx > 20 && hasRunAnim) {
        this.playPlayerAnim(runAnim);
        const meta = this.animMeta[runAnim];
        const cycle = meta?.cycleSeconds ?? 0.85;
        const stride = meta?.strideHeights ?? 1.1;
        const rate = Phaser.Math.Clamp((absVx * cycle) / (stride * 56), 0.65, 2.0);
        this.playerSprite.anims.timeScale = rate;
        this.playerSprite.setAngle(this.playerLeanAngle);
      } else {
        // Return cleanly to static idle/air pose
        if (this.currentAnim !== '' || (def && this.playerSprite.texture.key !== def.textureKey)) {
          this.currentAnim = '';
          this.playerSprite.stop();
          if (def && this.textures.exists(def.textureKey)) {
            this.playerSprite.setTexture(def.textureKey);
          }
          this.playerSprite.setOrigin(0.5, 0.94);
        }
        const baseS = CHAR_STATIC_SCALE;
        if (!this.grounded) {
          this.playerSprite.setScale(baseS * 0.94, baseS * 1.07);
          this.playerSprite.setAngle(this.playerLeanAngle);
        } else if (absVx > 20) {
          const step = Math.sin(this.runTime * 16);
          this.playerSprite.setScale(baseS * (1 + step * 0.04), baseS * (1 - step * 0.04));
          this.playerSprite.setAngle(this.playerLeanAngle + step * 2.5);
        } else {
          const breath = Math.sin(this.runTime * 4) * 0.025;
          this.playerSprite.setScale(baseS * (1 - breath), baseS * (1 + breath));
          this.playerSprite.setAngle(this.playerLeanAngle);
        }
      }
      return;
    }

    if (this.hurtAnimTimer > 0) {
      this.playPlayerAnim('player_hurt');
      this.playerSprite.setAngle(0);
      return;
    }

    if (!this.grounded) {
      this.airDebounce += dt;
      if (this.airDebounce > 0.05) {
        this.playPlayerAnim('player_fall');
      }
      this.playerSprite.setAngle(this.playerLeanAngle);
    } else {
      this.airDebounce = 0;
      if (absVx > 20) {
        this.playPlayerAnim('player_run');
        const meta = this.animMeta['player_run'];
        const cycle = meta?.cycleSeconds ?? 0.5;
        const stride = meta?.strideHeights ?? 1.8;
        const rate = Phaser.Math.Clamp((absVx * cycle) / (stride * 54), 0.65, 2.0);
        this.playerSprite.anims.timeScale = rate;
        this.playerSprite.setAngle(this.playerLeanAngle);
      } else {
        this.playPlayerAnim('player_idle');
        this.playerSprite.setAngle(this.playerLeanAngle);
      }
    }
  }

  private spawnFxParticle(p: FxParticle): void {
    if (this.fxParticles.length >= 120) {
      this.fxParticles.shift();
    }
    this.fxParticles.push(p);
  }

  private spawnFxRing(r: FxRing): void {
    if (this.fxRings.length >= 18) {
      this.fxRings.shift();
    }
    this.fxRings.push(r);
  }

  private spawnMovingPlatformSparks(x: number, y: number, dir: -1 | 1, count: number): void {
    for (let i = 0; i < count; i++) {
      const life = 0.22 + Math.random() * 0.2;
      this.spawnFxParticle({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 5,
        vx: -dir * (30 + Math.random() * 65) + (Math.random() - 0.5) * 28,
        vy: -12 + Math.random() * 26,
        size: 1.5 + Math.random() * 1.4,
        color: i % 2 === 0 ? 0x7dd3fc : 0xfde68a,
        alpha: 0.9,
        life,
        maxLife: life,
        gravity: 40,
        drag: 3.5,
        kind: 'spark',
      });
    }
  }

  private spawnLanternIgniteFx(x: number, y: number): void {
    this.spawnFxRing({
      x,
      y: y - 10,
      rx: 12,
      ry: 6,
      maxRx: 68,
      maxRy: 26,
      color: 0xfde68a,
      lineWidth: 2.2,
      life: 0.45,
      maxLife: 0.45,
    });
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 28 + Math.random() * 68;
      const life = 0.45 + Math.random() * 0.35;
      this.spawnFxParticle({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 4 - Math.random() * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        size: 1.8 + Math.random() * 1.8,
        color: i % 3 === 0 ? 0xfffbeb : i % 3 === 1 ? 0xfde68a : 0xf59e0b,
        alpha: 0.95,
        life,
        maxLife: life,
        gravity: -28,
        drag: 1.8,
        kind: i % 3 === 0 ? 'star' : 'ember',
      });
    }
  }

  private spawnSpringLaunchFx(x: number, y: number): void {
    this.spawnFxRing({
      x,
      y: y - 2,
      rx: 10,
      ry: 4,
      maxRx: 44,
      maxRy: 14,
      color: 0x6ee7b7,
      lineWidth: 2.4,
      life: 0.34,
      maxLife: 0.34,
    });
    this.spawnFxRing({
      x,
      y: y - 8,
      rx: 7,
      ry: 3,
      maxRx: 32,
      maxRy: 11,
      color: 0xfde68a,
      lineWidth: 1.8,
      life: 0.28,
      maxLife: 0.28,
    });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const life = 0.32 + Math.random() * 0.26;
      this.spawnFxParticle({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 2 - Math.random() * 8,
        vx: side * (22 + Math.random() * 58),
        vy: -(70 + Math.random() * 130),
        size: 1.8 + Math.random() * 1.6,
        color: i % 2 === 0 ? 0x34d399 : 0xfde68a,
        alpha: 0.95,
        life,
        maxLife: life,
        gravity: 90,
        drag: 2.0,
        kind: i % 3 === 0 ? 'star' : 'spark',
      });
    }
  }

  private spawnLandingFx(
    x: number,
    y: number,
    impactVy: number,
    lyrDiff: number,
    kind: PlatformKind
  ): void {
    const speedRatio = Phaser.Math.Clamp((impactVy - 160) / (BASE_MAX_FALL - 160), 0, 1);
    const isHeavy = lyrDiff >= 3 || speedRatio >= 0.62;

    // Platform-matched palette for dust & light motes
    let dustColor = 0xd6cfc2;
    let moteColor = 0xfef3c7;
    if (kind === 'poison') {
      dustColor = 0xc084fc;
      moteColor = 0xf0abfc;
    } else if (kind === 'crumble') {
      dustColor = 0xd4a373;
      moteColor = 0xfde68a;
    } else if (kind === 'moving') {
      dustColor = 0xbae6fd;
      moteColor = 0x7dd3fc;
    } else if (kind === 'lantern') {
      dustColor = 0xfde68a;
      moteColor = 0xfbbf24;
    } else if (kind === 'red_spike' || kind === 'white_spike') {
      dustColor = 0xfca5a5;
      moteColor = 0xfef2f2;
    }

    // Standard landing dust & light motes spreading left and right from feet
    const baseCount = Math.round(6 + speedRatio * 8 + (isHeavy ? 6 : 0));
    for (let i = 0; i < baseCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const spread = 28 + Math.random() * (52 + speedRatio * 75);
      const lift = 14 + Math.random() * (34 + speedRatio * 52);
      const isMote = i % 3 === 0;
      const life = (isMote ? 0.34 : 0.28) + Math.random() * (0.16 + speedRatio * 0.14);
      this.spawnFxParticle({
        x: x + side * (2 + Math.random() * 8),
        y: y - 1 - Math.random() * 3,
        vx: side * spread,
        vy: -lift,
        size: isMote
          ? 1.5 + Math.random() * 1.3
          : 2.6 + Math.random() * (2.2 + speedRatio * 2.4),
        color: isMote ? moteColor : dustColor,
        alpha: isMote ? 0.92 : 0.68,
        life,
        maxLife: life,
        gravity: isMote ? 55 : 135,
        drag: isMote ? 2.4 : 4.2,
        kind: isMote ? 'spark' : 'dust',
      });
    }

    // Subtle ground ripple for medium-fast landings; dramatic shockwave + micro-shake for heavy landings
    if (isHeavy) {
      const heavyBoost = lyrDiff >= 3 ? 1.2 : 1.0;
      this.spawnFxRing({
        x,
        y: y - 1,
        rx: 10,
        ry: 3.5,
        maxRx: (48 + speedRatio * 24) * heavyBoost,
        maxRy: (12 + speedRatio * 6) * heavyBoost,
        color: lyrDiff >= 3 ? 0xfde68a : moteColor,
        lineWidth: 2.6,
        life: 0.34,
        maxLife: 0.34,
      });
      this.spawnFxRing({
        x,
        y: y - 2,
        rx: 6,
        ry: 2.5,
        maxRx: (30 + speedRatio * 14) * heavyBoost,
        maxRy: (8 + speedRatio * 4) * heavyBoost,
        color: 0xffffff,
        lineWidth: 1.5,
        life: 0.24,
        maxLife: 0.24,
      });
      // Upward impact specks
      for (let k = 0; k < 6; k++) {
        const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
        const spd = 65 + Math.random() * 95;
        const life = 0.26 + Math.random() * 0.2;
        this.spawnFxParticle({
          x: x + (Math.random() - 0.5) * 18,
          y: y - 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 1.6 + Math.random() * 1.4,
          color: k % 2 === 0 ? 0xfffbeb : dustColor,
          alpha: 0.9,
          life,
          maxLife: life,
          gravity: 240,
          drag: 1.8,
          kind: 'spark',
        });
      }
      this.triggerShake(lyrDiff >= 3 ? 4.2 : 2.2, 0.15);
    } else if (speedRatio >= 0.28) {
      this.spawnFxRing({
        x,
        y: y - 1,
        rx: 7,
        ry: 2.5,
        maxRx: 24 + speedRatio * 16,
        maxRy: 6 + speedRatio * 4,
        color: dustColor,
        lineWidth: 1.4,
        life: 0.22,
        maxLife: 0.22,
      });
    }
  }

  private hideFallTrailSprites(): void {
    for (const s of this.fallMistSprites) s.setVisible(false);
    for (const s of this.fallGhostSprites) s.setVisible(false);
  }

  private lerpColorHex(c1: number, c2: number, t: number): number {
    const f = Phaser.Math.Clamp(t, 0, 1);
    const r1 = (c1 >> 16) & 0xff;
    const g1 = (c1 >> 8) & 0xff;
    const b1 = c1 & 0xff;
    const r2 = (c2 >> 16) & 0xff;
    const g2 = (c2 >> 8) & 0xff;
    const b2 = c2 & 0xff;
    const r = Math.round(r1 + (r2 - r1) * f);
    const g = Math.round(g1 + (g2 - g1) * f);
    const b = Math.round(b1 + (b2 - b1) * f);
    return (r << 16) | (g << 8) | b;
  }

  /**
   * Draws a delicate, organic tapered wind ribbon with smooth alpha & color gradient
   * that feathers to 0 width and 0 opacity at both ends (especially the trailing tip).
   */
  private drawTaperedWindStream(
    g: Phaser.GameObjects.Graphics,
    baseX: number,
    startY: number,
    endY: number,
    maxHalfW: number,
    baseColor: number,
    tipColor: number,
    peakAlpha: number,
    swayAmp: number,
    swayPhase: number
  ): void {
    const segs = 8;
    const dy = endY - startY;
    for (let k = 0; k < segs; k++) {
      const u0 = k / segs;
      const u1 = (k + 1) / segs;
      const um = (u0 + u1) * 0.5;

      const x0 = baseX + Math.sin(u0 * Math.PI * 1.15 + swayPhase) * swayAmp;
      const y0 = startY + dy * u0;
      const x1 = baseX + Math.sin(u1 * Math.PI * 1.15 + swayPhase) * swayAmp;
      const y1 = startY + dy * u1;

      // Taper profile: gentle rise from base, slender peak near lower-mid, needle-thin fade to tip
      const taper0 = Math.pow(Math.sin(u0 * Math.PI), 1.25) * (1 - u0 * 0.42);
      const taper1 = Math.pow(Math.sin(u1 * Math.PI), 1.25) * (1 - u1 * 0.42);
      const taperM = Math.pow(Math.sin(um * Math.PI), 1.35) * (1 - um * 0.48);

      const segAlpha = peakAlpha * taperM;
      if (segAlpha < 0.012) continue;

      const col = this.lerpColorHex(baseColor, tipColor, um);

      // Outer watercolor mist halo
      const outerW0 = maxHalfW * 2.1 * taper0;
      const outerW1 = maxHalfW * 2.1 * taper1;
      g.fillStyle(tipColor, segAlpha * 0.24);
      g.beginPath();
      g.moveTo(x0 - outerW0, y0);
      g.lineTo(x0 + outerW0, y0);
      g.lineTo(x1 + outerW1, y1);
      g.lineTo(x1 - outerW1, y1);
      g.closePath();
      g.fillPath();

      // Inner delicate wind filament
      const coreW0 = maxHalfW * 0.85 * taper0;
      const coreW1 = maxHalfW * 0.85 * taper1;
      g.fillStyle(col, segAlpha);
      g.beginPath();
      g.moveTo(x0 - coreW0, y0);
      g.lineTo(x0 + coreW0, y0);
      g.lineTo(x1 + coreW1, y1);
      g.lineTo(x1 - coreW1, y1);
      g.closePath();
      g.fillPath();
    }
  }

  private updateWorldEffects(dt: number): void {
    // 1. Sample painterly watercolor afterimage & mist trail + rising luminous motes while falling
    const fallIntensity = !this.grounded
      ? Phaser.Math.Clamp((this.vy - 150) / (BASE_MAX_FALL - 150), 0, 1)
      : 0;
    const dangerFall = this.currentFloor - this.lastStandFloor >= 2 && fallIntensity > 0.62;

    if (fallIntensity > 0.14 && this.playerSprite?.visible) {
      this.fallTrailTimer -= dt;
      if (this.fallTrailTimer <= 0) {
        this.fallTrailTimer = Phaser.Math.Linear(0.054, 0.034, fallIntensity);
        const life = 0.30 + fallIntensity * 0.16;
        this.fallTrail.push({
          x: this.px,
          y: this.py,
          life,
          maxLife: life,
          intensity: fallIntensity,
          textureKey: this.playerSprite.texture.key,
          frameName: this.playerSprite.frame?.name ?? '__BASE',
          flipX: this.playerSprite.flipX,
          angle: this.playerSprite.angle,
          scaleX: this.playerSprite.scaleX,
          scaleY: this.playerSprite.scaleY,
          originX: this.playerSprite.originX,
          originY: this.playerSprite.originY,
          swayPhase: Math.random() * Math.PI * 2,
          danger: dangerFall,
        });
        if (this.fallTrail.length > 6) {
          this.fallTrail.shift();
        }
      }
    } else {
      this.fallTrailTimer = 0;
    }

    for (let i = this.fallTrail.length - 1; i >= 0; i--) {
      const node = this.fallTrail[i];
      node.life -= dt;
      // Gently drift upward and waver in the updraft so the mist trail dissolves organically
      node.y -= (20 + node.intensity * 38) * dt;
      node.x += Math.sin(this.runTime * 4.5 + node.swayPhase) * 8 * dt;
      if (node.life <= 0) {
        this.fallTrail.splice(i, 1);
      }
    }

    // 1b. Emit small luminous motes drifting upward on the wind as fall speed rises
    if (fallIntensity > 0.12 && this.playerSprite?.visible) {
      this.fallParticleTimer -= dt;
      if (this.fallParticleTimer <= 0) {
        this.fallParticleTimer = Phaser.Math.Linear(0.075, 0.021, fallIntensity);
        const life = 0.45 + Math.random() * 0.38;
        const roll = Math.random();
        let moteColor = 0xdbeafe; // pale sky-blue mist
        if (dangerFall && roll < 0.55) {
          moteColor = roll < 0.28 ? 0xfde68a : 0xfef3c7; // warm moonlit gold
        } else if (roll < 0.36) {
          moteColor = 0xfef3c7; // soft pale gold
        } else if (roll < 0.64) {
          moteColor = 0xc7d2fe; // dreamy lavender-blue
        } else if (roll < 0.82) {
          moteColor = this.currentBiome.particleHex; // harmonize with current biome
        }
        const spreadX = 24 + fallIntensity * 26;
        const isStar = Math.random() < 0.20;
        this.spawnFxParticle({
          x: this.px + (Math.random() - 0.5) * spreadX * 2,
          y: this.py - 4 - Math.random() * 28,
          vx: (Math.random() - 0.5) * 26 - this.vx * 0.1,
          vy: -(44 + fallIntensity * 98 + Math.random() * 44),
          size: isStar ? 1.3 + Math.random() * 0.75 : 1.15 + Math.random() * 1.25,
          color: moteColor,
          alpha: 0.52 + fallIntensity * 0.40,
          life,
          maxLife: life,
          gravity: -24,
          drag: 1.35,
          kind: isStar ? 'star' : 'wind_mote',
          swayPhase: Math.random() * Math.PI * 2,
          swayAmp: 12 + Math.random() * 18,
        });
      }
    } else {
      this.fallParticleTimer = 0;
    }

    // 2. Emit emerald-gold sparkles and wind rings while rising from a Spring platform
    if (this.springAscentActive && this.vy < -25) {
      this.springSparkTimer -= dt;
      if (this.springSparkTimer <= 0) {
        this.springSparkTimer = 0.032;
        const life = 0.28 + Math.random() * 0.22;
        const isGold = Math.random() < 0.45;
        this.spawnFxParticle({
          x: this.px + (Math.random() - 0.5) * 24,
          y: this.py - 4 - Math.random() * 20,
          vx: (Math.random() - 0.5) * 34,
          vy: 25 + Math.random() * 48,
          size: 1.7 + Math.random() * 1.6,
          color: isGold ? 0xfde68a : 0x34d399,
          alpha: 0.95,
          life,
          maxLife: life,
          gravity: 35,
          drag: 1.5,
          kind: Math.random() < 0.55 ? 'star' : 'spark',
        });
      }

      this.springRingTimer -= dt;
      if (this.springRingTimer <= 0) {
        this.springRingTimer = 0.11;
        this.spawnFxRing({
          x: this.px,
          y: this.py - 2,
          rx: 8,
          ry: 3,
          maxRx: 26,
          maxRy: 9,
          color: Math.random() < 0.5 ? 0x6ee7b7 : 0xfde68a,
          lineWidth: 1.7,
          life: 0.26,
          maxLife: 0.26,
        });
      }
    }

    // 3. Step particles
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxParticles.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      if (p.swayAmp && p.swayPhase !== undefined) {
        p.x += Math.sin(this.runTime * 5.8 + p.swayPhase) * p.swayAmp * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 4. Step expanding rings
    for (let i = this.fxRings.length - 1; i >= 0; i--) {
      const r = this.fxRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.fxRings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - prog, 2.2);
      r.rx = 6 + (r.maxRx - 6) * ease;
      r.ry = 2.5 + (r.maxRy - 2.5) * ease;
    }
  }

  private renderWorldEffects(): void {
    const g = this.worldFxGfx;
    if (!g) return;
    g.clear();

    const showFx =
      this.screen === 'playing' ||
      this.screen === 'paused' ||
      this.screen === 'artifact' ||
      this.screen === 'hut';
    if (!showFx) return;

    // 1. Expanding shockwave & wind rings
    for (const r of this.fxRings) {
      const frac = Math.max(0, r.life / r.maxLife);
      g.lineStyle(r.lineWidth * (0.55 + frac * 0.45), r.color, frac * 0.78);
      g.strokeEllipse(r.x, r.y, r.rx * 2, r.ry * 2);
    }

    // 2. Dust, sparks, stars, embers & rising wind motes
    for (const p of this.fxParticles) {
      const frac = Math.max(0, p.life / p.maxLife);
      const a = p.alpha * frac;
      if (p.kind === 'wind_mote') {
        const env = Math.sin(frac * Math.PI);
        const twinkle = 0.76 + 0.24 * Math.sin(this.runTime * 11 + (p.swayPhase ?? 0) * 2.1);
        const ma = p.alpha * env * twinkle;
        if (ma < 0.015) continue;
        const rad = p.size * (0.65 + env * 0.45);
        const tailLen = Math.min(11, Math.max(3, Math.abs(p.vy) * 0.065));

        // Delicate upward-drifting luminous tail trailing behind the rising mote
        g.fillStyle(p.color, ma * 0.24);
        g.fillTriangle(
          p.x - rad * 0.62,
          p.y,
          p.x + rad * 0.62,
          p.y,
          p.x - p.vx * 0.03,
          p.y + tailLen
        );
        // Soft watercolor outer glow
        g.fillStyle(p.color, ma * 0.2);
        g.fillCircle(p.x, p.y, rad * 2.55);
        // Mid halo
        g.fillStyle(p.color, ma * 0.46);
        g.fillCircle(p.x, p.y, rad * 1.3);
        // Warm luminous pinpoint core
        g.fillStyle(0xfffbeb, Math.min(1, ma * 0.92));
        g.fillCircle(p.x, p.y, Math.max(0.55, rad * 0.58));
      } else if (p.kind === 'dust') {
        const rad = p.size * (0.75 + (1 - frac) * 0.65);
        g.fillStyle(p.color, a * 0.52);
        g.fillCircle(p.x, p.y, rad * 1.45);
        g.fillStyle(p.color, a * 0.85);
        g.fillCircle(p.x, p.y, rad);
      } else if (p.kind === 'star') {
        const env = p.swayAmp ? Math.sin(frac * Math.PI) : frac;
        const sa = p.alpha * env;
        const rOut = p.size * (1.2 + frac * 0.55);
        const rIn = rOut * 0.32;
        g.fillStyle(p.color, sa * 0.22);
        g.fillCircle(p.x, p.y, rOut * 1.35);
        g.fillStyle(p.color, sa);
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI) / 4;
          const rad = k % 2 === 0 ? rOut : rIn;
          const sx = p.x + Math.cos(ang) * rad;
          const sy = p.y + Math.sin(ang) * rad;
          if (k === 0) g.moveTo(sx, sy);
          else g.lineTo(sx, sy);
        }
        g.closePath();
        g.fillPath();
      } else if (p.kind === 'ember') {
        const rad = p.size * (0.6 + frac * 0.5);
        g.fillStyle(p.color, a * 0.38);
        g.fillCircle(p.x, p.y, rad * 2.1);
        g.fillStyle(0xfffbeb, a);
        g.fillCircle(p.x, p.y, rad);
      } else {
        const rad = p.size * (0.45 + frac * 0.65);
        g.fillStyle(p.color, a);
        g.fillCircle(p.x, p.y, rad);
      }
    }
  }

  private renderFallAndAscentEffects(
    back: Phaser.GameObjects.Graphics,
    front: Phaser.GameObjects.Graphics
  ): void {
    const px = this.px;
    const py = this.py;
    const t = this.runTime;

    // A1. Painterly watercolor character afterimages & trailing mist wisps
    const trailCount = this.fallTrail.length;
    for (let i = 0; i < this.fallMistSprites.length; i++) {
      const mist = this.fallMistSprites[i];
      const ghost = this.fallGhostSprites[i];
      if (i < trailCount) {
        const node = this.fallTrail[i];
        const frac = Phaser.Math.Clamp(node.life / node.maxLife, 0, 1);
        const age = 1 - frac;

        // Soft watercolor mist cloud expanding & elongating upward behind the diver
        const mistTint = node.danger
          ? this.lerpColorHex(0xfef3c7, 0xdbeafe, age * 0.6)
          : this.lerpColorHex(0xdbeafe, 0xc7d2fe, age);
        mist.setVisible(true);
        mist.setPosition(node.x, node.y - PLAYER_BODY_H * 0.48 - age * 8);
        mist.setScale(
          0.42 + age * 0.44 + node.intensity * 0.14,
          0.56 + age * 0.72 + node.intensity * 0.24
        );
        mist.setAngle(node.angle * 0.5);
        mist.setTint(mistTint);
        mist.setAlpha(Math.pow(frac, 1.25) * (0.16 + node.intensity * 0.28));

        // Faint watercolor silhouette afterimage of the actual character sprite
        if (this.textures.exists(node.textureKey)) {
          if (ghost.texture.key !== node.textureKey || ghost.frame?.name !== node.frameName) {
            ghost.setTexture(node.textureKey, node.frameName);
          }
          ghost.setVisible(true);
          ghost.setPosition(node.x, node.y - age * 4);
          ghost.setOrigin(node.originX, node.originY);
          ghost.setFlipX(node.flipX);
          ghost.setAngle(node.angle);
          ghost.setScale(
            node.scaleX * (1 + age * 0.05),
            node.scaleY * (1 + age * 0.14)
          );
          const ghostTint = node.danger ? 0xfef3c7 : 0xcfe4ff;
          ghost.setTint(ghostTint).setTintMode(Phaser.TintModes.MULTIPLY);
          ghost.setAlpha(Math.pow(frac, 1.55) * (0.10 + node.intensity * 0.22));
        } else {
          ghost.setVisible(false);
        }
      } else {
        mist.setVisible(false);
        ghost.setVisible(false);
      }
    }

    // Subtle connecting watercolor mist ribbon between trail nodes
    if (trailCount >= 2) {
      for (let i = 0; i < trailCount - 1; i++) {
        const aNode = this.fallTrail[i];
        const bNode = this.fallTrail[i + 1];
        const frac = Phaser.Math.Clamp(aNode.life / aNode.maxLife, 0, 1);
        const ribbonAlpha = Math.pow(frac, 1.45) * (0.06 + aNode.intensity * 0.11);
        if (ribbonAlpha < 0.008) continue;
        const w0 = 7 + (1 - frac) * 7;
        const w1 = 6 + (1 - Phaser.Math.Clamp(bNode.life / bNode.maxLife, 0, 1)) * 6;
        const col = aNode.danger ? 0xfef3c7 : 0xdbeafe;
        back.fillStyle(col, ribbonAlpha);
        back.beginPath();
        back.moveTo(aNode.x - w0, aNode.y - PLAYER_BODY_H * 0.48);
        back.lineTo(aNode.x + w0, aNode.y - PLAYER_BODY_H * 0.48);
        back.lineTo(bNode.x + w1, bNode.y - PLAYER_BODY_H * 0.48);
        back.lineTo(bNode.x - w1, bNode.y - PLAYER_BODY_H * 0.48);
        back.closePath();
        back.fillPath();
      }
    }

    // A2. Delicate tapered gradient wind streams (繊細な風の流線) scaling gracefully with fall speed
    if (!this.grounded && this.vy > 150) {
      const fallIntensity = Phaser.Math.Clamp((this.vy - 150) / (BASE_MAX_FALL - 150), 0, 1);
      const dangerFall = this.currentFloor - this.lastStandFloor >= 2 && fallIntensity > 0.62;
      const streamCount = Math.floor(3 + fallIntensity * 7);

      for (let i = 0; i < streamCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const band = Math.floor(i / 2);
        // Organic staggered cycle speeds so streams never pulse in lockstep
        const speed = 2.6 + fallIntensity * 3.4 + (i % 3) * 0.55;
        const phase = (t * speed + i * 0.6180339) % 1;
        const env = Math.sin(phase * Math.PI);
        if (env < 0.04) continue;

        const radialDist = 15 + band * 7.8 + ((i * 13) % 7) * 1.4;
        const swayAmp = 1.4 + (i % 3) * 0.9 + fallIntensity * 0.8;
        const swayPhase = t * 4.2 + i * 1.9;
        const sx = px + side * radialDist + Math.sin(t * 3.1 + i * 2.3) * 2.2;

        // Stream travels smoothly upward past the falling character
        const startY = py + 12 - phase * (64 + fallIntensity * 30);
        const len = 30 + fallIntensity * 46 + (i % 3) * 10;
        const endY = startY - len;

        // Delicate pale blue-white to soft moonlit gold palette
        const isWarmAccent = dangerFall ? i % 3 !== 0 : i % 4 === 1;
        const baseCol = isWarmAccent ? 0xfef3c7 : i % 3 === 0 ? 0xe0f2fe : 0xdbeafe;
        const tipCol = isWarmAccent ? 0xfde68a : 0xc7d2fe;

        const isForeground = i === 0 || i === 4;
        const target = isForeground ? front : back;
        const maxHalfW = (0.50 + fallIntensity * 0.45 + (i % 2) * 0.12) * (isForeground ? 0.82 : 1.0);
        const peakAlpha = env * (0.20 + fallIntensity * 0.36) * (isForeground ? 0.74 : 1.0);

        this.drawTaperedWindStream(
          target,
          sx,
          startY,
          endY,
          maxHalfW,
          baseCol,
          tipCol,
          peakAlpha,
          swayAmp * side,
          swayPhase
        );
      }

      // Soft tapered updraft veil gently cradling the feet at high fall speed
      if (fallIntensity > 0.38) {
        const veilStrength = Phaser.Math.Clamp((fallIntensity - 0.38) / 0.62, 0, 1);
        const arcSegs = 10;
        const radiusX = 16 + veilStrength * 5;
        const radiusY = 6.5 + veilStrength * 2.5;
        const centerY = py - 5;
        const veilCol = dangerFall ? 0xfef3c7 : 0xe0f2fe;

        for (let k = 0; k < arcSegs; k++) {
          const u0 = k / arcSegs;
          const u1 = (k + 1) / arcSegs;
          const um = (u0 + u1) * 0.5;
          const a0 = Phaser.Math.Linear(Math.PI * 0.16, Math.PI * 0.84, u0);
          const a1 = Phaser.Math.Linear(Math.PI * 0.16, Math.PI * 0.84, u1);
          const taper = Math.pow(Math.sin(um * Math.PI), 1.4);
          const alpha = veilStrength * 0.28 * taper;
          if (alpha < 0.01) continue;

          const x0 = px + Math.cos(a0) * radiusX;
          const y0 = centerY + Math.sin(a0) * radiusY;
          const x1 = px + Math.cos(a1) * radiusX;
          const y1 = centerY + Math.sin(a1) * radiusY;

          front.lineStyle(1.4 * taper + 0.35, veilCol, alpha * 0.45);
          front.beginPath();
          front.moveTo(x0, y0);
          front.lineTo(x1, y1);
          front.strokePath();

          front.lineStyle(0.65 * taper + 0.2, 0xfffbeb, alpha * 0.85);
          front.beginPath();
          front.moveTo(x0, y0 - 0.6);
          front.lineTo(x1, y1 - 0.6);
          front.strokePath();
        }
      }
    }

    // B. Spring ascent shimmering emerald-gold aura & delicate rising wind ribbons
    if (this.springAscentActive && this.vy < -25) {
      const upStrength = Phaser.Math.Clamp(-this.vy / 460, 0.2, 1);
      const pulse = 0.75 + 0.25 * Math.sin(t * 18);

      back.fillStyle(0x34d399, 0.14 * upStrength * pulse);
      back.fillEllipse(px, py - 20, 32, 46);
      back.fillStyle(0xfde68a, 0.12 * upStrength * pulse);
      back.fillEllipse(px, py - 14, 22, 34);

      for (let i = 0; i < 4; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const phase = (t * 5.4 + i * 0.25) % 1;
        const rx = px + side * (11 + (i < 2 ? 0 : 8));
        const ryTop = py - 30 + phase * 38;
        const len = 16 + upStrength * 22;
        const a = Math.sin(phase * Math.PI) * 0.48 * upStrength;
        const baseCol = i % 2 === 0 ? 0x6ee7b7 : 0xfef3c7;
        const tipCol = i % 2 === 0 ? 0x34d399 : 0xfde68a;
        this.drawTaperedWindStream(
          i < 2 ? front : back,
          rx,
          ryTop,
          ryTop + len,
          0.65,
          baseCol,
          tipCol,
          a,
          1.8 * side,
          t * 5 + i * 1.7
        );
      }
    }
  }

  private renderPoisonPlatformEffects(): void {
    const g = this.poisonFxGfx;
    if (!g) return;
    g.clear();

    const showFx =
      this.screen === 'playing' ||
      this.screen === 'paused' ||
      this.screen === 'artifact' ||
      this.screen === 'hut';
    if (!showFx) return;

    const cam = this.cameras?.main;
    const minY = (cam ? cam.scrollY : this.camScrollY) - 80;
    const maxY = (cam ? cam.scrollY + cam.height : this.camScrollY + 900) + 80;
    const t = this.poisonAnimTime;

    for (const p of this.platforms) {
      if (p.destroyed) continue;
      if (p.y < minY || p.y > maxY) continue;

      const phase = p.floor * 1.37 + p.lane * 2.11;

      if (p.kind === 'poison') {
        const pulse = 0.78 + 0.22 * Math.sin(t * 3.8 + phase);
        const basinW = p.w * 0.84;

        // 1. Soft fluorescent magenta-violet glow hovering above the poison basin
        g.fillStyle(0xe838ff, 0.16 * pulse);
        g.fillEllipse(p.x, p.y - 2, basinW * 1.06, 18);

        // 2. Crisp vivid toxic surface shimmer right along the liquid top
        g.fillStyle(0xff66ff, 0.24 * pulse);
        g.fillEllipse(p.x, p.y - 1, basinW * 0.78, 7.5);

        // 3. Three animated rising toxic bubbles with bright specular highlights
        for (let b = 0; b < 3; b++) {
          const bp = (t * (0.62 + b * 0.14) + phase * 0.31 + b * 0.37) % 1;
          const bx = p.x + ((b - 1) * 0.27 + Math.sin(t * 2.4 + phase + b * 2.1) * 0.06) * basinW;
          const by = p.y - 2 - bp * 16;
          const br = (2.1 + (b % 2) * 0.9) * (0.65 + 0.55 * Math.sin(bp * Math.PI));
          const alpha = bp < 0.15 ? bp / 0.15 : bp > 0.82 ? (1 - bp) / 0.18 : 1;

          // Outer neon-magenta bubble body
          g.fillStyle(0xf052ff, 0.52 * alpha);
          g.fillCircle(bx, by, br);
          g.lineStyle(1.1, 0xffb3ff, 0.85 * alpha);
          g.strokeCircle(bx, by, br);
          // Tiny white-lilac specular glint
          g.fillStyle(0xffe6ff, 0.92 * alpha);
          g.fillCircle(bx - br * 0.3, by - br * 0.3, Math.max(0.7, br * 0.3));
        }
      } else if (p.kind === 'lantern') {
        // Warm flickering bonfire & wrought-iron lantern glow + drifting golden embers
        const flicker = 0.82 + 0.18 * Math.sin(t * 7.4 + phase) + 0.08 * Math.sin(t * 15.3 + phase);
        const litBoost = p.lanternLit ? 1.32 : 1.0;

        g.fillStyle(0xf59e0b, 0.16 * flicker * litBoost);
        g.fillCircle(p.x, p.y - 8, 28 * litBoost);
        g.fillStyle(0xfde68a, 0.24 * flicker * litBoost);
        g.fillCircle(p.x - 9, p.y - 10, 12 * litBoost);
        g.fillCircle(p.x + 8, p.y - 6, 10 * litBoost);

        for (let e = 0; e < 3; e++) {
          const ep = (t * (0.52 + e * 0.13) + phase * 0.23 + e * 0.33) % 1;
          const ex = p.x + (e - 1) * 11 + Math.sin(t * 3.1 + phase + e * 2.3) * 4;
          const ey = p.y - 6 - ep * 22;
          const ea = (ep < 0.2 ? ep / 0.2 : 1 - ep) * 0.85;
          g.fillStyle(e === 0 ? 0xfffbeb : 0xfbbf24, ea);
          g.fillCircle(ex, ey, 1.3 + (e % 2) * 0.5);
        }
      } else if (p.kind === 'moving') {
        // Luminous pale cyan-turquoise rail pulse & subtle horizontal guide shimmer
        const isMoving = p.moveState === 'moving';
        const pulse = 0.72 + 0.28 * Math.sin(t * (isMoving ? 14 : 4.2) + phase);
        const glowAlpha = isMoving ? 0.50 * pulse : 0.28 * pulse;
        g.fillStyle(0x2dd4bf, glowAlpha * 0.65);
        g.fillEllipse(p.x, p.y + 4, p.w * (isMoving ? 1.04 : 0.88), isMoving ? 14 : 9.5);
        g.fillStyle(0x67e8f9, glowAlpha);
        g.fillEllipse(p.x, p.y + 8, p.w * (isMoving ? 0.96 : 0.78), isMoving ? 8.5 : 5.5);
        // Subtle horizontal luminous rim line along the rail
        g.lineStyle(1.4, 0xa5f3fc, (isMoving ? 0.78 : 0.42) * pulse);
        g.beginPath();
        g.moveTo(p.x - p.w * 0.36, p.y + 8);
        g.lineTo(p.x + p.w * 0.36, p.y + 8);
        g.strokePath();
        if (isMoving) {
          const dir = p.moveDir ?? 1;
          g.lineStyle(2.0, 0x67e8f9, 0.72 * pulse);
          g.beginPath();
          g.moveTo(p.x - dir * (p.w * 0.46), p.y + 8);
          g.lineTo(p.x - dir * (p.w * 0.46 + 20), p.y + 8);
          g.strokePath();
        }
      }
    }
  }

  private renderPlayerArtifactEffects(): void {
    this.renderPoisonPlatformEffects();
    if (!this.playerFxBackGfx || !this.playerFxFrontGfx) return;
    this.playerFxBackGfx.clear();
    this.playerFxFrontGfx.clear();

    const showFx =
      this.screen === 'playing' ||
      this.screen === 'paused' ||
      this.screen === 'artifact' ||
      this.screen === 'hut';
    if (!showFx || !this.playerSprite?.visible) {
      this.hideFallTrailSprites();
      return;
    }

    const px = this.px;
    const py = this.py;
    const dir = this.facing; // 1 = right, -1 = left
    const t = this.runTime;
    const back = this.playerFxBackGfx;
    const front = this.playerFxFrontGfx;

    // 0. Velocity-scaled fall airflow & spring ascent aura
    this.renderFallAndAscentEffects(back, front);

    // 1. Strong Magnet: pulsing inward-pulling magnetic waves & attraction streaks
    if (this.hasArtifact('strong_magnet')) {
      const cx = px;
      const cy = py - PLAYER_BODY_H * 0.54;
      for (let i = 0; i < 2; i++) {
        const phase = (t * 0.85 + i * 0.5) % 1;
        const radius = 44 - phase * 28;
        const alpha = Math.sin(phase * Math.PI) * 0.34;
        back.lineStyle(1.4, i === 0 ? 0x7dd3fc : 0xa5b4fc, alpha);
        back.strokeCircle(cx, cy, radius);
      }
      // Subtle converging pull streaks
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + t * 0.65;
        const p = (t * 1.15 + k * 0.17) % 1;
        const rOuter = 40 - p * 22;
        const rInner = Math.max(12, rOuter - 7);
        const a = Math.sin(p * Math.PI) * 0.48;
        back.lineStyle(1.2, 0xbae6fd, a);
        back.beginPath();
        back.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
        back.lineTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
        back.strokePath();
      }
    }

    // 2. Double Shoes (バイバイシューズ): soft golden glow & subtle sparkles at feet
    if (this.hasArtifact('double_shoes')) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      back.fillStyle(0xf59e0b, 0.16 + pulse * 0.1);
      back.fillEllipse(px, py - 2, 34 + pulse * 4, 11);
      back.fillStyle(0xfde68a, 0.24 + pulse * 0.12);
      back.fillEllipse(px, py - 2, 22 + pulse * 2, 7);
      front.fillStyle(0xfffbeb, 0.22 + pulse * 0.1);
      front.fillEllipse(px, py - 2, 14, 4);

      for (let i = 0; i < 4; i++) {
        const sp = (t * 1.1 + i * 0.25) % 1;
        const sx = px + Math.sin(t * 2.4 + i * 1.9) * 11;
        const sy = py - 2 - sp * 14;
        const sa = Math.sin(sp * Math.PI) * 0.72;
        front.fillStyle(0xfef08a, sa);
        front.fillCircle(sx, sy, 1.35);
      }
    }

    // 3. Wing Shoes (ウィングシューズ): dainty translucent wings at heels, oriented by facing
    if (this.hasArtifact('wing_shoes')) {
      const flapSpeed = this.grounded ? 7.5 : 16.5;
      const flapAmp = this.grounded ? 0.18 : 0.34;
      const flapRad = -0.15 + Math.sin(t * flapSpeed) * flapAmp;
      // Far ankle wing (behind sprite)
      this.drawAnkleWing(back, px - dir * 3.5, py - 7.5, dir, flapRad * 0.85 - 0.08, 0.86, 0.32);
      // Near ankle wing (in front of sprite)
      this.drawAnkleWing(front, px - dir * 6.5, py - 6.0, dir, flapRad, 1.0, 0.46);
    }

    // 4. Overhead small relic icons (Iron Shoes, Gold Ring, Night Scope, Spike Shoes)
    const overheadIds: Array<'iron_shoes' | 'gold_ring' | 'night_scope' | 'spike_shoes'> = [];
    if (this.hasArtifact('iron_shoes')) overheadIds.push('iron_shoes');
    if (this.hasArtifact('gold_ring')) overheadIds.push('gold_ring');
    if (this.hasArtifact('night_scope')) overheadIds.push('night_scope');
    if (this.hasArtifact('spike_shoes')) overheadIds.push('spike_shoes');

    if (overheadIds.length > 0) {
      const spacing = 16;
      const startX = px - ((overheadIds.length - 1) * spacing) / 2;
      const baseY = py - 61 + Math.sin(t * 3.6) * 1.5;

      for (let i = 0; i < overheadIds.length; i++) {
        const ix = startX + i * spacing;
        const iy = baseY;
        const id = overheadIds[i];
        this.drawOverheadRelicIcon(front, id, ix, iy, dir);
      }
    }
  }

  private drawAnkleWing(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    dir: number,
    flapRad: number,
    scale: number,
    fillAlpha: number
  ): void {
    const cos = Math.cos(flapRad);
    const sin = Math.sin(flapRad);
    const pt = (lx: number, ly: number): { x: number; y: number } => {
      const sx = lx * scale;
      const sy = ly * scale;
      const rx = sx * cos - sy * sin;
      const ry = sx * sin + sy * cos;
      return { x: ox - dir * rx, y: oy + ry };
    };

    // Main upper translucent feather
    const p0 = pt(0, 0);
    const p1 = pt(6.5, -5.5);
    const p2 = pt(13.5, -6.5);
    const p3 = pt(10.5, -1.5);
    const p4 = pt(12.0, 0.5);
    const p5 = pt(6.5, 1.5);
    const p6 = pt(8.5, 3.2);
    const p7 = pt(2.5, 2.6);

    g.fillStyle(0xe0f2fe, fillAlpha);
    g.beginPath();
    g.moveTo(p0.x, p0.y);
    g.lineTo(p1.x, p1.y);
    g.lineTo(p2.x, p2.y);
    g.lineTo(p3.x, p3.y);
    g.lineTo(p4.x, p4.y);
    g.lineTo(p5.x, p5.y);
    g.lineTo(p6.x, p6.y);
    g.lineTo(p7.x, p7.y);
    g.closePath();
    g.fillPath();

    g.lineStyle(1.0, 0xffffff, Math.min(0.85, fillAlpha + 0.32));
    g.strokePath();

    // Inner delicate feather vein
    const vEnd = pt(9.5, -3.5);
    g.lineStyle(0.75, 0xbae6fd, Math.min(0.7, fillAlpha + 0.2));
    g.beginPath();
    g.moveTo(p0.x, p0.y);
    g.lineTo(vEnd.x, vEnd.y);
    g.strokePath();
  }

  private drawOverheadRelicIcon(
    g: Phaser.GameObjects.Graphics,
    id: 'iron_shoes' | 'gold_ring' | 'night_scope' | 'spike_shoes',
    x: number,
    y: number,
    dir: number
  ): void {
    const rimColors: Record<typeof id, number> = {
      iron_shoes: 0x94a3b8,
      gold_ring: 0xfbbf24,
      night_scope: 0x34d399,
      spike_shoes: 0xf59e0b,
    };

    // Subtle dark circular backing for crisp readability
    g.fillStyle(0x110e1d, 0.62);
    g.fillCircle(x, y, 7.2);
    g.lineStyle(0.9, rimColors[id], 0.72);
    g.strokeCircle(x, y, 7.2);

    if (id === 'iron_shoes') {
      // Weight mark (重り)
      g.lineStyle(1.2, 0xcbd5e1, 0.95);
      g.strokeCircle(x, y - 3.2, 1.6);
      g.fillStyle(0x64748b, 1);
      g.beginPath();
      g.moveTo(x - 2.6, y - 1.6);
      g.lineTo(x + 2.6, y - 1.6);
      g.lineTo(x + 4.0, y + 3.6);
      g.lineTo(x - 4.0, y + 3.6);
      g.closePath();
      g.fillPath();
      g.lineStyle(0.8, 0xe2e8f0, 0.9);
      g.strokePath();
      return;
    }

    if (id === 'gold_ring') {
      // Gold Ring (ゴールドリング)
      g.lineStyle(2.0, 0xfbbf24, 1);
      g.strokeCircle(x, y + 0.8, 3.3);
      g.lineStyle(0.8, 0xfef08a, 0.95);
      g.strokeCircle(x, y + 0.8, 2.5);
      // Small gleaming gem at top
      g.fillStyle(0xe0f2fe, 1);
      g.fillTriangle(x, y - 4.4, x - 1.7, y - 2.4, x + 1.7, y - 2.4);
      return;
    }

    if (id === 'night_scope') {
      // Night Scope (ナイトスコープ)
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(x - 5.0, y - 2.4, 10.0, 4.8, 2);
      g.fillStyle(0x10b981, 1);
      g.fillCircle(x - 2.3, y, 1.8);
      g.fillCircle(x + 2.3, y, 1.8);
      g.fillStyle(0xa7f3d0, 1);
      g.fillCircle(x - 2.7, y - 0.5, 0.65);
      g.fillCircle(x + 1.9, y - 0.5, 0.65);
      return;
    }

    // Spike Shoes (スパイクシューズ): small boot facing dir with 3 sole spikes
    const bx = (lx: number) => x + dir * lx;
    g.fillStyle(0xb45309, 1);
    g.beginPath();
    g.moveTo(bx(-3.5), y - 3.6);
    g.lineTo(bx(0.4), y - 3.6);
    g.lineTo(bx(0.8), y - 0.4);
    g.lineTo(bx(4.2), y + 0.2);
    g.lineTo(bx(4.2), y + 2.2);
    g.lineTo(bx(-3.5), y + 2.2);
    g.closePath();
    g.fillPath();
    g.lineStyle(0.8, 0xfde68a, 0.85);
    g.strokePath();
    // 3 metallic spikes along bottom sole
    g.fillStyle(0xf8fafc, 1);
    for (const sx of [-2.4, 0.3, 2.8]) {
      g.fillTriangle(bx(sx - 0.9), y + 2.2, bx(sx + 0.9), y + 2.2, bx(sx), y + 4.4);
    }
  }

  private playPlayerAnim(name: string): void {
    if (!this.animsLoaded || !this.anims.exists(name)) {
      this.playerSprite.setOrigin(0.5, 1.0);
      return;
    }
    if (this.currentAnim === name) return;
    this.currentAnim = name;
    const meta = this.animMeta[name];
    const origin = meta?.origin ?? [0.5, 0.92];
    this.playerSprite.setOrigin(origin[0], origin[1]);
    this.playerSprite.setScale(1);
    this.playerSprite.setAngle(0);
    this.playerSprite.anims.timeScale = 1;
    this.playerSprite.play(name, true);
  }

  private updateDarknessMask(): void {
    // Mystic Scholar is permanently immune to darkness; Night Scope, Flash, & Debug override also clear darkness
    if (
      this.debugOverrides.disableDarkness ||
      this.hasArtifact('night_scope') ||
      this.selectedChar === 'mystic_scholar' ||
      this.isFlashActive()
    ) {
      this.darknessImg.setVisible(false);
      return;
    }

    const alpha = Math.min(1.0, 0.2 + this.currentFloor * 0.012);
    this.darknessImg.setVisible(true);

    const ctx = this.darknessCanvas.getContext();
    const cw = 180;
    const ch = 400;
    ctx.clearRect(0, 0, cw, ch);

    const [dr, dg, db] = this.currentBiome.darknessRgb;
    const [lr, lg, lb] = this.currentBiome.lanternRgb;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, cw, ch);

    const px = (this.px / WORLD_W) * cw;
    const py = ((this.py - PLAYER_BODY_H * 0.5 - this.camScrollY) / this.viewWorldH) * ch;
    const lanternBoostFrac =
      this.lanternBoostTimer > 0 ? Math.min(1, this.lanternBoostTimer / 1.0) : 0;
    const worldRadius =
      Math.max(120, 300 + this.saveMgr.data.upgrades.light * 8 - this.currentFloor * 0.5) +
      lanternBoostFrac * 175;
    const r = (worldRadius / WORLD_W) * cw;

    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createRadialGradient(px, py, r * 0.36, px, py, r);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.8)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    // Punch warm local glow pools around visible Lantern platforms so they beckon in the dark
    const viewTop = this.camScrollY - 60;
    const viewBottom = this.camScrollY + this.viewWorldH + 60;
    const visibleLanterns: Array<{ lx: number; ly: number; lr: number; lit: boolean }> = [];
    for (const p of this.platforms) {
      if (p.destroyed || p.kind !== 'lantern') continue;
      if (p.y < viewTop || p.y > viewBottom) continue;
      const lx = (p.x / WORLD_W) * cw;
      const ly = ((p.y - 10 - this.camScrollY) / this.viewWorldH) * ch;
      const lrWorld = p.lanternLit ? 96 : 68;
      const lrPx = (lrWorld / WORLD_W) * cw;
      visibleLanterns.push({ lx, ly, lr: lrPx, lit: Boolean(p.lanternLit) });

      const lgd = ctx.createRadialGradient(lx, ly, lrPx * 0.18, lx, ly, lrPx);
      lgd.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
      lgd.addColorStop(0.6, 'rgba(0, 0, 0, 0.45)');
      lgd.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lgd;
      ctx.beginPath();
      ctx.arc(lx, ly, lrPx, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    const warmAlphaCore = 0.2 + lanternBoostFrac * 0.14;
    const warmAlphaMid = 0.08 + lanternBoostFrac * 0.08;
    const warm = ctx.createRadialGradient(px, py, 2, px, py, r * 0.72);
    warm.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${warmAlphaCore.toFixed(3)})`);
    warm.addColorStop(0.55, `rgba(${lr}, ${lg}, ${lb}, ${warmAlphaMid.toFixed(3)})`);
    warm.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    for (const ln of visibleLanterns) {
      const wg = ctx.createRadialGradient(ln.lx, ln.ly, 1, ln.lx, ln.ly, ln.lr * 0.78);
      wg.addColorStop(0, `rgba(255, 212, 128, ${ln.lit ? 0.26 : 0.18})`);
      wg.addColorStop(0.55, `rgba(245, 166, 35, ${ln.lit ? 0.11 : 0.07})`);
      wg.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(ln.lx, ln.ly, ln.lr * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }

    this.darknessCanvas.refresh();
  }

  private emitBurst(x: number, y: number, color: number, count: number): void {
    if (!this.hasDotTex) return;
    const emitter = this.add.particles(x, y, 'fx_dot', {
      speed: { min: 35, max: 130 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.95, end: 0 },
      lifespan: { min: 220, max: 420 },
      tint: color,
      gravityY: 220,
      emitting: false,
    });
    emitter.setDepth(55);
    emitter.explode(count);
    this.time.delayedCall(460, () => emitter.destroy());
  }

  private spawnFloatText(x: number, y: number, msg: string, color: string, size = 13): void {
    const text = this.add.text(x, y, msg, {
      fontFamily: 'VarelaStory, Hiragino Maru Gothic ProN, Yu Gothic, sans-serif',
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: '#0e0a18',
      strokeThickness: 4,
    });
    text.setOrigin(0.5);
    text.setDepth(70);
    this.floats.push({ text, vy: -42, life: 0.85, maxLife: 0.85 });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.text.y += f.vy * dt;
      f.text.alpha = Math.max(0, f.life / f.maxLife);
      if (f.life <= 0) {
        f.text.destroy();
        this.floats.splice(i, 1);
      }
    }
  }

  private triggerShake(amp: number, dur: number): void {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTimer = Math.max(this.shakeTimer, dur);
  }

  private bankRunAndSave(): CharacterId[] {
    this.saveMgr.data.coins += this.runCoins;
    for (let t = 0; t < RESONANCE_TIER_COUNT; t++) {
      const add = this.runShardsByTier[t] || 0;
      if (add > 0) {
        this.saveMgr.data.shardsByTier[t] = Math.min(
          SHARDS_PER_FLUTE,
          (this.saveMgr.data.shardsByTier[t] || 0) + add
        );
      }
    }
    this.runShardsByTier.fill(0);
    if (this.currentFloor > this.saveMgr.data.bestFloor) {
      this.saveMgr.data.bestFloor = this.currentFloor;
    }
    this.saveMgr.recordCharacterFloor(this.selectedChar, this.currentFloor);
    const newlyUnlocked = this.saveMgr.unlockByFloorAchievement(this.saveMgr.data.bestFloor);
    void this.saveMgr.save();
    return newlyUnlocked;
  }

  private computeNewAreaLabel(floor: number, previousBestFloor: number, victory: boolean): string | undefined {
    if (victory && previousBestFloor < TARGET_FLOOR) {
      return `B${TARGET_FLOOR}層「深淵の最奥」`;
    }
    const prevTier = Math.floor(Math.max(0, previousBestFloor) / 100);
    const currTier = Math.min(BIOME_THEMES.length - 1, Math.floor(Math.max(0, floor) / 100));
    if (floor >= 100 && currTier > prevTier) {
      const tierFloor = currTier * 100;
      const biomeName = BIOME_THEMES[currTier]?.name ?? '';
      return biomeName ? `B${tierFloor}層「${biomeName}」` : `B${tierFloor}層`;
    }
    return undefined;
  }

  private triggerGameOver(): void {
    this.screen = 'gameover';
    this.activePointers.clear();
    this.playerFxBackGfx?.clear();
    this.playerFxFrontGfx?.clear();
    this.worldFxGfx?.clear();
    this.hideFallTrailSprites();
    this.audio.playSfx('gameover');
    const previousBestFloor = this.runStartBestFloor;
    const isNewBest = this.currentFloor > previousBestFloor && this.currentFloor > 0;
    const newAreaLabel = this.computeNewAreaLabel(this.currentFloor, previousBestFloor, false);
    const unlockedIds = this.bankRunAndSave();
    const charDef = CHARACTER_MAP[this.selectedChar];
    const charLabel = charDef?.nameRubyHtml ?? charDef?.name ?? '冒険者';
    const deathCauseHtml = `${charLabel}は${this.lastDeathCauseVerb}`;
    this.ui.showResult({
      victory: false,
      floor: this.currentFloor,
      previousBestFloor,
      bestFloor: this.saveMgr.data.bestFloor,
      runCoins: this.runCoins,
      runShards: this.runShards,
      maxCombo: this.maxCombo,
      isNewBest,
      newAreaLabel,
      newlyUnlockedIds: unlockedIds,
      deathCauseHtml,
      lastDamage: this.lastDamageTaken,
    });
  }

  private triggerVictory(): void {
    this.screen = 'victory';
    this.activePointers.clear();
    this.playerFxBackGfx?.clear();
    this.playerFxFrontGfx?.clear();
    this.worldFxGfx?.clear();
    this.hideFallTrailSprites();
    this.runCoins += this.computeCoinGain(200);
    this.currentFloor = TARGET_FLOOR;
    this.audio.playSfx('victory');
    const previousBestFloor = this.runStartBestFloor;
    const isNewBest = TARGET_FLOOR > previousBestFloor;
    const newAreaLabel = this.computeNewAreaLabel(TARGET_FLOOR, previousBestFloor, true);
    const unlockedIds = this.bankRunAndSave();
    this.ui.showResult({
      victory: true,
      floor: TARGET_FLOOR,
      previousBestFloor,
      bestFloor: this.saveMgr.data.bestFloor,
      runCoins: this.runCoins,
      runShards: this.runShards,
      maxCombo: this.maxCombo,
      isNewBest,
      newAreaLabel,
      newlyUnlockedIds: unlockedIds,
    });
  }

  private syncHud(): void {
    const def = CHARACTER_MAP[this.selectedChar];
    this.ui.updateHud({
      floor: this.currentFloor,
      hp: this.hp,
      maxHp: this.maxHp,
      combo: this.combo,
      maxCombo: this.maxCombo,
      runCoins: this.runCoins,
      runShards: this.runShards,
      artifacts: this.artifactList,
      characterId: this.selectedChar,
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: def?.skillCooldown ?? 0,
      skillActiveTimer: this.skillActiveTimer,
      skillDuration: def?.skillDuration ?? 0,
      starSpiritReviveReady: this.starSpiritReviveReady,
    });
  }

  public getStateSnapshot(): GameStateSnapshot {
    const shardsSnapshot = this.saveMgr.data.shardsByTier.map((_, t) => this.getTotalShards(t));
    const flutesSnapshot = [...this.saveMgr.data.flutesByTier];
    return {
      screen: this.screen,
      score: this.currentFloor * 10 + this.runCoins,
      floor: this.currentFloor,
      lives: this.hp > 0 ? 1 : 0,
      hp: this.hp,
      maxHp: this.maxHp,
      combo: this.combo,
      coins: this.runCoins,
      totalCoins: this.saveMgr.data.coins,
      runShards: this.runShards,
      stoneShards: getTotalShardsCount(shardsSnapshot),
      stoneFlutes: getTotalFlutesCount(flutesSnapshot),
      shardsByTier: shardsSnapshot,
      flutesByTier: flutesSnapshot,
      rebirthCount: this.saveMgr.data.rebirthCount,
      coinMultiplier: getRebirthCoinMultiplier(this.saveMgr.data.rebirthCount),
      characterId: this.selectedChar,
      unlockedCharacters: [...this.saveMgr.data.unlockedCharacters],
      skillCooldown: Math.round(this.skillCooldown * 10) / 10,
      skillActiveTimer: Math.round(this.skillActiveTimer * 10) / 10,
      artifacts: [...this.artifactList],
      activeToast: this.ui.getActiveToast(),
      activeAreaBanner: this.ui.getActiveAreaBanner(),
      player: {
        x: Math.round(this.px * 10) / 10,
        y: Math.round(this.py * 10) / 10,
        vx: Math.round(this.vx * 10) / 10,
        vy: Math.round(this.vy * 10) / 10,
        grounded: this.grounded,
      },
      ceilingY: Math.round(this.ceilingY * 10) / 10,
      ready: this.ready,
    };
  }

  public getDebugSnapshot(): DebugSnapshot {
    const tier = Math.max(0, Math.min(BIOME_THEMES.length - 1, Math.floor(this.currentFloor / 100)));
    const biome = BIOME_THEMES[tier] ?? BIOME_THEMES[0];
    const specialProb =
      this.currentFloor <= 10 ? 0 : Math.min(0.6, 0.1 + this.currentFloor / 1000);
    const depthMult =
      1 + this.currentFloor * 0.05 + Math.pow(1.5, Math.floor(this.currentFloor / 100));
    const defReduction = Math.min(
      0.9,
      (this.hasArtifact('gold_ring') ? 0.3 : 0) + this.saveMgr.data.upgrades.defense * 0.006
    );
    const shardsSnapshot = this.saveMgr.data.shardsByTier.map((_, t) => this.getTotalShards(t));
    const flutesSnapshot = this.saveMgr.data.flutesByTier;

    return {
      screen: this.screen,
      fps: Math.round(this.fpsEstimate),
      floor: this.currentFloor,
      biomeTier: tier,
      biomeName: biome.name,
      bgmTheme: this.audio.getCurrentBgmThemeName(),
      px: Math.round(this.px * 10) / 10,
      py: Math.round(this.py * 10) / 10,
      vx: Math.round(this.vx * 10) / 10,
      vy: Math.round(this.vy * 10) / 10,
      grounded: this.grounded,
      hp: Math.round(this.hp * 10) / 10,
      maxHp: this.maxHp,
      invulnTimer: Math.round(this.invulnTimer * 100) / 100,
      combo: this.combo,
      comboTimer: Math.round(this.comboTimer * 100) / 100,
      ceilingY: Math.round(this.ceilingY * 10) / 10,
      ceilingDist: Math.round((this.py - this.ceilingY) * 10) / 10,
      runCoins: this.runCoins,
      totalCoins: this.saveMgr.data.coins,
      coinMultiplier: getRebirthCoinMultiplier(this.saveMgr.data.rebirthCount),
      rebirthCount: this.saveMgr.data.rebirthCount,
      standingPlatformKind: this.grounded && this.standingPlat ? this.standingPlat.kind : 'none',
      specialPlatformProb: Math.round(specialProb * 1000) / 10,
      depthMult: Math.round(depthMult * 100) / 100,
      defReduction: Math.round(defReduction * 1000) / 10,
      artifacts: [...this.artifactList],
      totalShards: getTotalShardsCount(shardsSnapshot),
      tierShards: shardsSnapshot[tier] || 0,
      totalFlutes: getTotalFlutesCount(flutesSnapshot),
      characterId: this.selectedChar,
      skillCooldown: Math.round(this.skillCooldown * 10) / 10,
      skillActiveTimer: Math.round(this.skillActiveTimer * 10) / 10,
      runTime: Math.round(this.runTime * 10) / 10,
    };
  }
}
