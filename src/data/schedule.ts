export type Ritual = {
  id: string;
  name: string;
  host: string;
  where: string;
  dow: number;
  hour: number;
  minute: number;
  /** How long the room runs. Drives the "Live now" window and the calendar invite. */
  durationMinutes: number;
  /** Human label for the slot, used in copy so no page hard-codes a weekday. */
  when: string;
  blurb: string;
  href?: string;
  /** Picture override. Leave empty to use the host's current X picture automatically. */
  avatar?: string;
  /** A longer description of the show, for This Week. */
  about?: string;
  /** Subjects the show has covered, shown as tags. */
  topics?: string[];
};

/** dow: 0 Sunday … 6 Saturday, wall clock in America/New_York.
 *  Only rooms that are actually on. Paused, not forgotten:
 *  Tuesdaze (@louisedbegin, Tue 1:00 PM), Wild Wednesday (@JerseytoAsia, Wed 1:00 PM),
 *  Thirsty Thursday (@CoryBOnChain, Thu 7:00 PM), Morning Mental Floss (Sat 11:00 AM).
 *  Paste one back into this list when it returns. Do not countdown a dark room.
 */
export const rituals: Ritual[] = [
  {
    id: "rankin-files",
    name: "Rankin Files",
    host: "@rankin56696",
    where: "X Spaces",
    dow: 3,
    hour: 15,
    minute: 0,
    durationMinutes: 120,
    when: "Wednesdays, 3–5 PM Eastern",
    blurb: "Bringing it to light: the stuff that gets called a conspiracy theory until the documents come out.",
    about:
      "Rankin Files drags things into the light. Secret societies, private clubs for the powerful, intelligence agencies: the subjects most people wave off as conspiracy theories, and the documented cases where the official story turned out to be the cover story. What we were told, what was hidden, and what's on the record.",
    topics: ["The Illuminati", "Bohemian Grove", "The CIA"],
  },
];

/** The one room that is on right now, used by copy that names "the room". */
export const mainRoom = rituals[0];

function wallToUtc(year: number, month: number, day: number, hour: number, minute: number) {
  const timeZone = "America/New_York";
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(utcGuess);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(bag.year),
    Number(bag.month) - 1,
    Number(bag.day),
    Number(bag.hour),
    Number(bag.minute),
  );
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  return new Date(utcGuess.getTime() - (asUtc - desired));
}

export type Upcoming = Ritual & { at: Date };

export function upcomingRituals(from = new Date(), count = 4): Upcoming[] {
  const found: Upcoming[] = [];
  for (let i = 0; i < 14 && found.length < count + 2; i++) {
    const probe = new Date(from.getTime() + i * 86_400_000);
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(probe);
    const bag: Record<string, string> = {};
    for (const part of parts) bag[part.type] = part.value;
    const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(bag.weekday.slice(0, 3));
    for (const ritual of rituals) {
      if (ritual.dow !== dow) continue;
      const at = wallToUtc(
        Number(bag.year),
        Number(bag.month),
        Number(bag.day),
        ritual.hour,
        ritual.minute,
      );
      if (at.getTime() + ritual.durationMinutes * 60_000 <= from.getTime()) continue;
      found.push({ ...ritual, at });
    }
  }
  return found.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, count);
}

export function formatEta(at: Date, from: Date): string {
  const mins = Math.max(0, Math.round((at.getTime() - from.getTime()) / 60_000));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const minutes = mins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return "now";
}

export function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

/** True from the start time until the room's duration has passed. */
export function isLive(item: Upcoming, now: Date): boolean {
  const start = item.at.getTime();
  return now.getTime() >= start && now.getTime() < start + item.durationMinutes * 60_000;
}

/** The room's full length on the calendar, repeating weekly. Opens Google Calendar. */
export function calendarUrl(at: Date, name: string, details: string, durationMinutes: number): string {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const end = new Date(at.getTime() + durationMinutes * 60_000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: name,
    dates: `${stamp(at)}/${stamp(end)}`,
    details,
    recur: "RRULE:FREQ=WEEKLY",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
