export type AnswerRow = readonly [answer: string, tier: string, p: number, depth: number];

/** Lowercase, trim, strip accents and punctuation, collapse spaces, drop a leading "the ", "a " or "an ". */
export function normalize(s: string): string {
  let t = s
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}\s]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  t = t.replace(/^(the|a|an)\s+/, "");
  return t;
}

/** True if the Damerau-Levenshtein distance (optimal string alignment) between a and b is at most 1. */
function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // substitution
    return (
      i + 1 < la && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
    ); // adjacent transposition
  }
  if (la > lb) return a.slice(i + 1) === b.slice(i); // deletion
  return b.slice(i + 1) === a.slice(i); // insertion
}

/**
 * Find the row for an input. Exact normalized match first. Otherwise a fuzzy match
 * (distance 1) only when the input has at least 6 characters and exactly one row is within distance 1.
 */
export function findAnswer<T extends readonly (string | number)[]>(
  promptAnswers: readonly T[],
  input: string,
): T | null {
  const n = normalize(input);
  if (!n) return null;
  const norms = promptAnswers.map((r) => normalize(String(r[0])));
  const exact = norms.indexOf(n);
  if (exact >= 0) return promptAnswers[exact];
  if (n.length < 6) return null;
  let hit = -1;
  for (let i = 0; i < norms.length; i++) {
    if (withinOne(n, norms[i])) {
      if (hit >= 0) return null;
      hit = i;
    }
  }
  return hit >= 0 ? promptAnswers[hit] : null;
}
