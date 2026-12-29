import { create } from "zustand";
import { persist } from "zustand/middleware";

export type MarkId = "slash" | "ring" | "file" | "bar";

export type Dossier = {
  handle: string;
  mark: MarkId;
  line: string;
  createdAt: string;
};

type Flags = {
  downloaded: number;
  drafted: number;
  dodgerRuns: number;
  triviaClears: number;
  recordsOpened: string[];
};

type HqState = {
  dossier: Dossier | null;
  dodgerBest: number;
  triviaBest: number;
  flags: Flags;
  sign: (draft: Omit<Dossier, "createdAt">) => void;
  clearDossier: () => void;
  noteDownload: () => void;
  noteDraft: () => void;
  noteDodger: (score: number) => void;
  noteTrivia: (score: number) => void;
  noteRecord: (slug: string) => void;
};

const emptyFlags = (): Flags => ({
  downloaded: 0,
  drafted: 0,
  dodgerRuns: 0,
  triviaClears: 0,
  recordsOpened: [],
});

export const useHq = create<HqState>()(
  persist(
    (set) => ({
      dossier: null,
      dodgerBest: 0,
      triviaBest: 0,
      flags: emptyFlags(),
      sign: (draft) =>
        set({
          dossier: {
            handle: draft.handle.trim(),
            mark: draft.mark,
            line: draft.line.trim(),
            createdAt: new Date().toISOString(),
          },
        }),
      clearDossier: () => set({ dossier: null }),
      noteDownload: () =>
        set((s) => ({ flags: { ...s.flags, downloaded: s.flags.downloaded + 1 } })),
      noteDraft: () =>
        set((s) => ({ flags: { ...s.flags, drafted: s.flags.drafted + 1 } })),
      noteDodger: (score) =>
        set((s) => ({
          dodgerBest: Math.max(s.dodgerBest, score),
          flags: { ...s.flags, dodgerRuns: s.flags.dodgerRuns + 1 },
        })),
      noteTrivia: (score) =>
        set((s) => ({
          triviaBest: Math.max(s.triviaBest, score),
          flags: { ...s.flags, triviaClears: s.flags.triviaClears + 1 },
        })),
      noteRecord: (slug) =>
        set((s) => ({
          flags: {
            ...s.flags,
            recordsOpened: s.flags.recordsOpened.includes(slug)
              ? s.flags.recordsOpened
              : [...s.flags.recordsOpened, slug],
          },
        })),
    }),
    { name: "debt-hq-v1", skipHydration: true },
  ),
);

export function hydrateHq() {
  void useHq.persist.rehydrate();
}

export type Achievement = {
  id: string;
  title: string;
  detail: string;
  earned: boolean;
};

export function listAchievements(state: Pick<HqState, "dossier" | "flags" | "triviaBest" | "dodgerBest">): Achievement[] {
  const f = state.flags;
  return [
    {
      id: "signed",
      title: "Signed the book",
      detail: "Opened a dossier. The wall has a name.",
      earned: Boolean(state.dossier),
    },
    {
      id: "archivist",
      title: "Took a file",
      detail: "Downloaded something from the Arsenal.",
      earned: f.downloaded > 0,
    },
    {
      id: "draft",
      title: "Wrote it down",
      detail: "Generated a Desk draft instead of staring at a blank post.",
      earned: f.drafted > 0,
    },
    {
      id: "glitch",
      title: "Dodged the rain",
      detail: "Finished a run of Glyph Rain.",
      earned: f.dodgerRuns > 0,
    },
    {
      id: "thursday",
      title: "Sat the exam",
      detail: "Cleared a trivia round.",
      earned: f.triviaClears > 0,
    },
    {
      id: "sharp",
      title: "Sharp",
      detail: "Scored 8 or better on trivia.",
      earned: state.triviaBest >= 8,
    },
    {
      id: "reader",
      title: "Read the file",
      detail: "Opened three entries in the Record.",
      earned: f.recordsOpened.length >= 3,
    },
    {
      id: "year",
      title: "Still here",
      detail: "A dossier that has been on this device for 30 days.",
      earned: Boolean(
        state.dossier &&
          Date.now() - new Date(state.dossier.createdAt).getTime() > 30 * 86_400_000,
      ),
    },
  ];
}
