import raw from "@/data/arsenal.json";

export type MediaCategory = "image" | "meme" | "gif" | "video";

export type MediaItem = {
  slug: string;
  title: string;
  category: MediaCategory;
  src: string;
  download: string;
};

/**
 * Their download links point at other videos (Buy $DEBT gets the Bull clip,
 * Monolith gets Intervention). Hidden until the right files are found; then
 * fix the download URL in arsenal.json and remove the slug from this list.
 */
const HELD_BACK = new Set(["buy-debt-104", "monolith-119"]);

export const media = (raw as MediaItem[]).filter((item) => !HELD_BACK.has(item.slug));

export const categories: Array<{ id: "all" | MediaCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "image", label: "Stills" },
  { id: "meme", label: "Memes" },
  { id: "gif", label: "GIFs" },
  { id: "video", label: "Video" },
];

export function getMedia(slug: string): MediaItem | undefined {
  return media.find((item) => item.slug === slug);
}

export function inlineUrl(item: MediaItem): string {
  return item.download.replace("fl_attachment/", "");
}

export function related(item: MediaItem, count = 3): MediaItem[] {
  return media.filter((m) => m.slug !== item.slug && m.category === item.category).slice(0, count);
}

export function randomMedia(category: "all" | MediaCategory): MediaItem | null {
  const pool = category === "all" ? media : media.filter((item) => item.category === category);
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}
