// Shared watercolor "Living Briar" (生きた茨) canopy & horizontal-growth renderer.
// Used identically in both DiveScene (gameplay ceiling) and OpeningMovie (Chapter 3).
//
// Design:
// - Preserves the gnarled, thick watercolor-ink aesthetic of assets/ceiling_spikes.png.
// - Zero rubbery sine-wave undulation: once a woody stem grows, its path stays rigid.
// - Branches sprout from the left and right walls and extend horizontally across the shaft,
//   forking into woody offshoots with unfurling hooked rose-briar thorns and dark leaves,
//   layering downward to seal the pit from above.

export const BRIAR_LOGICAL_W = 360;
export const BRIAR_BLEED_X = 24;
export const BRIAR_CANVAS_W = BRIAR_LOGICAL_W + BRIAR_BLEED_X * 2; // 408
export const BRIAR_FRONTIER_TOP_PAD = 166; // logical px above frontierY
export const BRIAR_FRONTIER_BOT_PAD = 48; // logical px below frontierY
export const BRIAR_FRONTIER_H = BRIAR_FRONTIER_TOP_PAD + BRIAR_FRONTIER_BOT_PAD; // 214

// Content box of the watercolor living briar canopy inside assets/ceiling_spikes.png (1024x512)
export const BRIAR_CROP = { x: 153, y: 232, w: 718, h: 276 } as const;

const ROW_SPACING = 15;
const BRIAR_START_Y = 8;
const BRIAR_SEAL_Y = -22;
const BRIAR_FADE_START_Y = -44;
const BRIAR_FADE_END_Y = -68;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface StemPoint {
  x: number;
  y: number;
  r: number;
  p: number;
}

interface BranchTwigDef {
  forkP: number;
  angle: number;
  length: number;
  thick: number;
  bend: number;
  seed: number;
}

interface HorizontalBranchDef {
  rowIdx: number;
  slot: number;
  fromLeft: boolean;
  dir: 1 | -1;
  startX: number;
  yOffset: number;
  growthDelay: number;
  reach: number;
  thick: number;
  isFront: boolean;
  barkColor: string;
  rimColor: string;
  thornFill: string;
  thornRim: string;
  leafColor: string;
  pts: StemPoint[];
  twigs: BranchTwigDef[];
  thornSeed: number;
}

// Cache deterministic branch geometry per integer rowIdx so grown stems never shift or reallocate
const rowCache = new Map<number, HorizontalBranchDef[]>();

function getRowBranches(rowIdx: number): HorizontalBranchDef[] {
  const cached = rowCache.get(rowIdx);
  if (cached) return cached;

  // Keep cache bounded during long runs
  if (rowCache.size > 64) {
    rowCache.clear();
  }

  // 3 interwoven strands per row: back vine, mid opposing vine, and front curling vine
  const strands: HorizontalBranchDef[] = [];
  for (let slot = 0; slot < 3; slot++) {
    const hash = Math.imul(rowIdx + 104729, 374761393) ^ Math.imul(slot + 1, 668265263);
    const rand = createRng(hash);

    // Alternate which wall grows from so left & right vines braid across each other
    const fromLeft = ((rowIdx + slot) & 1) === 0;
    const dir: 1 | -1 = fromLeft ? 1 : -1;
    const isFront = slot === 2;
    const isTendril = slot === 1;

    const startX = fromLeft ? -BRIAR_BLEED_X + 2 : BRIAR_LOGICAL_W + BRIAR_BLEED_X - 2;
    const yOffset = (slot - 1) * 4.5 + (rand() - 0.5) * 6.0;
    const growthDelay = slot === 0 ? rand() * 0.05 : slot === 1 ? 0.05 + rand() * 0.07 : 0.09 + rand() * 0.08;
    // Branches extend 72%..112% of the shaft width so opposing left/right stems cross & braid tightly
    const reach = BRIAR_LOGICAL_W * (0.72 + rand() * 0.40) + BRIAR_BLEED_X;
    const thick = isFront ? 8.8 + rand() * 2.6 : isTendril ? 6.2 + rand() * 2.0 : 7.8 + rand() * 2.2;

    // Multi-frequency sinuous winding parameters (fixed per rowIdx, zero rubbery time wobble)
    const segs = 24;
    const waveFreq1 = 2.3 + rand() * 1.4; // 2.3..3.7 half-waves across the shaft
    const wavePhase1 = rand() * Math.PI * 2 + slot * 2.05;
    const waveAmp1 = (isTendril ? 16.0 : 12.5) + rand() * 8.5;

    const waveFreq2 = 4.6 + rand() * 2.2;
    const wavePhase2 = rand() * Math.PI * 2;
    const waveAmp2 = 4.2 + rand() * 4.8;

    const xCurlAmp = 4.5 + rand() * 4.5;
    const kinkPhase = rand() * Math.PI * 2;
    const droop = 2.5 + rand() * 5.0;

    // Build fixed woody winding control points so opposing vines curve over/under each other
    const pts: StemPoint[] = [];
    let cumKink = 0;
    for (let s = 0; s <= segs; s++) {
      const p = s / segs;
      if (s > 0) {
        cumKink = cumKink * 0.58 + (rand() - 0.5) * 5.2;
      }
      const env = Math.sin(p * Math.PI * 0.92 + 0.08);
      const xCurl = Math.cos(p * Math.PI * waveFreq1 + wavePhase1) * xCurlAmp * Math.sin(p * Math.PI);
      const x = startX + dir * (reach * p) + xCurl;

      const wind1 = Math.sin(p * Math.PI * waveFreq1 + wavePhase1) * waveAmp1 * env;
      const wind2 = Math.sin(p * Math.PI * waveFreq2 + wavePhase2) * waveAmp2 * env;
      const gentleDroop = p * p * droop;
      const y = yOffset + wind1 + wind2 + gentleDroop + cumKink * env * 0.6;

      // Gnarled knot thickness modulation tapering gently toward tip
      const knotMod =
        0.84 +
        0.18 * Math.sin(p * Math.PI * 4.6 + kinkPhase) +
        0.10 * Math.cos(p * Math.PI * 9.0 + kinkPhase * 1.3);
      const naturalTaper = 1.0 - p * 0.38;
      pts.push({
        x,
        y,
        r: Math.max(1.5, thick * 0.5 * knotMod * naturalTaper),
        p,
      });
    }

    // 2-3 curling woody side-twigs forking outward/downward to weave the tangle tight
    const twigCount = isFront ? 3 : 2;
    const twigs: BranchTwigDef[] = [];
    for (let k = 0; k < twigCount; k++) {
      const forkP = 0.18 + k * (0.56 / Math.max(1, twigCount - 1)) + (rand() - 0.5) * 0.07;
      const downBias = rand() < 0.65 ? 1 : -1;
      const angleOffset = downBias * (0.34 + rand() * 0.50);
      twigs.push({
        forkP: clamp01(forkP),
        angle: angleOffset,
        length: 26 + rand() * 32,
        thick: thick * (0.34 + rand() * 0.14),
        bend: (rand() < 0.5 ? 1 : -1) * (0.36 + rand() * 0.34),
        seed: (rand() * 10000) | 0,
      });
    }

    // Muted weathered dark-wood & dusty-crimson watercolor palette matching assets/ceiling_spikes.png
    const frontBarks = ['#422d31', '#523639', '#5c2834'];
    const midBarks = ['#352228', '#3f272d', '#48222d'];
    const backBarks = ['#271a20', '#2f1e25', '#361b24'];
    const colorIdx = Math.abs(rowIdx + slot * 2) % 3;

    strands.push({
      rowIdx,
      slot,
      fromLeft,
      dir,
      startX,
      yOffset,
      growthDelay,
      reach,
      thick,
      isFront,
      barkColor: isFront ? frontBarks[colorIdx] : isTendril ? midBarks[colorIdx] : backBarks[colorIdx],
      rimColor: isFront ? '#8d6a6f' : isTendril ? '#75565c' : '#5e444a',
      thornFill: isFront ? '#612533' : isTendril ? '#4d1e2a' : '#3d1923',
      thornRim: isFront ? '#a8606d' : isTendril ? '#8a4f5b' : '#6e414b',
      leafColor: isFront ? '#4c2a33' : isTendril ? '#3d222b' : '#301a22',
      pts,
      twigs,
      thornSeed: Math.abs(hash) % 997,
    });
  }

  rowCache.set(rowIdx, strands);
  return strands;
}

function drawHookedThorn2D(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  tx: number,
  ty: number,
  nx: number,
  ny: number,
  dir: number,
  len: number,
  baseHalf: number,
  fill: string,
  rim: string
): { tipX: number; tipY: number } {
  const b1x = bx - tx * (baseHalf * 1.12) - nx * 1.6;
  const b1y = by - ty * (baseHalf * 1.12) - ny * 1.6;
  const b2x = bx + tx * (baseHalf * 0.88) - nx * 1.6;
  const b2y = by + ty * (baseHalf * 0.88) - ny * 1.6;

  const omx = bx + nx * (len * 0.52) + tx * dir * (len * 0.16);
  const omy = by + ny * (len * 0.52) + ty * dir * (len * 0.16);
  const tipX = bx + nx * len + tx * dir * (len * 0.58);
  const tipY = by + ny * len + ty * dir * (len * 0.58);
  const imx = bx + nx * (len * 0.36) + tx * dir * (len * 0.42);
  const imy = by + ny * (len * 0.36) + ty * dir * (len * 0.42);

  // Dark watercolor ink outline + woody crimson body
  ctx.beginPath();
  ctx.moveTo(b1x, b1y);
  ctx.quadraticCurveTo(omx, omy, tipX, tipY);
  ctx.quadraticCurveTo(imx, imy, b2x, b2y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#110409';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp watercolor ridge highlight along convex blade
  ctx.beginPath();
  ctx.moveTo(b1x + nx * 1.0, b1y + ny * 1.0);
  ctx.quadraticCurveTo(omx, omy, tipX, tipY);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  return { tipX, tipY };
}

function drawBriarLeaf2D(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  ang: number,
  len: number,
  wid: number,
  fill: string
): void {
  if (len < 1.5) return;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(ang);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.46, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.46, wid, 0, 0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#12050a';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(1.5, 0);
  ctx.lineTo(len * 0.8, 0);
  ctx.strokeStyle = 'rgba(143, 78, 94, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.restore();
}

/**
 * Generates the lush, dense static watercolor briar canopy wall (used above the active frontier).
 * Identical visual texture for both DiveScene and OpeningMovie.
 */
export function createBriarCanopyMassCanvas(cw = 420, ch = 620): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = createRng(0x51a7b3d9);

  // 1. Deep watercolor ink-wash base fading cleanly at the ragged lower edge
  const baseGrad = ctx.createLinearGradient(0, 0, 0, ch);
  baseGrad.addColorStop(0.0, 'rgba(15, 7, 13, 1)');
  baseGrad.addColorStop(0.65, 'rgba(25, 11, 19, 0.99)');
  baseGrad.addColorStop(0.90, 'rgba(34, 14, 23, 0.96)');
  baseGrad.addColorStop(0.96, 'rgba(38, 15, 25, 0.62)');
  baseGrad.addColorStop(1.0, 'rgba(38, 15, 25, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Soft watercolor pigment washes for organic atmospheric depth
  const washColors = [
    'rgba(62, 22, 36, 0.28)',
    'rgba(36, 15, 28, 0.34)',
    'rgba(78, 24, 38, 0.20)',
    'rgba(22, 10, 18, 0.38)',
  ];
  for (let i = 0; i < 28; i++) {
    const wx = rand() * cw;
    const wy = rand() * (ch - 70);
    const wr = 45 + rand() * 85;
    const gWash = ctx.createRadialGradient(wx, wy, 4, wx, wy, wr);
    gWash.addColorStop(0, washColors[i % washColors.length]);
    gWash.addColorStop(1, 'rgba(20, 8, 15, 0)');
    ctx.fillStyle = gWash;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Dense tangled mass of background briar silhouettes & gnarled branches (3 depth tiers)
  const tiers = [
    {
      count: 16,
      minW: 9,
      maxW: 16,
      bark: '#1d0d15',
      rim: 'rgba(84, 44, 58, 0.22)',
      thornFill: '#241019',
      leafFill: '#1f0d16',
    },
    {
      count: 14,
      minW: 8,
      maxW: 14,
      bark: '#2b141e',
      rim: 'rgba(112, 58, 72, 0.28)',
      thornFill: '#381723',
      leafFill: '#2b121c',
    },
    {
      count: 12,
      minW: 7,
      maxW: 12,
      bark: '#3b1c26',
      rim: 'rgba(146, 80, 94, 0.34)',
      thornFill: '#4d1d2b',
      leafFill: '#371622',
    },
  ];

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const tier = tiers[tIdx];
    for (let i = 0; i < tier.count; i++) {
      const yBase = (i / tier.count) * (ch - 95) + 12 + (rand() - 0.5) * 34;
      const yEnd = yBase + (rand() - 0.5) * 95;
      const cx1 = cw * (0.22 + rand() * 0.2);
      const cy1 = yBase + (rand() - 0.5) * 85;
      const cx2 = cw * (0.58 + rand() * 0.2);
      const cy2 = yEnd + (rand() - 0.5) * 85;
      const lineW = tier.minW + rand() * (tier.maxW - tier.minW);
      const dir = i % 2 === 0 ? 1 : -1;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(-18, yBase);
      ctx.bezierCurveTo(cx1, cy1, cx2, cy2, cw + 18, yEnd);
      ctx.strokeStyle = 'rgba(10, 4, 8, 0.92)';
      ctx.lineWidth = lineW + 3.2;
      ctx.stroke();

      ctx.strokeStyle = tier.bark;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -lineW * 0.22);
      ctx.strokeStyle = tier.rim;
      ctx.lineWidth = Math.max(1.2, lineW * 0.24);
      ctx.stroke();
      ctx.restore();

      const samples = 5;
      for (let s = 1; s < samples; s++) {
        const u = s / samples + (rand() - 0.5) * 0.08;
        const inv = 1 - u;
        const px =
          inv * inv * inv * -18 +
          3 * inv * inv * u * cx1 +
          3 * inv * u * u * cx2 +
          u * u * u * (cw + 18);
        const py =
          inv * inv * inv * yBase +
          3 * inv * inv * u * cy1 +
          3 * inv * u * u * cy2 +
          u * u * u * yEnd;
        const dtx =
          3 * inv * inv * (cx1 + 18) +
          6 * inv * u * (cx2 - cx1) +
          3 * u * u * (cw + 18 - cx2);
        const dty =
          3 * inv * inv * (cy1 - yBase) +
          6 * inv * u * (cy2 - cy1) +
          3 * u * u * (yEnd - cy2);
        const dLen = Math.hypot(dtx, dty) || 1;
        const tx = dtx / dLen;
        const ty = dty / dLen;
        const side = (s + i) % 2 === 0 ? 1 : -1;

        if (rand() < 0.72) {
          drawHookedThorn2D(
            ctx,
            px - ty * side * (lineW * 0.38),
            py + tx * side * (lineW * 0.38),
            tx,
            ty,
            -ty * side,
            tx * side,
            dir,
            9 + rand() * 7,
            3.2 + rand() * 1.8,
            tier.thornFill,
            tier.rim
          );
        }
        if (tIdx >= 1 && rand() < 0.42) {
          const leafAng = Math.atan2(ty, tx) + side * (0.65 + rand() * 0.55);
          drawBriarLeaf2D(
            ctx,
            px,
            py,
            leafAng,
            10 + rand() * 6,
            4.2 + rand() * 2.2,
            tier.leafFill
          );
        }
      }
    }
  }

  return c;
}

export interface LivingBriarRenderOpts {
  /** Logical Y coordinate of the lethal briar frontier inside ctx's current transform */
  frontierY: number;
  /** Monotonically increasing vertical growth/descent coordinate in logical px (360-wide space) */
  scrollPx: number;
  /** Elapsed time in seconds (used ONLY for subtle crimson sap pulse/droplets, never vine wobble) */
  time: number;
  /** Danger urgency 0..1 */
  urgency: number;
  /** Hand-drawn watercolor briar asset (assets/ceiling_spikes.png) */
  briarImg?: CanvasImageSource | null;
  /** Optional static canopy mass canvas (passed by OpeningMovie; DiveScene renders it as a Phaser Image) */
  canopyMass?: HTMLCanvasElement | null;
}

function sampleBranchPoint(
  pts: readonly StemPoint[],
  p: number
): { x: number; y: number; r: number; tx: number; ty: number } {
  const segs = pts.length - 1;
  const f = clamp01(p) * segs;
  const idx = Math.min(segs - 1, Math.floor(f));
  const frac = f - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dLen = Math.hypot(dx, dy) || 1;
  return {
    x: a.x + dx * frac,
    y: a.y + dy * frac,
    r: a.r + (b.r - a.r) * frac,
    tx: dx / dLen,
    ty: dy / dLen,
  };
}

function drawGrowingTwig(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  baseAngle: number,
  twig: BranchTwigDef,
  twigProg: number,
  barkColor: string,
  thornFill: string,
  thornRim: string,
  alpha: number
): void {
  if (twigProg <= 0.02) return;

  const segs = 5;
  const curLen = twig.length * twigProg;
  const pts: Array<{ x: number; y: number; r: number }> = [];
  let px = rootX;
  let py = rootY;
  let ang = baseAngle + twig.angle;

  for (let s = 0; s <= segs; s++) {
    const p = s / segs;
    // Tip tapers sharply to a woody shoot point
    const tipTaper = 1 - p * 0.84;
    pts.push({ x: px, y: py, r: Math.max(0.7, twig.thick * 0.5 * tipTaper) });
    if (s < segs) {
      ang += twig.bend * 0.28;
      const step = curLen / segs;
      px += Math.cos(ang) * step;
      py += Math.sin(ang) * step;
    }
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw tapered woody segments
  for (let s = 0; s < segs; s++) {
    const a = pts[s];
    const b = pts[s + 1];
    const w = (a.r + b.r);

    ctx.strokeStyle = '#110509';
    ctx.lineWidth = w + 2.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = barkColor;
    ctx.lineWidth = Math.max(1.1, w);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Small hooked thorn emerging along the twig
    if ((s === 1 || s === 3) && twigProg > 0.35 + s * 0.14) {
      const tScale = easeOutCubic((twigProg - (0.35 + s * 0.14)) / 0.25);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dl = Math.hypot(dx, dy) || 1;
      const tx = dx / dl;
      const ty = dy / dl;
      const side = (s + twig.seed) % 2 === 0 ? 1 : -1;
      drawHookedThorn2D(
        ctx,
        (a.x + b.x) * 0.5,
        (a.y + b.y) * 0.5,
        tx,
        ty,
        -ty * side,
        tx * side,
        1,
        (6.8 + (s === 1 ? 1.5 : 0)) * tScale,
        2.3 * tScale,
        thornFill,
        thornRim
      );
    }
  }

  ctx.restore();
}

function drawGrowingBranch(
  ctx: CanvasRenderingContext2D,
  branch: HorizontalBranchDef,
  rowY: number,
  growth: number,
  alpha: number,
  urgency: number,
  sapPulse: number,
  sapNodes: Array<{ x: number; y: number; phase: number }>
): void {
  if (growth <= 0.01 || alpha <= 0.01) return;

  const fullPts = branch.pts;
  const segs = fullPts.length - 1;

  // Build active partial polyline from p = 0 up to p = growth
  const activePts: Array<{ x: number; y: number; r: number; p: number }> = [];
  for (let s = 0; s <= segs; s++) {
    const pt = fullPts[s];
    if (pt.p < growth) {
      // Smoothly taper the last 0.14 behind the advancing tip into a sharp growing spear-point
      const distFromTip = growth - pt.p;
      const tipTaper = clamp01(distFromTip / 0.14);
      const rScale = 0.22 + 0.78 * easeOutCubic(tipTaper);
      activePts.push({
        x: pt.x,
        y: rowY + pt.y,
        r: pt.r * rScale,
        p: pt.p,
      });
    } else {
      break;
    }
  }
  const tipSample = sampleBranchPoint(fullPts, growth);
  activePts.push({
    x: tipSample.x,
    y: rowY + tipSample.y,
    r: 1.0,
    p: growth,
  });

  if (activePts.length < 2) return;

  // Compute smooth normals for continuous woody ribbon polygon
  const n = activePts.length;
  const upperInk: Array<{ x: number; y: number }> = [];
  const lowerInk: Array<{ x: number; y: number }> = [];
  const upperCore: Array<{ x: number; y: number }> = [];
  const lowerCore: Array<{ x: number; y: number }> = [];
  const tangents: Array<{ tx: number; ty: number; nx: number; ny: number }> = [];

  for (let i = 0; i < n; i++) {
    const prev = activePts[Math.max(0, i - 1)];
    const next = activePts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dl = Math.hypot(dx, dy) || 1;
    const tx = dx / dl;
    const ty = dy / dl;
    // Normal consistently pointing downward (+y) regardless of left->right or right->left growth
    const sign = tx >= 0 ? 1 : -1;
    const nx = -ty * sign;
    const ny = tx * sign;
    tangents.push({ tx, ty, nx, ny });

    const cur = activePts[i];
    const inkR = cur.r + 1.9;
    upperInk.push({ x: cur.x - nx * inkR, y: cur.y - ny * inkR });
    lowerInk.push({ x: cur.x + nx * inkR, y: cur.y + ny * inkR });
    upperCore.push({ x: cur.x - nx * cur.r, y: cur.y - ny * cur.r });
    lowerCore.push({ x: cur.x + nx * cur.r, y: cur.y + ny * cur.r });
  }

  const thornFill = urgency > 0.35 ? (branch.isFront ? '#732132' : '#541a28') : branch.thornFill;
  const thornRim = urgency > 0.35 ? (branch.isFront ? '#bf5668' : '#964454') : branch.thornRim;
  const highlightColor = urgency > 0.35 ? '#ad4c5e' : branch.rimColor;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Forking woody side-twigs (drawn behind/woven with main stem)
  for (const twig of branch.twigs) {
    if (growth > twig.forkP) {
      const twigProg = easeOutCubic((growth - twig.forkP) / 0.24);
      const forkPt = sampleBranchPoint(fullPts, twig.forkP);
      const baseAng = Math.atan2(forkPt.ty, forkPt.tx);
      drawGrowingTwig(
        ctx,
        forkPt.x,
        rowY + forkPt.y,
        baseAng,
        twig,
        twigProg,
        branch.barkColor,
        thornFill,
        thornRim,
        alpha * 0.96
      );
    }
  }

  // 2. Crisp dark watercolor ink silhouette ribbon (with subtle crossing shadow for front interwoven strands)
  if (branch.isFront) {
    ctx.save();
    ctx.shadowColor = 'rgba(6, 2, 5, 0.58)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2.5;
    ctx.fillStyle = '#110509';
    ctx.beginPath();
    ctx.moveTo(upperInk[0].x, upperInk[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(upperInk[i].x, upperInk[i].y);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(lowerInk[i].x, lowerInk[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#110509';
    ctx.beginPath();
    ctx.moveTo(upperInk[0].x, upperInk[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(upperInk[i].x, upperInk[i].y);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(lowerInk[i].x, lowerInk[i].y);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Woody dark-plum bark core ribbon
  ctx.fillStyle = branch.barkColor;
  ctx.beginPath();
  ctx.moveTo(upperCore[0].x, upperCore[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(upperCore[i].x, upperCore[i].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(lowerCore[i].x, lowerCore[i].y);
  ctx.closePath();
  ctx.fill();

  // 4. Lower-edge deep shadow for cylindrical woody volume
  ctx.strokeStyle = 'rgba(22, 7, 13, 0.68)';
  ctx.lineWidth = Math.max(1.4, branch.thick * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const c = activePts[i];
    const tn = tangents[i];
    const sx = c.x + tn.nx * (c.r * 0.54);
    const sy = c.y + tn.ny * (c.r * 0.54);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // 5. Upper-edge watercolor ridge highlight
  ctx.strokeStyle = highlightColor;
  ctx.globalAlpha = alpha * ((branch.isFront ? 0.42 : 0.26) + urgency * 0.20);
  ctx.lineWidth = Math.max(1.0, branch.thick * 0.16);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const c = activePts[i];
    const tn = tangents[i];
    const hx = c.x - tn.nx * (c.r * 0.46);
    const hy = c.y - tn.ny * (c.r * 0.46);
    if (i === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // 6. Bark-grain ink striation marks on front woody stems
  if (branch.isFront) {
    ctx.strokeStyle = 'rgba(20, 6, 12, 0.52)';
    ctx.lineWidth = 1.0;
    for (let i = 1; i < n - 1; i += 2) {
      const c = activePts[i];
      const tn = tangents[i];
      ctx.beginPath();
      ctx.moveTo(
        c.x - tn.tx * 4.5 - tn.nx * (c.r * 0.36),
        c.y - tn.ty * 4.5 - tn.ny * (c.r * 0.36)
      );
      ctx.lineTo(
        c.x + tn.tx * 4.5 + tn.nx * (c.r * 0.34),
        c.y + tn.ty * 4.5 + tn.ny * (c.r * 0.34)
      );
      ctx.stroke();
    }
  }

  // 7. Sleek curved rose-briar hooked thorns & dark watercolor leaves emerging behind the advancing tip
  for (let i = 1; i < n - 1; i++) {
    const c = activePts[i];
    const tn = tangents[i];
    const behindTip = growth - c.p;

    const hasThorn = branch.isFront
      ? (i + branch.thornSeed) % 2 === 0
      : (i + branch.thornSeed) % 3 !== 2;

    if (hasThorn && behindTip > 0.02) {
      const thornGrow = easeOutCubic(behindTip / 0.10);
      const side =
        branch.isFront && rowY > -8
          ? i % 4 === 0
            ? -1
            : 1
          : (i + branch.thornSeed) % 2 === 0
            ? 1
            : -1;
      const snx = tn.nx * side;
      const sny = tn.ny * side;
      const bx = c.x + snx * (c.r * 0.84);
      const by = c.y + sny * (c.r * 0.84);
      const barbLen =
        ((branch.isFront ? 9.8 : 7.6) +
          (side > 0 ? 1.8 : 0) +
          ((i * 3 + branch.thornSeed) % 3) * 1.1) *
        thornGrow;
      const baseHalf = (branch.isFront ? 3.2 : 2.5) * thornGrow;
      const hookDir = i % 3 === 0 ? -1 : 1;

      if (barbLen > 2.0) {
        const { tipX, tipY } = drawHookedThorn2D(
          ctx,
          bx,
          by,
          tn.tx,
          tn.ty,
          snx,
          sny,
          hookDir,
          barbLen,
          baseHalf,
          thornFill,
          thornRim
        );

        if (branch.isFront && side > 0 && rowY > -12 && thornGrow > 0.85 && i % 2 === 0) {
          sapNodes.push({
            x: tipX,
            y: tipY,
            phase: branch.thornSeed * 0.17 + i * 0.73,
          });
        }
      }
    }

    // Small dark watercolor briar leaves unfurling cleanly behind the tip
    if ((i + branch.thornSeed * 2) % 4 === 1 && behindTip > 0.05) {
      const leafGrow = easeOutCubic((behindTip - 0.05) / 0.14);
      const lSide = (i + branch.rowIdx) % 2 === 0 ? -1 : 1;
      const leafAng =
        Math.atan2(tn.ty, tn.tx) + lSide * (0.68 + ((i + branch.thornSeed) % 3) * 0.16);
      drawBriarLeaf2D(
        ctx,
        c.x + tn.nx * lSide * (c.r * 0.62),
        c.y + tn.ny * lSide * (c.r * 0.62),
        leafAng,
        (branch.isFront ? 10.6 : 8.6) * leafGrow,
        (branch.isFront ? 4.2 : 3.4) * leafGrow,
        branch.leafColor
      );
    }
  }

  // 8. Subtle living crimson glint at the actively extending shoot tip (stops glowing once sealed)
  if (growth > 0.04 && growth < 0.96) {
    const tip = activePts[n - 1];
    const tipAlpha = Math.sin(clamp01(growth) * Math.PI) * (0.40 + urgency * 0.40) * sapPulse;
    ctx.fillStyle = `rgba(196, 44, 74, ${(tipAlpha * 0.50).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 3.6 + urgency * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(245, 112, 132, ${(tipAlpha * 0.82).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders the unified Living Briar frontier (and optional upper canopy mass) in 360px logical shaft space.
 * Caller is responsible for translating/scaling ctx so x in [0, 360] spans the shaft width.
 */
export function renderLivingBriarFrontier(
  ctx: CanvasRenderingContext2D,
  opts: LivingBriarRenderOpts
): void {
  const { frontierY, scrollPx, time, urgency, briarImg, canopyMass } = opts;
  const w = BRIAR_LOGICAL_W;
  const u = clamp01(urgency);
  const sapPulse = 0.45 + 0.55 * Math.abs(Math.sin(time * (2.2 + u * 4.4)));

  ctx.save();

  // 0. Optional static watercolor canopy wall (used by OpeningMovie; DiveScene renders its own Phaser Image)
  if (canopyMass) {
    const cw = w + 60;
    const ch = Math.max(canopyMass.height, frontierY + 80);
    ctx.drawImage(canopyMass, -30, frontierY - 10 - ch, cw, ch);
  }

  // 1. Pulsing crimson sap / danger aura shining from deep inside the canopy when close
  if (u > 0.02) {
    const auraGrad = ctx.createLinearGradient(0, frontierY - 100, 0, frontierY + 26);
    auraGrad.addColorStop(0, `rgba(128, 18, 36, ${((0.10 + u * 0.20) * sapPulse).toFixed(3)})`);
    auraGrad.addColorStop(0.65, `rgba(166, 24, 48, ${((0.08 + u * 0.15) * sapPulse).toFixed(3)})`);
    auraGrad.addColorStop(1, 'rgba(196, 32, 60, 0)');
    ctx.fillStyle = auraGrad;
    ctx.fillRect(-BRIAR_BLEED_X, frontierY - 100, w + BRIAR_BLEED_X * 2, 126);
  }

  // 2. Layered hand-drawn watercolor briar crown sprites (assets/ceiling_spikes.png)
  //    Positioned directly behind the sealed upper portion so the winding growing briars
  //    occupy the visible leading edge where the player makes contact.
  if (briarImg) {
    const drawBriarSprite = (
      yAnchor: number,
      scaleX: number,
      scaleY: number,
      flipX: boolean,
      alpha: number
    ) => {
      const drawW = (w + 48) * scaleX;
      const drawH = drawW * (BRIAR_CROP.h / BRIAR_CROP.w) * (scaleY / scaleX);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w * 0.5, frontierY + yAnchor);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(
        briarImg,
        BRIAR_CROP.x,
        BRIAR_CROP.y,
        BRIAR_CROP.w,
        BRIAR_CROP.h,
        -drawW * 0.5,
        -drawH * 0.92,
        drawW,
        drawH
      );
      ctx.restore();
    };

    // Deep upper watercolor crown
    drawBriarSprite(-64, 1.12, 0.92, true, 0.88);
    // Mid-depth watercolor crown
    drawBriarSprite(-30, 1.08, 0.86, true, 0.94);
    // Foreground backing crown (sits seamlessly behind the active winding briars)
    drawBriarSprite(-6, 1.04, 0.80, false, 0.94);
  }

  // 3. Winding, intertwining woody briar layers sealing the pit from above!
  //    Each row lives at a fixed world Y (rowIdx * ROW_SPACING) and curves/weaves across
  //    from the left & right walls as it rises through the active frontier [BRIAR_START_Y -> BRIAR_SEAL_Y].
  const rowMin = Math.floor((scrollPx + BRIAR_FADE_END_Y) / ROW_SPACING);
  const rowMax = Math.ceil((scrollPx + BRIAR_START_Y + 6) / ROW_SPACING);

  const sapNodes: Array<{ x: number; y: number; phase: number }> = [];

  // Three interwoven depth passes: back (slot 0), mid tendril (slot 1), front hero (slot 2)
  for (let pass = 0; pass < 3; pass++) {
    for (let rowIdx = rowMin; rowIdx <= rowMax; rowIdx++) {
      const strands = getRowBranches(rowIdx);
      const branch = strands[pass];
      const yLocal = rowIdx * ROW_SPACING - scrollPx;
      if (yLocal < BRIAR_FADE_END_Y || yLocal > BRIAR_START_Y + 6) continue;

      const rawProg = clamp01(
        (BRIAR_START_Y - yLocal) / (BRIAR_START_Y - BRIAR_SEAL_Y) - branch.growthDelay
      );
      if (rawProg <= 0.005) continue;

      // Smooth woody extension (strictly monotonic, never reverses or oscillates)
      const growth = easeOutCubic(rawProg);

      // Smoothly dissolve sealed rows into the upper watercolor canopy
      let alpha = pass === 0 ? 0.88 : pass === 1 ? 0.95 : 1.0;
      if (yLocal < BRIAR_FADE_START_Y) {
        alpha *= clamp01((yLocal - BRIAR_FADE_END_Y) / (BRIAR_FADE_START_Y - BRIAR_FADE_END_Y));
      }

      drawGrowingBranch(
        ctx,
        branch,
        frontierY + yLocal,
        growth,
        alpha,
        u,
        sapPulse,
        sapNodes
      );
    }
  }

  // 4. Subtle pulsing crimson sap beads & occasional dripping droplets on lowest thorn tips
  for (let i = 0; i < sapNodes.length; i++) {
    const d = sapNodes[i];
    const beadAlpha = (0.30 + u * 0.62) * sapPulse;
    ctx.fillStyle = `rgba(185, 28, 52, ${(beadAlpha * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 4.0 + u * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(225, 29, 72, ${beadAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 1.7 + u * 1.1, 0, Math.PI * 2);
    ctx.fill();

    if (u > 0.15) {
      const dropCycle = (time * (0.65 + u * 0.6) + d.phase * 0.37) % 1;
      const dropletY = d.y + dropCycle * dropCycle * 40;
      const dropletAlpha = (1 - dropCycle) * (0.35 + u * 0.55) * sapPulse;
      ctx.fillStyle = `rgba(217, 38, 68, ${dropletAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, dropletY, 1.6 + (1 - dropCycle) * 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Returns the exact world Y coordinate of the lowest actively grown living briar vine/thorn
 * at horizontal position `worldX`, matching the rendered frontier 1:1 so contact damage triggers
 * the instant the player touches the extending briars rather than after sinking into them.
 */
export function getLivingBriarHitY(
  frontierY: number,
  scrollPx: number,
  worldX: number
): number {
  let lowestY = frontierY - 4;
  const rowMin = Math.floor((scrollPx + BRIAR_FADE_END_Y) / ROW_SPACING);
  const rowMax = Math.ceil((scrollPx + BRIAR_START_Y + 6) / ROW_SPACING);

  for (let rowIdx = rowMin; rowIdx <= rowMax; rowIdx++) {
    const yLocal = rowIdx * ROW_SPACING - scrollPx;
    if (yLocal < BRIAR_FADE_END_Y || yLocal > BRIAR_START_Y + 6) continue;

    const strands = getRowBranches(rowIdx);
    for (let s = 0; s < strands.length; s++) {
      const branch = strands[s];
      const rawProg = clamp01(
        (BRIAR_START_Y - yLocal) / (BRIAR_START_Y - BRIAR_SEAL_Y) - branch.growthDelay
      );
      if (rawProg <= 0.02) continue;

      const growth = easeOutCubic(rawProg);
      // Approximate progress p along this branch corresponding to worldX
      const pAtX = ((worldX - branch.startX) * branch.dir) / branch.reach;
      if (pAtX < -0.02 || pAtX > growth + 0.03) continue;

      const clampedP = Math.max(0, Math.min(growth, pAtX));
      const sample = sampleBranchPoint(branch.pts, clampedP);
      const distFromTip = Math.max(0, growth - clampedP);
      const tipScale = 0.25 + 0.75 * easeOutCubic(clamp01(distFromTip / 0.14));
      const thornReach = branch.isFront ? 6.0 : 4.2;
      const vineBottomY = frontierY + yLocal + sample.y + sample.r * tipScale + thornReach;

      if (vineBottomY > lowestY) {
        lowestY = vineBottomY;
      }
    }
  }

  return lowestY;
}
