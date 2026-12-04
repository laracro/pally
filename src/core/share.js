// Spoiler-free summary of a finished run, for sharing (like a Wordle grid).
// Pure: the UI decides whether to copy it or open the share sheet.

export const SQUARE = { correct: '🟩', hard: '🟪', miss: '🟥' };
export const SQUARES_PER_ROW = 10;
export const MAX_SQUARES = 60;

/** 'correct' | 'hard' | 'miss', for a card from sessionCards */
export const cardKind = (c) => (c.missed ? 'miss' : c.hard ? 'hard' : 'correct');

/**
 * @param {{ hard: boolean, missed: boolean }[]} cards in the order they were played
 */
export function runSquares(cards) {
  const shown = cards.length > MAX_SQUARES ? cards.slice(-MAX_SQUARES) : cards;
  const squares = shown.map((c) => SQUARE[cardKind(c)]);
  const rows = [];
  for (let i = 0; i < squares.length; i += SQUARES_PER_ROW) {
    rows.push(squares.slice(i, i + SQUARES_PER_ROW).join(''));
  }
  if (cards.length > MAX_SQUARES) rows.unshift(`…${cards.length - MAX_SQUARES} more`);
  return rows.join('\n');
}

/** "2026-12-03" → "3 Dec" (or "3 de dez." with locale 'pt-BR') */
export function shortDate(dayKey, locale = 'en-GB') {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

/**
 * Cards of today's run from session state: every card seen, the last one
 * missed if the run ended on a wrong answer.
 */
export function sessionCards(session, words) {
  const byId = new Map(words.map((w) => [w.id, w]));
  return session.seen.map((id, i) => ({
    hard: Boolean(byId.get(id)?.hard),
    missed: session.status === 'locked' && i === session.seen.length - 1,
  }));
}

/** English wording; the UI passes its own for other languages (src/ui/i18n.js). */
export const SHARE_LABELS_EN = {
  locale: 'en-GB',
  runLine: (run, xp) => `Run: ${run} correct · +${xp} XP`,
  stageLine: (stage, level) => `Pally is ${/^[aeiou]/i.test(stage) ? 'an' : 'a'} ${stage} (Level ${level})`,
  cta: (url) => `Can you beat it? ${url}`,
};

export function buildShareText({ languageName, day, run, xp, cards, stageName, level, url, labels = SHARE_LABELS_EN }) {
  return [
    `Pally · ${languageName} · ${shortDate(day, labels.locale)}`,
    labels.runLine(run, xp),
    runSquares(cards),
    labels.stageLine(stageName, level),
    labels.cta(url),
  ].join('\n');
}
