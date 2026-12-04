// Answer checking. Forgiving about case, accents, punctuation and a leading
// article ("to / the / a / an" in English, "o / a", "le / l’", "el / la"…),
// and allows one typo on longer words ("close enough").

/** Leading words that can be left out, per answer language. */
const LEADING_WORDS = {
  en: /^(to|the|a|an) /,
  pt: /^(o|a|os|as|um|uma) /,
  fr: /^(le|la|les|l|un|une|se|s) /,
  es: /^(el|la|los|las|un|una) /,
};

export function normalize(text, lang = 'en') {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    // French elides with an apostrophe (l’eau, s’asseoir): keep the words apart.
    // English joins them (o'clock).
    .replace(/['’]/g, lang === 'fr' ? ' ' : '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(LEADING_WORDS[lang] ?? LEADING_WORDS.en, '');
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
 * @param {string[]} answers accepted answers
 * @param {string} [lang] language the answers are in ('en' by default)
 * @returns {{result: 'correct'|'close'|'wrong', matched: string}}
 */
export function checkAnswer(input, answers, lang = 'en') {
  const typed = normalize(input, lang);
  if (typed) {
    for (const a of answers) {
      if (normalize(a, lang) === typed) return { result: 'correct', matched: a };
    }
    for (const a of answers) {
      const na = normalize(a, lang);
      if (na.length >= TYPO_MIN_LENGTH && levenshtein(na, typed) <= 1) {
        return { result: 'close', matched: a };
      }
    }
  }
  return { result: 'wrong', matched: answers[0] };
}
