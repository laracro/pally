// Registry of playable languages. To add one: create src/data/<code>.js
// exporting `words` and `hard`, then add an entry here.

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
