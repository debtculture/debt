/* Glyph Rain: the game itself, with no drawing and no browser code.

   The browser runs this to play. The server runs the same inputs through it
   again to check a submitted score, so a score can't be typed in by hand.
   For both to land on the same numbers in every JavaScript engine, this file
   only uses + - * /, comparisons, Math.floor/min/max/abs and Math.imul.
   No sin, cos, pow, sqrt or Math.random: the random numbers come from a seed.
   Keep it that way, and keep it free of imports. */

export const W = 600;
export const H = 640;
export const STEP = 1 / 60;
export const STEPS_PER_SECOND = 60;
/** The player's feet. */
export const GROUND = H - 44;
/** 40 minutes. Nobody lasts that long; it caps what the server will replay. */
export const MAX_STEPS = 60 * 60 * 40;

export const IN_LEFT = 1;
export const IN_RIGHT = 2;
export const IN_DASH = 4;

export const PLAYER_HW = 9;
export const PLAYER_H = 22;
export const COL_W = 18;
export const CHAR_H = 22;
export const EYE_R = 13;
export const WALL_H = 18;
export const PICKUP_R = 11;
export const MAX_LIVES = 5;
export const DASH_TIME = 0.13;
export const DASH_COOLDOWN = 2.5;
export const SLOW_TIME = 5;

const SPEED = 330;
const ACCEL = 4200;
const BRAKE = 7000;
const DASH_SPEED = 1000;
const IFRAMES = 1.6;
const SHIELD_IFRAMES = 0.9;
const NEAR = 14;

export const PHASES = [
  { at: 0, name: "Initialization", line: "Don't get written on." },
  { at: 25, name: "System breach", line: "The code is watching." },
  { at: 55, name: "Firewall", line: "Don't ever believe them." },
  { at: 90, name: "Redacted", line: "They blacked it out." },
  { at: 130, name: "Deep state", line: "They can't stop the signal." },
  { at: 180, name: "Total awareness", line: "The matrix has you." },
  { at: 240, name: "System collapse", line: "$DEBT is the only way out." },
] as const;

/** Combo needed for each multiplier. */
export const MULTS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [10, 2],
  [25, 3],
  [45, 4],
  [70, 5],
  [100, 6],
  [140, 7],
  [190, 8],
];

export type HazardKind = "col" | "eye" | "wall" | "redact";

export type Hazard = {
  id: number;
  kind: HazardKind;
  /** Top-left corner of the hitbox. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  /** Firewall gap. */
  gapX: number;
  gapW: number;
  /** Redaction: seconds until it strikes, negative while it is live. */
  t: number;
  live: number;
  passed: boolean;
  near: boolean;
  /** Only used for looks (which letters a column shows). */
  seed: number;
};

export type PickupKind = "coin" | "heart" | "shield" | "slow";

export type Pickup = { id: number; kind: PickupKind; x: number; y: number; vy: number };

export type GameEventType =
  | "hit"
  | "shieldBreak"
  | "near"
  | "coin"
  | "heart"
  | "shield"
  | "slow"
  | "phase"
  | "mult"
  | "dash"
  | "death"
  | "wall"
  | "redact";

export type GameEvent = { type: GameEventType; x: number; y: number; n: number };

type Timers = {
  col: number;
  eye: number;
  wall: number;
  redact: number;
  coin: number;
  heart: number;
  shield: number;
  slow: number;
};

export type Game = {
  rng: number;
  step: number;
  px: number;
  pvx: number;
  facing: number;
  dash: number;
  dashDir: number;
  dashCd: number;
  prevInput: number;
  lives: number;
  shield: boolean;
  inv: number;
  slow: number;
  warp: number;
  score: number;
  combo: number;
  maxCombo: number;
  mult: number;
  phase: number;
  timers: Timers;
  hazards: Hazard[];
  pickups: Pickup[];
  nextId: number;
  over: boolean;
  dodged: number;
  nearMisses: number;
  coins: number;
  /** Things that happened this step, for sound and effects. The caller empties it. */
  events: GameEvent[];
};

export function newGame(seed: number): Game {
  return {
    rng: seed | 0,
    step: 0,
    px: W / 2,
    pvx: 0,
    facing: 1,
    dash: 0,
    dashDir: 1,
    dashCd: 0,
    prevInput: 0,
    lives: 3,
    shield: false,
    inv: 0,
    slow: 0,
    warp: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    mult: 1,
    phase: 0,
    timers: { col: 1, eye: 4, wall: 3, redact: 3, coin: 2.5, heart: 40, shield: 28, slow: 70 },
    hazards: [],
    pickups: [],
    nextId: 1,
    over: false,
    dodged: 0,
    nearMisses: 0,
    coins: 0,
    events: [],
  };
}

export function seconds(g: Game): number {
  return g.step / STEPS_PER_SECOND;
}

/** Mulberry32: small, fast, and the same everywhere. */
function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) | 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function fallSpeed(t: number): number {
  let s = 150 + (330 * t) / (t + 120);
  if (t > 240) s += (t - 240) * 0.5;
  return s;
}

function spawnGap(t: number): number {
  let s = 0.9 - (0.62 * t) / (t + 80);
  if (t > 240) s -= (t - 240) * 0.0008;
  return Math.max(0.18, s);
}

/** How fast the world moves this step: slow-mo pickups and phase changes. */
export function worldScale(g: Game): number {
  return (g.slow > 0 ? 0.55 : 1) * (g.warp > 0 ? 0.35 : 1);
}

export function multFor(combo: number): number {
  let m = 1;
  for (const [min, mult] of MULTS) if (combo >= min) m = mult;
  return m;
}

/** Advance the game by one step (1/60 s) with the given input bits. */
export function stepGame(g: Game, input: number): void {
  if (g.over) return;
  g.step += 1;
  const t = g.step / STEPS_PER_SECOND;

  const nextPhase = PHASES[g.phase + 1];
  if (nextPhase && t >= nextPhase.at) {
    g.phase += 1;
    g.warp = 0.7;
    g.events.push({ type: "phase", x: W / 2, y: H / 2, n: g.phase });
  }

  const world = STEP * worldScale(g);
  if (g.slow > 0) g.slow = Math.max(0, g.slow - STEP);
  if (g.warp > 0) g.warp = Math.max(0, g.warp - STEP);
  if (g.inv > 0) g.inv = Math.max(0, g.inv - STEP);
  if (g.dashCd > 0) g.dashCd = Math.max(0, g.dashCd - STEP);

  movePlayer(g, input);
  spawn(g, t, world);
  moveHazards(g, world);
  movePickups(g, world);
  collide(g);

  // Staying alive is worth 10 a second, times the multiplier.
  if (!g.over && g.step % 6 === 0) g.score += g.mult;
  g.prevInput = input;
}

function movePlayer(g: Game, input: number) {
  const dir = (input & IN_RIGHT ? 1 : 0) - (input & IN_LEFT ? 1 : 0);
  if (dir !== 0) g.facing = dir;
  const pressed = (input & IN_DASH) !== 0 && (g.prevInput & IN_DASH) === 0;
  if (pressed && g.dashCd <= 0 && g.dash <= 0) {
    g.dash = DASH_TIME;
    g.dashDir = dir !== 0 ? dir : g.facing;
    g.dashCd = DASH_COOLDOWN;
    g.events.push({ type: "dash", x: g.px, y: GROUND - PLAYER_H / 2, n: g.dashDir });
  }
  if (g.dash > 0) {
    g.dash = Math.max(0, g.dash - STEP);
    g.pvx = g.dashDir * SPEED;
    g.px += g.dashDir * DASH_SPEED * STEP;
  } else {
    const target = dir * SPEED;
    const rate = (dir === 0 || g.pvx * dir < 0 ? BRAKE : ACCEL) * STEP;
    if (g.pvx < target) g.pvx = Math.min(target, g.pvx + rate);
    else if (g.pvx > target) g.pvx = Math.max(target, g.pvx - rate);
    g.px += g.pvx * STEP;
  }
  const lo = PLAYER_HW + 4;
  const hi = W - PLAYER_HW - 4;
  if (g.px < lo) {
    g.px = lo;
    g.pvx = 0;
  }
  if (g.px > hi) {
    g.px = hi;
    g.pvx = 0;
  }
}

function makeHazard(g: Game, kind: HazardKind, x: number, y: number, vx: number, vy: number, w: number, h: number): Hazard {
  const hz: Hazard = {
    id: g.nextId,
    kind,
    x,
    y,
    vx,
    vy,
    w,
    h,
    gapX: 0,
    gapW: 0,
    t: 0,
    live: 0,
    passed: false,
    near: false,
    seed: Math.floor(rand(g) * 1_000_000),
  };
  g.nextId += 1;
  return hz;
}

function addPickup(g: Game, kind: PickupKind, vy: number) {
  const x = 24 + rand(g) * (W - 48);
  g.pickups.push({ id: g.nextId, kind, x, y: -16, vy });
  g.nextId += 1;
}

function spawn(g: Game, t: number, dt: number) {
  const speed = fallSpeed(t);
  const tm = g.timers;

  tm.col -= dt;
  if (tm.col <= 0) {
    tm.col = spawnGap(t) * (0.75 + rand(g) * 0.5);
    const n = 1 + Math.floor(rand(g) * Math.min(3.5, 1 + t / 70));
    const lane = (W - 8) / n;
    const maxLen = Math.min(8, 3 + Math.floor(t / 40));
    const aim = Math.min(0.5, 0.15 + t / 400);
    for (let i = 0; i < n; i++) {
      const len = 2 + Math.floor(rand(g) * (maxLen - 1));
      let x = 4 + i * lane + rand(g) * (lane - COL_W);
      // Now and then one comes straight for you, so standing still isn't a plan.
      if (i === 0 && rand(g) < aim) x = g.px - COL_W / 2 + (rand(g) - 0.5) * 40;
      x = clamp(x, 4, W - 4 - COL_W);
      let vx = 0;
      if (t > 25 && rand(g) < Math.min(0.45, (t - 25) / 200)) {
        vx = (rand(g) < 0.5 ? -1 : 1) * (40 + rand(g) * 70);
      }
      const vy = speed * (0.8 + rand(g) * 0.4);
      g.hazards.push(makeHazard(g, "col", x, -len * CHAR_H, vx, vy, COL_W, len * CHAR_H));
    }
  }

  if (g.phase >= 1) {
    tm.eye -= dt;
    if (tm.eye <= 0) {
      tm.eye = Math.max(3.5, 9 - (t - 25) * 0.03) * (0.8 + rand(g) * 0.4);
      const x = 30 + rand(g) * (W - 60);
      g.hazards.push(makeHazard(g, "eye", x - EYE_R, -EYE_R * 2, 0, speed * 0.5, EYE_R * 2, EYE_R * 2));
    }
  }

  if (g.phase >= 2) {
    tm.wall -= dt;
    if (tm.wall <= 0) {
      tm.wall = Math.max(4.5, 11 - (t - 55) * 0.035) * (0.85 + rand(g) * 0.3);
      const gapW = Math.max(76, 130 - (t - 55) * 0.25);
      const gapX = 16 + rand(g) * (W - 32 - gapW);
      const wall = makeHazard(g, "wall", 0, -WALL_H, 0, speed * 0.62, W, WALL_H);
      wall.gapX = gapX;
      wall.gapW = gapW;
      g.hazards.push(wall);
      // A beat of space around a wall, so it reads.
      tm.col = Math.max(tm.col, 0.55);
    }
  }

  if (g.phase >= 3) {
    tm.redact -= dt;
    if (tm.redact <= 0) {
      tm.redact = Math.max(3, 8 - (t - 90) * 0.03) * (0.8 + rand(g) * 0.4);
      const w = Math.min(130, 70 + (t - 90) * 0.2);
      const x = clamp(g.px - w / 2 + (rand(g) - 0.5) * 140, 4, W - 4 - w);
      const bar = makeHazard(g, "redact", x, 0, 0, 0, w, H);
      bar.t = Math.max(0.75, 1.05 - (t - 90) * 0.0015);
      bar.live = 0.4;
      g.hazards.push(bar);
    }
  }

  tm.coin -= dt;
  if (tm.coin <= 0) {
    tm.coin = 2.2 + rand(g) * 1.6;
    addPickup(g, "coin", 110 + speed * 0.3);
  }
  tm.shield -= dt;
  if (tm.shield <= 0) {
    tm.shield = 38;
    if (!g.shield) addPickup(g, "shield", 100);
  }
  tm.heart -= dt;
  if (tm.heart <= 0) {
    tm.heart = 45;
    if (g.lives < MAX_LIVES) addPickup(g, "heart", 105);
  }
  tm.slow -= dt;
  if (tm.slow <= 0) {
    tm.slow = 52;
    addPickup(g, "slow", 100);
  }
}

function bumpCombo(g: Game, n: number) {
  g.combo += n;
  if (g.combo > g.maxCombo) g.maxCombo = g.combo;
  const m = multFor(g.combo);
  if (m > g.mult) g.events.push({ type: "mult", x: g.px, y: GROUND - 44, n: m });
  g.mult = m;
}

function passed(g: Game, points: number, combo: number) {
  g.score += points * g.mult;
  g.dodged += 1;
  bumpCombo(g, combo);
}

function moveHazards(g: Game, dt: number) {
  const list = g.hazards;
  for (let i = list.length - 1; i >= 0; i--) {
    const hz = list[i]!;
    if (hz.kind === "redact") {
      hz.t -= dt;
      if (hz.t <= -hz.live) {
        list.splice(i, 1);
        if (!g.over) {
          passed(g, 15, 2);
          g.events.push({ type: "redact", x: hz.x + hz.w / 2, y: GROUND - 60, n: 15 * g.mult });
        }
      }
      continue;
    }
    if (hz.kind === "eye" && hz.y + hz.h < GROUND - 130) {
      const want = clamp((g.px - (hz.x + hz.w / 2)) * 1.6, -140, 140);
      hz.vx += (want - hz.vx) * Math.min(1, 2.4 * dt);
    }
    hz.x += hz.vx * dt;
    hz.y += hz.vy * dt;
    if (hz.kind !== "wall") {
      if (hz.x < 4) {
        hz.x = 4;
        hz.vx = Math.abs(hz.vx);
      } else if (hz.x > W - 4 - hz.w) {
        hz.x = W - 4 - hz.w;
        hz.vx = -Math.abs(hz.vx);
      }
    }
    if (!hz.passed && hz.y > GROUND) {
      hz.passed = true;
      if (hz.kind === "col") passed(g, 2, 1);
      else if (hz.kind === "eye") passed(g, 10, 2);
      else {
        passed(g, 25, 3);
        g.events.push({ type: "wall", x: hz.gapX + hz.gapW / 2, y: GROUND - 30, n: 25 * g.mult });
      }
    }
    if (hz.y > H + 4) list.splice(i, 1);
  }
}

function movePickups(g: Game, dt: number) {
  const list = g.pickups;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]!;
    p.y += p.vy * dt;
    if (p.y > H + 20) list.splice(i, 1);
  }
}

function collide(g: Game) {
  const pl = g.px - PLAYER_HW;
  const pr = g.px + PLAYER_HW;
  const pt = GROUND - PLAYER_H;
  const pb = GROUND;

  const picks = g.pickups;
  for (let i = picks.length - 1; i >= 0; i--) {
    const p = picks[i]!;
    const dx = p.x - clamp(p.x, pl - 4, pr + 4);
    const dy = p.y - clamp(p.y, pt - 4, pb);
    if (dx * dx + dy * dy <= PICKUP_R * PICKUP_R) {
      picks.splice(i, 1);
      collect(g, p);
    }
  }

  const safe = g.inv > 0 || g.dash > 0;
  const list = g.hazards;
  for (let i = list.length - 1; i >= 0; i--) {
    const hz = list[i]!;
    let hit = false;
    if (hz.kind === "col") {
      const l = hz.x + 2;
      const r = hz.x + hz.w - 2;
      const top = hz.y + 3;
      const bot = hz.y + hz.h - 2;
      if (bot > pt && top < pb) {
        if (r > pl && l < pr) hit = true;
        else if (!hz.near && !safe) {
          const gap = l >= pr ? l - pr : pl - r;
          if (gap < NEAR) {
            hz.near = true;
            g.nearMisses += 1;
            const pts = 20 * g.mult;
            g.score += pts;
            bumpCombo(g, 2);
            g.events.push({ type: "near", x: l >= pr ? l : r, y: GROUND - 14, n: pts });
          }
        }
      }
    } else if (hz.kind === "eye") {
      const cx = hz.x + hz.w / 2;
      const cy = hz.y + hz.h / 2;
      const dx = cx - clamp(cx, pl, pr);
      const dy = cy - clamp(cy, pt, pb);
      if (dx * dx + dy * dy < (EYE_R - 2) * (EYE_R - 2)) hit = true;
    } else if (hz.kind === "wall") {
      if (hz.y + hz.h > pt + 2 && hz.y < pb) {
        const inGap = pl >= hz.gapX && pr <= hz.gapX + hz.gapW;
        if (!inGap) hit = true;
      }
    } else if (hz.t <= 0 && pr > hz.x + 3 && pl < hz.x + hz.w - 3) {
      hit = true;
    }
    if (hit && !safe) {
      hurt(g, hz, i);
      return;
    }
  }
}

function collect(g: Game, p: Pickup) {
  let n = 0;
  if (p.kind === "coin") {
    n = 50 * g.mult;
    g.coins += 1;
    g.score += n;
    bumpCombo(g, 1);
  } else if (p.kind === "heart") {
    g.lives = Math.min(MAX_LIVES, g.lives + 1);
  } else if (p.kind === "shield") {
    g.shield = true;
  } else {
    g.slow = SLOW_TIME;
  }
  g.events.push({ type: p.kind, x: p.x, y: p.y, n });
}

function hurt(g: Game, hz: Hazard, index: number) {
  const x = g.px;
  const y = GROUND - PLAYER_H / 2;
  if (hz.kind === "col" || hz.kind === "eye") g.hazards.splice(index, 1);
  if (g.shield) {
    g.shield = false;
    g.inv = SHIELD_IFRAMES;
    g.events.push({ type: "shieldBreak", x, y, n: 0 });
    return;
  }
  g.lives -= 1;
  g.combo = 0;
  g.mult = 1;
  g.inv = IFRAMES;
  g.events.push({ type: "hit", x, y, n: g.lives });
  if (g.lives <= 0) {
    g.over = true;
    g.events.push({ type: "death", x, y, n: g.score });
  }
}

/* ------------------------------------------------------------------ replay */

export type ReplayResult = {
  ok: boolean;
  reason?: "inputs-after-death" | "never-died" | "too-long" | "bad-input";
  steps: number;
  game: Game;
};

/**
 * Inputs are run-length pairs: [steps, bits, steps, bits, ...]. A run is
 * valid when the player dies on exactly the last step.
 */
export function replay(seed: number, runs: readonly number[]): ReplayResult {
  const g = newGame(seed);
  let steps = 0;
  for (let i = 0; i + 1 < runs.length; i += 2) {
    const count = runs[i]!;
    const bits = runs[i + 1]!;
    if (!Number.isInteger(count) || count < 1 || !Number.isInteger(bits) || bits < 0 || bits > 7) {
      return { ok: false, reason: "bad-input", steps, game: g };
    }
    for (let k = 0; k < count; k++) {
      if (g.over) return { ok: false, reason: "inputs-after-death", steps, game: g };
      stepGame(g, bits);
      g.events.length = 0;
      steps += 1;
      if (steps > MAX_STEPS) return { ok: false, reason: "too-long", steps, game: g };
    }
  }
  if (!g.over) return { ok: false, reason: "never-died", steps, game: g };
  return { ok: true, steps, game: g };
}

/** Records inputs as run-length pairs while a game is played. */
export class InputLog {
  private runs: number[] = [];
  private bits = -1;
  private count = 0;

  push(bits: number) {
    if (bits === this.bits) {
      this.count += 1;
      return;
    }
    if (this.count > 0) this.runs.push(this.count, this.bits);
    this.bits = bits;
    this.count = 1;
  }

  finish(): number[] {
    const out = this.runs.slice();
    if (this.count > 0) out.push(this.count, this.bits);
    return out;
  }
}

/* --------------------------------------------------------------- autopilot */

function riskAt(g: Game, cx: number): number {
  const k = worldScale(g);
  const pt = GROUND - PLAYER_H;
  const travel = Math.abs(cx - g.px) / SPEED;
  let risk = 0;
  for (const hz of g.hazards) {
    if (hz.kind === "redact") {
      if (cx + PLAYER_HW + 8 > hz.x && cx - PLAYER_HW - 8 < hz.x + hz.w) {
        risk += 4 / (0.15 + Math.max(0, hz.t));
      }
      continue;
    }
    if (hz.passed) continue;
    const vy = hz.vy * k;
    const until = (pt - (hz.y + hz.h)) / vy;
    const leave = (GROUND - hz.y) / vy;
    if (leave < 0 || until > 1.4) continue;
    const tt = Math.max(0, until);
    if (hz.kind === "wall") {
      const inGap = cx - PLAYER_HW - 5 >= hz.gapX && cx + PLAYER_HW + 5 <= hz.gapX + hz.gapW;
      if (!inGap) risk += 6 / (0.1 + tt);
      continue;
    }
    const hx = hz.x + hz.vx * k * tt;
    if (cx + PLAYER_HW + 8 > hx && cx - PLAYER_HW - 8 < hx + hz.w) {
      risk += (tt < travel ? 3 : 1.5) / (0.12 + tt);
    }
  }
  for (const p of g.pickups) {
    const until = (pt - p.y) / (p.vy * k);
    if (until > -0.1 && until < 1.2 && Math.abs(p.x - cx) < 16) risk -= 0.6 / (0.3 + Math.max(0, until));
  }
  return risk;
}

/** A simple player for the attract screen. Not part of any score. */
export function autopilot(g: Game): number {
  let best = g.px;
  let bestRisk = riskAt(g, g.px);
  const here = bestRisk;
  for (let k = 0; k <= 24; k++) {
    const cx = PLAYER_HW + 4 + ((W - 2 * PLAYER_HW - 8) * k) / 24;
    const risk = riskAt(g, cx) + Math.abs(cx - g.px) * 0.004;
    if (risk < bestRisk - 0.05) {
      bestRisk = risk;
      best = cx;
    }
  }
  let input = 0;
  const dx = best - g.px;
  if (dx > 6) input |= IN_RIGHT;
  else if (dx < -6) input |= IN_LEFT;
  if (here > 5 && Math.abs(dx) > 50 && g.dashCd <= 0 && (g.prevInput & IN_DASH) === 0) input |= IN_DASH;
  return input;
}
