export type TriviaQuestion = {
  id: string;
  prompt: string;
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  note: string;
};

/**
 * Wrong answers should look right to an outsider: same shape as the real one,
 * close dates and numbers, real launchpads, real events from other days. Vary
 * which slot holds the answer.
 */
export const trivia: TriviaQuestion[] = [
  {
    id: "phrase",
    prompt: "What does $DEBT stand for?",
    choices: ["Don't Ever Borrow Twice", "Debt Equals Bondage Today", "Don't Ever Believe Them", "Don't Expect Bailouts Tomorrow"],
    answer: 2,
    note: "Don't Ever Believe Them. The phrase came first; the ticker spells it.",
  },
  {
    id: "launchpad",
    prompt: "Where did $DEBT launch?",
    choices: ["Pump.fun, on Solana", "Moonshot, on Solana", "Raydium LaunchLab, on Solana", "Bonk.fun, on Solana"],
    answer: 0,
    note: "Pump.fun. The mint address even ends in \"pump\".",
  },
  {
    id: "when",
    prompt: "What day did $DEBT launch?",
    choices: ["June 21, 2024", "July 12, 2024", "August 21, 2024", "July 21, 2024"],
    answer: 3,
    note: "July 21, 2024. The first anniversary landed on the same date in 2025.",
  },
  {
    id: "tax",
    prompt: "What buy/sell tax does $DEBT have?",
    choices: ["1% / 1%", "0% / 0%", "0% / 1%", "2% / 2%"],
    answer: 1,
    note: "0% / 0%. Don't take a website's word for it: check it on Solscan.",
  },
  {
    id: "mcap",
    prompt: "Market cap is…",
    choices: [
      "The liquidity in the pool, times two",
      "Total trading volume since launch",
      "What every holder would get if they all sold today",
      "Price times supply",
    ],
    answer: 3,
    note: "Price times supply. A size, not a promise, and not cash anyone could take out at once.",
  },
  {
    id: "lp",
    prompt: "A burned liquidity pool means…",
    choices: [
      "The pool is locked for a set time, then released",
      "The LP tokens are gone for good, so nobody can pull the liquidity",
      "Half the pool's tokens were burned to cut supply",
      "Trading fees are burned instead of paid out",
    ],
    answer: 1,
    note: "Nobody can pull that liquidity, ever. It removes one kind of rug.",
  },
  {
    id: "renounce",
    prompt: "A renounced mint authority means…",
    choices: [
      "Nobody can freeze your tokens",
      "The founder can't sell",
      "The name and logo can never change",
      "Nobody can create new $DEBT",
    ],
    answer: 3,
    note: "No new tokens, ever. Freezing, and the name and logo, are separate authorities.",
  },
  {
    id: "bond",
    prompt: "When did $DEBT bond, according to the Record?",
    choices: ["November 11, 2024", "November 18, 2024", "November 17, 2024", "October 17, 2024"],
    answer: 2,
    note: "November 17, 2024. The DexScreener pair is the proof.",
  },
  {
    id: "burn",
    prompt: "How many tokens did the first burn remove?",
    choices: ["32,315,093", "23,315,093", "32,513,390", "30,000,000"],
    answer: 0,
    note: "32,315,093, plus dust, on November 18, 2024. Worth about $2,662 that day.",
  },
  {
    id: "anniversary",
    prompt: "What happened on $DEBT's first anniversary?",
    choices: [
      "30 million airdropped to holders",
      "The first burn",
      "150 million locked for a year, and an all-day Space",
      "The Genesis Merch mug sold out",
    ],
    answer: 2,
    note: "July 21, 2025. The lock has since opened; the tokens still sit in the project wallet.",
  },
];
