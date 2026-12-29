import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

/*
 * The live site's matrix rain, as a switch. Off by default on phones, for
 * reduced motion and for data-saver, so it doesn't drain a battery nobody asked
 * it to. The choice is remembered on the device.
 */

const KEY = "debt-rain";
const listeners = new Set<() => void>();

function readPref(): "on" | "off" | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "on" || value === "off" ? value : null;
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function onByDefault(): boolean {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const saveData =
    (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return !reduce && !coarse && !saveData;
}

export function useRain(): [boolean, (next: boolean) => void] {
  const pref = useSyncExternalStore(subscribe, readPref, () => null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const on = mounted ? (pref ? pref === "on" : onByDefault()) : false;
  const set = (next: boolean) => {
    try {
      window.localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      /* private mode: the switch still works for this page view */
    }
    listeners.forEach((listener) => listener());
  };
  return [on, set];
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$DEBT";

export function MatrixRain() {
  const [on] = useRain();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let size = 15;
    let drops: number[] = [];
    let red: boolean[] = [];
    let raf = 0;
    let last = 0;
    const frame = 1000 / 18;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      size = window.innerWidth < 640 ? 12 : 15;
      const cols = Math.ceil(canvas.width / size);
      drops = Array.from({ length: cols }, () => Math.random() * (canvas.height / size));
      red = Array.from({ length: cols }, () => Math.random() < 0.38);
      ctx.fillStyle = "#0a0a0b";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const draw = (t: number) => {
      raf = window.requestAnimationFrame(draw);
      if (t - last < frame) return;
      last = t;
      ctx.fillStyle = "rgba(10, 10, 11, 0.09)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${size}px "JetBrains Mono", monospace`;
      for (let i = 0; i < drops.length; i++) {
        const ch = GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
        const y = drops[i] * size;
        ctx.fillStyle = red[i] ? "rgba(255, 59, 59, 0.85)" : "rgba(150, 150, 158, 0.5)";
        ctx.fillText(ch, i * size, y);
        if (y > canvas.height && Math.random() > 0.975) drops[i] = 0;
        else drops[i] += 1;
      }
    };

    const onVisibility = () => {
      window.cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = 0;
        raf = window.requestAnimationFrame(draw);
      }
    };

    resize();
    raf = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [on]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      {on ? <canvas ref={ref} className="absolute inset-0 h-full w-full opacity-75" /> : null}
      <div className="rain-vignette absolute inset-0" />
    </div>
  );
}

export function RainToggle({ className }: { className?: string }) {
  const [on, set] = useRain();
  return (
    <button
      type="button"
      onClick={() => set(!on)}
      aria-pressed={on}
      title={on ? "Turn the rain off (saves battery)" : "Turn the rain on"}
      className={cn(
        "flex items-center gap-2 border px-2.5 py-1.5 font-mono text-[11px] tracking-widest uppercase",
        on ? "border-signal/60 text-fg" : "border-line text-muted",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("inline-block size-2 rounded-full", on ? "bg-signal shadow-[0_0_8px_#ff3b3b]" : "bg-muted/40")}
      />
      Rain {on ? "on" : "off"}
    </button>
  );
}
