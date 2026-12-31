export type Proof = {
  label: string;
  href: string;
};

export type RecordEntry = {
  slug: string;
  date: string;
  kicker: string;
  title: string;
  summary: string;
  body: string[];
  kind: "project record" | "public fact";
  proofs: Proof[];
  /** The entry happening now. The Record marks it as where things stand. */
  current?: boolean;
  /**
   * Pictures for the entry (Cloudinary links). The first one shows on the Record
   * list, in link previews and, for the current entry, on HQ; the entry's own
   * page shows them all.
   */
  images?: Array<{ src: string; alt: string }>;
};

const MINT = "9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump";

export const records: RecordEntry[] = [
  {
    slug: "born",
    date: "Jul 21, 2024",
    kicker: "Origin",
    title: "Born",
    summary: "Launched on Pump.fun. The sentence was already the ticker.",
    kind: "project record",
    body: [
      "$DEBT went live on July 21, 2024, on Pump.fun, on Solana. Don't Ever Believe Them was not a slogan added later. It was the name.",
      "Community-run from the first day. Stated posture, still worth checking rather than reciting: mint renounced, liquidity pool burned, 0% buy tax, 0% sell tax.",
      "Mint " + MINT + ".",
    ],
    proofs: [
      { label: "Pump.fun", href: `https://pump.fun/coin/${MINT}` },
    ],
  },
  {
    slug: "bonded",
    date: "Nov 17, 2024",
    kicker: "Market",
    title: "Bonded",
    summary: "The pair exists on the chart. The wick did not stay.",
    kind: "public fact",
    body: [
      "November 17, 2024. The DexScreener pair is how the bond shows up. Not November 11.",
      "The same session printed a brief wick to about $325,000 market cap. One or two candles. It was not a high the market held.",
    ],
    proofs: [{ label: "Chart", href: `https://dexscreener.com/solana/${MINT}` }],
  },
  {
    slug: "burn",
    date: "Nov 18, 2024",
    kicker: "Supply",
    title: "First Burn",
    summary: "32,315,093 tokens burned. About $2,662 at the time.",
    kind: "public fact",
    body: [
      "November 18, 2024, the day after the bond: 32,315,093 tokens burned, plus dust.",
      "Value at the time of that burn was about $2,662. Do not replace that with whatever the tokens would be worth today.",
    ],
    proofs: [
      {
        label: "Burn",
        href: "https://solscan.io/tx/5PftGuJk1SeSRuK1TNimdomXGoNhUsbpQdeVDWzwT8MxCc5qcnrMJFTSUxvnf397cRKDiVCzWQpKofHsQd8QWd5s",
      },
    ],
  },
  {
    slug: "debtmas",
    date: "Dec 24–25, 2024",
    kicker: "Holders",
    title: "Debtmas",
    summary: "An airdrop from one distributor wallet.",
    kind: "project record",
    body: [
      "December 24 or 25, 2024. Holders were airdropped from one distributor wallet. The figure given for that drop is 30 million tokens.",
      "The transfers link is that wallet's outbound $DEBT across those two days, not a single receipt.",
    ],
    proofs: [
      { label: "Transfers", href: "https://solscan.io/token/9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump?exclude_amount_zero=true&from_address=Fa4JGdcPKnGirEEZxXzCizCcaqs8hyRoeppXssVguD2y&remove_spam=false&time=1734912000000&time=1735257599000" },
    ],
  },
  {
    slug: "lock",
    date: "Jul 21, 2025",
    kicker: "Supply",
    title: "First Anniversary",
    summary: "An all-day Space, and 150 million locked for a year.",
    kind: "project record",
    body: [
      "July 21, 2025. The first anniversary. An all-day Space, and a lock the same day: 150 million tokens for a year, about 16% of supply, plus a few members at 7,777,777 each.",
      "The lock has since opened. As of December 29, 2026, the project wallet behind debtculture.sns has 160,000,000 $DEBT in it, unlocked. Open the wallet and check the number yourself.",
    ],
    proofs: [
      {
        label: "Project wallet",
        href: "https://solscan.io/account/5aRXLjG3G4dxUu3oVXKQyk9u9b8qfSjLKFwLEbQyWcto#portfolio",
      },
      {
        label: "Streamflow",
        href: "https://app.streamflow.finance/project-dashboard/solana/mainnet/9NQc7BnhfLbNwVFXrVsymEdqEFRuv5e1k7CuQW82pump?type=lock",
      },
    ],
  },
  {
    slug: "merch",
    date: "Jan 28, 2026",
    kicker: "Object",
    title: "Genesis Merch",
    summary: "A Debt mug. Live on the 28th, gone the next day.",
    kind: "project record",
    body: [
      "Genesis Merch went up on January 28, 2026. It was a Debt mug. A few orders that day, then a post, then a sellout on the 29th. Inside about 24 hours.",
    ],
    proofs: [],
    images: [
      {
        src: "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto/v1769451002/12_e5d0yk.jpg",
        alt: "The Genesis Merch Debt mug",
      },
    ],
  },
  {
    slug: "truth-serum",
    date: "In motion",
    current: true,
    kicker: "Tease",
    title: "Truth Serum",
    summary: "A Debt coffee, made with BirbCafe. No date until there is one.",
    kind: "project record",
    body: [
      "Truth Serum is a Debt-branded coffee, made with BirbCafe, another web3 project. The bag is nearly final. It is not on sale yet, and there is no date here because there isn't one yet. When there is, it goes here first.",
      "The pictures are a sample bag, front and back. The final one may change.",
    ],
    proofs: [{ label: "BirbCafe", href: "https://birbcafe.com" }],
    images: [
      {
        src: "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto/v1798659710/Truth_Serum_Front_ylvpdy.png",
        alt: "Truth Serum coffee bag, front (sample)",
      },
      {
        src: "https://res.cloudinary.com/dpvptjn4t/image/upload/f_auto,q_auto/v1798659709/Truth_Serum_Back_pduad0.png",
        alt: "Truth Serum coffee bag, back (sample)",
      },
    ],
  },
];

/** The entry in motion now, if there is one. */
export function currentRecord() {
  return records.find((entry) => entry.current);
}

export function getRecord(slug: string) {
  return records.find((entry) => entry.slug === slug);
}
