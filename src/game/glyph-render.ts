/* Glyph Rain: everything you see. Reads the game state, never changes it.
   Effects here may use Math.random freely; they don't touch the score. */

import {
  CHAR_H,
  COL_W,
  DASH_COOLDOWN,
  EYE_R,
  GROUND,
  H,
  MAX_LIVES,
  MULTS,
  PHASES,
  PLAYER_H,
  PLAYER_HW,
  SLOW_TIME,
  W,
  seconds,
  type Game,
  type GameEventType,
  type Hazard,
  type Pickup,
} from "./glyph-sim";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$#";
const HASH = GLYPHS.indexOf("#");
const CELL_W = 24;
const CELL_H = 28;
const STYLE = { head: 0, hot: 1, red: 2, dim: 3 } as const;

const RED = "#ff3b3b";
const BLUE = "#2aabee";
const GOLD = "#ffcf5a";
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const DISPLAY = '"Archivo Black", "Arial Black", sans-serif';

/* ---------------------------------------------------------------- atlas */

export type Atlas = { canvas: HTMLCanvasElement; cw: number; ch: number };

/** Every letter in every colour, drawn once at the screen's resolution. */
export function buildAtlas(k: number): Atlas {
  const cw = Math.ceil(CELL_W * k);
  const ch = Math.ceil(CELL_H * k);
  const canvas = document.createElement("canvas");
  canvas.width = cw * GLYPHS.length;
  canvas.height = ch * 4;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(21 * k)}px ${MONO}`;
    const looks: Array<[string, string, number]> = [
      ["#ffffff", "rgba(255,59,59,0.95)", 10],
      ["#ffa3a3", "rgba(255,59,59,0.75)", 6],
      [RED, "transparent", 0],
      ["#5c1518", "transparent", 0],
    ];
    looks.forEach(([fill, glow, blur], row) => {
      ctx.fillStyle = fill;
      ctx.shadowColor = glow;
      ctx.shadowBlur = blur * k;
      for (let i = 0; i < GLYPHS.length; i++) {
        ctx.fillText(GLYPHS[i]!, i * cw + cw / 2, row * ch + ch / 2);
      }
    });
  }
  return { canvas, cw, ch };
}

function glyph(ctx: CanvasRenderingContext2D, atlas: Atlas, index: number, style: number, x: number, y: number, alpha: number) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    atlas.canvas,
    (index % GLYPHS.length) * atlas.cw,
    style * atlas.ch,
    atlas.cw,
    atlas.ch,
    x - CELL_W / 2,
    y - CELL_H / 2,
    CELL_W,
    CELL_H,
  );
}

/* ---------------------------------------------------------------- effects */

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number };
type FloatText = { x: number; y: number; text: string; color: string; life: number; max: number; big: boolean };
type BgColumn = { x: number; y: number; speed: number; seed: number; len: number };

export type Fx = {
  time: number;
  reduced: boolean;
  particles: Particle[];
  texts: FloatText[];
  shake: number;
  flash: number;
  flashColor: string;
  banner: { phase: number; t: number } | null;
  trail: Array<{ x: number; life: number }>;
  bg: BgColumn[];
  multPulse: number;
  /** Glow on the dash meter the moment it is full again. */
  dashReady: number;
  prevDashCd: number;
  /** Text and HUD scale, above 1 on small screens so it stays readable. */
  ui: number;
};

/** Seconds the game stands still while a new phase is announced. */
export const BANNER_HOLD = 1.6;
const BANNER_OUT = 0.35;

export function makeFx(reduced: boolean): Fx {
  const bg: BgColumn[] = [];
  for (let i = 0; i < 22; i++) {
    bg.push({
      x: 14 + (i * (W - 28)) / 21,
      y: Math.random() * H,
      speed: 30 + Math.random() * 50,
      seed: Math.floor(Math.random() * 1000),
      len: 6 + Math.floor(Math.random() * 10),
    });
  }
  return {
    time: 0,
    reduced,
    particles: [],
    texts: [],
    shake: 0,
    flash: 0,
    flashColor: RED,
    banner: null,
    trail: [],
    bg,
    multPulse: 0,
    dashReady: 0,
    prevDashCd: 0,
    ui: 1,
  };
}

function burst(fx: Fx, x: number, y: number, count: number, color: string, speed = 160, size = 2.5) {
  for (let i = 0; i < count && fx.particles.length < 420; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.9);
    const life = 0.35 + Math.random() * 0.5;
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life, max: life, color, size: size * (0.6 + Math.random() * 0.8) });
  }
}

function say(fx: Fx, x: number, y: number, text: string, color = "#ffffff", big = false) {
  fx.texts.push({ x, y, text, color, life: big ? 1.1 : 0.8, max: big ? 1.1 : 0.8, big });
  if (fx.texts.length > 24) fx.texts.shift();
}

export type SoundName =
  | "coin"
  | "near"
  | "hit"
  | "shieldBreak"
  | "pickup"
  | "phase"
  | "mult"
  | "dash"
  | "ready"
  | "death"
  | "wall";

/** Turns this step's game events into effects (and sounds), then empties the list. */
export function applyEvents(fx: Fx, g: Game, sound: ((name: SoundName, n: number) => void) | null) {
  for (const ev of g.events) {
    const type: GameEventType = ev.type;
    switch (type) {
      case "hit":
        fx.shake = fx.reduced ? 0 : 11;
        fx.flash = fx.reduced ? 0.15 : 0.38;
        fx.flashColor = RED;
        burst(fx, ev.x, ev.y, 28, RED, 220, 3);
        say(fx, ev.x, ev.y - 30, ev.n > 0 ? `${ev.n} ${ev.n === 1 ? "LIFE" : "LIVES"} LEFT` : "", RED, true);
        sound?.("hit", ev.n);
        break;
      case "shieldBreak":
        fx.shake = fx.reduced ? 0 : 5;
        fx.flash = 0.2;
        fx.flashColor = BLUE;
        burst(fx, ev.x, ev.y, 22, BLUE, 200);
        say(fx, ev.x, ev.y - 30, "SHIELD DOWN", BLUE);
        sound?.("shieldBreak", 0);
        break;
      case "near":
        burst(fx, ev.x, ev.y, 7, "#ffffff", 120, 2);
        say(fx, ev.x, ev.y - 26, `CLOSE +${ev.n}`);
        sound?.("near", ev.n);
        break;
      case "coin":
        burst(fx, ev.x, ev.y, 12, GOLD, 140);
        say(fx, ev.x, ev.y - 18, `+${ev.n}`, GOLD);
        sound?.("coin", ev.n);
        break;
      case "heart":
        burst(fx, ev.x, ev.y, 16, RED, 150);
        say(fx, ev.x, ev.y - 18, "+1 LIFE", RED, true);
        sound?.("pickup", 0);
        break;
      case "shield":
        burst(fx, ev.x, ev.y, 16, BLUE, 150);
        say(fx, ev.x, ev.y - 18, "SHIELD UP", BLUE, true);
        sound?.("pickup", 0);
        break;
      case "slow":
        burst(fx, ev.x, ev.y, 16, BLUE, 150);
        fx.flash = 0.12;
        fx.flashColor = BLUE;
        say(fx, ev.x, ev.y - 18, "SLOW-MO", BLUE, true);
        sound?.("pickup", 0);
        break;
      case "phase":
        fx.banner = { phase: ev.n, t: 0 };
        fx.flash = fx.reduced ? 0.05 : 0.14;
        fx.flashColor = "#ffffff";
        sound?.("phase", ev.n);
        break;
      case "mult":
        fx.multPulse = 1;
        say(fx, ev.x, ev.y - 10, `x${ev.n}`, RED, true);
        sound?.("mult", ev.n);
        break;
      case "dash":
        burst(fx, ev.x, ev.y + 8, 8, "#ffffff", 90, 2);
        sound?.("dash", 0);
        break;
      case "death":
        fx.shake = fx.reduced ? 0 : 18;
        fx.flash = fx.reduced ? 0.2 : 0.55;
        fx.flashColor = RED;
        burst(fx, ev.x, ev.y, 60, RED, 280, 3.5);
        burst(fx, ev.x, ev.y, 24, "#ffffff", 200, 2);
        sound?.("death", 0);
        break;
      case "wall":
        say(fx, ev.x, ev.y, `FIREWALL +${ev.n}`, "#ffffff");
        sound?.("wall", 0);
        break;
      case "redact":
        say(fx, ev.x, ev.y, `+${ev.n}`, "#ffffff");
        break;
    }
  }
  g.events.length = 0;
  if (fx.prevDashCd > 0 && g.dashCd <= 0 && !g.over) {
    fx.dashReady = 1;
    sound?.("ready", 0);
  }
  fx.prevDashCd = g.dashCd;
}

/* ---------------------------------------------------------------- shapes */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.05, x - s * 0.5, y - s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y - s * 0.6, x - s * 0.1, y - s * 0.65, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.1, y - s * 0.65, x + s * 0.5, y - s * 0.6, x + s * 0.5, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.05, x, y, x, y + s * 0.35);
  ctx.closePath();
}

function shieldPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.55);
  ctx.lineTo(x + s * 0.45, y - s * 0.35);
  ctx.lineTo(x + s * 0.4, y + s * 0.15);
  ctx.lineTo(x, y + s * 0.55);
  ctx.lineTo(x - s * 0.4, y + s * 0.15);
  ctx.lineTo(x - s * 0.45, y - s * 0.35);
  ctx.closePath();
}

/* ---------------------------------------------------------------- scene */

const gradients = new WeakMap<CanvasRenderingContext2D, { glow: CanvasGradient; vignette: CanvasGradient }>();

function sceneGradients(ctx: CanvasRenderingContext2D) {
  let g = gradients.get(ctx);
  if (!g) {
    const glow = ctx.createRadialGradient(W / 2, GROUND + 40, 10, W / 2, GROUND + 40, W * 0.8);
    glow.addColorStop(0, "rgba(255,59,59,0.16)");
    glow.addColorStop(1, "rgba(255,59,59,0)");
    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.8);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.6)");
    g = { glow, vignette };
    gradients.set(ctx, g);
  }
  return g;
}

function drawBackground(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, atlas: Atlas, dt: number) {
  ctx.fillStyle = "#060607";
  ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.fillStyle = sceneGradients(ctx).glow;
  ctx.fillRect(0, 0, W, H);
  const pace = 1 + g.phase * 0.18;
  for (const col of fx.bg) {
    col.y += col.speed * pace * dt;
    if (col.y - col.len * CHAR_H > H) {
      col.y = -Math.random() * 200;
      col.seed = Math.floor(Math.random() * 1000);
    }
    for (let i = 0; i < col.len; i++) {
      const y = col.y - i * CHAR_H;
      if (y < -CHAR_H || y > GROUND) continue;
      const idx = col.seed + i * 5 + Math.floor(fx.time * 3 + i);
      glyph(ctx, atlas, idx, STYLE.dim, col.x, y, (i === 0 ? 0.42 : 0.3) * (1 - i / col.len));
    }
  }
  ctx.globalAlpha = 1;
}

function drawGround(ctx: CanvasRenderingContext2D, fx: Fx) {
  ctx.fillStyle = "rgba(255,59,59,0.05)";
  ctx.fillRect(0, GROUND + 2, W, H - GROUND);
  ctx.strokeStyle = "rgba(255,59,59,0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -7; i <= 7; i++) {
    ctx.moveTo(W / 2 + i * 22, GROUND + 2);
    ctx.lineTo(W / 2 + i * 110, H);
  }
  const offset = (fx.time * 18) % 12;
  for (let y = GROUND + 6 + offset; y < H; y += 12) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = RED;
  ctx.shadowBlur = 12;
  ctx.fillStyle = RED;
  ctx.fillRect(0, GROUND + 1, W, 2);
  ctx.restore();
}

function drawColumn(ctx: CanvasRenderingContext2D, hz: Hazard, fx: Fx, atlas: Atlas) {
  const n = Math.round(hz.h / CHAR_H);
  const cx = hz.x + COL_W / 2;
  for (let i = 0; i < n; i++) {
    const y = hz.y + i * CHAR_H + CHAR_H / 2;
    if (y < -CHAR_H || y > H + CHAR_H) continue;
    const head = i === n - 1;
    const flick = Math.floor(fx.time * (head ? 14 : 4) + i * 1.7);
    const idx = hz.seed + i * 7 + flick;
    const style = head ? STYLE.head : i >= n - 3 ? STYLE.hot : STYLE.red;
    glyph(ctx, atlas, idx, style, cx, y, head ? 1 : 0.45 + 0.55 * ((i + 1) / n));
  }
  ctx.globalAlpha = 1;
}

function drawEye(ctx: CanvasRenderingContext2D, hz: Hazard, g: Game, fx: Fx) {
  const cx = hz.x + hz.w / 2;
  const cy = hz.y + hz.h / 2;
  ctx.save();
  ctx.strokeStyle = "rgba(255,59,59,0.22)";
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.moveTo(cx, cy + EYE_R + 8);
  ctx.lineTo(cx, GROUND);
  ctx.stroke();
  ctx.setLineDash([]);
  // Spikes, like the logo.
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + fx.time * 0.9;
    ctx.moveTo(cx + Math.cos(a) * (EYE_R + 3), cy + Math.sin(a) * (EYE_R + 3));
    ctx.lineTo(cx + Math.cos(a) * (EYE_R + 8), cy + Math.sin(a) * (EYE_R + 8));
  }
  ctx.stroke();
  ctx.shadowColor = RED;
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#16080a";
  ctx.beginPath();
  ctx.arc(cx, cy, EYE_R + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f2f2f2";
  ctx.beginPath();
  ctx.ellipse(cx, cy, EYE_R - 3, (EYE_R - 3) * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  const a = Math.atan2(GROUND - PLAYER_H / 2 - cy, g.px - cx);
  const ix = cx + Math.cos(a) * 4;
  const iy = cy + Math.sin(a) * 2;
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(ix, iy, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(ix, iy, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWall(ctx: CanvasRenderingContext2D, hz: Hazard, fx: Fx, atlas: Atlas) {
  const { y, h, gapX, gapW } = hz;
  ctx.fillStyle = "rgba(70,10,13,0.94)";
  ctx.fillRect(0, y, gapX, h);
  ctx.fillRect(gapX + gapW, y, W - gapX - gapW, h);
  for (let x = 8; x < W; x += 13) {
    if (x + 7 > gapX && x - 7 < gapX + gapW) continue;
    const flicker = Math.floor(fx.time * 6 + x) % 9 === 0;
    glyph(ctx, atlas, flicker ? x : HASH, flicker ? STYLE.hot : STYLE.red, x, y + h / 2, 0.85);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = RED;
  ctx.fillRect(0, y, gapX, 2);
  ctx.fillRect(0, y + h - 2, gapX, 2);
  ctx.fillRect(gapX + gapW, y, W - gapX - gapW, 2);
  ctx.fillRect(gapX + gapW, y + h - 2, W - gapX - gapW, 2);
  ctx.save();
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(gapX - 2, y - 4, 2, h + 8);
  ctx.fillRect(gapX + gapW, y - 4, 2, h + 8);
  ctx.restore();
  if (y > 90) {
    ctx.font = `700 9px ${MONO}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = gapX > 90 ? "left" : "right";
    ctx.fillText("FIREWALL", gapX > 90 ? 6 : W - 6, y - 5);
  }
}

function drawRedact(ctx: CanvasRenderingContext2D, hz: Hazard, fx: Fx) {
  const cx = hz.x + hz.w / 2;
  if (hz.t > 0) {
    const fast = hz.t < 0.35;
    const on = Math.floor(fx.time * (fast ? 16 : 7)) % 2 === 0;
    ctx.fillStyle = on ? "rgba(255,59,59,0.17)" : "rgba(255,59,59,0.07)";
    ctx.fillRect(hz.x, 0, hz.w, GROUND + 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(hz.x, 0, hz.w, GROUND + 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(255,59,59,0.13)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let d = -H; d < hz.w + H; d += 22) {
      ctx.moveTo(hz.x + d, 0);
      ctx.lineTo(hz.x + d - H, H);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,59,59,0.7)";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(hz.x + 0.5, 0.5, hz.w - 1, GROUND + 1);
    ctx.setLineDash([]);
    ctx.textAlign = "center";
    ctx.font = `700 10px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText("REDACTED", cx, 104);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(cx - (hz.w / 2 - 8) * Math.min(1, hz.t), 112, (hz.w - 16) * Math.min(1, hz.t), 2);
  } else {
    const k = Math.min(1, -hz.t / 0.07);
    const bottom = (GROUND + 3) * k;
    ctx.fillStyle = "#000000";
    ctx.fillRect(hz.x, 0, hz.w, bottom);
    ctx.fillStyle = "#1c1c20";
    for (let y = 14; y < bottom - 10; y += 24) ctx.fillRect(hz.x + 7, y, hz.w - 14, 11);
    ctx.save();
    ctx.shadowColor = RED;
    ctx.shadowBlur = 16;
    ctx.fillStyle = RED;
    ctx.fillRect(hz.x, 0, 2, bottom);
    ctx.fillRect(hz.x + hz.w - 2, 0, 2, bottom);
    ctx.restore();
  }
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, fx: Fx) {
  const x = p.x;
  const y = p.y + Math.sin(fx.time * 6 + p.id) * 1.5;
  ctx.save();
  if (p.kind !== "coin") {
    const pulse = (fx.time * 1.6 + p.id * 0.3) % 1;
    ctx.strokeStyle = p.kind === "heart" ? "rgba(255,59,59,0.6)" : "rgba(42,171,238,0.6)";
    ctx.globalAlpha = 1 - pulse;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 12 + pulse * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (p.kind === "coin") {
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#1b1306";
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = GOLD;
    ctx.font = `14px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", x, y + 1);
    ctx.textBaseline = "alphabetic";
  } else if (p.kind === "heart") {
    ctx.shadowColor = RED;
    ctx.shadowBlur = 14;
    ctx.fillStyle = RED;
    heartPath(ctx, x, y, 20);
    ctx.fill();
  } else if (p.kind === "shield") {
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(42,171,238,0.25)";
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 2;
    shieldPath(ctx, x, y, 22);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "rgba(42,171,238,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 10);
    ctx.lineTo(x + 8, y - 10);
    ctx.lineTo(x - 8, y + 10);
    ctx.lineTo(x + 8, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, dt: number) {
  const x = g.px;
  const y = GROUND;
  if (g.dash > 0) fx.trail.push({ x, life: 1 });
  for (const t of fx.trail) {
    t.life -= dt * 5;
    if (t.life <= 0) continue;
    ctx.fillStyle = `rgba(255,59,59,${(t.life * 0.45).toFixed(3)})`;
    roundRect(ctx, t.x - PLAYER_HW, y - PLAYER_H, PLAYER_HW * 2, PLAYER_H, [9, 9, 3, 3]);
    ctx.fill();
  }
  fx.trail = fx.trail.filter((t) => t.life > 0);

  ctx.save();
  const floor = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 28);
  floor.addColorStop(0, "rgba(255,59,59,0.5)");
  floor.addColorStop(1, "rgba(255,59,59,0)");
  ctx.fillStyle = floor;
  ctx.fillRect(x - 30, y - 12, 60, 26);

  const blink = g.inv > 0 && Math.floor(fx.time * 14) % 2 === 0;
  ctx.globalAlpha = blink ? 0.3 : 1;
  const lean = Math.max(-1, Math.min(1, g.pvx / 330)) * 0.2;
  ctx.translate(x, y);
  ctx.transform(1, 0, -lean, 1, 0, 0);
  ctx.shadowColor = "rgba(255,255,255,0.55)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#f2f2f2";
  roundRect(ctx, -PLAYER_HW, -PLAYER_H, PLAYER_HW * 2, PLAYER_H, [9, 9, 3, 3]);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#0a0a0b";
  roundRect(ctx, -7, -17, 14, 6, 3);
  ctx.fill();
  const look = g.facing;
  ctx.shadowColor = RED;
  ctx.shadowBlur = 8;
  ctx.fillStyle = RED;
  ctx.fillRect(-5 + look, -15.5, 3, 2.5);
  ctx.fillRect(2 + look, -15.5, 3, 2.5);
  ctx.restore();

  if (g.shield) {
    ctx.save();
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = BLUE;
    ctx.fillStyle = "rgba(42,171,238,0.08)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -fx.time * 30;
    ctx.beginPath();
    ctx.arc(x, y - PLAYER_H / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const ready = g.dashCd <= 0;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(x - 12, y + 8, 24, 3);
  ctx.fillStyle = ready ? "#ffffff" : "rgba(255,59,59,0.75)";
  ctx.fillRect(x - 12, y + 8, 24 * (1 - g.dashCd / DASH_COOLDOWN), 3);
}

/** Bottom-left: the dash charge. Empties on a dash, refills, glows when ready. */
function drawDashMeter(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, dt: number) {
  const charge = 1 - g.dashCd / DASH_COOLDOWN;
  const ready = g.dashCd <= 0;
  fx.dashReady = Math.max(0, fx.dashReady - dt * 2.2);
  ctx.save();
  ctx.translate(0, H);
  ctx.scale(fx.ui, fx.ui);
  ctx.translate(0, -H);
  const x = 16;
  const y = H - 22;
  const w = 96;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 10px ${MONO}`;
  ctx.fillStyle = ready ? "#ffffff" : "rgba(255,255,255,0.5)";
  ctx.fillText("DASH", x, y);
  const bx = x + 38;
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fillRect(bx, y - 4, w, 8);
  if (ready) {
    ctx.shadowColor = RED;
    ctx.shadowBlur = 8 + fx.dashReady * 18;
    ctx.fillStyle = fx.dashReady > 0 ? "#ffffff" : RED;
  } else {
    ctx.fillStyle = "rgba(255,59,59,0.45)";
  }
  ctx.fillRect(bx, y - 4, w * charge, 8);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = ready ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 0.5, y - 3.5, w - 1, 7);
  ctx.font = `700 9px ${MONO}`;
  ctx.fillStyle = ready ? RED : "rgba(255,255,255,0.4)";
  ctx.fillText(ready ? "READY" : `${g.dashCd.toFixed(1)}s`, bx + w + 8, y);
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, fx: Fx, dt: number) {
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    if (p.life <= 0) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  ctx.textAlign = "center";
  for (const t of fx.texts) {
    t.life -= dt;
    t.y -= (t.big ? 34 : 46) * dt;
    if (t.life <= 0 || !t.text) continue;
    ctx.globalAlpha = Math.min(1, (t.life / t.max) * 1.6);
    ctx.font = t.big ? `${(18 * fx.ui).toFixed(1)}px ${DISPLAY}` : `700 ${(11 * fx.ui).toFixed(1)}px ${MONO}`;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillText(t.text, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  ctx.globalAlpha = 1;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

function drawHud(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, dt: number) {
  const ui = fx.ui;
  ctx.save();
  ctx.scale(ui, ui);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `600 10px ${MONO}`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText("SCORE", 16, 22);
  ctx.save();
  ctx.shadowColor = "rgba(255,59,59,0.7)";
  ctx.shadowBlur = 12;
  ctx.font = `28px ${DISPLAY}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(g.score.toLocaleString("en-US"), 16, 51);
  ctx.restore();

  fx.multPulse = Math.max(0, fx.multPulse - dt * 2.5);
  const size = 20 * (1 + fx.multPulse * 0.45);
  ctx.font = `${size.toFixed(1)}px ${DISPLAY}`;
  ctx.fillStyle = g.mult > 1 ? RED : "rgba(255,255,255,0.5)";
  ctx.fillText(`x${g.mult}`, 16, 80);
  let cur = 0;
  let next = 0;
  for (const [min] of MULTS) {
    if (g.combo >= min) cur = min;
    else {
      next = min;
      break;
    }
  }
  const progress = next ? (g.combo - cur) / (next - cur) : 1;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(62, 68, 90, 4);
  ctx.fillStyle = RED;
  ctx.fillRect(62, 68, 90 * progress, 4);
  ctx.font = `600 9px ${MONO}`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText(next ? `COMBO ${g.combo}` : `COMBO ${g.combo} · MAX`, 62, 84);
  ctx.restore();

  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(ui, ui);
  ctx.translate(-W, 0);
  for (let i = 0; i < MAX_LIVES; i++) {
    const hx = W - 22 - i * 22;
    heartPath(ctx, hx, 24, 16);
    if (i < g.lives) {
      ctx.save();
      ctx.shadowColor = RED;
      ctx.shadowBlur = 8;
      ctx.fillStyle = RED;
      ctx.fill();
      ctx.restore();
    } else if (i < 3 || i < g.lives + 1) {
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  if (g.shield) {
    ctx.save();
    ctx.shadowColor = BLUE;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = BLUE;
    ctx.fillStyle = "rgba(42,171,238,0.3)";
    ctx.lineWidth = 1.5;
    shieldPath(ctx, W - 22, 48, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(W / 2, 0);
  ctx.scale(ui, ui);
  ctx.translate(-W / 2, 0);
  ctx.textAlign = "center";
  ctx.font = `600 10px ${MONO}`;
  ctx.fillStyle = "rgba(255,59,59,0.9)";
  const phase = PHASES[g.phase];
  ctx.fillText(`PHASE ${String(g.phase + 1).padStart(2, "0")} · ${(phase?.name ?? "").toUpperCase()}`, W / 2, 22);
  ctx.font = `600 11px ${MONO}`;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(formatTime(seconds(g)), W / 2, 38);
  if (g.slow > 0) {
    ctx.fillStyle = "rgba(42,171,238,0.25)";
    ctx.fillRect(W / 2 - 60, 46, 120, 3);
    ctx.fillStyle = BLUE;
    ctx.fillRect(W / 2 - 60, 46, 120 * (g.slow / SLOW_TIME), 3);
    ctx.font = `600 9px ${MONO}`;
    ctx.fillText("SLOW-MO", W / 2, 60);
  }
  ctx.restore();
}

function drawBanner(ctx: CanvasRenderingContext2D, fx: Fx, dt: number) {
  const b = fx.banner;
  if (!b) return;
  b.t += dt;
  // The game holds still for BANNER_HOLD (see glyph-rain.tsx), then the banner clears fast.
  const total = BANNER_HOLD + BANNER_OUT;
  if (b.t > total) {
    fx.banner = null;
    return;
  }
  const phase = PHASES[b.phase];
  if (!phase) return;
  const a = b.t < 0.15 ? b.t / 0.15 : b.t > BANNER_HOLD ? (total - b.t) / BANNER_OUT : 1;
  const top = H * 0.34;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(8,8,9,0.84)";
  ctx.fillRect(0, top, W, 124);
  ctx.fillStyle = RED;
  ctx.fillRect(0, top, W, 2);
  ctx.fillRect(0, top + 122, W, 2);
  ctx.translate(W / 2, top + 62);
  ctx.scale(fx.ui, fx.ui);
  ctx.translate(-W / 2, -(top + 62));
  ctx.textAlign = "center";
  ctx.font = `600 11px ${MONO}`;
  ctx.fillStyle = RED;
  ctx.fillText(`PHASE ${String(b.phase + 1).padStart(2, "0")}`, W / 2, top + 28);
  const name = phase.name.toUpperCase();
  ctx.font = `42px ${DISPLAY}`;
  if (!fx.reduced && Math.random() < 0.55) {
    const j = (Math.random() - 0.5) * 6;
    ctx.fillStyle = "rgba(255,59,59,0.85)";
    ctx.fillText(name, W / 2 - 3 + j, top + 76);
    ctx.fillStyle = "rgba(42,171,238,0.7)";
    ctx.fillText(name, W / 2 + 3 - j, top + 76);
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillText(name, W / 2, top + 76);
  ctx.font = `500 13px ${MONO}`;
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillText(phase.line, W / 2, top + 104);
  // Shrinks to nothing as the hold runs out: the game resumes when it's gone.
  const left = Math.max(0, 1 - b.t / BANNER_HOLD);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(W / 2 - 70, top + 113, 140, 2);
  ctx.fillStyle = RED;
  ctx.fillRect(W / 2 - 70 * left, top + 113, 140 * left, 2);
  ctx.restore();
}

/**
 * Draw one frame. `k` maps game units to canvas pixels, `dt` is real seconds
 * since the last frame (0 to freeze effects), `dim` darkens it under menus.
 */
export function draw(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, atlas: Atlas, k: number, dt: number, dim: number) {
  fx.time += dt;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.globalAlpha = 1;
  let sx = 0;
  let sy = 0;
  if (fx.shake > 0) {
    sx = (Math.random() - 0.5) * fx.shake;
    sy = (Math.random() - 0.5) * fx.shake;
    fx.shake = Math.max(0, fx.shake - dt * 45);
  }
  ctx.save();
  ctx.translate(sx, sy);
  drawBackground(ctx, g, fx, atlas, dt);
  drawGround(ctx, fx);
  for (const hz of g.hazards) if (hz.kind === "redact") drawRedact(ctx, hz, fx);
  for (const hz of g.hazards) if (hz.kind === "wall") drawWall(ctx, hz, fx, atlas);
  for (const hz of g.hazards) if (hz.kind === "col") drawColumn(ctx, hz, fx, atlas);
  for (const hz of g.hazards) if (hz.kind === "eye") drawEye(ctx, hz, g, fx);
  for (const p of g.pickups) drawPickup(ctx, p, fx);
  if (!g.over) drawPlayer(ctx, g, fx, dt);
  drawParticles(ctx, fx, dt);
  ctx.restore();

  if (g.slow > 0 || g.warp > 0) {
    ctx.fillStyle = "rgba(42,171,238,0.07)";
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = sceneGradients(ctx).vignette;
  ctx.fillRect(0, 0, W, H);
  if (fx.flash > 0) {
    ctx.globalAlpha = Math.min(1, fx.flash);
    ctx.fillStyle = fx.flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    fx.flash = Math.max(0, fx.flash - dt * 1.8);
  }
  if (dim < 1) {
    drawHud(ctx, g, fx, dt);
    if (!g.over) drawDashMeter(ctx, g, fx, dt);
    drawBanner(ctx, fx, dt);
  }
  if (dim > 0) {
    ctx.fillStyle = `rgba(5,5,6,${dim})`;
    ctx.fillRect(0, 0, W, H);
  }
}
