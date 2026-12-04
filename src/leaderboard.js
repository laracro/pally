// Online leaderboard client. Talks to Supabase's REST API with plain fetch,
// so there are no dependencies. Tables and permissions: supabase/setup.sql.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const LEADERBOARD_SIZE = 10;
export const NICKNAME_MAX = 20;

export const isLeaderboardEnabled = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

function headers() {
  const h = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  // Legacy "anon" keys are JWTs and also go in Authorization; new publishable keys don't.
  if (SUPABASE_KEY.startsWith('eyJ')) h.Authorization = `Bearer ${SUPABASE_KEY}`;
  return h;
}

export function cleanNickname(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, NICKNAME_MAX);
}

export function newPlayerId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Top players by best run for one language. */
export async function fetchLeaderboard(language) {
  const params = new URLSearchParams({
    select: 'nickname,best_run',
    language: `eq.${language}`,
    order: 'best_run.desc,updated_at.asc',
    limit: String(LEADERBOARD_SIZE),
  });
  const res = await fetch(`${SUPABASE_URL}/rest/v1/leaderboard?${params}`, { headers: headers() });
  if (!res.ok) throw new Error(`Leaderboard request failed (${res.status})`);
  return res.json();
}

/** Records a best run. The server keeps the higher of the old and new value. */
export async function submitScore({ playerId, nickname, language, bestRun }) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_score`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      p_player: playerId,
      p_nickname: nickname,
      p_language: language,
      p_best_run: bestRun,
    }),
  });
  if (!res.ok) throw new Error(`Score submit failed (${res.status})`);
}
