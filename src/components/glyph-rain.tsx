import { useEffect, useRef, useState } from "react";
import { useHq } from "@/lib/hq-store";

type Drop = { x: number; y: number; vy: number; g: string; w: number };

const GLYPHS = "DEBT01$#&";

export function GlyphRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const noteDodger = useHq((s) => s.noteDodger);
  const best = useHq((s) => s.dodgerBest);
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [score, setScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const keys = { left: false, right: false };
    const player = { x: 0.5, y: 0.86, w: 28, h: 18 };
    let drops: Drop[] = [];
    let spawn = 0;
    let elapsed = 0;
    let points = 0;
    let raf = 0;
    let last = performance.now();
    let running = false;

    const resize = () => {
      const parent = canvas.parentElement ?? canvas;
      const w = parent.clientWidth;
      const h = Math.min(560, Math.max(360, Math.round(w * 0.72)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(canvas.parentElement ?? canvas);

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        keys.left = down;
        if (down) e.preventDefault();
      }
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        keys.right = down;
        if (down) e.preventDefault();
      }
    };
    const down = (e: KeyboardEvent) => onKey(e, true);
    const up = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    const paintReady = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.fillStyle = "#090a0c";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#2c3036";
      ctx.strokeRect(16, 16, w - 32, h - 32);
      ctx.fillStyle = "#e23b2f";
      ctx.font = "14px 'IBM Plex Mono', monospace";
      ctx.fillText("GLYPH RAIN", 32, 56);
      ctx.fillStyle = "#efeae2";
      ctx.font = "42px Newsreader, serif";
      ctx.fillText("Don't get written on.", 32, h * 0.42);
      ctx.fillStyle = "#9a948a";
      ctx.font = "16px 'IBM Plex Sans', sans-serif";
      ctx.fillText("A / D or arrows. The buttons work on a phone.", 32, h * 0.42 + 36);
    };

    const end = () => {
      if (!running) return;
      running = false;
      setFinalScore(points);
      setPhase("over");
      noteDodger(points);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!running) {
        paintReady();
        raf = requestAnimationFrame(frame);
        return;
      }
      elapsed += dt;
      const speed = 160 + elapsed * 18;
      const px = player.x * w;
      if (keys.left) player.x -= dt * 0.85;
      if (keys.right) player.x += dt * 0.85;
      player.x = Math.min(0.94, Math.max(0.06, player.x));
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.18, 0.7 - elapsed * 0.03);
        drops.push({
          x: 20 + Math.random() * (w - 40),
          y: -20,
          vy: speed * (0.7 + Math.random() * 0.6),
          g: GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "D",
          w: 18,
        });
      }
      ctx.fillStyle = "#090a0c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(226,59,47,0.9)";
      ctx.fillRect(px - player.w / 2, player.y * h, player.w, 3);
      ctx.fillStyle = "#efeae2";
      ctx.fillRect(px - 2, player.y * h - 14, 4, 14);
      const py = player.y * h;
      for (const drop of drops) {
        drop.y += drop.vy * dt;
        ctx.fillStyle = "#9a948a";
        ctx.font = "18px 'IBM Plex Mono', monospace";
        ctx.fillText(drop.g, drop.x, drop.y);
        const hit =
          drop.y > py - 8 &&
          drop.y < py + 16 &&
          drop.x > px - player.w / 2 - 6 &&
          drop.x < px + player.w / 2 + 6;
        if (hit) end();
      }
      drops = drops.filter((d) => d.y < h + 30);
      points = Math.floor(elapsed * 10);
      setScore(points);
      ctx.fillStyle = "#efeae2";
      ctx.font = "14px 'IBM Plex Mono', monospace";
      ctx.fillText(String(points).padStart(4, "0"), 20, 28);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const api = {
      left(on: boolean) {
        keys.left = on;
      },
      right(on: boolean) {
        keys.right = on;
      },
      reset() {
        drops = [];
        spawn = 0;
        elapsed = 0;
        points = 0;
        player.x = 0.5;
        running = true;
        last = performance.now();
      },
    };
    (canvas as HTMLCanvasElement & { __rain?: typeof api }).__rain = api;

    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [noteDodger]);

  function controls() {
    const canvas = canvasRef.current as (HTMLCanvasElement & { __rain?: { left: (v: boolean) => void; right: (v: boolean) => void; reset: () => void } }) | null;
    return canvas?.__rain;
  }

  return (
    <div>
      <div className="relative border border-line bg-bg">
        <canvas ref={canvasRef} className="block w-full touch-none" />
        {phase !== "play" ? (
          <div className="absolute inset-0 flex items-end justify-center p-6">
            <button
              type="button"
              className="bg-signal px-5 py-3 font-mono text-xs tracking-widest text-paper uppercase"
              onClick={() => {
                controls()?.reset();
                setScore(0);
                setPhase("play");
              }}
            >
              {phase === "over" ? `Again · ${finalScore}` : "Start"}
            </button>
          </div>
        ) : null}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted">
          Score {phase === "over" ? finalScore : score} · best {best}
        </p>
        <div className="flex gap-2 md:hidden">
          <button
            type="button"
            className="border border-line px-6 py-3 font-mono text-sm"
            onPointerDown={() => controls()?.left(true)}
            onPointerUp={() => controls()?.left(false)}
            onPointerLeave={() => controls()?.left(false)}
          >
            Left
          </button>
          <button
            type="button"
            className="border border-line px-6 py-3 font-mono text-sm"
            onPointerDown={() => controls()?.right(true)}
            onPointerUp={() => controls()?.right(false)}
            onPointerLeave={() => controls()?.right(false)}
          >
            Right
          </button>
        </div>
      </div>
      <p className="mt-3 max-w-xl text-sm text-muted">
        A and D move you left and right. Nothing here is wagered. The best score stays on this device, next to your dossier if you signed one.
      </p>
    </div>
  );
}
