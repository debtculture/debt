import { rituals } from "@/data/schedule";
import { tokenAge } from "@/lib/format";

export type ThemeId =
  | "culture"
  | "skeptic"
  | "humor"
  | "facts"
  | "short"
  | "quiet";

export const themes: Array<{ id: ThemeId; label: string; hint: string }> = [
  { id: "culture", label: "Culture", hint: "The room, not the candle chart." },
  { id: "skeptic", label: "Skeptic", hint: "Doubt, including doubt aimed at us." },
  { id: "humor", label: "Humor", hint: "Dry. Not a rocket emoji." },
  { id: "facts", label: "Facts", hint: "Dates, chain, posture. No moon math." },
  { id: "short", label: "Reply", hint: "One or two lines. For under someone else's post." },
  { id: "quiet", label: "No shill", hint: "Say the thing without asking anyone to buy." },
];

const lines: Record<ThemeId, string[]> = {
  culture: [
    "DEBT is a room that stayed open after the launch week ended.",
    "Don't Ever Believe Them is the whole assignment. The ticker is how you find the room.",
    "Still here, {age} after July 21, 2024. The assignment did not change.",
    "The archive is the point. The chart is weather.",
    "The files are in the Arsenal. The dates are in the Record. The room is on {day}.",
    "Debt Culture is what the sentence does after the chart gets quiet.",
    "Post the file. Show up {day}.",
    "A culture with a memory beats a ticker with a launch week.",
    "The eye has a slash through it. The sentence is why.",
    "{room}",
    "Don't Ever Believe Them. Say it until it gets ordinary. Then keep it.",
  ],
  skeptic: [
    "Don't ever believe them. That includes a homepage that flatters you.",
    "A burned pool is a fact you can open. 'We're different' is a mood.",
    "Skepticism that only points outward is a team jersey.",
    "If the receipt isn't on the chain, it isn't a receipt yet.",
    "Question the pamphlet. Including this one.",
    "A green candle is not a character reference.",
    "Believe the burn when you can open the transaction.",
    "Official stories get a slash. So do unofficial ones.",
    "Don't outsource the checking. Not to them. Not to us.",
    "The screenshot is not the source.",
    "Their clock goes up and they call it management.",
    "If it only checks out inside the group chat, it doesn't check out.",
  ],
  humor: [
    "The system issued you a credit score and called it a personality. We issued a red slash.",
    "Other projects have roadmaps. We have a {day}.",
    "I don't need another animal coin. I need a sentence I can stand next to.",
    "My portfolio is mostly bad decisions and one ongoing argument with official stories.",
    "They called it financial innovation. It was a subscription to anxiety.",
    "They raised the debt ceiling and called it governance.",
    "My bank calls it a credit limit. The country calls it a plan.",
    "Not every coin needs a mascot. Some of us brought a sentence.",
    "Somewhere a committee is adding a zero and calling it policy.",
    "Inflation is a magic trick where your money learns to leave.",
    "They said trust the process. The process was a press release.",
    "The country has a clock that only goes up. We have a slash.",
    "I wanted a culture. They handed me a candlestick and a countdown.",
    "The eye is crossed out on purpose.",
  ],
  facts: [
    "Solana. Launched July 21, 2024. The phrase was already the name.",
    "Project posture, check it yourself: 0/0 tax, renounced mint, burned LP.",
    "Mint: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump",
    "Born July 21, 2024. Bonded November 17, 2024.",
    "November 18, 2024: 32,315,093 burned. About $2,662 that day.",
    "Debtmas, December 24–25, 2024. The Record's figure is 30 million, from one wallet.",
    "July 21, 2025: first anniversary. An all-day Space, and 150 million locked for a year.",
    "Genesis Merch, January 28, 2026. Sold out the next day.",
    "{room}",
    "Age is public. {age} since launch.",
    "RugCheck is a link. The score lives on their page.",
    "Community-run. The Record has the dates.",
  ],
  short: [
    "Don't Ever Believe Them.",
    "The sentence is the bio.",
    "Check the Record.",
    "{room}",
    "The archive is open.",
    "Their clock goes up.",
    "Born July 21, 2024.",
    "The slash is the mark. The sentence is the point.",
    "Post the file.",
    "Solana. Community-run.",
    "The room is still on.",
    "Read it, then reply.",
    "Debtmas: the Record's figure is 30 million, from one wallet.",
    "First anniversary. July 21, 2025.",
  ],
  quiet: [
    "The sentence outlived the launch week. That's the part worth posting.",
    "The files are public. Use them.",
    "Show up {day} if you want the room.",
    "A mug sold out in a day. That was the culture leaving the chart.",
    "Their debt clock only runs one way. That's the joke and the accusation.",
    "Still here. {age} in.",
    "Don't Ever Believe Them is a standard, not a pitch.",
    "Memory is the feature.",
    "Take a still from the Arsenal. It doesn't need a caption that begs.",
    "The dates are written down. The rest is weather.",
    "You can pass the image along. The trade is your own business.",
    "A room with names beats a roadmap with phases.",
  ],
};

const closers = ["", "\n\n@DebtCulture", "\n\nDon't. Ever. Believe. Them."];

function roomLine(): string {
  const room = rituals[0];
  if (!room) return "The weekly room is on the This Week page.";
  return `${room.name}. ${room.when}. ${room.host}.`;
}

/** The weekday the main room meets, for lines like "Show up {day}." */
function roomDay(): string {
  const room = rituals[0];
  if (!room) return "this week";
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][room.dow];
}

export function bucketCount(theme: ThemeId): number {
  return lines[theme].length;
}

function shuffle(pool: string[]): string[] {
  const copy = pool.map((line) =>
    line.replaceAll("{age}", tokenAge()).replaceAll("{room}", roomLine()).replaceAll("{day}", roomDay()),
  );
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

/** Session deck. Refills only after every line in the bucket has been used, and the new deck does not open on the line that just ended the last one. */
export function drawVariants(
  theme: ThemeId,
  queue: string[],
): { variants: string[]; queue: string[] } {
  const count = theme === "short" ? 1 : 2;
  let next = queue.slice();
  const variants: string[] = [];
  let guard = 0;
  while (variants.length < count && guard < 12) {
    guard += 1;
    if (next.length === 0) {
      const deck = shuffle(lines[theme]).filter((line) => line !== variants[variants.length - 1]);
      next = deck.length > 0 ? deck : shuffle(lines[theme]);
    }
    const line = next.pop();
    if (!line || line === variants[variants.length - 1]) continue;
    variants.push(line);
  }
  return { variants, queue: next };
}

export function finishPost(
  variants: string[],
  withCa: boolean,
  balance: number | null,
  mentionBalance: boolean,
  mediaLine: string | null,
): string {
  const closer = closers[Math.floor(Math.random() * closers.length)];
  const ca = withCa ? "\n\nCA: 9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump" : "";
  const bag =
    mentionBalance && balance != null && Number.isFinite(balance)
      ? `\n\nHolding ${balance.toLocaleString("en-US", { maximumFractionDigits: 2 })} $DEBT.`
      : "";
  const file = mediaLine ? `\n\n${mediaLine}` : "";
  return `${variants.join("\n\n")}${closer}${bag}${file}${ca}`.trim();
}
