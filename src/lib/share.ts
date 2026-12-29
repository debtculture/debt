/** Public address of the site; used for canonical and share-card URLs. */
export const SITE_URL = "https://www.debtculture.xyz";

/** The poster the old site used for link previews. */
export const DEFAULT_SHARE_IMAGE =
  "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto/v1748445162/d53de7cc-4e1a-4f44-99c0-4442b755faed_oylcn6.png";

type ShareInput = {
  title: string;
  description: string;
  /** Absolute image URL. Falls back to the site poster. */
  image?: string;
  /** Path on this site, e.g. "/arsenal/debt-poster-0". */
  path?: string;
};

/**
 * Open Graph + X card tags, so a link pasted into X, Telegram or Discord shows
 * a picture and a title. Child routes call this again; the deepest route wins.
 */
export function shareMeta({ title, description, image, path }: ShareInput) {
  const img = image || DEFAULT_SHARE_IMAGE;
  const tags: Array<Record<string, string>> = [
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "Debt Culture" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: img },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:site", content: "@DebtCulture" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: img },
  ];
  if (path) tags.push({ property: "og:url", content: SITE_URL + path });
  return tags;
}
