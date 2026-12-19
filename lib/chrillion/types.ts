import type { TierKey } from "./game";

export type SlotStatus = "empty" | "skipped" | "counted" | "unused";
export interface SlotResult {
  text: string;
  status: SlotStatus;
}

/** How the counted answer was found. */
/** "unchecked": the judge could not answer, so the typed text counts as an unlisted answer. */
export type Source = "list" | "alias" | "unlisted" | "unchecked";

export interface AnswerOut {
  index: number;
  promptId: string;
  tier: TierKey | null;
  points: number;
  /** Counted answer text: the list entry, or the typed text for an unlisted answer. */
  answer: string | null;
  countedIndex: number;
  source: Source | null;
  slots: SlotResult[];
}

export interface PromptInfo {
  id: string;
  /** "Name a Christmas movie". */
  line: string;
  detail?: string;
}

export type Phase = "join" | "between" | "answering" | "done";

export interface StateOut {
  player: { id: number; name: string } | null;
  phase: Phase;
  prompts: PromptInfo[];
  /** Index of the next prompt to answer (7 when finished). */
  index: number;
  durationMs: number;
  /** Time left on the current prompt, or null when no prompt is running. */
  remainingMs: number | null;
  total: number;
  answers: AnswerOut[];
}

export interface BoardEntry {
  rank: number;
  id: number;
  name: string;
  total: number;
  tiers: (TierKey | null)[];
}

export interface Bucket {
  from: number;
  to: number;
  count: number;
}

export interface BoardOut {
  count: number;
  top3: BoardEntry[];
  buckets: Bucket[];
  /** Middle total of finished players, or null when nobody finished. */
  median: number | null;
}

export interface ResultsOut {
  me: { id: number; name: string; total: number; rank: number; higherThanPct: number | null };
  answers: (AnswerOut & { higherThanPct: number | null })[];
  board: BoardOut;
}
