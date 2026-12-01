// Persistence. The web version keeps progress in localStorage; a mobile
// version would swap this file for AsyncStorage or similar.

import { createLanguageState } from './core/game.js';

// v2: endless runs + XP. Bump this when the saved shape changes incompatibly.
const KEY = 'pally:v2';

export function createAppState(languageIds) {
  return {
    version: 1,
    activeLanguage: languageIds[0],
    devDayOffset: 0, // dev tool: pretend it's N days later
    languages: Object.fromEntries(languageIds.map((id) => [id, createLanguageState()])),
  };
}

export function loadAppState(languageIds) {
  const fresh = createAppState(languageIds);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    return {
      ...fresh,
      ...saved,
      activeLanguage: languageIds.includes(saved.activeLanguage) ? saved.activeLanguage : fresh.activeLanguage,
      languages: { ...fresh.languages, ...saved.languages },
    };
  } catch {
    return fresh;
  }
}

export function saveAppState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode etc.); the game still works this session.
  }
}
