export type TriviaQuestion = {
  id: string;
  prompt: string;
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  note: string;
};

export const trivia: TriviaQuestion[] = [
  {
    id: "phrase",
    prompt: "What does the project say $DEBT stands for?",
    choices: [
      "Decentralized Exchange for Borrowed Tokens",
      "Don't Ever Believe Them",
      "Digital Estate Backed Treasury",
      "Drop Everything, Buy Tokens",
    ],
    answer: 1,
    note: "The phrase is the identity. The ticker is the costume.",
  },
  {
    id: "chain",
    prompt: "Which chain is this $DEBT on?",
    choices: ["Ethereum", "Bitcoin", "Solana", "Base"],
    answer: 2,
    note: "Mint ends in pump. That is a Solana Pump.fun birthmark.",
  },
  {
    id: "when",
    prompt: "When did the project launch?",
    choices: ["January 2023", "July 21, 2024", "April 2025", "The date changes with the chart"],
    answer: 1,
    note: "July 21, 2024. Age is a fact. 'Early' is a mood.",
  },
  {
    id: "tax",
    prompt: "What buy/sell tax does the project claim?",
    choices: ["5% / 5%", "1% / 1%", "0% / 0%", "A tax that funds the website"],
    answer: 2,
    note: "Claimed, and checkable. A website repeating it is not the check.",
  },
  {
    id: "mcap",
    prompt: "Market cap, in one honest sentence, is…",
    choices: [
      "The price the token is guaranteed to revisit",
      "Price times supply — a size, not a promise",
      "How much the founder is allowed to sell",
      "The same number as liquidity",
    ],
    answer: 1,
    note: "The Desk calculator multiplies. It does not predict.",
  },
  {
    id: "lp",
    prompt: "A burned liquidity pool means…",
    choices: [
      "The price can never go down",
      "That liquidity token was sent somewhere it cannot be pulled back by the deployer",
      "The project is insured",
      "Holders get a dividend",
    ],
    answer: 1,
    note: "It removes one kind of rug. It does not remove boredom, or sellers.",
  },
  {
    id: "renounce",
    prompt: "A renounced mint authority means the project…",
    choices: [
      "Can no longer inflate supply with that authority",
      "Is legally a company",
      "Will list on a major exchange",
      "Owes you a refund",
    ],
    answer: 0,
    note: "Authorities are specific. 'Safe' is not an authority.",
  },
  {
    id: "bond",
    prompt: "When did $DEBT bond, according to the Record?",
    choices: ["July 21, 2024", "November 11, 2024", "November 17, 2024", "Whenever the chart's age string says"],
    answer: 2,
    note: "November 17, 2024. The pair is the evidence. November 11 is not the date.",
  },
  {
    id: "burn",
    prompt: "What did the November 18, 2024 burn remove?",
    choices: [
      "The whole supply",
      "32,315,093 tokens, plus dust",
      "Nothing. It was only a lock.",
      "Half the liquidity pool",
    ],
    answer: 1,
    note: "Worth about $2,662 that day. Not whatever those tokens would fetch now.",
  },
  {
    id: "anniversary",
    prompt: "What does the Record say happened on the first anniversary?",
    choices: [
      "The mint was created",
      "150 million was locked for a year, beside an all-day Space",
      "The coffee went on sale",
      "A buyback",
    ],
    answer: 1,
    note: "July 21, 2025. The lock has since opened. The tokens still sit in the project wallet.",
  },
];
