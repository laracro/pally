// Registry of word lists and courses.
//
// Every word list pairs one language with English. Each list makes two courses:
//   pt     English speakers learning Portuguese (see a Portuguese word, answer in English)
//   en-pt  Portuguese speakers learning English (see an English word, answer in Portuguese)
//
// To add a language: create src/data/<code>.js exporting `words` and `hard`,
// add it to LANGUAGES, and add its interface text in src/ui/i18n.js.

import { normalize } from '../core/answer.js';
import * as pt from './pt.js';
import * as fr from './fr.js';
import * as es from './es.js';

const toWords = (langId, rows, hard) =>
  rows.map(([term, article, pos, answers]) => ({
    id: `${langId}:${term}`,
    term,
    article,
    pos,
    answers,
    hard,
  }));

const build = (langId, data) => [...toWords(langId, data.words, false), ...toWords(langId, data.hard, true)];

/** Languages with a word list. `name` is the English name. */
export const LANGUAGES = {
  pt: {
    id: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    // Pally's colors for this language: body, shading, scarf
    palette: { body: '#34b27d', shade: '#1f8a5c', accent: '#f2c14e' },
    words: build('pt', pt),
  },
  fr: {
    id: 'fr',
    name: 'French',
    nativeName: 'Français',
    palette: { body: '#6b84f5', shade: '#4459c9', accent: '#ef5b6a' },
    words: build('fr', fr),
  },
  es: {
    id: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    palette: { body: '#f07a5a', shade: '#c4533a', accent: '#2fa89c' },
    words: build('es', es),
  },
};

export const LANGUAGE_IDS = Object.keys(LANGUAGES);

/** Languages a player can speak (and so answer in). */
export const SPEAKER_IDS = ['en', ...LANGUAGE_IDS];
export const NATIVE_NAMES = { en: 'English', ...Object.fromEntries(LANGUAGE_IDS.map((id) => [id, LANGUAGES[id].nativeName])) };

const ENGLISH_PALETTE = { body: '#e0607e', shade: '#b23f5c', accent: '#3d7be0' };

const withArticle = (w) => (w.article ? `${w.article}${w.article.endsWith('’') ? '' : ' '}${w.term}` : w.term);

/**
 * A word list turned around: show the English word, answer in `langId`.
 * Words that share an English meaning become one card that accepts all of
 * them (e.g. "house" accepts "a casa"), shown under the first one's meaning.
 */
export function reverseWords(langId, words) {
  const key = (english) => normalize(english, 'en');
  const byMeaning = new Map();
  for (const w of words) {
    for (const a of w.answers) {
      const k = key(a);
      if (!byMeaning.has(k)) byMeaning.set(k, []);
      byMeaning.get(k).push(w);
    }
  }
  const seen = new Set();
  const out = [];
  for (const w of words) {
    const k = key(w.answers[0]);
    if (seen.has(k)) continue;
    seen.add(k);
    const matches = byMeaning.get(k);
    out.push({
      id: `en-${langId}:${w.answers[0]}`,
      term: w.answers[0],
      article: '',
      pos: w.pos,
      answers: [...new Set(matches.map(withArticle))],
      hard: w.hard,
      answerLang: langId,
    });
  }
  return out;
}

/**
 * Courses: what you see on the card (`target`) and what you answer in (`speaker`).
 * Progress is kept per course id.
 */
export const COURSES = Object.fromEntries([
  ...LANGUAGE_IDS.map((id) => [id, { id, speaker: 'en', target: id, palette: LANGUAGES[id].palette, words: LANGUAGES[id].words }]),
  ...LANGUAGE_IDS.map((id) => [
    `en-${id}`,
    { id: `en-${id}`, speaker: id, target: 'en', palette: ENGLISH_PALETTE, words: reverseWords(id, LANGUAGES[id].words) },
  ]),
]);

export const COURSE_IDS = Object.keys(COURSES);

export const coursesFor = (speaker) => COURSE_IDS.filter((id) => COURSES[id].speaker === speaker);
