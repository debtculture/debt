import { cn } from "@/lib/cn";

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M10 38 L38 10" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}

export function MarkGlyph({ id, className }: { id: "slash" | "ring" | "file" | "bar"; className?: string }) {
  const common = cn("size-10 text-signal", className);
  if (id === "ring") {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="24" cy="24" r="4" fill="currentColor" />
      </svg>
    );
  }
  if (id === "file") {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <path d="M14 8 h14 l8 8 v24 h-22 z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M28 8 v8 h8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (id === "bar") {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <rect x="10" y="22" width="28" height="4" fill="currentColor" />
        <rect x="16" y="14" width="4" height="20" fill="currentColor" />
        <rect x="28" y="14" width="4" height="20" fill="currentColor" />
      </svg>
    );
  }
  return <Mark className={cn("size-10 text-signal", className)} />;
}
