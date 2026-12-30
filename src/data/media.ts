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

/**
 * HQ's "Today's picks": four stills from this hand-picked pool, a new set each
 * day (Eastern). Edit the list to change what can show on the home page.
 */
const PICKS_POOL = [
  "debt-poster-0",
  "rebel-signal-20",
  "the-system-is-a-lie-23",
  "we-are-the-glitch-30",
  "graffiti-15",
  "fuel-the-fire-14",
  "their-assets-are-ash-25",
  "shatter-the-chains-22",
  "join-the-rebellion-16",
  "broadcasting-the-truth-6",
  "bearing-the-weight-4",
  "unplug-the-matrix-29",
  "treasury-secure-28",
  "breaking-the-system-5",
  "debt-pyramid-1",
  "execute-the-great-default-13",
];

export function dailyPicks(count = 4, now = new Date()): MediaItem[] {
  const pool = PICKS_POOL.map(getMedia).filter((item): item is MediaItem => Boolean(item));
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
  // A small seeded shuffle, so server and browser pick the same set for the day.
  let seed = [...day].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);
  const rand = () => {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    return seed / 4_294_967_296;
  };
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}