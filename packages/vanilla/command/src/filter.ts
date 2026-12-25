const MATCH = 1;
const WORD_START = 3;
// Above WORD_START, so a typed prefix beats initials; below twice WORD_START, so "nf" prefers
// "New File" to "Info".
const CONSECUTIVE = 4;

/** Lowercases, strips accents and trims, so `creacion` finds `Creación`. */
export function normalizeText(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
}

function isWordStart(chars: string[], index: number): boolean {
  const previous = chars[index - 1];
  if (previous === undefined || /\s/u.test(previous)) return true;
  return /[\p{L}\p{N}]/u.test(chars[index]) && !/[\p{L}\p{N}]/u.test(previous);
}

/**
 * Scores `text` when it contains every character of `query` in order, ignoring whitespace in the
 * query. Returns the score of the best alignment, or `0` when there is no match.
 */
export function fuzzyScore(text: string, query: string): number {
  const needle = Array.from(normalizeText(query).replace(/\s+/gu, ""));
  if (needle.length === 0) return 1;
  const chars = Array.from(normalizeText(text));

  // scores[i]: best score of the query so far with its last character matched at chars[i].
  let scores: number[] = [];
  needle.forEach((needleChar, needleIndex) => {
    const previousScores = scores;
    let bestBefore = -Infinity;
    scores = chars.map((char, i) => {
      const adjacent = i > 0 && needleIndex > 0 ? previousScores[i - 1] : -Infinity;
      bestBefore = Math.max(bestBefore, adjacent);
      if (char !== needleChar) return -Infinity;

      const own = MATCH + (isWordStart(chars, i) ? WORD_START : 0);
      // An earlier first match adds at most 1, the smallest step of the other bonuses.
      if (needleIndex === 0) return own + 1 / (i + 1);
      return own + Math.max(bestBefore, adjacent + CONSECUTIVE);
    });
  });

  return Math.max(0, ...scores);
}

/** Returns `1` when `text` contains `query` as a contiguous substring, otherwise `0`. */
export function exactScore(text: string, query: string): number {
  return normalizeText(text).includes(normalizeText(query)) ? 1 : 0;
}
