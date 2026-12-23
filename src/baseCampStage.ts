import { CHARACTER_MAP, CharacterId } from './types';

interface CampSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
}

interface CampSmoke {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  phase: number;
}

interface ForestFirefly {
  u: number; // 0..1 normalized x
  v: number; // 0..1 normalized y
  phase: number;
  speed: number;
  radius: number;
  hue: 'gold' | 'mint';
}

interface FallenLeaf {
  u: number;
  v: number; // 0..1 within ground band
  rot: number;
  size: number;
  color: string;
}

interface GrassTuft {
  u: number;
  v: number;
  scale: number;
  blades: number;
  seed: number;
}

export class BaseCampStage {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private active = false;
  private lastTs = 0;
  private elapsed = 0;
  private charId: CharacterId = 'fox';
  private charImages = new Map<CharacterId, HTMLImageElement>();
  private bgForestImg: HTMLImageElement;
  private charTintCanvas: HTMLCanvasElement;
  private charTintCtx: CanvasRenderingContext2D | null;
  private sparks: CampSpark[] = [];
  private smokes: CampSmoke[] = [];
  private fireflies: ForestFirefly[] = [];
  private leaves: FallenLeaf[] = [];
  private tufts: GrassTuft[] = [];
  private swapFlash = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.charTintCanvas = document.createElement('canvas');
    this.charTintCtx = this.charTintCanvas.getContext('2d');
    this.bgForestImg = new Image();
    this.bgForestImg.src = 'assets/bg_base_camp.png';
    this.initEnvironment();
    this.initSparks();
    this.initSmoke();
    this.preloadCharacterImage('fox');
  }

  private initEnvironment(): void {
    // Deterministic decorative forest elements so layout never jitters
    this.fireflies = [
      { u: 0.14, v: 0.34, phase: 0.4, speed: 1.1, radius: 1.4, hue: 'mint' },
      { u: 0.25, v: 0.22, phase: 2.1, speed: 0.9, radius: 1.2, hue: 'gold' },
      { u: 0.52, v: 0.26, phase: 3.7, speed: 1.3, radius: 1.3, hue: 'mint' },
      { u: 0.74, v: 0.19, phase: 1.3, speed: 0.85, radius: 1.5, hue: 'gold' },
      { u: 0.86, v: 0.36, phase: 4.9, speed: 1.15, radius: 1.2, hue: 'mint' },
      { u: 0.67, v: 0.43, phase: 5.5, speed: 1.0, radius: 1.1, hue: 'gold' },
      { u: 0.31, v: 0.46, phase: 2.8, speed: 1.25, radius: 1.0, hue: 'gold' },
    ];

    this.leaves = [
      { u: 0.12, v: 0.34, rot: 0.3, size: 3.6, color: '#6c4128' },
      { u: 0.21, v: 0.62, rot: -0.45, size: 4.0, color: '#7e4d2d' },
      { u: 0.29, v: 0.28, rot: 0.8, size: 3.2, color: '#455a34' },
      { u: 0.49, v: 0.76, rot: -0.2, size: 3.8, color: '#7d4a2b' },
      { u: 0.56, v: 0.32, rot: 0.5, size: 3.4, color: '#613c26' },
      { u: 0.73, v: 0.72, rot: -0.7, size: 4.1, color: '#76482b' },
      { u: 0.81, v: 0.42, rot: 0.25, size: 3.5, color: '#485f36' },
      { u: 0.89, v: 0.66, rot: -0.5, size: 3.7, color: '#683f28' },
      { u: 0.33, v: 0.82, rot: 0.15, size: 3.6, color: '#835130' },
    ];

    this.tufts = [
      { u: 0.08, v: 0.18, scale: 1.1, blades: 5, seed: 1.2 },
      { u: 0.17, v: 0.24, scale: 0.9, blades: 4, seed: 2.6 },
      { u: 0.26, v: 0.14, scale: 0.85, blades: 4, seed: 4.1 },
      { u: 0.48, v: 0.12, scale: 0.8, blades: 3, seed: 5.3 },
      { u: 0.58, v: 0.16, scale: 0.95, blades: 4, seed: 0.7 },
      { u: 0.74, v: 0.22, scale: 1.05, blades: 5, seed: 3.4 },
      { u: 0.85, v: 0.15, scale: 1.15, blades: 5, seed: 6.1 },
      { u: 0.93, v: 0.26, scale: 1.0, blades: 4, seed: 2.1 },
    ];
  }

  private initSparks(): void {
    this.sparks = [];
    for (let i = 0; i < 20; i++) {
      this.sparks.push(this.createSpark(Math.random()));
    }
  }

  private initSmoke(): void {
    this.smokes = [];
    for (let i = 0; i < 9; i++) {
      this.smokes.push(this.createSmoke(i / 9));
    }
  }

  private createSpark(initialProgress = 0): CampSpark {
    const maxLife = 1.2 + Math.random() * 1.5;
    return {
      x: (Math.random() - 0.5) * 24,
      y: -initialProgress * 66,
      vx: (Math.random() - 0.5) * 10,
      vy: -(18 + Math.random() * 24),
      life: initialProgress * maxLife,
      maxLife,
      size: 1.0 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    };
  }

  private createSmoke(initialProgress = 0): CampSmoke {
    const maxLife = 2.6 + Math.random() * 1.8;
    return {
      x: (Math.random() - 0.5) * 10,
      y: -26 - initialProgress * 68,
      vx: 3 + (Math.random() - 0.5) * 6,
      vy: -(11 + Math.random() * 8),
      life: initialProgress * maxLife,
      maxLife,
      radius: 5 + Math.random() * 4.5,
      phase: Math.random() * Math.PI * 2,
    };
  }

  private preloadCharacterImage(id: CharacterId): HTMLImageElement {
    const existing = this.charImages.get(id);
    if (existing) return existing;
    const def = CHARACTER_MAP[id] || CHARACTER_MAP.fox;
    const img = new Image();
    img.src = def.portrait;
    this.charImages.set(id, img);
    return img;
  }

  public setCharacter(id: CharacterId): void {
    const changed = this.charId !== id;
    this.charId = id;
    this.preloadCharacterImage(id);
    if (changed) {
      this.swapFlash = 1;
      for (let i = 0; i < 6; i++) {
        const s = this.createSpark(0);
        s.x += 58 + (Math.random() - 0.5) * 22;
        s.vy -= 14;
        s.size += 0.5;
        this.sparks.push(s);
      }
      if (this.sparks.length > 34) {
        this.sparks.splice(0, this.sparks.length - 34);
      }
    }
    if (this.active) {
      this.renderFrame(0);
    }
  }

  public start(): void {
    if (this.active) return;
    this.active = true;
    this.lastTs = performance.now();
    this.renderFrame(0);
    const loop = (now: number) => {
      if (!this.active) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.renderFrame(dt);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  public stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private syncCanvasSize(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 320));
    const h = Math.max(88, Math.round(rect.height || 128));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { w, h };
  }

  private renderFrame(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const { w, h } = this.syncCanvasSize();
    this.elapsed += dt;
    if (this.swapFlash > 0) {
      this.swapFlash = Math.max(0, this.swapFlash - dt * 2.8);
    }

    const t = this.elapsed;
    const flicker =
      0.88 +
      0.065 * Math.sin(t * 10.8) +
      0.04 * Math.sin(t * 18.9 + 1.2) +
      0.025 * Math.cos(t * 26.4);

    // Core clearing layout coordinates
    const groundY = h * 0.67;
    const fireX = w * 0.39;
    const fireY = h * 0.80;
    const charX = w * 0.63;
    const charFootY = h * 0.855;

    ctx.clearRect(0, 0, w, h);

    // 1. Deep Night Forest Sky & Canopy Backdrop
    this.drawNightForestBackdrop(ctx, w, h, groundY, fireX, fireY, t, flicker);

    // 2. Soft Campfire Smoke drifting up into the forest canopy (behind flames)
    this.drawCampfireSmoke(ctx, fireX, fireY, dt, t);

    // 3. Clear Mossy Forest Ground Plane (soil, moss line, grass, fallen leaves)
    this.drawForestGround(ctx, w, h, groundY, fireX, fireY, charX, charFootY, t, flicker);

    // 4. Campfire (ash/scorch pit, stone ring, logs, glowing embers, watercolor flames)
    this.drawCampfire(ctx, fireX, fireY, h, t, flicker);

    // 5. Selected Character firmly grounded beside the campfire with contact shadow & warm firelight rim
    this.drawGroundedCharacter(ctx, charX, charFootY, fireX, fireY, h, t, flicker);

    // 6. Crackling rising sparks & glowing embers
    this.drawSparks(ctx, fireX, fireY, dt, t);

    // 7. Foreground dark forest ferns & grass blades framing bottom corners
    this.drawForegroundFoliage(ctx, w, h, fireX, fireY, t, flicker);
  }

  private drawNightForestBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    fireX: number,
    fireY: number,
    t: number,
    flicker: number
  ): void {
    // Deep nocturnal watercolor forest base gradient (fallback while image loads)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY + 14);
    skyGrad.addColorStop(0, '#0a101d');
    skyGrad.addColorStop(0.55, '#121f2e');
    skyGrad.addColorStop(1, '#192b2f');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Draw the hand-painted watercolor forest clearing band from bg_base_camp.png
    if (this.bgForestImg.complete && this.bgForestImg.naturalWidth > 0) {
      const iw = this.bgForestImg.naturalWidth;
      const ih = this.bgForestImg.naturalHeight;
      // Crop the rich forest trunks + mossy roots + clearing horizon band (middle-lower forest)
      const srcW = iw;
      const srcH = Math.min(ih * 0.44, (iw * h) / w);
      const srcY = Math.max(0, Math.min(ih - srcH, ih * 0.46));
      ctx.drawImage(this.bgForestImg, 0, srcY, srcW, srcH, 0, 0, w, h);

      // Subtle nocturnal depth veil so firelight and character pop cleanly
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, 'rgba(6, 10, 18, 0.34)');
      veil.addColorStop(0.58, 'rgba(8, 14, 22, 0.16)');
      veil.addColorStop(1, 'rgba(8, 12, 16, 0.42)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle animated moonlight shafts filtering diagonally through the canopy
    ctx.save();
    const beamSway = Math.sin(t * 0.45) * 4;
    const drawBeam = (topX: number, widthTop: number, widthBot: number, alpha: number) => {
      const grad = ctx.createLinearGradient(topX, 0, topX - 42, groundY + 12);
      grad.addColorStop(0, `rgba(186, 220, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(148, 196, 232, ${(alpha * 0.46).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(120, 168, 200, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - widthTop * 0.5 + beamSway, 0);
      ctx.lineTo(topX + widthTop * 0.5 + beamSway, 0);
      ctx.lineTo(topX - 44 + widthBot * 0.5 + beamSway, groundY + 12);
      ctx.lineTo(topX - 44 - widthBot * 0.5 + beamSway, groundY + 12);
      ctx.closePath();
      ctx.fill();
    };
    drawBeam(w * 0.68, 20, 52, 0.085);
    drawBeam(w * 0.50, 15, 38, 0.055);
    ctx.restore();

    // Soft forest mist band resting behind the clearing
    const mistGrad = ctx.createLinearGradient(0, groundY - 30, 0, groundY + 10);
    mistGrad.addColorStop(0, 'rgba(30, 52, 66, 0)');
    mistGrad.addColorStop(0.6, 'rgba(38, 62, 72, 0.22)');
    mistGrad.addColorStop(1, 'rgba(22, 38, 42, 0.08)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, groundY - 30, w, 42);

    // Warm campfire atmospheric glow rising gently into the forest air & nearby trunks
    const airGlow = ctx.createRadialGradient(
      fireX,
      fireY - 16,
      4,
      fireX,
      fireY - 16,
      w * 0.46 * flicker
    );
    airGlow.addColorStop(0, `rgba(255, 146, 48, ${(0.24 * flicker).toFixed(3)})`);
    airGlow.addColorStop(0.5, `rgba(218, 92, 32, ${(0.095 * flicker).toFixed(3)})`);
    airGlow.addColorStop(1, 'rgba(18, 22, 32, 0)');
    ctx.fillStyle = airGlow;
    ctx.fillRect(0, 0, w, groundY + 18);

    // Gentle drifting forest fireflies among the trees
    for (const ff of this.fireflies) {
      const fx = w * ff.u + Math.sin(t * ff.speed + ff.phase) * 6;
      const fy = h * ff.v + Math.cos(t * ff.speed * 0.8 + ff.phase) * 4;
      const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * 2.2 * ff.speed + ff.phase));
      const rgb = ff.hue === 'gold' ? '255, 224, 130' : '170, 245, 198';
      ctx.fillStyle = `rgba(${rgb}, ${(pulse * 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, ff.radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${rgb}, ${(pulse * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, ff.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawForestGround(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    groundY: number,
    fireX: number,
    fireY: number,
    charX: number,
    charFootY: number,
    t: number,
    flicker: number
  ): void {
    // Define curved clearing horizon path so we can clip ground lighting cleanly to the earth
    const buildGroundPath = () => {
      ctx.beginPath();
      ctx.moveTo(-4, groundY + 4);
      ctx.quadraticCurveTo(w * 0.24, groundY - 5, w * 0.5, groundY - 2);
      ctx.quadraticCurveTo(w * 0.78, groundY + 1, w + 4, groundY - 4);
      ctx.lineTo(w + 4, h + 4);
      ctx.lineTo(-4, h + 4);
      ctx.closePath();
    };

    // Base rich forest earth & mossy clearing fill
    ctx.save();
    buildGroundPath();
    const earthGrad = ctx.createLinearGradient(0, groundY - 6, 0, h);
    earthGrad.addColorStop(0, '#243a2b');
    earthGrad.addColorStop(0.24, '#1d2b22');
    earthGrad.addColorStop(0.58, '#171c19');
    earthGrad.addColorStop(1, '#0e1114');
    ctx.fillStyle = earthGrad;
    ctx.fill();

    // Clip subsequent ground details & firelight bounce to the ground surface
    ctx.clip();

    // Soft mossy patches on the forest floor (watercolor blotches)
    const mossPatches = [
      { x: w * 0.14, y: groundY + 12, rx: 38, ry: 11, col: 'rgba(48, 78, 52, 0.45)' },
      { x: w * 0.30, y: groundY + 6, rx: 34, ry: 9, col: 'rgba(44, 70, 48, 0.38)' },
      { x: w * 0.55, y: groundY + 8, rx: 44, ry: 10, col: 'rgba(42, 68, 46, 0.42)' },
      { x: w * 0.80, y: groundY + 13, rx: 46, ry: 12, col: 'rgba(50, 82, 54, 0.46)' },
      { x: w * 0.46, y: h * 0.84, rx: 72, ry: 16, col: 'rgba(56, 44, 34, 0.45)' }, // beaten dirt clearing
    ];
    for (const mp of mossPatches) {
      ctx.fillStyle = mp.col;
      ctx.beginPath();
      ctx.ellipse(mp.x, mp.y, mp.rx, mp.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Strong warm orange firelight pool cast directly onto the mossy forest floor!
    const poolGrad = ctx.createRadialGradient(
      fireX + 12,
      fireY + 2,
      4,
      fireX + 16,
      fireY + 3,
      w * 0.44 * flicker
    );
    poolGrad.addColorStop(0, `rgba(255, 178, 70, ${(0.56 * flicker).toFixed(3)})`);
    poolGrad.addColorStop(0.32, `rgba(244, 118, 36, ${(0.34 * flicker).toFixed(3)})`);
    poolGrad.addColorStop(0.68, `rgba(182, 68, 22, ${(0.14 * flicker).toFixed(3)})`);
    poolGrad.addColorStop(1, 'rgba(18, 16, 22, 0)');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(fireX + 16, fireY + 3, w * 0.46, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Secondary warm orange bounce right around character's boots on the clearing floor
    const bootBounce = ctx.createRadialGradient(
      charX - 10,
      charFootY,
      2,
      charX - 4,
      charFootY,
      36
    );
    bootBounce.addColorStop(0, `rgba(255, 148, 56, ${(0.22 * flicker).toFixed(3)})`);
    bootBounce.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = bootBounce;
    ctx.beginPath();
    ctx.ellipse(charX - 4, charFootY, 36, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scattered fallen leaves resting on the mossy ground
    for (const lf of this.leaves) {
      const lx = w * lf.u;
      const ly = groundY + (h - groundY) * lf.v;
      const dist = Math.hypot(lx - fireX, (ly - fireY) * 2.2);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      if (dist < w * 0.34) {
        const glowAmt = (1 - dist / (w * 0.34)) * 0.38 * flicker;
        ctx.fillStyle = `rgba(255, 172, 76, ${glowAmt.toFixed(3)})`;
        ctx.fill();
      }
      ctx.restore();
    }

    // Small mossy pebbles embedded in the clearing
    const pebbles = [
      { x: w * 0.20, y: groundY + 18, rx: 5.5, ry: 2.8 },
      { x: w * 0.78, y: groundY + 20, rx: 6.2, ry: 3.1 },
      { x: w * 0.52, y: groundY + 12, rx: 4.0, ry: 2.1 },
    ];
    for (const pb of pebbles) {
      ctx.fillStyle = 'rgba(6, 8, 10, 0.55)';
      ctx.beginPath();
      ctx.ellipse(pb.x, pb.y + 1.6, pb.rx * 1.1, pb.ry * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d3538';
      ctx.strokeStyle = '#0d1114';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(pb.x, pb.y, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Crisp storybook ink & moss horizon line along the top edge of the clearing
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-4, groundY + 4);
    ctx.quadraticCurveTo(w * 0.24, groundY - 5, w * 0.5, groundY - 2);
    ctx.quadraticCurveTo(w * 0.78, groundY + 1, w + 4, groundY - 4);
    ctx.strokeStyle = 'rgba(12, 18, 16, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Subtle moonlit/moss rim highlight right along the clearing ridge
    ctx.strokeStyle = 'rgba(92, 138, 104, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // Grass tufts & tiny ferns sprouting along the ground line
    for (const tuft of this.tufts) {
      const gx = w * tuft.u;
      const gy = groundY + (h - groundY) * tuft.v;
      const dist = Math.abs(gx - fireX);
      const fireLight = Math.max(0, 1 - dist / (w * 0.36)) * flicker;
      const breeze = Math.sin(t * 1.7 + tuft.seed) * 1.4;

      ctx.save();
      ctx.lineCap = 'round';
      for (let b = 0; b < tuft.blades; b++) {
        const frac = tuft.blades > 1 ? b / (tuft.blades - 1) - 0.5 : 0;
        const lean = frac * 9 * tuft.scale + breeze;
        const bh = (6.5 + (b % 2) * 3.5) * tuft.scale;
        ctx.strokeStyle = fireLight > 0.25 ? '#3e5c36' : '#253d2c';
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(gx + frac * 4, gy);
        ctx.quadraticCurveTo(gx + lean * 0.5, gy - bh * 0.6, gx + lean, gy - bh);
        ctx.stroke();

        if (fireLight > 0.2) {
          ctx.strokeStyle = `rgba(255, 162, 68, ${(fireLight * 0.42).toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawCampfire(
    ctx: CanvasRenderingContext2D,
    fireX: number,
    fireY: number,
    h: number,
    t: number,
    flicker: number
  ): void {
    // 1. Dark scorched earth & ash pit firmly anchoring the fire on the soil
    ctx.fillStyle = 'rgba(8, 6, 8, 0.78)';
    ctx.beginPath();
    ctx.ellipse(fireX, fireY + 2.5, 29, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle grey-warm ash bed inside the stone ring
    const ashGrad = ctx.createRadialGradient(fireX, fireY + 1, 2, fireX, fireY + 1, 22);
    ashGrad.addColorStop(0, 'rgba(92, 64, 52, 0.82)');
    ashGrad.addColorStop(0.65, 'rgba(42, 34, 38, 0.75)');
    ashGrad.addColorStop(1, 'rgba(14, 12, 14, 0)');
    ctx.fillStyle = ashGrad;
    ctx.beginPath();
    ctx.ellipse(fireX, fireY + 1, 22, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Back stones of fire ring (with grounded shadows & inner warm glow)
    const backStones = [
      { dx: -23, dy: -1.5, rx: 6.4, ry: 4.0 },
      { dx: -12, dy: -4.5, rx: 6.2, ry: 3.9 },
      { dx: 0, dy: -5.5, rx: 6.8, ry: 4.1 },
      { dx: 12, dy: -4.5, rx: 6.2, ry: 3.9 },
      { dx: 23, dy: -1.5, rx: 6.4, ry: 4.0 },
    ];
    for (const s of backStones) {
      ctx.fillStyle = 'rgba(5, 6, 8, 0.6)';
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy + 2.2, s.rx * 1.05, s.ry * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2d2b36';
      ctx.strokeStyle = '#0e0b12';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner fire-lit face on back stones
      ctx.fillStyle = `rgba(255, 142, 54, ${(0.28 * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy + 0.8, s.rx * 0.62, s.ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Crossed charred firewood logs
    ctx.save();
    ctx.lineCap = 'round';
    // Log 1
    ctx.strokeStyle = '#12090c';
    ctx.lineWidth = 7.4;
    ctx.beginPath();
    ctx.moveTo(fireX - 18, fireY + 3);
    ctx.lineTo(fireX + 16, fireY - 5);
    ctx.stroke();
    ctx.strokeStyle = '#4e2e22';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // Log 2
    ctx.strokeStyle = '#12090c';
    ctx.lineWidth = 7.4;
    ctx.beginPath();
    ctx.moveTo(fireX + 18, fireY + 3);
    ctx.lineTo(fireX - 15, fireY - 5);
    ctx.stroke();
    ctx.strokeStyle = '#5e3626';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.restore();

    // Glowing coal bed
    const coalGrad = ctx.createRadialGradient(fireX, fireY - 1.5, 2, fireX, fireY - 1.5, 17);
    coalGrad.addColorStop(0, 'rgba(255, 228, 128, 0.96)');
    coalGrad.addColorStop(0.55, 'rgba(255, 114, 32, 0.88)');
    coalGrad.addColorStop(1, 'rgba(180, 42, 18, 0)');
    ctx.fillStyle = coalGrad;
    ctx.beginPath();
    ctx.ellipse(fireX, fireY - 1.5, 17, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Layered dancing watercolor flames
    const sway1 = Math.sin(t * 7.8) * 3.1;
    const sway2 = Math.cos(t * 11.2 + 0.8) * 2.3;
    const flameH = (32 + Math.sin(t * 9.4) * 3.6 + Math.cos(t * 16.2) * 2.0) * (h / 124);

    this.drawFlameTongue(
      ctx,
      fireX - 6,
      fireY - 2,
      11,
      flameH * 0.78,
      sway2 - 2.4,
      'rgba(220, 62, 26, 0.84)'
    );
    this.drawFlameTongue(
      ctx,
      fireX + 7,
      fireY - 2,
      10,
      flameH * 0.72,
      sway1 + 2.1,
      'rgba(232, 78, 28, 0.82)'
    );
    this.drawFlameTongue(
      ctx,
      fireX,
      fireY - 2,
      15,
      flameH,
      sway1,
      'rgba(252, 134, 34, 0.94)'
    );
    this.drawFlameTongue(
      ctx,
      fireX,
      fireY - 2,
      9.5,
      flameH * 0.7,
      sway2 * 0.7,
      'rgba(255, 206, 84, 0.96)'
    );
    this.drawFlameTongue(
      ctx,
      fireX,
      fireY - 1,
      5.2,
      flameH * 0.38,
      sway1 * 0.35,
      'rgba(255, 248, 214, 0.98)'
    );

    // 5. Front stones of fire ring (overlapping bottom of logs with grounded shadows)
    const frontStones = [
      { dx: -17, dy: 4.2, rx: 6.8, ry: 4.2 },
      { dx: -6, dy: 6.2, rx: 7.0, ry: 4.3 },
      { dx: 6, dy: 6.2, rx: 7.0, ry: 4.3 },
      { dx: 17, dy: 4.2, rx: 6.8, ry: 4.2 },
    ];
    for (const s of frontStones) {
      // Ground contact shadow beneath each front stone
      ctx.fillStyle = 'rgba(4, 5, 8, 0.72)';
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy + 2.6, s.rx * 1.12, s.ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b3644';
      ctx.strokeStyle = '#0e0b12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warm fire-lit upper stone highlight
      ctx.fillStyle = `rgba(255, 178, 92, ${(0.34 * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(fireX + s.dx, fireY + s.dy - 1.5, s.rx * 0.65, s.ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGroundedCharacter(
    ctx: CanvasRenderingContext2D,
    charX: number,
    charFootY: number,
    fireX: number,
    fireY: number,
    h: number,
    t: number,
    flicker: number
  ): void {
    const charImg = this.preloadCharacterImage(this.charId);

    // 1. Cast shadow extending slightly away from the campfire (to the right)
    ctx.fillStyle = 'rgba(4, 6, 10, 0.42)';
    ctx.beginPath();
    ctx.ellipse(charX + 8, charFootY + 1.5, 27, 6.2, 0.04, 0, Math.PI * 2);
    ctx.fill();

    // 2. Crisp dark contact drop shadow directly beneath the boots
    ctx.fillStyle = 'rgba(3, 5, 9, 0.76)';
    ctx.beginPath();
    ctx.ellipse(charX, charFootY + 0.5, 18, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft warm ambient rim aura behind the fire-facing edge of the character
    const auraGrad = ctx.createRadialGradient(
      charX - 14,
      charFootY - h * 0.30,
      3,
      charX - 10,
      charFootY - h * 0.30,
      40
    );
    auraGrad.addColorStop(
      0,
      `rgba(255, 168, 72, ${(0.24 * flicker + this.swapFlash * 0.32).toFixed(3)})`
    );
    auraGrad.addColorStop(1, 'rgba(255, 128, 44, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(charX - 10, charFootY - h * 0.30, 40, 0, Math.PI * 2);
    ctx.fill();

    if (!charImg.complete || charImg.naturalWidth <= 0) return;

    const targetH = Math.min(84, h * 0.72);
    const scale = targetH / charImg.naturalHeight;
    const drawW = Math.max(1, Math.round(charImg.naturalWidth * scale));
    const drawH = Math.max(1, Math.round(targetH));

    // Gentle grounded breathing animation anchored at feet (no floating vertical bob!)
    const breath = Math.sin(t * 2.3);
    const breathScaleY = 1 + breath * 0.016;
    const breathScaleX = 1 - breath * 0.008;

    // Render character + directional warm orange campfire rim-light onto offscreen canvas
    const pad = 4;
    const offW = drawW + pad * 2;
    const offH = drawH + pad * 2;
    if (this.charTintCanvas.width !== offW || this.charTintCanvas.height !== offH) {
      this.charTintCanvas.width = offW;
      this.charTintCanvas.height = offH;
    }

    const tctx = this.charTintCtx;
    if (tctx) {
      tctx.clearRect(0, 0, offW, offH);

      // Draw flipped character (facing left toward the campfire)
      tctx.save();
      tctx.translate(offW * 0.5, offH - pad);
      tctx.scale(-1, 1);
      tctx.drawImage(charImg, -drawW * 0.5, -drawH, drawW, drawH);
      tctx.restore();

      // Composite directional warm orange firelight bounce & rim light strictly onto opaque pixels
      tctx.save();
      tctx.globalCompositeOperation = 'source-atop';

      // Warm orange-amber bounce from left (campfire side) fading out toward right
      const fireLightGrad = tctx.createLinearGradient(pad, offH * 0.72, offW - pad, offH * 0.28);
      fireLightGrad.addColorStop(0, `rgba(255, 156, 56, ${(0.42 * flicker).toFixed(3)})`);
      fireLightGrad.addColorStop(0.28, `rgba(255, 132, 42, ${(0.18 * flicker).toFixed(3)})`);
      fireLightGrad.addColorStop(0.62, 'rgba(255, 110, 36, 0.02)');
      fireLightGrad.addColorStop(1, 'rgba(12, 18, 34, 0.16)'); // subtle cool night shadow on back edge
      tctx.fillStyle = fireLightGrad;
      tctx.fillRect(0, 0, offW, offH);

      // Warm upward under-lighting near boots from ground firelight reflection
      const underGrad = tctx.createLinearGradient(0, offH - pad, 0, offH - pad - drawH * 0.35);
      underGrad.addColorStop(0, `rgba(255, 146, 52, ${(0.24 * flicker).toFixed(3)})`);
      underGrad.addColorStop(1, 'rgba(255, 146, 52, 0)');
      tctx.fillStyle = underGrad;
      tctx.fillRect(0, 0, offW, offH);

      // Swap highlight flash when changing characters
      if (this.swapFlash > 0.01) {
        tctx.fillStyle = `rgba(255, 224, 150, ${(this.swapFlash * 0.36).toFixed(3)})`;
        tctx.fillRect(0, 0, offW, offH);
      }
      tctx.restore();

      // Stamp onto main stage canvas with feet firmly planted at charFootY (+1px sink into moss)
      ctx.save();
      ctx.translate(charX, charFootY + 1.5);
      ctx.scale(breathScaleX, breathScaleY);
      ctx.drawImage(this.charTintCanvas, -offW * 0.5, -(offH - pad), offW, offH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(charX, charFootY + 1.5);
      ctx.scale(-breathScaleX, breathScaleY);
      ctx.drawImage(charImg, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    }

    // Subtle warm fire-glint kiss on the ground just in front of the boots toward fireX
    const glintX = (charX + fireX) * 0.5 + 10;
    const glintY = (charFootY + fireY) * 0.5 + 2;
    ctx.fillStyle = `rgba(255, 182, 86, ${(0.12 * flicker).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(glintX, glintY, 18, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCampfireSmoke(
    ctx: CanvasRenderingContext2D,
    fireX: number,
    fireY: number,
    dt: number,
    t: number
  ): void {
    for (let i = 0; i < this.smokes.length; i++) {
      const sm = this.smokes[i];
      if (dt > 0) {
        sm.life += dt;
        sm.x += (sm.vx + Math.sin(t * 1.4 + sm.phase) * 5) * dt;
        sm.y += sm.vy * dt;
        if (sm.life >= sm.maxLife) {
          this.smokes[i] = this.createSmoke(0);
          continue;
        }
      }
      const p = sm.life / sm.maxLife;
      const alpha = p < 0.2 ? (p / 0.2) * 0.11 : (1 - (p - 0.2) / 0.8) * 0.11;
      const r = sm.radius * (0.75 + p * 1.45);
      const sx = fireX + sm.x;
      const sy = fireY - 8 + sm.y;

      const grad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      grad.addColorStop(0, `rgba(184, 198, 214, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(130, 148, 172, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSparks(
    ctx: CanvasRenderingContext2D,
    fireX: number,
    fireY: number,
    dt: number,
    t: number
  ): void {
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (dt > 0) {
        sp.life += dt;
        sp.x += (sp.vx + Math.sin(t * 4.8 + sp.phase) * 8) * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife) {
          this.sparks[i] = this.createSpark(0);
          continue;
        }
      }
      const p = sp.life / sp.maxLife;
      const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 18 + sp.phase);
      const sx = fireX + sp.x;
      const sy = fireY - 8 + sp.y;
      const r = sp.size * (1 - p * 0.45);

      ctx.fillStyle = `rgba(255, 194, 86, ${(alpha * twinkle * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 242, 184, ${(alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawForegroundFoliage(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    fireX: number,
    _fireY: number,
    t: number,
    flicker: number
  ): void {
    const sway = Math.sin(t * 1.3) * 1.8;

    const drawCornerClump = (baseX: number, dir: number) => {
      ctx.save();
      ctx.lineCap = 'round';
      const blades = [
        { dx: 0, h: 24, lean: 14 * dir },
        { dx: 7 * dir, h: 19, lean: 18 * dir },
        { dx: 15 * dir, h: 14, lean: 12 * dir },
        { dx: 23 * dir, h: 10, lean: 8 * dir },
      ];
      for (const bl of blades) {
        const bx = baseX + bl.dx;
        ctx.strokeStyle = '#080e10';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx, h + 2);
        ctx.quadraticCurveTo(bx + bl.lean * 0.5, h - bl.h * 0.55, bx + bl.lean + sway, h - bl.h);
        ctx.stroke();

        // Subtle warm orange firelight kiss on the inner tips facing the campfire
        const dist = Math.abs(bx - fireX);
        if (dist < w * 0.52) {
          ctx.strokeStyle = `rgba(248, 144, 52, ${(0.22 * flicker).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    drawCornerClump(4, 1);
    drawCornerClump(w - 4, -1);
  }

  private drawFlameTongue(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    halfW: number,
    height: number,
    tipSway: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - halfW, baseY);
    ctx.bezierCurveTo(
      x - halfW * 1.15,
      baseY - height * 0.42,
      x - halfW * 0.2 + tipSway * 0.5,
      baseY - height * 0.78,
      x + tipSway,
      baseY - height
    );
    ctx.bezierCurveTo(
      x + halfW * 0.25 + tipSway * 0.5,
      baseY - height * 0.75,
      x + halfW * 1.15,
      baseY - height * 0.42,
      x + halfW,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  }
}
