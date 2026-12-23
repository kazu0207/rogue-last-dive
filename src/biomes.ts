export type BiomeBgKey = 'bg_df_ruins' | 'bg_df_crystal' | 'bg_df_citadel' | 'bg_df_void';

export type RgbTuple = readonly [number, number, number];

export interface BiomeTheme {
  tier: number;
  name: string;
  subtitle: string;
  themeColorName: string;
  accentHex: string;
  bgKey: BiomeBgKey;
  bgTint: RgbTuple;
  mistTop: RgbTuple;
  mistBot: RgbTuple;
  mistAlpha: number;
  darknessRgb: RgbTuple;
  lanternRgb: RgbTuple;
  particleRgb: RgbTuple;
  particleVy: number;
  outerBg: RgbTuple;
}

export interface AreaBannerInfo {
  index: number;
  floorLabel: string;
  name: string;
  subtitle: string;
  accentHex: string;
  themeColorName: string;
}

export interface BlendedBiome {
  tierA: number;
  tierB: number;
  blend: number;
  bgKeyA: BiomeBgKey;
  bgKeyB: BiomeBgKey;
  bgTintA: number;
  bgTintB: number;
  blendedBgTint: number;
  mistTopHex: number;
  mistBotHex: number;
  mistAlpha: number;
  darknessRgb: [number, number, number];
  lanternRgb: [number, number, number];
  particleHex: number;
  particleVy: number;
  outerBgCss: string;
}

// 10 Watercolor Dark-Fantasy depth biomes (100 floors per tier, 0F - 1000F)
// Aligned with Resonance Shard themes: 透, 灰, 茶, 緑, 橙, 赤, 青, 紫, 黒, 白
export const BIOME_THEMES: readonly BiomeTheme[] = [
  {
    tier: 0,
    name: '朽ちた古遺跡',
    subtitle: '透き通る霧と、始まりの石段',
    themeColorName: '透',
    accentHex: '#d6dcf2',
    bgKey: 'bg_df_ruins',
    bgTint: [214, 218, 240],
    mistTop: [22, 20, 40],
    mistBot: [11, 11, 24],
    mistAlpha: 0.18,
    darknessRgb: [14, 12, 26],
    lanternRgb: [255, 214, 146],
    particleRgb: [210, 220, 248],
    particleVy: -12,
    outerBg: [15, 14, 26],
  },
  {
    tier: 1,
    name: '灰の回廊',
    subtitle: '静かな灰が舞い、迷い灯が揺れる層',
    themeColorName: '灰',
    accentHex: '#cfd4dc',
    bgKey: 'bg_df_crystal',
    bgTint: [188, 236, 220],
    mistTop: [12, 34, 34],
    mistBot: [7, 20, 22],
    mistAlpha: 0.20,
    darknessRgb: [10, 22, 22],
    lanternRgb: [232, 244, 178],
    particleRgb: [138, 240, 204],
    particleVy: -16,
    outerBg: [10, 21, 22],
  },
  {
    tier: 2,
    name: '古樹の根脈',
    subtitle: '朽ちた大樹の根が絡み合う、土と記憶の坑道',
    themeColorName: '茶',
    accentHex: '#d49d6a',
    bgKey: 'bg_df_crystal',
    bgTint: [182, 212, 248],
    mistTop: [12, 22, 46],
    mistBot: [7, 13, 30],
    mistAlpha: 0.20,
    darknessRgb: [10, 15, 30],
    lanternRgb: [216, 232, 255],
    particleRgb: [152, 214, 255],
    particleVy: -10,
    outerBg: [10, 15, 30],
  },
  {
    tier: 3,
    name: '幽翠の菌糸窟',
    subtitle: '淡い燐光と深緑の胞子が漂う静寂の窟',
    themeColorName: '緑',
    accentHex: '#7be0b4',
    bgKey: 'bg_df_ruins',
    bgTint: [214, 184, 244],
    mistTop: [30, 16, 48],
    mistBot: [16, 9, 30],
    mistAlpha: 0.22,
    darknessRgb: [19, 11, 32],
    lanternRgb: [242, 206, 255],
    particleRgb: [212, 164, 252],
    particleVy: -18,
    outerBg: [19, 12, 32],
  },
  {
    tier: 4,
    name: '琥珀の古鉱脈',
    subtitle: '黄金色の残光が眠る、古き錬金の層',
    themeColorName: '橙',
    accentHex: '#f0b865',
    bgKey: 'bg_df_citadel',
    bgTint: [240, 212, 172],
    mistTop: [36, 22, 14],
    mistBot: [20, 12, 8],
    mistAlpha: 0.18,
    darknessRgb: [22, 14, 11],
    lanternRgb: [255, 218, 150],
    particleRgb: [248, 202, 124],
    particleVy: -20,
    outerBg: [22, 14, 11],
  },
  {
    tier: 5,
    name: '紅蓮の黒曜炉',
    subtitle: '灼けた黒曜石と紅の火の粉が舞う深炉',
    themeColorName: '赤',
    accentHex: '#f0786c',
    bgKey: 'bg_df_citadel',
    bgTint: [242, 172, 158],
    mistTop: [44, 14, 18],
    mistBot: [24, 7, 10],
    mistAlpha: 0.20,
    darknessRgb: [26, 9, 14],
    lanternRgb: [255, 192, 142],
    particleRgb: [255, 138, 96],
    particleVy: -30,
    outerBg: [24, 9, 13],
  },
  {
    tier: 6,
    name: '蒼穹の沈黙淵',
    subtitle: '深い蒼に沈みゆく、氷と結晶の深層',
    themeColorName: '青',
    accentHex: '#7cc2f5',
    bgKey: 'bg_df_ruins',
    bgTint: [232, 174, 196],
    mistTop: [40, 12, 28],
    mistBot: [22, 7, 16],
    mistAlpha: 0.22,
    darknessRgb: [24, 9, 20],
    lanternRgb: [255, 204, 188],
    particleRgb: [244, 142, 172],
    particleVy: -14,
    outerBg: [22, 9, 19],
  },
  {
    tier: 7,
    name: '紫煙の魔導廊',
    subtitle: '妖しき紫霧が渦巻く、忘れられた書庫の果て',
    themeColorName: '紫',
    accentHex: '#c69cf4',
    bgKey: 'bg_df_crystal',
    bgTint: [194, 232, 248],
    mistTop: [12, 26, 42],
    mistBot: [7, 16, 28],
    mistAlpha: 0.20,
    darknessRgb: [9, 17, 28],
    lanternRgb: [212, 242, 255],
    particleRgb: [192, 238, 255],
    particleVy: 10,
    outerBg: [9, 16, 26],
  },
  {
    tier: 8,
    name: '漆黒の虚無回廊',
    subtitle: '光さえ呑み込む、果てなき闇の回廊',
    themeColorName: '黒',
    accentHex: '#a79dd6',
    bgKey: 'bg_df_void',
    bgTint: [176, 168, 218],
    mistTop: [14, 10, 28],
    mistBot: [7, 5, 16],
    mistAlpha: 0.24,
    darknessRgb: [9, 7, 18],
    lanternRgb: [222, 210, 255],
    particleRgb: [184, 172, 244],
    particleVy: -20,
    outerBg: [9, 7, 18],
  },
  {
    tier: 9,
    name: '白銀の星屑聖域',
    subtitle: '白い星屑が降り注ぐ、輪廻の境界線',
    themeColorName: '白',
    accentHex: '#fff5d6',
    bgKey: 'bg_df_void',
    bgTint: [234, 228, 250],
    mistTop: [22, 20, 48],
    mistBot: [12, 12, 30],
    mistAlpha: 0.18,
    darknessRgb: [12, 12, 28],
    lanternRgb: [255, 242, 200],
    particleRgb: [255, 244, 196],
    particleVy: -14,
    outerBg: [12, 12, 28],
  },
];

const REGION_ORDINALS = [
  '第一領域',
  '第二領域',
  '第三領域',
  '第四領域',
  '第五領域',
  '第六領域',
  '第七領域',
  '第八領域',
  '第九領域',
  '第十領域',
] as const;

export const ABYSS_FINAL_AREA: AreaBannerInfo = {
  index: 10,
  floorLabel: '地下1000層 ── 最深部',
  name: '深淵の最奥',
  subtitle: '呼び声の果て、夜明けの記憶が眠る地',
  accentHex: '#ffe6a3',
  themeColorName: '白',
};

export function getAreaBannerIndexForFloor(floor: number): number {
  const safeFloor = Math.max(0, Math.floor(floor));
  if (safeFloor >= 1000) return ABYSS_FINAL_AREA.index;
  return Math.min(BIOME_THEMES.length - 1, Math.floor(safeFloor / 100));
}

export function getAreaBannerInfo(floor: number): AreaBannerInfo {
  const idx = getAreaBannerIndexForFloor(floor);
  if (idx >= ABYSS_FINAL_AREA.index) {
    return ABYSS_FINAL_AREA;
  }
  const theme = BIOME_THEMES[idx] ?? BIOME_THEMES[0];
  const milestoneFloor = theme.tier * 100;
  const ordinal = REGION_ORDINALS[theme.tier] ?? '';
  return {
    index: theme.tier,
    floorLabel: `地下${milestoneFloor}層 ── ${ordinal}`,
    name: theme.name,
    subtitle: theme.subtitle,
    accentHex: theme.accentHex,
    themeColorName: theme.themeColorName,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): [number, number, number] {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function rgbToHex(rgb: readonly [number, number, number]): number {
  return ((rgb[0] & 0xff) << 16) | ((rgb[1] & 0xff) << 8) | (rgb[2] & 0xff);
}

function rgbToCss(rgb: readonly [number, number, number]): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(rgb[0])}${h(rgb[1])}${h(rgb[2])}`;
}

/**
 * Samples the dark fantasy biome state for any continuous floor depth.
 * Transitions occur gradually across floors [tier*100 + 60 .. (tier+1)*100]
 * using smoothstep interpolation so there is never an abrupt snap at 100F boundaries.
 */
export function sampleBiomeAtFloor(exactFloor: number): BlendedBiome {
  const clamped = Math.max(0, Math.min(999.99, exactFloor));
  const tierA = Math.min(BIOME_THEMES.length - 1, Math.floor(clamped / 100));
  const localFloor = clamped - tierA * 100;

  const TRANSITION_START = 60;
  let tierB = tierA;
  let blend = 0;

  if (tierA < BIOME_THEMES.length - 1 && localFloor > TRANSITION_START) {
    const u = Math.max(0, Math.min(1, (localFloor - TRANSITION_START) / (100 - TRANSITION_START)));
    blend = u * u * (3 - 2 * u);
    tierB = tierA + 1;
  }

  const a = BIOME_THEMES[tierA];
  const b = BIOME_THEMES[tierB];

  const blendedBgRgb = lerpRgb(a.bgTint, b.bgTint, blend);
  const mistTop = lerpRgb(a.mistTop, b.mistTop, blend);
  const mistBot = lerpRgb(a.mistBot, b.mistBot, blend);
  const darknessRgb = lerpRgb(a.darknessRgb, b.darknessRgb, blend);
  const lanternRgb = lerpRgb(a.lanternRgb, b.lanternRgb, blend);
  const particleRgb = lerpRgb(a.particleRgb, b.particleRgb, blend);
  const outerRgb = lerpRgb(a.outerBg, b.outerBg, blend);

  return {
    tierA,
    tierB,
    blend,
    bgKeyA: a.bgKey,
    bgKeyB: b.bgKey,
    bgTintA: rgbToHex(a.bgTint),
    bgTintB: rgbToHex(b.bgTint),
    blendedBgTint: rgbToHex(blendedBgRgb),
    mistTopHex: rgbToHex(mistTop),
    mistBotHex: rgbToHex(mistBot),
    mistAlpha: lerp(a.mistAlpha, b.mistAlpha, blend),
    darknessRgb,
    lanternRgb,
    particleHex: rgbToHex(particleRgb),
    particleVy: lerp(a.particleVy, b.particleVy, blend),
    outerBgCss: rgbToCss(outerRgb),
  };
}
