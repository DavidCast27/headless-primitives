const MATCH = 1;
const WORD_START = 3;
// Above WORD_START, so a typed prefix beats initials; below twice WORD_START, so "nf" prefers
// "New File" to "Info".
const CONSECUTIVE = 4;

export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

/** Lowercases, strips accents, trims and collapses whitespace, so `creacion` finds `Creación`. */
export function normalizeText(text: string): string {
  return collapseWhitespace(text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""));
}

function isWordStart(chars: string[], index: number): boolean {
  const previous = chars[index - 1];
  if (previous === undefined || /\s/u.test(previous)) return true;
  return /[\p{L}\p{N}]/u.test(chars[index]) && !/[\p{L}\p{N}]/u.test(previous);
}

/**
 * Scores `text` when it contains every character of `query` in order. Whitespace in the query is
 * not required in the text, but keeps a run going when both have it. Returns the score of the best
 * alignment, or `0` when there is no match.
 */
export function fuzzyScore(text: string, query: string): number {
  const queryChars = Array.from(normalizeText(query));
  if (queryChars.length === 0) return 1;
  const chars = Array.from(normalizeText(text));

  // scores[i]: best score of the query so far with its last character matched at chars[i].
  let scores: number[] = [];
  queryChars.forEach((queryChar, queryIndex) => {
    if (queryChar === " ") return;
    const afterSpace = queryChars[queryIndex - 1] === " ";
    const previousScores = scores;
    let bestBefore = -Infinity;
    scores = chars.map((char, i) => {
      bestBefore = Math.max(bestBefore, previousScores[i - 1] ?? -Infinity);
      if (char !== queryChar) return -Infinity;

      const own = MATCH + (isWordStart(chars, i) ? WORD_START : 0);
      // An earlier first match adds at most 1, the smallest step of the other bonuses.
      if (queryIndex === 0) return own + 1 / (i + 1);

      const runEnd = afterSpace && chars[i - 1] === " " ? i - 2 : i - 1;
      const run = previousScores[runEnd] ?? -Infinity;
      return own + Math.max(bestBefore, run + CONSECUTIVE);
    });
  });

  return Math.max(0, ...scores);
}

/** Returns `1` when `text` contains `query` as a contiguous substring, otherwise `0`. */
export function exactScore(text: string, query: string): number {
  return normalizeText(text).includes(normalizeText(query)) ? 1 : 0;
}
