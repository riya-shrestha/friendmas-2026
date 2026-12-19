// Tier ladder shared by the server and the browser. No server imports here.

export type TierKey = "slush" | "snowball" | "icicle" | "deep_freeze" | "snowflake";

export const TIERS: readonly { key: TierKey; name: string; short: string; points: number; blurb: string }[] = [
  { key: "slush", name: "Slush", short: "Slush", points: 10, blurb: "Everyone says it" },
  { key: "snowball", name: "Snowball", short: "Snowball", points: 30, blurb: "A few people say it" },
  { key: "icicle", name: "Icicle", short: "Icicle", points: 60, blurb: "Only a couple do" },
  { key: "deep_freeze", name: "Deep Freeze", short: "Deep Freeze", points: 85, blurb: "Very rare" },
  { key: "snowflake", name: "One-of-a-Kind Snowflake", short: "Snowflake", points: 100, blurb: "One hidden answer per prompt" },
];

export const PROMPT_COUNT = 7;
export const MAX_ANSWER_CHARS = 60;
export const SLOT_COUNT = 3;
/** Seconds per prompt. The server may shorten it with CHRILLION_ROUND_SECONDS (tests only). */
export const DEFAULT_ROUND_SECONDS = 30;

export function tierInfo(key: TierKey) {
  const t = TIERS.find((x) => x.key === key);
  if (!t) throw new Error(`unknown tier ${key}`);
  return t;
}

export function isTierKey(s: unknown): s is TierKey {
  return TIERS.some((t) => t.key === s);
}

/**
 * Rule for a valid answer that is not on the list for its prompt: it scores Deep Freeze.
 * Nobody in the frozen data said it, so it is at least as rare as the rarest listed answer.
 */
export const UNLISTED_TIER: TierKey = "deep_freeze";
