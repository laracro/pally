// Tiny in-browser test runner for src/core. Open tests/index.html.
import { checkAnswer, normalize } from '../src/core/answer.js';
import { dayKey, addDays } from '../src/core/date.js';
import { stageIndexFor, stageProgress } from '../src/core/levels.js';
import {
  createLanguageState, ensureSession, submitAnswer, currentCard,
  currentStreak, wordCount, XP_HARD, NEW_WORD_WINDOW,
} from '../src/core/game.js';
import { LANGUAGES, COURSES, COURSE_IDS, SPEAKER_IDS, coursesFor } from '../src/data/languages.js';
import { STRINGS } from '../src/ui/i18n.js';
import { buildShareText, runSquares, sessionCards, shortDate } from '../src/core/share.js';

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
  eq(card.word.hard, false);
  eq(currentCard(ensureSession(createLanguageState(), words, D1), words).word.term, card.word.term, 'same day, same word:');
});

test('new words come in a different order each day, easy words first', () => {
  const firstWords = (day) => {
    let s = ensureSession(createLanguageState(), words, day);
    const terms = [];
    for (let i = 0; i < 6; i++) {
      const card = currentCard(s, words);
      terms.push(card.word.term);
      s = submitAnswer(s, words, card.word.answers[0], day).state;
    }
    return terms;
  };
  const days = Array.from({ length: 5 }, (_, i) => addDays(D1, i));
  const runs = days.map(firstWords);
  eq(new Set(runs.map((r) => r[0])).size > 1, true, 'word of the day varies by day:');
  eq(new Set(runs.map((r) => r.join())).size, days.length, 'every day deals its own sequence:');
  const early = new Set(words.filter((w) => !w.hard).slice(0, NEW_WORD_WINDOW).map((w) => w.term));
  eq(runs.every((r) => early.has(r[0])), true, 'a new player starts on an easy word:');
});

test('each language deals its own order of meanings', () => {
  const meanings = (langWords, day) => {
    let s = ensureSession(createLanguageState(), langWords, day);
    const out = [];
    for (let i = 0; i < 6; i++) {
      const card = currentCard(s, langWords);
      out.push(card.word.answers[0]);
      s = submitAnswer(s, langWords, card.word.answers[0], day).state;
    }
    return out.join();
  };
  for (let d = 0; d < 5; d++) {
    const day = addDays(D1, d);
    const runs = Object.values(LANGUAGES).map((L) => meanings(L.words, day));
    eq(new Set(runs).size, runs.length, `${day}: languages share a sequence:`);
  }
});

test('correct answer adds the word, earns XP and advances', () => {
  const s = ensureSession(createLanguageState(), words, D1);
  const { state, outcome } = submitAnswer(s, words, currentCard(s, words).word.answers[0], D1);
  eq(outcome.result, 'correct');
  eq(outcome.gained, 1);
  eq(wordCount(state), 1);
  eq(state.xp, 1);
  eq(state.session.index, 1);
  eq(state.session.status, 'playing');
});

test('runs are endless: 600 correct answers in a row keep going', () => {
  let s = ensureSession(createLanguageState(), words, D1);
  s = play(s, 600, D1);
  eq(s.session.status, 'playing');
  eq(s.session.index, 600);
  eq(s.bestRun, 600);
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

test('share: squares show correct, hard and the miss, 10 per row', () => {
  const cards = [
    ...Array.from({ length: 11 }, (_, i) => ({ hard: i % 3 === 2, missed: false })),
    { hard: false, missed: true },
  ];
  eq(runSquares(cards), '🟩🟩🟪🟩🟩🟪🟩🟩🟪🟩\n🟩🟥');
  eq(runSquares(Array.from({ length: 65 }, () => ({ hard: false, missed: false }))).split('\n')[0], '…5 more');
});

test('share: text from a real locked run, without revealing words', () => {
  let s = play(ensureSession(createLanguageState(), words, D1), 3, D1);
  s = submitAnswer(s, words, 'banana', D1).state;
  const cards = sessionCards(s.session, words);
  eq(cards.map((c) => [c.hard, c.missed]), [[false, false], [false, false], [true, false], [false, true]]);
  const text = buildShareText({
    languageName: 'Portuguese', day: D1, run: 3, xp: 5, cards,
    stageName: 'Hatchling', level: 2, url: 'https://example.com/pally/',
  });
  eq(text, [
    `Pally · Portuguese · ${shortDate(D1)}`,
    'Run: 3 correct · +5 XP',
    '🟩🟩🟪🟥',
    'Pally is a Hatchling (Level 2)',
    'Can you beat it? https://example.com/pally/',
  ].join('\n'));
  for (const id of s.session.seen) {
    const w = words.find((x) => x.id === id);
    if (text.includes(w.term)) throw new Error(`share text leaks ${w.term}`);
  }
  eq(buildShareText({ languageName: 'X', day: D1, run: 0, xp: 0, cards: [], stageName: 'Egg', level: 1, url: '' }).includes('is an Egg'), true);
});

test('answers in other languages: articles optional, apostrophes and œ forgiven', () => {
  eq(checkAnswer('casa', ['a casa'], 'pt').result, 'correct');
  eq(checkAnswer('A Casa', ['a casa'], 'pt').result, 'correct');
  eq(checkAnswer("l'eau", ['l’eau'], 'fr').result, 'correct');
  eq(checkAnswer('eau', ['l’eau'], 'fr').result, 'correct');
  eq(checkAnswer('coeur', ['le cœur'], 'fr').result, 'correct');
  eq(checkAnswer('asseoir', ['s’asseoir'], 'fr').result, 'correct');
  eq(checkAnswer('agua', ['el agua'], 'es').result, 'correct');
  eq(checkAnswer('perro', ['el gato'], 'es').result, 'wrong');
  eq(checkAnswer("o'clock", ['oclock']).result, 'correct', 'English still joins apostrophes:');
});

test('speakers of each language get an English course', () => {
  eq(coursesFor('en'), ['pt', 'fr', 'es']);
  for (const id of ['pt', 'fr', 'es']) {
    eq(coursesFor(id), [`en-${id}`]);
    const c = COURSES[`en-${id}`];
    eq([c.speaker, c.target], [id, 'en']);
    eq(new Set(c.words.map((w) => w.id)).size, c.words.length, `${id}: ids unique:`);
    eq(c.words.every((w) => w.answers.length && w.answerLang === id), true);
    eq(c.words.filter((w) => w.hard).length > 50, true, `${id}: has hard words:`);
  }
  const house = COURSES['en-pt'].words.find((w) => w.term === 'house');
  eq(house.answers.includes('a casa'), true);
  eq(SPEAKER_IDS, ['en', 'pt', 'fr', 'es']);
});

test('a Portuguese speaker plays English cards and answers in Portuguese', () => {
  const words = COURSES['en-pt'].words;
  let s = ensureSession(createLanguageState(), words, D1);
  const card = currentCard(s, words);
  eq(card.word.answerLang, 'pt');
  const bare = card.word.answers[0].replace(/^(o|a|os|as) /, '');
  const r = submitAnswer(s, words, bare, D1);
  eq(r.outcome.result, 'correct', `"${bare}" for "${card.word.term}":`);
  s = submitAnswer(r.state, words, 'banana', D1).state;
  eq(s.session.status, 'locked');
  eq(new Set(COURSE_IDS).size, 6);
});

test('every interface language has every text, stage and part of speech', () => {
  const keys = Object.keys(STRINGS.en).sort();
  const pos = [...new Set(Object.values(LANGUAGES).flatMap((L) => L.words.map((w) => w.pos)))];
  for (const [id, t] of Object.entries(STRINGS)) {
    eq(Object.keys(t).sort(), keys, `${id} keys:`);
    eq(t.stages.length, 6, `${id} stages:`);
    eq(pos.every((p) => t.pos[p]), true, `${id} parts of speech:`);
    eq(SPEAKER_IDS.every((s) => t.languageNames[s]), true, `${id} language names:`);
    eq(typeof t.correctAnswers(2), 'string');
  }
});

test('share text in Portuguese', () => {
  const text = buildShareText({
    languageName: 'Inglês', day: D1, run: 2, xp: 2,
    cards: [{ hard: false, missed: false }, { hard: false, missed: false }, { hard: false, missed: true }],
    stageName: 'Filhote', level: 2, url: 'https://example.com/pally/?speak=pt', labels: STRINGS.pt.shareLabels,
  });
  const lines = text.split('\n');
  eq(lines[0].startsWith('Pally · Inglês · 1'), true, lines[0]);
  eq(lines.slice(1), ['Sequência: 2 acertos · +2 XP', '🟩🟩🟥', 'Meu Pally: Filhote (nível 2)', 'Consegue me superar? https://example.com/pally/?speak=pt']);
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
