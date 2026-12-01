// Tiny in-browser test runner for src/core. Open tests/index.html.
import { checkAnswer, normalize } from '../src/core/answer.js';
import { dayKey, addDays } from '../src/core/date.js';
import { stageIndexFor, stageProgress } from '../src/core/levels.js';
import {
  createLanguageState, ensureSession, submitAnswer, currentCard,
  currentStreak, wordCount, XP_HARD,
} from '../src/core/game.js';
import { LANGUAGES } from '../src/data/languages.js';

const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, error: e.message }); }
}
function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg} expected ${b}, got ${a}`);
}

const words = LANGUAGES.pt.words;
const D1 = '2026-12-01';

test('normalize strips case, accents, punctuation, leading "to"', () => {
  eq(normalize('  To Eat! '), 'eat');
  eq(normalize('Café'), 'cafe');
  eq(normalize('the House'), 'house');
});

test('checkAnswer: exact, alternate, close and wrong', () => {
  eq(checkAnswer('house', ['house', 'home']).result, 'correct');
  eq(checkAnswer('Home', ['house', 'home']).result, 'correct');
  eq(checkAnswer('eat', ['to eat']).result, 'correct');
  eq(checkAnswer('thnks', ['thank you', 'thanks']).result, 'close');
  eq(checkAnswer('dog', ['cat']).result, 'wrong');
  eq(checkAnswer('cta', ['cat']).result, 'wrong', 'short words get no typo allowance:');
  eq(checkAnswer('', ['cat']).result, 'wrong');
});

test('dates: dayKey and addDays across month boundary', () => {
  eq(dayKey(new Date(2026, 11, 31), 1), '2027-01-01');
  eq(addDays('2026-03-01', -1), '2026-02-28');
});

test('levels: XP thresholds grow', () => {
  eq(stageIndexFor(0), 0);
  eq(stageIndexFor(4), 0);
  eq(stageIndexFor(5), 1);
  eq(stageIndexFor(40), 2);
  eq(stageIndexFor(9999), 5);
  eq(stageProgress(10).remaining, 30);
});

// Answers every card correctly until `n` correct answers (or the run ends).
function play(state, n, day) {
  for (let i = 0; i < n; i++) {
    const card = currentCard(state, words);
    if (!card) break;
    state = submitAnswer(state, words, card.word.answers[0], day).state;
  }
  return state;
}

test('run starts with the word of the day', () => {
  const s = ensureSession(createLanguageState(), words, D1);
  const card = currentCard(s, words);
  eq(card.isWordOfTheDay, true);
  eq(card.word.term, 'casa');
});

test('correct answer adds the word, earns XP and advances', () => {
  const s = ensureSession(createLanguageState(), words, D1);
  const { state, outcome } = submitAnswer(s, words, 'house', D1);
  eq(outcome.result, 'correct');
  eq(outcome.gained, 1);
  eq(wordCount(state), 1);
  eq(state.xp, 1);
  eq(state.session.index, 1);
  eq(state.session.status, 'playing');
});

test('runs are endless: 300 correct answers in a row keep going', () => {
  let s = ensureSession(createLanguageState(), words, D1);
  s = play(s, 300, D1);
  eq(s.session.status, 'playing');
  eq(s.session.index, 300);
  eq(s.bestRun, 300);
  eq(wordCount(s), words.length, 'every word learned along the way:');
});

test('every 3rd card is a hard word worth 3 XP', () => {
  let s = ensureSession(createLanguageState(), words, D1);
  s = play(s, 2, D1);
  const card = currentCard(s, words);
  eq(card.hard, true);
  const { state, outcome } = submitAnswer(s, words, card.word.answers[0], D1);
  eq(outcome.gained, XP_HARD);
  eq(state.xp, 2 + XP_HARD);
  const kinds = [];
  let t = state;
  for (let i = 3; i < 12; i++) { kinds.push(currentCard(t, words).hard); t = play(t, 1, D1); }
  eq(kinds, [false, false, true, false, false, true, false, false, true]);
});

test('reviews appear on later days', () => {
  let s = play(ensureSession(createLanguageState(), words, D1), 10, D1);
  s = ensureSession(s, words, addDays(D1, 1));
  s = play(s, 4, addDays(D1, 1));
  eq(currentCard(s, words).kind, 'review', '5th card of day 2:');
});

test('wrong answer ends the run until tomorrow', () => {
  let s = ensureSession(createLanguageState(), words, D1);
  s = play(s, 3, D1);
  const { state, outcome } = submitAnswer(s, words, 'banana', D1);
  eq(outcome.result, 'wrong');
  eq(state.session.status, 'locked');
  eq(currentCard(state, words), null);
  eq(submitAnswer(state, words, 'house', D1).outcome, null, 'cannot answer while locked:');
  eq(state.bestRun, 3);
  eq(ensureSession(state, words, addDays(D1, 1)).session.status, 'playing');
});

test('evolution is slow: hatching takes 5 XP', () => {
  let s = ensureSession(createLanguageState(), words, D1);
  let evolvedAt = null;
  for (let i = 0; i < 6 && evolvedAt === null; i++) {
    const card = currentCard(s, words);
    const r = submitAnswer(s, words, card.word.answers[0], D1);
    if (r.outcome.evolved) evolvedAt = r.state.xp;
    s = r.state;
  }
  eq(evolvedAt >= 5 && evolvedAt < 8, true, `hatched at ${evolvedAt} XP:`);
});

test('the same day replays the same cards', () => {
  const a = play(ensureSession(createLanguageState(), words, D1), 20, D1).session.seen;
  const b = play(ensureSession(createLanguageState(), words, D1), 20, D1).session.seen;
  eq(a, b);
});

test('streak counts consecutive days and resets after a gap', () => {
  let s = play(ensureSession(createLanguageState(), words, D1), 1, D1);
  const d2 = addDays(D1, 1);
  s = play(ensureSession(s, words, d2), 1, d2);
  eq(currentStreak(s.streak, d2), 2);
  eq(currentStreak(s.streak, addDays(D1, 4)), 0);
});

test('every word has an id, term and at least one answer; lists are big enough', () => {
  for (const L of Object.values(LANGUAGES)) {
    if (L.words.filter((w) => w.hard).length < 30) throw new Error(`${L.id}: too few hard words`);
    if (L.words.length < 150) throw new Error(`${L.id}: only ${L.words.length} words`);
    const ids = new Set();
    for (const w of L.words) {
      if (!w.term || !w.answers.length) throw new Error(`bad word ${w.id}`);
      if (ids.has(w.id)) throw new Error(`duplicate ${w.id}`);
      ids.add(w.id);
    }
  }
});

const failed = results.filter((r) => !r.ok);
document.getElementById('summary').innerHTML =
  `<p class="${failed.length ? 'fail' : 'pass'}">${results.length - failed.length}/${results.length} passed</p>`;
document.getElementById('results').innerHTML = results
  .map((r) => `<li class="${r.ok ? 'pass' : 'fail'}">${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `<pre>${r.error}</pre>`}</li>`)
  .join('');
window.__testResults = { total: results.length, failed };
