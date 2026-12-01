// Answer checking. Forgiving about case, accents, punctuation and leading
// "to / the / a / an", and allows one typo on longer words ("close enough").

const LEADING_WORDS = /^(to|the|a|an) /;

export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(LEADING_WORDS, '');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Minimum answer length before a one-letter typo is forgiven. */
export const TYPO_MIN_LENGTH = 4;

/**
 * @param {string} input what the player typed
 * @param {string[]} answers accepted English answers
 * @returns {{result: 'correct'|'close'|'wrong', matched: string}}
 */
export function checkAnswer(input, answers) {
  const typed = normalize(input);
  if (typed) {
    for (const a of answers) {
      if (normalize(a) === typed) return { result: 'correct', matched: a };
    }
    for (const a of answers) {
      const na = normalize(a);
      if (na.length >= TYPO_MIN_LENGTH && levenshtein(na, typed) <= 1) {
        return { result: 'close', matched: a };
      }
    }
  }
  return { result: 'wrong', matched: answers[0] };
}
