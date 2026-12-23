export const APP_VERSION = 'v1.0.0';

export type GameScreen =
  | 'title'
  | 'audio_setup'
  | 'opening'
  | 'base'
  | 'tutorial'
  | 'playing'
  | 'artifact'
  | 'hut'
  | 'paused'
  | 'gameover'
  | 'victory';

export type PlatformKind =
  | 'normal'
  | 'crumble'
  | 'spring'
  | 'white_spike'
  | 'red_spike'
  | 'poison'
  | 'moving'
  | 'lantern';

export type CharacterId =
  | 'fox'
  | 'cyber_ninja'
  | 'mystic_scholar'
  | 'steampunk_adventurer'
  | 'elf_knight'
  | 'star_spirit';

export type SkillType = 'none' | 'passive_auto' | 'active';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  nameRubyHtml: string;
  subtitle: string;
  loreTag: string;
  loreDesc: string;
  hintFloor: number;
  hintRebirth?: number;
  unlockHint: string;
  unlockStory: string;
  memoryUnlockFloor: number;
  memoryFragment: string;
  portrait: string;
  textureKey: string;
  unlockCoins: number;
  unlockFloor: number;
  passiveDesc: string;
  skillType: SkillType;
  skillName: string | null;
  skillCooldown: number;
  skillDuration: number;
  skillDesc: string;
  drawbackDesc?: string;
  accentColor: string;
}

export const CHARACTER_DEFS: CharacterDef[] = [
  {
    id: 'fox',
    name: '灯火の狐旅人',
    nameRubyHtml: '<ruby>灯火<rt>ともしび</rt></ruby>の<ruby>狐旅人<rt>きつねたびびと</rt></ruby>',
    subtitle: '夢の呼び声に導かれし旅人・バランス型',
    loreTag: '主人公',
    loreDesc:
      '夢の奥で響く不思議な呼び声に導かれ、自らが何者かを知るため大穴へ飛び込んだ狐の旅人。',
    hintFloor: 0,
    unlockHint: '初期解放',
    unlockStory: '灯火を手に、未知なる深淵への旅が始まった。',
    memoryUnlockFloor: 200,
    memoryFragment:
      '焚き火の匂いを嗅ぐたび、見知らぬ誰かに頭を撫でられた温もりが蘇る。あの呼び声は、遠い昔に交わした約束の続きなのかもしれない。',
    portrait: 'assets/player_base.png',
    textureKey: 'player_fallback',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: 'クセがなく扱いやすい標準性能',
    skillType: 'none',
    skillName: null,
    skillCooldown: 0,
    skillDuration: 0,
    skillDesc: 'スキルなし',
    accentColor: '#c98842',
  },
  {
    id: 'cyber_ninja',
    name: '影縫いの黒猫',
    nameRubyHtml: '<ruby>影縫<rt>かげぬ</rt></ruby>いの<ruby>黒猫<rt>くろねこ</rt></ruby>',
    subtitle: '戻らぬ先人・高速回避型',
    loreTag: '戻らぬ人',
    loreDesc:
      'かつて呼び声を聴き深淵へ降りた隠密の黒猫。地上へ還れぬまま霧に魂を囚われ、闇の中で灯火を待ち続けている。',
    hintFloor: 50,
    unlockHint: 'B50〜100層付近で霧に囚われた魂を灯火で約2秒照らし解放する',
    unlockStory: '霧が晴れ、囚われていた「影縫いの黒猫」の魂が解放された！仲間として選択可能に！',
    memoryUnlockFloor: 300,
    memoryFragment:
      '霧に呑まれる直前、背後から誰かを庇って刃を折った記憶だけが残っている。今の主が灯火を掲げるたび、あの日の後悔が少しずつ解けていく。',
    portrait: 'assets/char_cyber_ninja.png',
    textureKey: 'char_cyber_ninja',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: '移動速度+30%',
    skillType: 'passive_auto',
    skillName: 'かわり身の術',
    skillCooldown: 60,
    skillDuration: 0,
    skillDesc: '被弾時に丸太を残してダメージ無効＋無敵1秒＆下方通常足場へ退避（CD60秒）',
    drawbackDesc: '代償：宝箱から「ローラーシューズ」が出現しない',
    accentColor: '#6b8cc7',
  },
  {
    id: 'mystic_scholar',
    name: '星詠みの梟賢者',
    nameRubyHtml: '<ruby>星詠<rt>ほしよ</rt></ruby>みの<ruby>梟賢者<rt>ふくろうけんじゃ</rt></ruby>',
    subtitle: '戻らぬ先人・暗闇無効＆全回収',
    loreTag: '戻らぬ人',
    loreDesc:
      '呼び声の正体を解き明かそうと深淵へ挑んだ梟の賢者。散り散りになった星屑の記憶を失い、深い暗闇に佇んでいる。',
    hintFloor: 200,
    unlockHint: 'B200〜280層で星屑の記憶を3つ集め、B285〜295層付近の魂に触れる',
    unlockStory: '3つの星屑が記憶を紡ぎ、「星詠みの梟賢者」の魂が解放された！仲間として選択可能に！',
    memoryUnlockFloor: 400,
    memoryFragment:
      '星屑の記録を繋ぎ合わせた先に見えたのは、大穴の底に眠る『繰り返される夜』の観測録。誰かが目覚めるまで、星は落ち続けるらしい。',
    portrait: 'assets/char_mystic_scholar.png',
    textureKey: 'char_mystic_scholar',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: '暗闇無効・画面内琥珀全回収・磁力+50px・宝箱も吸引',
    skillType: 'active',
    skillName: '閃光',
    skillCooldown: 50,
    skillDuration: 10,
    skillDesc: '10秒間、画面を最大輝度で照らす（CD50秒）',
    drawbackDesc: '代償：被ダメージ1.2倍・「ナイトスコープ」「ストロングマグネット」が出現しない',
    accentColor: '#9c7cd8',
  },
  {
    id: 'steampunk_adventurer',
    name: '古遺物の狸錬金術師',
    nameRubyHtml: '<ruby>古遺物<rt>こいぶつ</rt></ruby>の<ruby>狸錬金術師<rt>たぬきれんきんじゅつし</rt></ruby>',
    subtitle: '戻らぬ先人・琥珀特化型',
    loreTag: '戻らぬ人',
    loreDesc:
      '呼び声と古の秘宝を追って奈落へ潜った狸の錬金術師。古の工房のほとりで魂となり、同じ志を持つ旅人との出会いを待っている。',
    hintFloor: 400,
    unlockHint: 'B400〜500層付近（工房エリア周辺）で彷徨う魂と出会う',
    unlockStory: '工房のほとりで「古遺物の狸錬金術師」の魂と出会い解放された！仲間として選択可能に！',
    memoryUnlockFloor: 600,
    memoryFragment:
      '工房の炉に刻まれていたのは、かつて地上の村へ持ち帰るはずだった家族への土産話。琥珀の光は、忘れられた日々を閉じ込めるための器だった。',
    portrait: 'assets/char_steampunk.png',
    textureKey: 'char_steampunk',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: '記憶の琥珀の獲得量1.2〜1.7倍',
    skillType: 'active',
    skillName: '超磁力',
    skillCooldown: 50,
    skillDuration: 10,
    skillDesc: '10秒間、画面内の琥珀・欠片・ハートを超吸引（CD50秒）',
    drawbackDesc: '代償：宝箱から「バイバイシューズ」が出現しない',
    accentColor: '#c78c40',
  },
  {
    id: 'elf_knight',
    name: '茨冠の鹿騎士',
    nameRubyHtml: '<ruby>茨冠<rt>いばらかん</rt></ruby>の<ruby>鹿騎士<rt>しかきし</rt></ruby>',
    subtitle: '戻らぬ先人・鉄壁の守護型',
    loreTag: '戻らぬ人',
    loreDesc:
      '深淵の呼び声に応じ、生きた茨に抗い続けた孤高の鹿騎士。茨に縛られた魂となっても、その盾は後の旅人を護るため掲げられる。',
    hintFloor: 600,
    unlockHint: 'B600〜700層付近で茨に縛られた魂の傍に約2.5秒留まり茨を断つ',
    unlockStory: '生きた茨を断ち切り、「茨冠の鹿騎士」の魂を救出した！仲間として選択可能に！',
    memoryUnlockFloor: 750,
    memoryFragment:
      '茨が鎧を貫いても膝を折らなかったのは、後に続く小さな足音を守りたかったから。その盾の傷痕は、今も深淵の闇を退ける誓いの証だ。',
    portrait: 'assets/char_elf_knight.png',
    textureKey: 'char_elf_knight',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: '敵接触・落下ダメージ30%軽減',
    skillType: 'active',
    skillName: '聖なる盾',
    skillCooldown: 70,
    skillDuration: 10,
    skillDesc: '10秒間すべてのダメージを無効化（CD70秒）',
    drawbackDesc: '代償：宝箱から「ウィングシューズ」「ゴールドリング」が出現しない',
    accentColor: '#4da07a',
  },
  {
    id: 'star_spirit',
    name: '月影の星霊',
    nameRubyHtml: '<ruby>月影<rt>つきかげ</rt></ruby>の<ruby>星霊<rt>せいれい</rt></ruby>',
    subtitle: '呼び声の主（導き手）・時空の守護者',
    loreTag: '呼び声の主',
    loreDesc:
      '主人公を夢で呼んでいた張本人にして、深淵の秘密を知る案内人。幾度もの転生を経て深層へ至った旅人の前に、ついに真の姿を現す。',
    hintFloor: 800,
    hintRebirth: 7,
    unlockHint: '転生7回以上でB800層以深へ到達する',
    unlockStory:
      '✦ 啓示 ✦ 幾度もの転生を越え深淵へ至った旅人の前に、呼び声の主「月影の星霊」が真の姿を現した！',
    memoryUnlockFloor: 900,
    memoryFragment:
      '幾度も輪廻を見送り続けた果てに、ようやく呼び声へ応えてくれた旅人。大穴の最奥で待っているのは終焉ではなく、ずっと望んでいた『夜明けの記憶』だ。',
    portrait: 'assets/char_star_spirit.png',
    textureKey: 'char_star_spirit',
    unlockCoins: 0,
    unlockFloor: 0,
    passiveDesc: '落下速度半減・落下ダメ無効・トゲ半減・星霊の祈り（致死ダメ1回耐え）',
    skillType: 'active',
    skillName: '時間停止',
    skillCooldown: 100,
    skillDuration: 20,
    skillDesc: '20秒間、敵や罠（天井・崩れ・毒・トゲ）を停止（CD100秒）',
    drawbackDesc: '代償：敵ダメ2倍・宝箱出現なし',
    accentColor: '#8d87e6',
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterDef> = Object.fromEntries(
  CHARACTER_DEFS.map((c) => [c.id, c])
) as Record<CharacterId, CharacterDef>;

export interface ResonanceTierDef {
  tier: number;
  colorName: string;
  minFloor: number;
  maxFloor: number;
  workshopFloor: number;
  craftCost: number;
  fillHex: string | null;
  fillColor: number | null;
  isDashed: boolean;
  isPulsing: boolean;
  shardName: string;
  fluteName: string;
  craftLabel: string;
}

const RAW_TIERS: Array<{
  colorName: string;
  craftCost: number;
  fillHex: string | null;
  fillColor: number | null;
  isDashed?: boolean;
  isPulsing?: boolean;
}> = [
  { colorName: '透', craftCost: 200, fillHex: null, fillColor: null, isDashed: true },
  { colorName: '灰', craftCost: 300, fillHex: '#aaaaaa', fillColor: 0xaaaaaa },
  { colorName: '茶', craftCost: 500, fillHex: '#8b4513', fillColor: 0x8b4513 },
  { colorName: '緑', craftCost: 800, fillHex: '#00ff00', fillColor: 0x00ff00 },
  { colorName: '橙', craftCost: 1200, fillHex: '#ff8800', fillColor: 0xff8800 },
  { colorName: '赤', craftCost: 1700, fillHex: '#ff0000', fillColor: 0xff0000 },
  { colorName: '青', craftCost: 2300, fillHex: '#0000ff', fillColor: 0x0000ff },
  { colorName: '紫', craftCost: 3000, fillHex: '#800080', fillColor: 0x800080 },
  { colorName: '黒', craftCost: 3800, fillHex: '#222222', fillColor: 0x222222, isPulsing: true },
  { colorName: '白', craftCost: 4700, fillHex: '#ffffff', fillColor: 0xffffff, isPulsing: true },
];

export const RESONANCE_TIERS: ResonanceTierDef[] = RAW_TIERS.map((raw, tier) => ({
  tier,
  colorName: raw.colorName,
  minFloor: tier * 100,
  maxFloor: tier * 100 + 99,
  workshopFloor: (tier + 1) * 100,
  craftCost: raw.craftCost,
  fillHex: raw.fillHex,
  fillColor: raw.fillColor,
  isDashed: Boolean(raw.isDashed),
  isPulsing: Boolean(raw.isPulsing),
  shardName: `■${raw.colorName}共鳴石ノ欠片`,
  fluteName: `■輪廻ノ${raw.colorName}笛`,
  craftLabel: `■${raw.colorName}石笛`,
}));

export const RESONANCE_TIER_COUNT = RESONANCE_TIERS.length;
export const SHARDS_PER_FLUTE = 10;
export const SHARDS_PER_AREA_SPAWN = 4;

export function getResonanceTierForFloor(floor: number): ResonanceTierDef {
  const idx = Math.max(0, Math.min(RESONANCE_TIER_COUNT - 1, Math.floor(Math.max(0, floor) / 100)));
  return RESONANCE_TIERS[idx];
}

export function getRequiredRebirthTier(rebirthCount: number): ResonanceTierDef {
  const idx = Math.max(0, Math.min(RESONANCE_TIER_COUNT - 1, Math.floor(Math.max(0, rebirthCount))));
  return RESONANCE_TIERS[idx];
}

export function getTotalShardsCount(shardsByTier: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < shardsByTier.length; i++) sum += shardsByTier[i] || 0;
  return sum;
}

export function getTotalFlutesCount(flutesByTier: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < flutesByTier.length; i++) sum += flutesByTier[i] || 0;
  return sum;
}

export function getRebirthCoinMultiplier(rebirthCount: number): number {
  const r = Math.max(0, rebirthCount);
  return Math.round((1 + r * 0.5 + r * r * 0.2) * 10) / 10;
}

export type ArtifactId =
  | 'gold_ring'
  | 'wing_shoes'
  | 'spike_shoes'
  | 'iron_shoes'
  | 'night_scope'
  | 'strong_magnet'
  | 'roller_shoes'
  | 'double_shoes'
  | 'bonus_coins'
  | 'bonus_heal';

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  shortName: string;
  icon: string;
  desc: string;
  isRelic: boolean; // true for the 8 core artifacts, false for fallback chest bonuses
}

export const CORE_ARTIFACTS: ArtifactDef[] = [
  {
    id: 'gold_ring',
    name: 'ゴールドリング',
    shortName: '金指輪',
    icon: '💍',
    desc: '受けるダメージを30%軽減する',
    isRelic: true,
  },
  {
    id: 'wing_shoes',
    name: 'ウィングシューズ',
    shortName: '翼靴',
    icon: '🪽',
    desc: '落下速度と落下ダメージを半減する',
    isRelic: true,
  },
  {
    id: 'spike_shoes',
    name: 'スパイクシューズ',
    shortName: '釘靴',
    icon: '🥾',
    desc: '赤トゲ・白トゲ足場のダメージを無効化する',
    isRelic: true,
  },
  {
    id: 'iron_shoes',
    name: 'アイアンシューズ',
    shortName: '鉄靴',
    icon: '⚓',
    desc: 'バネ足場の跳ね返りを無効化する',
    isRelic: true,
  },
  {
    id: 'night_scope',
    name: 'ナイトスコープ',
    shortName: '暗視鏡',
    icon: '🥽',
    desc: '深層の暗闇を完全に無効化する',
    isRelic: true,
  },
  {
    id: 'strong_magnet',
    name: 'ストロングマグネット',
    shortName: '強磁石',
    icon: '🧲',
    desc: '画面内の記憶の琥珀をすべて自動回収する',
    isRelic: true,
  },
  {
    id: 'roller_shoes',
    name: 'ローラーシューズ',
    shortName: '滑走靴',
    icon: '🛼',
    desc: '横移動の加速度と最大速度が+50%アップする',
    isRelic: true,
  },
  {
    id: 'double_shoes',
    name: 'バイバイシューズ',
    shortName: '倍々靴',
    icon: '✨',
    desc: '記憶の琥珀の獲得量が2倍になる',
    isRelic: true,
  },
];

export const CHARACTER_RESTRICTED_ARTIFACTS: Record<CharacterId, readonly ArtifactId[]> = {
  fox: [],
  cyber_ninja: ['roller_shoes'],
  mystic_scholar: ['night_scope', 'strong_magnet'],
  steampunk_adventurer: ['double_shoes'],
  elf_knight: ['wing_shoes', 'gold_ring'],
  star_spirit: [],
};

export const FALLBACK_CHEST_BONUSES: ArtifactDef[] = [
  {
    id: 'bonus_heal',
    name: '深淵の霊薬',
    shortName: '霊薬',
    icon: '🧪',
    desc: 'HPを全回復する',
    isRelic: false,
  },
  {
    id: 'bonus_coins',
    name: '黄金の秘宝',
    shortName: '秘宝',
    icon: '🔶',
    desc: '記憶の琥珀を40個獲得する',
    isRelic: false,
  },
];

export const ARTIFACT_MAP: Record<ArtifactId, ArtifactDef> = Object.fromEntries(
  [...CORE_ARTIFACTS, ...FALLBACK_CHEST_BONUSES].map((a) => [a.id, a])
) as Record<ArtifactId, ArtifactDef>;

export type UpgradeKey = 'hp' | 'defense' | 'light' | 'magnet';

export interface UpgradeDef {
  key: UpgradeKey;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  effectText: (level: number) => string;
}

export function getMaxHp(hpLevel: number): number {
  const lv = Math.max(0, Math.floor(hpLevel));
  return 10 + lv * 10 + lv * lv;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'hp',
    name: 'HP',
    maxLevel: 10,
    baseCost: 15,
    costStep: 12,
    effectText: (lv) => `最大HP ${getMaxHp(lv)}`,
  },
  {
    key: 'defense',
    name: '防御力',
    maxLevel: 10,
    baseCost: 20,
    costStep: 18,
    effectText: (lv) => `被ダメ -${(lv * 0.6).toFixed(1)}%`,
  },
  {
    key: 'light',
    name: '明るさ',
    maxLevel: 10,
    baseCost: 15,
    costStep: 14,
    effectText: (lv) => `基本視界 ${300 + lv * 8}px`,
  },
  {
    key: 'magnet',
    name: '磁力',
    maxLevel: 10,
    baseCost: 15,
    costStep: 14,
    effectText: (lv) => `吸引範囲 ${80 + lv * 5}px`,
  },
];

export function getUpgradeMaxLevel(_def: UpgradeDef, rebirthCount: number): number {
  return (Math.max(0, rebirthCount) + 1) * 10;
}

export function getUpgradeCost(_def: UpgradeDef, level: number): number {
  const lv = Math.max(0, Math.floor(level));
  return 10 + lv * 20 + Math.floor(Math.pow(lv, 1.8) * 5);
}

export type EnemyEncyclopediaId = 'wisp' | 'serpent' | 'living_briar';

export interface EnemyEncyclopediaDef {
  id: EnemyEncyclopediaId;
  name: string;
  reading: string;
  nameRubyHtml: string;
  iconSrc: string;
  appearanceFloors: string;
  damageInfo: string;
  behaviorSummary: string;
  loreDesc: string;
  accentColor: string;
}

export const ENEMY_ENCYCLOPEDIA_DEFS: EnemyEncyclopediaDef[] = [
  {
    id: 'wisp',
    name: '迷い灯',
    reading: 'まよいび',
    nameRubyHtml: '<ruby>迷<rt>まよ</rt></ruby>い<ruby>灯<rt>び</rt></ruby>',
    iconSrc: 'assets/enemy_wisp.png',
    appearanceFloors: 'B100層〜',
    damageInfo: '基本ダメージ5（深度・防御力で変動）＋ノックバック',
    behaviorSummary: '空間を不規則に揺蕩う浮遊霊。左右の壁と上下範囲を往復しながら彷徨う。',
    loreDesc:
      '深淵で道を見失った魂の残滓。淡い燐光を放ちながら空間を漂い、触れた旅人の魂を灼く。',
    accentColor: '#7dd3fc',
  },
  {
    id: 'serpent',
    name: '茨喰みの大蛇',
    reading: 'いばらばみのおおじゃ',
    nameRubyHtml: '<ruby>茨喰<rt>いばらば</rt></ruby>みの<ruby>大蛇<rt>おおじゃ</rt></ruby>',
    iconSrc: 'assets/enemy_serpent_head.png',
    appearanceFloors: 'B300層〜',
    damageInfo: '基本ダメージ20（深度・防御力で変動）＋強ノックバック',
    behaviorSummary:
      '壁際から紅い霧と眼光で予兆（約2秒）を示した後、雄叫びとともに横一文字へ高速突進する。',
    loreDesc:
      '深層に棲まう骨と茨の巨大な蛇。壁際から紅い霧が湧き上がったら、その階層から素早く離脱すべし。',
    accentColor: '#f87171',
  },
  {
    id: 'living_briar',
    name: '生きた茨',
    reading: 'いきたいばら',
    nameRubyHtml: '<ruby>生<rt>い</rt></ruby>きた<ruby>茨<rt>いばら</rt></ruby>',
    iconSrc: 'assets/ceiling_spikes.png',
    appearanceFloors: '全階層（頭上から迫る）',
    damageInfo: '接触時：最大HPの35%割合ダメージ（防御貫通・1秒間隔）',
    behaviorSummary:
      '頭上から絶えず迫り来る深淵の蓋。深く潜るほど速度が増し、接近すると心音と赤い警告が鳴り響く。',
    loreDesc:
      '大穴の災厄を封じるため張られた意思を持つ茨の封印。踏み込んだ者の逃げ道を塞ぐように頭上から迫り来る。',
    accentColor: '#e11d48',
  },
];

export const ENEMY_ENCYCLOPEDIA_MAP: Record<EnemyEncyclopediaId, EnemyEncyclopediaDef> =
  Object.fromEntries(ENEMY_ENCYCLOPEDIA_DEFS.map((e) => [e.id, e])) as Record<
    EnemyEncyclopediaId,
    EnemyEncyclopediaDef
  >;

export interface MetaSaveData {
  schemaVersion: number;
  coins: number;
  bestFloor: number;
  totalDives: number;
  upgrades: Record<UpgradeKey, number>;
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  discoveredArtifacts: ArtifactId[];
  discoveredEnemies: EnemyEncyclopediaId[];
  characterBestFloors: Partial<Record<CharacterId, number>>;
  shardsByTier: number[];
  flutesByTier: number[];
  notifiedShard10Tiers: number[];
  hasCraftedFluteOnce: boolean;
  hasSeenInitialGuide: boolean;
  hasSeenBeginnerTips: boolean;
  audioSetupDone: boolean;
  hasSeenOpening: boolean;
  hasSeenSpiritTutorial: boolean;
  rebirthCount: number;
}

export const DEFAULT_SAVE: MetaSaveData = {
  schemaVersion: 3,
  coins: 0,
  bestFloor: 0,
  totalDives: 0,
  upgrades: {
    hp: 0,
    defense: 0,
    light: 0,
    magnet: 0,
  },
  selectedCharacter: 'fox',
  unlockedCharacters: ['fox'],
  discoveredArtifacts: [],
  discoveredEnemies: [],
  characterBestFloors: {},
  shardsByTier: Array(RESONANCE_TIER_COUNT).fill(0),
  flutesByTier: Array(RESONANCE_TIER_COUNT).fill(0),
  notifiedShard10Tiers: [],
  hasCraftedFluteOnce: false,
  hasSeenInitialGuide: false,
  hasSeenBeginnerTips: false,
  audioSetupDone: false,
  hasSeenOpening: false,
  hasSeenSpiritTutorial: false,
  rebirthCount: 0,
};

export interface ResultDisplayOptions {
  victory: boolean;
  floor: number;
  previousBestFloor: number;
  bestFloor: number;
  runCoins: number;
  runShards: number;
  maxCombo: number;
  isNewBest: boolean;
  newAreaLabel?: string;
  newlyUnlockedIds?: CharacterId[];
  deathCauseHtml?: string;
  lastDamage?: number;
}

export interface RunStats {
  floor: number;
  hp: number;
  maxHp: number;
  combo: number;
  maxCombo: number;
  runCoins: number;
  runShards: number;
  artifacts: ArtifactId[];
  characterId: CharacterId;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillActiveTimer: number;
  skillDuration: number;
  starSpiritReviveReady: boolean;
}

export interface WorkshopRowState {
  tier: number;
  shards: number;
  flutes: number;
  cost: number;
}

export interface HutModalState {
  floor: number;
  totalCoins: number;
  rows: WorkshopRowState[];
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  floor: number;
  lives: number;
  hp: number;
  maxHp: number;
  combo: number;
  coins: number;
  totalCoins: number;
  runShards: number;
  stoneShards: number;
  stoneFlutes: number;
  shardsByTier: number[];
  flutesByTier: number[];
  rebirthCount: number;
  coinMultiplier: number;
  characterId: CharacterId;
  unlockedCharacters: CharacterId[];
  skillCooldown: number;
  skillActiveTimer: number;
  artifacts: ArtifactId[];
  activeToast: string | null;
  activeAreaBanner: string | null;
  player: { x: number; y: number; vx: number; vy: number; grounded: boolean };
  ceilingY: number;
  ready: boolean;
}

export interface AppSettings {
  bgmEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  voiceEnabled: boolean;
  voiceVolume: number; // 0..1
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  bgmEnabled: true,
  bgmVolume: 0.7,
  sfxEnabled: true,
  sfxVolume: 0.8,
  voiceEnabled: true,
  voiceVolume: 0.9,
};

export interface DebugSnapshot {
  screen: GameScreen;
  fps: number;
  floor: number;
  biomeTier: number;
  biomeName: string;
  bgmTheme: string;
  px: number;
  py: number;
  vx: number;
  vy: number;
  grounded: boolean;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  combo: number;
  comboTimer: number;
  ceilingY: number;
  ceilingDist: number;
  runCoins: number;
  totalCoins: number;
  coinMultiplier: number;
  rebirthCount: number;
  standingPlatformKind: PlatformKind | 'none';
  specialPlatformProb: number;
  depthMult: number;
  defReduction: number;
  artifacts: ArtifactId[];
  totalShards: number;
  tierShards: number;
  totalFlutes: number;
  characterId: CharacterId;
  skillCooldown: number;
  skillActiveTimer: number;
  runTime: number;
}

export interface DebugSpawnRates {
  coin: number;
  heart: number;
  chest: number;
  shard: number;
}

export type DebugBgmOverride =
  | 'auto'
  | 'mute'
  | 'base'
  | 'dive_0'
  | 'dive_1'
  | 'dive_2'
  | 'dive_3'
  | 'dive_4'
  | 'dive_5'
  | 'dive_6'
  | 'dive_7'
  | 'dive_8'
  | 'dive_9';

export interface DebugOverrides {
  invincible: boolean;
  moveSpeedMult: number;
  fallSpeedMult: number;
  freezeCeiling: boolean;
  disableDarkness: boolean;
  bgmOverride: DebugBgmOverride;
  spawnRates: DebugSpawnRates;
}

export const DEFAULT_DEBUG_SPAWN_RATES: DebugSpawnRates = {
  coin: 1.0,
  heart: 1.0,
  chest: 1.0,
  shard: 1.0,
};

export const DEFAULT_DEBUG_OVERRIDES: DebugOverrides = {
  invincible: false,
  moveSpeedMult: 1.0,
  fallSpeedMult: 1.0,
  freezeCeiling: false,
  disableDarkness: false,
  bgmOverride: 'auto',
  spawnRates: { ...DEFAULT_DEBUG_SPAWN_RATES },
};

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  startDive(): void;
  openBase?(): void;
  pause(): void;
  resume(): void;
  triggerChestChoice(): void;
  triggerSkill(): void;
  setAllArtifacts?(grant: boolean): void;
  openHutModal(floor?: number): void;
  selectCharacter(id: CharacterId): void;
  performRebirth(): boolean;
  previewFloor?(floor: number): void;
  warpToFloor?(floor: number): void;
  openTestPanel?(): void;
  seekOpeningScene?(sceneIdx: number, elapsedSec: number): void;
  skipTutorial?(): void;
  closeTestPanel?(): void;
  toggleTestPanel?(): void;
  getDebugOverrides?(): DebugOverrides;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
