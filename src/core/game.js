// The game rules. Pure functions only: each takes state and returns new state,
// so this file can be reused as-is by a future mobile app.
//
// Daily loop, per language:
//   * Each day is one endless run. It opens with the Word of the Day and keeps
//     going, card after card, until you get one wrong.
//   * Every HARD_EVERY-th card is a hard word, worth more XP.
//   * Every REVIEW_EVERY-th card revisits a word already in your dictionary.
//   * A correct new word joins your dictionary. Every correct answer earns XP,
//     and XP is what makes Pally evolve (see levels.js).
//   * One wrong answer locks the run until tomorrow.

import { checkAnswer } from './answer.js';
import { addDays } from './date.js';
import { hashString, seededRandom } from './random.js';
import { stageIndexFor } from './levels.js';

export const HARD_EVERY = 3; // cards 3, 6, 9, … are hard
export const REVIEW_EVERY = 5; // cards 5, 10, 15, … are reviews (unless that slot is hard)
export const XP_NORMAL = 1;
export const XP_HARD = 3;
// New words come from the next NEW_WORD_WINDOW unlearned words of a list, picked
// by the day's seed: the order changes daily but easy words still come first.
export const NEW_WORD_WINDOW = 30;

/**
 * @typedef {{ id: string, term: string, article?: string, pos: string, answers: string[], hard: boolean, answerLang?: string }} Word  (answerLang: language of the answers, 'en' if unset)
 * @typedef {{ wordId: string, kind: 'new'|'review', hard: boolean }} Card
 * @typedef {{ day: string, status: 'playing'|'locked'|'complete', index: number,
 *             current: Card|null, seen: string[], xp: number,
 *             missed: null | { wordId: string, input: string } }} Session
 * @typedef {{ dictionary: Record<string, { learnedOn: string }>, xp: number, bestRun: number,
 *             session: Session|null, streak: { count: number, lastDay: string|null } }} LanguageState
 */

/** @returns {LanguageState} */
export function createLanguageState() {
  return { dictionary: {}, xp: 0, bestRun: 0, session: null, streak: { count: 0, lastDay: null } };
}

export function wordCount(state) {
  return Object.keys(state.dictionary).length;
}

export const xpFor = (card) => (card.hard ? XP_HARD : XP_NORMAL);

/**
 * Chooses the card for position `index` of today's run. Deterministic for a
 * given day, position and history, so the same run replays the same way.
 * @returns {Card|null}
 */
export function pickCard(state, words, today, index, seen) {
  // Seeded by language too: the word lists run in parallel (casa, maison, …),
  // so a shared seed would deal the same meanings in every language.
  const lang = words[0]?.id.split(':')[0] ?? '';
  const rand = seededRandom(hashString(`${lang}:${today}#${index}`));
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const pickNew = (arr) => pick(arr.slice(0, NEW_WORD_WINDOW));
  const known = (w) => Boolean(state.dictionary[w.id]);
  const unseen = (w) => !seen.includes(w.id);
  const last = seen[seen.length - 1];

  const freshRegular = words.filter((w) => !w.hard && !known(w) && unseen(w));
  const freshHard = words.filter((w) => w.hard && !known(w) && unseen(w));
  const learned = words.filter(known);
  const learnedUnseen = learned.filter(unseen);
  const card = (w, kind) => ({ wordId: w.id, kind, hard: w.hard });

  const isHardSlot = index % HARD_EVERY === HARD_EVERY - 1;
  const isReviewSlot = !isHardSlot && index % REVIEW_EVERY === REVIEW_EVERY - 1;

  if (isHardSlot) {
    if (freshHard.length) return card(pickNew(freshHard), 'new');
    const hardLearned = learnedUnseen.filter((w) => w.hard);
    if (hardLearned.length) return card(pick(hardLearned), 'review');
  }
  if (isReviewSlot && learnedUnseen.length) return card(pick(learnedUnseen), 'review');
  if (freshRegular.length) return card(pickNew(freshRegular), 'new');
  if (freshHard.length) return card(pickNew(freshHard), 'new');
  if (learnedUnseen.length) return card(pick(learnedUnseen), 'review');
  // Every word learned and already seen today: keep the run going with repeats.
  const pool = learned.filter((w) => w.id !== last);
  if (pool.length) return card(pick(pool), 'review');
  if (learned.length) return card(learned[0], 'review');
  return null;
}

/** @returns {Session} */
export function buildSession(state, words, today) {
  const current = pickCard(state, words, today, 0, []);
  return {
    day: today,
    status: current ? 'playing' : 'complete',
    index: 0,
    current,
    seen: current ? [current.wordId] : [],
    xp: 0,
    missed: null,
  };
}

/** Starts a fresh run if there is none for today. */
export function ensureSession(state, words, today) {
  if (state.session && state.session.day === today) return state;
  return { ...state, session: buildSession(state, words, today) };
}

export function currentCard(state, words) {
  const s = state.session;
  if (!s || s.status !== 'playing' || !s.current) return null;
  return {
    ...s.current,
    word: words.find((w) => w.id === s.current.wordId),
    number: s.index + 1,
    isWordOfTheDay: s.index === 0 && s.current.kind === 'new',
  };
}

export function updateStreak(streak, today) {
  if (streak.lastDay === today) return streak;
  const count = streak.lastDay === addDays(today, -1) ? streak.count + 1 : 1;
  return { count, lastDay: today };
}

/** Streak as shown to the player (0 if they skipped a day). */
export function currentStreak(streak, today) {
  if (streak.lastDay === today || streak.lastDay === addDays(today, -1)) return streak.count;
  return 0;
}

export function submitAnswer(state, words, input, today) {
  const card = currentCard(state, words);
  if (!card) return { state, outcome: null };

  const check = checkAnswer(input, card.word.answers, card.word.answerLang);
  const streak = updateStreak(state.streak, today);

  if (check.result === 'wrong') {
    const session = { ...state.session, status: 'locked', missed: { wordId: card.wordId, input } };
    return {
      state: { ...state, session, streak },
      outcome: { ...check, card, gained: 0, evolved: false, run: session.index, newRecord: false },
    };
  }

  const gained = xpFor(card);
  const dictionary = state.dictionary[card.wordId]
    ? state.dictionary
    : { ...state.dictionary, [card.wordId]: { learnedOn: today } };
  const xp = state.xp + gained;
  const run = state.session.index + 1;
  const bestRun = Math.max(state.bestRun, run);

  const nextState = { ...state, dictionary, xp, bestRun, streak };
  const next = pickCard(nextState, words, today, run, state.session.seen);
  const session = {
    ...state.session,
    index: run,
    xp: state.session.xp + gained,
    current: next,
    seen: next ? [...state.session.seen, next.wordId] : state.session.seen,
    status: next ? 'playing' : 'complete',
  };

  return {
    state: { ...nextState, session },
    outcome: {
      ...check,
      card,
      gained,
      isNewWord: !state.dictionary[card.wordId],
      evolved: stageIndexFor(xp) > stageIndexFor(state.xp),
      run,
      newRecord: run > state.bestRun && state.bestRun > 0,
    },
  };
}
