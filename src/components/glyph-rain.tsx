import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { GlyphBoard } from "@/components/glyph-board";
import { Sfx } from "@/game/glyph-audio";
import { type Atlas, applyEvents, BANNER_HOLD, buildAtlas, draw, type Fx, makeFx } from "@/game/glyph-render";
import {
  autopilot,
  DASH_COOLDOWN,
  type Game,
  H,
  IN_DASH,
  IN_LEFT,
  IN_RIGHT,
  InputLog,
  newGame,
  PHASES,
  STEP,
  seconds,
  stepGame,
  W,
} from "@/game/glyph-sim";
import type { SubmitError, SubmitResponse } from "@/lib/glyph-api";
import { useHq } from "@/lib/hq-store";
import { SITE_URL } from "@/lib/share";

type Mode = "ready" | "play" | "paused" | "over";
type Ticket = { ticket: string; seed: number };

type RunResult = {
  id: number;
  score: number;
  seconds: number;
  phase: number;
  dodged: number;
  near: number;
  coins: number;
  maxCombo: number;
  newBest: boolean;
  prevBest: number;
  ticket: string | null;
  inputs: number[];
};

type Engine = {
  game: Game;
  attract: boolean;
  mode: Mode;
  fx: Fx;
  acc: number;
  last: number;
  keys: { left: boolean; right: boolean; dash: boolean };
  pointers: Map<number, number>;
  dashPulse: boolean;
  /** Seconds left of the stand-still while a new phase is announced. */
  hold: number;
  log: InputLog;
  ticket: string | null;
  attractWait: number;
  runId: number;
};

const HANDLE_KEY = "debt-glyph-handle";
const SOUND_KEY = "debt-glyph-sound";

function randomSeed() {
  return (Math.random() * 4294967296) | 0;
}

function isField(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

function isControl(target: EventTarget | null) {
  return target instanceof HTMLElement && ["BUTTON", "A"].includes(target.tagName);
}

function formatTime(s: number) {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export function GlyphRain() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const dashBtnRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const sfxRef = useRef<Sfx | null>(null);
  const ticketRef = useRef<Ticket | null>(null);
  const [mode, setMode] = useState<Mode>("ready");
  const [result, setResult] = useState<RunResult | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [muted, setMuted] = useState(false);
  const [touch, setTouch] = useState(false);
  const [boardKey, setBoardKey] = useState(0);
  const [mine, setMine] = useState("");
  const best = useHq((s) => s.dodgerBest);
  const noteDodger = useHq((s) => s.noteDodger);

  const fetchTicket = useCallback(async () => {
    try {
      const res = await fetch("/api/glyph/ticket", { cache: "no-store" });
      const data = (await res.json()) as { ok: boolean; ticket?: string; seed?: number };
      if (data.ok && data.ticket && typeof data.seed === "number") {
        ticketRef.current = { ticket: data.ticket, seed: data.seed };
        setOnline(true);
      } else {
        ticketRef.current = null;
        setOnline(false);
      }
    } catch {
      ticketRef.current = null;
      setOnline((v) => v ?? false);
    }
  }, []);

  const start = useCallback(() => {
    const e = engineRef.current;
    if (!e) return;
    const t = ticketRef.current;
    ticketRef.current = null;
    e.game = newGame(t ? t.seed : randomSeed());
    e.attract = false;
    e.mode = "play";
    const ui = e.fx.ui;
    e.fx = makeFx(e.fx.reduced);
    e.fx.ui = ui;
    e.acc = 0;
    e.last = performance.now();
    e.log = new InputLog();
    e.ticket = t ? t.ticket : null;
    e.runId += 1;
    e.dashPulse = false;
    e.hold = 0;
    e.pointers.clear();
    setMode("play");
    const sfx = sfxRef.current;
    sfx?.unlock();
    sfx?.play("start");
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const block = blockRef.current;
    const box = block?.getBoundingClientRect();
    if (block && box && (box.top < 60 || box.bottom > window.innerHeight)) {
      block.scrollIntoView({ block: box.height < window.innerHeight - 80 ? "center" : "start", behavior: "smooth" });
    }
    void fetchTicket();
  }, [fetchTicket]);

  const pause = useCallback(() => {
    const e = engineRef.current;
    if (!e || e.mode !== "play") return;
    e.mode = "paused";
    e.keys = { left: false, right: false, dash: false };
    e.pointers.clear();
    setMode("paused");
  }, []);

  const resume = useCallback(() => {
    const e = engineRef.current;
    if (!e || e.mode !== "paused") return;
    e.mode = "play";
    e.last = performance.now();
    e.acc = 0;
    sfxRef.current?.unlock();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setMode("play");
  }, []);

  const toggleMute = useCallback(() => {
    const sfx = sfxRef.current;
    if (!sfx) return;
    sfx.muted = !sfx.muted;
    if (!sfx.muted) sfx.unlock();
    try {
      localStorage.setItem(SOUND_KEY, sfx.muted ? "off" : "on");
    } catch {
      // Private mode; the setting just won't stick.
    }
    setMuted(sfx.muted);
  }, []);

  const finish = useCallback(
    (g: Game, e: Engine) => {
      const prevBest = useHq.getState().dodgerBest;
      setResult({
        id: e.runId,
        score: g.score,
        seconds: seconds(g),
        phase: g.phase,
        dodged: g.dodged,
        near: g.nearMisses,
        coins: g.coins,
        maxCombo: g.maxCombo,
        newBest: g.score > prevBest,
        prevBest,
        ticket: e.ticket,
        inputs: e.log.finish(),
      });
      noteDodger(g.score);
      setMode("over");
    },
    [noteDodger],
  );

  // The effect below is set up once; this ref hands it the latest callbacks.
  const actions = useRef({ start, pause, resume, toggleMute, finish });
  actions.current = { start, pause, resume, toggleMute, finish };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !wrap || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    try {
      setMine(localStorage.getItem(HANDLE_KEY) ?? "");
    } catch {
      setMine("");
    }
    const sfx = new Sfx();
    try {
      sfx.muted = localStorage.getItem(SOUND_KEY) === "off";
    } catch {
      sfx.muted = false;
    }
    sfxRef.current = sfx;
    setMuted(sfx.muted);

    const e: Engine = {
      game: newGame(randomSeed()),
      attract: true,
      mode: "ready",
      fx: makeFx(reduced),
      acc: 0,
      last: performance.now(),
      keys: { left: false, right: false, dash: false },
      pointers: new Map(),
      dashPulse: false,
      hold: 0,
      log: new InputLog(),
      ticket: null,
      attractWait: 0,
      runId: 0,
    };
    engineRef.current = e;
    void fetchTicket();

    let atlas: Atlas | null = null;
    let k = 1;
    let uiScale = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = wrap.clientWidth || W;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(((cssW * H) / W) * dpr);
      const nk = (cssW / W) * dpr;
      uiScale = Math.min(1.7, Math.max(1, 0.9 / (cssW / W)));
      e.fx.ui = uiScale;
      if (!atlas || Math.abs(nk - k) > 0.01) {
        k = nk;
        atlas = buildAtlas(k);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    void document.fonts?.ready.then(() => {
      atlas = buildAtlas(k);
    });

    const sound = (name: Parameters<Sfx["play"]>[0], n: number) => {
      sfx.play(name, n);
      if (name === "hit" || name === "death") navigator.vibrate?.(name === "death" ? 120 : 50);
    };

    const inputBits = () => {
      let bits = 0;
      if (e.keys.left) bits |= IN_LEFT;
      if (e.keys.right) bits |= IN_RIGHT;
      if (!e.keys.left && !e.keys.right && e.pointers.size) {
        const target = e.pointers.values().next().value as number;
        const dx = target - e.game.px;
        if (dx < -7) bits |= IN_LEFT;
        else if (dx > 7) bits |= IN_RIGHT;
      }
      if (e.keys.dash || e.dashPulse) bits |= IN_DASH;
      return bits;
    };

    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, Math.max(0, (now - e.last) / 1000));
      e.last = now;
      const running = e.attract || e.mode === "play";
      if (running && e.hold > 0 && !e.attract) {
        // A new phase: everything stands still until its banner clears.
        e.hold = Math.max(0, e.hold - dt);
        e.acc = 0;
        if (e.hold === 0) e.dashPulse = false;
      } else if (running) {
        e.acc += dt;
        while (e.acc >= STEP) {
          e.acc -= STEP;
          if (e.game.over) break;
          if (e.attract) {
            stepGame(e.game, autopilot(e.game));
            applyEvents(e.fx, e.game, null);
          } else {
            const bits = inputBits();
            e.log.push(bits);
            stepGame(e.game, bits);
            e.dashPulse = false;
            const phased = e.game.events.some((ev) => ev.type === "phase");
            applyEvents(e.fx, e.game, sound);
            if (phased && !e.game.over) {
              e.hold = BANNER_HOLD;
              e.acc = 0;
              break;
            }
          }
        }
        if (!e.attract && e.game.over && e.mode === "play") {
          e.mode = "over";
          e.acc = 0;
          actions.current.finish(e.game, e);
        }
        if (e.attract && e.game.over) {
          e.attractWait += dt;
          if (e.attractWait > 1.8) {
            e.game = newGame(randomSeed());
            e.fx = makeFx(reduced);
            e.fx.ui = uiScale;
            e.attractWait = 0;
          }
        }
      }
      if (atlas) {
        const dim = e.attract ? 0.5 : e.mode === "paused" ? 0.62 : e.mode === "over" ? 0.6 : 0;
        draw(ctx, e.game, e.fx, atlas, k, e.mode === "paused" ? 0 : dt, dim);
      }
      const btn = dashBtnRef.current;
      if (btn) {
        const charge = e.mode === "play" ? 1 - e.game.dashCd / DASH_COOLDOWN : 1;
        const value = charge.toFixed(2);
        if (btn.dataset.charge !== value) {
          btn.dataset.charge = value;
          btn.dataset.ready = charge >= 1 ? "1" : "0";
          btn.style.setProperty("--charge", value);
        }
      }
    };
    raf = requestAnimationFrame(frame);

    const inView = () => {
      const r = wrap.getBoundingClientRect();
      return r.bottom > 80 && r.top < window.innerHeight - 80;
    };
    const onKey = (ev: KeyboardEvent, down: boolean) => {
      if (isField(ev.target)) return;
      const playing = e.mode === "play";
      const idle = e.mode === "ready" || e.mode === "over";
      switch (ev.code) {
        case "ArrowLeft":
        case "KeyA":
          e.keys.left = down;
          if (playing) ev.preventDefault();
          return;
        case "ArrowRight":
        case "KeyD":
          e.keys.right = down;
          if (playing) ev.preventDefault();
          return;
        case "Space":
        case "Enter":
          if (down && idle && !ev.repeat && !isControl(ev.target) && inView()) {
            ev.preventDefault();
            actions.current.start();
            return;
          }
          if (ev.code === "Space") {
            e.keys.dash = down;
            if (playing) ev.preventDefault();
          }
          return;
        case "ArrowUp":
        case "KeyW":
        case "ShiftLeft":
        case "ShiftRight":
          e.keys.dash = down;
          if (playing) ev.preventDefault();
          return;
        case "KeyP":
        case "Escape":
          if (!down) return;
          if (playing) actions.current.pause();
          else if (e.mode === "paused") actions.current.resume();
          return;
        case "KeyM":
          if (down && !ev.repeat) actions.current.toggleMute();
          return;
      }
    };
    const keydown = (ev: KeyboardEvent) => onKey(ev, true);
    const keyup = (ev: KeyboardEvent) => onKey(ev, false);

    const toGame = (clientX: number) => {
      const r = canvas.getBoundingClientRect();
      return ((clientX - r.left) / r.width) * W;
    };
    const pointerDown = (ev: PointerEvent) => {
      if (e.mode !== "play") return;
      if (e.pointers.size >= 1) e.dashPulse = true; // a second finger dashes
      e.pointers.set(ev.pointerId, toGame(ev.clientX));
      canvas.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    };
    const pointerMove = (ev: PointerEvent) => {
      if (e.pointers.has(ev.pointerId)) e.pointers.set(ev.pointerId, toGame(ev.clientX));
    };
    const pointerUp = (ev: PointerEvent) => {
      e.pointers.delete(ev.pointerId);
    };
    const hidden = () => {
      if (document.hidden) actions.current.pause();
    };
    const blur = () => actions.current.pause();

    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerUp);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
    };
  }, [fetchTicket]);

  const hold = (key: "left" | "right") => {
    const set = (on: boolean) => {
      const e = engineRef.current;
      if (e) e.keys[key] = on;
    };
    return {
      onPointerDown: (ev: React.PointerEvent) => {
        ev.preventDefault();
        set(true);
      },
      onPointerUp: () => set(false),
      onPointerLeave: () => set(false),
      onPointerCancel: () => set(false),
    };
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:items-start">
      <div
        ref={blockRef}
        className="no-callout min-w-0 scroll-mt-24"
        onContextMenu={(ev) => {
          if (!(ev.target instanceof HTMLInputElement)) ev.preventDefault();
        }}
      >
        <div
          ref={wrapRef}
          className="relative mx-auto overflow-hidden border border-line bg-[#060607] shadow-[0_0_60px_-20px_rgba(255,59,59,0.55)]"
          style={{ width: "min(100%, 600px, calc((100svh - 9rem) * 600 / 640))", aspectRatio: "600 / 640" }}
        >
          <canvas
            ref={canvasRef}
            className="block h-full w-full touch-none select-none"
            aria-label="Glyph Rain game"
          />
          <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />

          {mode === "ready" ? (
            <Overlay>
              <p className="font-mono text-[11px] tracking-stamp text-signal uppercase">Arcade · free to play</p>
              <h2 className="glitch mt-2 font-serif text-4xl uppercase sm:text-6xl" data-text="Glyph Rain">
                Glyph Rain
              </h2>
              <p className="mt-2 text-sm text-fg/80 sm:text-base">Don't get written on.</p>
              <button
                type="button"
                onClick={start}
                className="mt-5 bg-signal px-8 py-3.5 font-mono text-sm tracking-widest text-paper uppercase sm:mt-7"
              >
                Start run
              </button>
              <p className="mt-3 font-mono text-[11px] text-muted">
                {touch ? "Drag to move · second finger or DASH to dash" : "Enter to start · ← → move · Space dash"}
              </p>
              {best > 0 ? (
                <p className="mt-2 font-mono text-[11px] text-fg">Your best: {best.toLocaleString("en-US")}</p>
              ) : null}
            </Overlay>
          ) : null}

          {mode === "paused" ? (
            <Overlay>
              <p className="font-serif text-4xl uppercase">Paused</p>
              <button
                type="button"
                onClick={resume}
                className="mt-5 bg-signal px-8 py-3.5 font-mono text-sm tracking-widest text-paper uppercase"
              >
                Resume
              </button>
              <p className="mt-3 font-mono text-[11px] text-muted">P or Esc to resume</p>
            </Overlay>
          ) : null}

          {mode === "over" && result ? (
            <Overlay>
              <GameOver
                result={result}
                best={best}
                online={online}
                onAgain={start}
                onSubmitted={(handle) => {
                  setMine(handle);
                  setBoardKey((n) => n + 1);
                }}
              />
            </Overlay>
          ) : null}
        </div>

        <div className="mx-auto mt-3 flex max-w-[600px] flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={mode === "play" ? pause : mode === "paused" ? resume : start}
              className="inline-flex items-center gap-1.5 border border-line px-3 py-2 font-mono text-[11px] tracking-widest uppercase"
            >
              {mode === "play" ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
              {mode === "play" ? "Pause" : mode === "paused" ? "Resume" : "Play"}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={!muted}
              className="inline-flex items-center gap-1.5 border border-line px-3 py-2 font-mono text-[11px] tracking-widest uppercase"
            >
              {muted ? <VolumeX className="size-3.5" aria-hidden /> : <Volume2 className="size-3.5" aria-hidden />}
              {muted ? "Sound off" : "Sound on"}
            </button>
          </div>
          {!touch ? (
            <p className="font-mono text-[11px] text-muted">← → / A D move · Space dash · P pause · M sound</p>
          ) : null}
        </div>

        {touch ? (
          <div className="mx-auto mt-3 grid max-w-[600px] grid-cols-[1fr_1.4fr_1fr] gap-2 select-none">
            <button
              type="button"
              {...hold("left")}
              className="flex touch-none items-center justify-center border border-line py-5"
              aria-label="Move left"
            >
              <ChevronLeft className="size-7" aria-hidden />
            </button>
            <button
              ref={dashBtnRef}
              type="button"
              onPointerDown={(ev) => {
                ev.preventDefault();
                const e = engineRef.current;
                if (e?.mode === "play") e.dashPulse = true;
              }}
              data-ready="1"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, #ff3b3b calc(var(--charge, 1) * 100%), rgb(255 59 59 / 0.16) calc(var(--charge, 1) * 100%))",
              }}
              className="touch-none border border-signal/60 py-5 font-mono text-base tracking-widest text-paper uppercase data-[ready=0]:text-fg/60 data-[ready=1]:shadow-[0_0_24px_-6px_rgba(255,59,59,0.9)]"
            >
              Dash
            </button>
            <button
              type="button"
              {...hold("right")}
              className="flex touch-none items-center justify-center border border-line py-5"
              aria-label="Move right"
            >
              <ChevronRight className="size-7" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <div className="space-y-6">
        <GlyphBoard refreshKey={boardKey} mine={mine} />
        <HowToPlay />
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto p-4 text-center sm:p-6">
      {children}
    </div>
  );
}

function GameOver({
  result,
  best,
  online,
  onAgain,
  onSubmitted,
}: {
  result: RunResult;
  best: number;
  online: boolean | null;
  onAgain: () => void;
  onSubmitted: (handle: string) => void;
}) {
  const phase = PHASES[result.phase]?.name ?? "";
  const share = new URL("https://x.com/intent/post");
  share.searchParams.set(
    "text",
    `I scored ${result.score.toLocaleString("en-US")} on Glyph Rain and made it to ${phase}. Beat that. $DEBT`,
  );
  share.searchParams.set("url", `${SITE_URL}/play/dodger`);

  return (
    <div className="w-full max-w-md">
      <p className="font-mono text-[11px] tracking-stamp text-signal uppercase">Signal lost · {phase}</p>
      <p className="text-glow mt-1 font-serif text-5xl sm:text-6xl">{result.score.toLocaleString("en-US")}</p>
      {result.newBest ? (
        <p className="mt-2 inline-block bg-signal px-3 py-1 font-mono text-[11px] tracking-widest text-paper uppercase">
          New personal best
        </p>
      ) : (
        <p className="mt-2 font-mono text-[11px] text-muted">Your best: {best.toLocaleString("en-US")}</p>
      )}
      <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted sm:text-[11px]">
        {formatTime(result.seconds)} · {result.dodged} dodged · {result.near} close {result.near === 1 ? "call" : "calls"} ·{" "}
        {result.coins} {result.coins === 1 ? "coin" : "coins"} · best combo {result.maxCombo}
      </p>

      {result.newBest ? (
        result.ticket ? (
          <SubmitRun key={result.id} result={result} onSubmitted={onSubmitted} />
        ) : (
          <p className="mt-3 text-xs text-muted sm:text-sm">
            {online === false
              ? "The leaderboard opens soon. Your best is saved on this device."
              : "This run started before the board answered, so it can't go up. The next one can."}
          </p>
        )
      ) : (
        <p className="mt-3 text-xs text-muted sm:text-sm">Beat your best to put it on the board.</p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onAgain}
          className="bg-signal px-6 py-3 font-mono text-xs tracking-widest text-paper uppercase"
        >
          Play again
        </button>
        <a
          href={share.toString()}
          target="_blank"
          rel="noreferrer"
          className="border border-line bg-bg px-4 py-3 font-mono text-xs tracking-widest uppercase no-underline"
        >
          Post score on X ↗
        </a>
      </div>
    </div>
  );
}

const ERRORS: Record<SubmitError | "network", string> = {
  offline: "The leaderboard isn't open yet. Your best is saved on this device.",
  "bad-request": "That run couldn't be read. Play another and try again.",
  "bad-handle": "X handles are letters, numbers and _, up to 15.",
  "hidden-handle": "That handle can't go on the board.",
  "bad-ticket": "That run's ticket didn't check out. The next run will work.",
  expired: "Runs have to go up within 6 hours. This one's too old.",
  "too-fast": "That run didn't check out. If that's wrong, tell @DebtCulture.",
  "replay-failed": "That run didn't check out. If that's wrong, tell @DebtCulture.",
  "score-mismatch": "That run didn't check out. If that's wrong, tell @DebtCulture.",
  "already-submitted": "This run is already on the board.",
  "slow-down": "Too many tries. Give it a minute.",
  store: "The board didn't answer. Try again in a minute.",
  network: "Couldn't reach the board. Check your connection and try again.",
};

function SubmitRun({ result, onSubmitted }: { result: RunResult; onSubmitted: (handle: string) => void }) {
  const dossierHandle = useHq((s) => s.dossier?.handle ?? "");
  const [handle, setHandle] = useState(() => {
    try {
      const saved = localStorage.getItem(HANDLE_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    const fromDossier = dossierHandle.replace(/^@/, "");
    return /^[A-Za-z0-9_]{1,15}$/.test(fromDossier) ? fromDossier : "";
  });
  const [state, setState] = useState<
    | { status: "idle" | "sending" }
    | { status: "error"; message: string }
    | { status: "done"; data: Extract<SubmitResponse, { ok: true }> }
  >({ status: "idle" });

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const clean = handle.trim().replace(/^@/, "");
    if (!/^[A-Za-z0-9_]{1,15}$/.test(clean)) {
      setState({ status: "error", message: ERRORS["bad-handle"] });
      return;
    }
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/glyph/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: result.ticket, handle: clean, inputs: result.inputs, score: result.score }),
      });
      const data = (await res.json()) as SubmitResponse;
      if (data.ok) {
        try {
          localStorage.setItem(HANDLE_KEY, data.handle);
        } catch {
          // ignore
        }
        setState({ status: "done", data });
        onSubmitted(data.handle);
      } else {
        setState({ status: "error", message: ERRORS[data.error] ?? ERRORS.store });
      }
    } catch {
      setState({ status: "error", message: ERRORS.network });
    }
  }

  if (state.status === "done") {
    const d = state.data;
    return (
      <div className="mt-3 border border-signal/60 bg-signal-dim px-3 py-2.5 text-sm">
        <p className="font-semibold text-fg">
          On the board as @{d.handle}
          {d.monthRank ? ` · #${d.monthRank} this month` : ""}
          {d.allRank ? ` · #${d.allRank} all time` : ""}
          {d.contestRank ? ` · #${d.contestRank} in the contest` : ""}
        </p>
        {!d.improved ? (
          <p className="mt-1 text-xs text-muted">
            Your best on the board is still {d.allBest.toLocaleString("en-US")}.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 text-left">
      <label htmlFor="glyph-handle" className="block font-mono text-[10px] tracking-widest text-muted uppercase">
        Put it on the leaderboard · your X handle
      </label>
      <div className="mt-1.5 flex gap-2">
        <div className="flex min-w-0 flex-1 items-center border border-line bg-bg focus-within:border-signal">
          <span className="pl-3 font-mono text-sm text-muted">@</span>
          <input
            id="glyph-handle"
            value={handle}
            onChange={(ev) => setHandle(ev.target.value.replace(/^@/, "").slice(0, 15))}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="yourhandle"
            className="w-full min-w-0 bg-transparent px-1.5 py-2.5 font-mono text-sm text-fg outline-none placeholder:text-muted/60"
          />
        </div>
        <button
          type="submit"
          disabled={state.status === "sending"}
          className="bg-signal px-4 font-mono text-xs tracking-widest text-paper uppercase disabled:opacity-60"
        >
          {state.status === "sending" ? "Checking…" : "Submit"}
        </button>
      </div>
      {state.status === "error" ? <p className="mt-1.5 text-xs text-signal">{state.message}</p> : null}
    </form>
  );
}

function HowToPlay() {
  const items: Array<[string, string, string]> = [
    ["Glyphs", "bg-signal", "Falling code. Three hits and you're out."],
    ["Dash", "bg-fg", "Space, Shift or the DASH button. A quick blink you can't be hit during. Then the DASH bar has to refill (2.5 seconds), so save it for when you need it."],
    ["Combo", "bg-signal", "Clean dodges and close calls build it, up to ×8. Getting hit resets it."],
    ["$ Coins", "bg-[#ffcf5a]", "50 points times your combo. Worth the risk, usually."],
    ["Pickups", "bg-[#2aabee]", "Heart for a life, shield to block one hit, hourglass for slow-mo."],
  ];
  return (
    <section className="border border-line bg-[rgb(12_12_14/0.92)] p-4">
      <h2 className="font-serif text-xl uppercase">How it works</h2>
      <ul className="mt-3 space-y-2.5">
        {items.map(([label, dot, text]) => (
          <li key={label} className="flex gap-3 text-sm">
            <span className={`mt-1.5 size-2 shrink-0 ${dot}`} aria-hidden />
            <span>
              <span className="font-semibold text-fg">{label}.</span> <span className="text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
        It gets harder the longer you last: eyes that track you, firewalls with one gap, and redaction bars that strike
        where you stand. Seven phases. Nobody has seen the end.
      </p>
    </section>
  );
}
