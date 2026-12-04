// Persistence. The web version keeps progress in localStorage; a mobile
// version would swap this file for AsyncStorage or similar.

import { createLanguageState } from './core/game.js';
import { newPlayerId } from './leaderboard.js';

// v2: endless runs + XP. Bump this when the saved shape changes incompatibly.
const KEY = 'pally:v2';

/**
 * @param {string[]} languageIds course ids (progress is kept per course)
 * @param {string} [speaker] the language the player answers in
 * @param {string} [activeLanguage] course to open first
 */
export function createAppState(languageIds, speaker = 'en', activeLanguage = languageIds[0]) {
  return {
    version: 1,
    speaker,
    activeLanguage,
    devDayOffset: 0, // dev tool: pretend it's N days later
    // Leaderboard identity: a random id for this browser and the chosen nickname.
    player: { id: newPlayerId(), nickname: '' },
    // Best run already sent to the leaderboard, per language.
    submitted: {},
    languages: Object.fromEntries(languageIds.map((id) => [id, createLanguageState()])),
  };
}

/**
 * Saved progress, or a fresh start for `defaults` (first visit only).
 * Saves from before speakers existed were English speakers.
 */
export function loadAppState(languageIds, defaults = {}) {
  const fresh = createAppState(languageIds, defaults.speaker, defaults.activeLanguage);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    return {
      ...fresh,
      speaker: 'en',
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
