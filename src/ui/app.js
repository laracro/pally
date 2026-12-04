// Web UI. Renders the whole screen from state on every change (simple and
// easy to follow); game rules live in src/core/.

import { COURSES, COURSE_IDS, SPEAKER_IDS, NATIVE_NAMES, coursesFor } from '../data/languages.js';
import { dayKey, msUntilNextDay, formatCountdown } from '../core/date.js';
import { stageProgress, STAGES } from '../core/levels.js';
import { ensureSession, currentCard, submitAnswer, currentStreak, wordCount, XP_HARD } from '../core/game.js';
import { loadAppState, saveAppState, createAppState } from '../storage.js';
import { renderPally } from './pally.js';
import { buildShareText, cardKind, sessionCards, shortDate, MAX_SQUARES } from '../core/share.js';
import { textFor } from './i18n.js';
import {
  isLeaderboardEnabled, fetchLeaderboard, submitScore, cleanNickname, NICKNAME_MAX,
} from '../leaderboard.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const isDev = ['localhost', '127.0.0.1'].includes(location.hostname) || params.has('dev');

// First visit: answer in the browser's language if Pally speaks it.
// A link can also pick it, e.g. ?speak=pt for Portuguese speakers learning English.
const browserLang = (navigator.language || 'en').slice(0, 2).toLowerCase();
const firstSpeaker = SPEAKER_IDS.includes(browserLang) ? browserLang : 'en';
let app = loadAppState(COURSE_IDS, { speaker: firstSpeaker, activeLanguage: coursesFor(firstSpeaker)[0] });
const linkSpeaker = params.get('speak');
if (SPEAKER_IDS.includes(linkSpeaker)) app = { ...app, speaker: linkSpeaker };
if (!coursesFor(app.speaker).includes(app.activeLanguage)) {
  app = { ...app, activeLanguage: coursesFor(app.speaker)[0] };
}
/** Transient UI state (not saved): the result of the last correct answer. */
let feedback = null;

const today = () => dayKey(new Date(), app.devDayOffset || 0);
const lang = () => COURSES[app.activeLanguage];
/** Interface text, in the language the player speaks. */
const T = () => textFor(app.speaker);
/** A course's name, as the player calls it ("Portuguese", or "inglês" for a Portuguese speaker). */
const courseName = (course = lang()) => T().languageNames[course.target];
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const stageName = (index) => T().stages[index].name;
const langState = () => app.languages[app.activeLanguage];

function setLangState(next) {
  app = { ...app, languages: { ...app.languages, [app.activeLanguage]: next } };
  saveAppState(app);
}

function refreshSession() {
  setLangState(ensureSession(langState(), lang().words, today()));
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const findWord = (id) => lang().words.find((w) => w.id === id);

function termHtml(word) {
  const article = word.article ? `<span class="article">${esc(word.article)}${word.article.endsWith('’') ? '' : ' '}</span>` : '';
  return `${article}${esc(word.term)}`;
}

// ---------- Rendering ----------

function render() {
  const L = lang();
  const t = T();
  document.documentElement.lang = app.speaker;
  const S = langState();
  const count = wordCount(S);
  const prog = stageProgress(S.xp);
  const streak = currentStreak(S.streak, today());

  root.style.setProperty('--lang', L.palette.body);
  root.style.setProperty('--lang-shade', L.palette.shade);
  root.style.setProperty('--lang-accent', L.palette.accent);

  root.innerHTML = `
    <header class="topbar">
      <div class="brand">Pally</div>
      <label class="speaker-picker">
        <span>${esc(t.iSpeak)}</span>
        <select id="speaker" aria-label="${esc(t.iSpeak)}">
          ${SPEAKER_IDS.map((id) => `<option value="${id}" ${id === app.speaker ? 'selected' : ''}>${esc(NATIVE_NAMES[id])}</option>`).join('')}
        </select>
      </label>
      <nav class="lang-tabs" aria-label="${esc(t.languageNav)}">
        ${coursesFor(app.speaker).map((id) => {
          const c = COURSES[id];
          const on = id === app.activeLanguage;
          return `<button class="lang-tab" data-action="lang" data-lang="${id}" aria-pressed="${on}"
            style="--tab:${c.palette.body}">${esc(NATIVE_NAMES[c.target])}</button>`;
        }).join('')}
      </nav>
      <div class="streak" title="${esc(t.streakTitle(courseName()))}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>
        <span>${streak}</span><span class="streak-label">${esc(t.dayStreak(streak))}</span>
      </div>
    </header>

    <main class="layout">
      <section class="panel pally-panel" aria-label="${esc(t.yourPally)}">
        <div class="pally-figure ${feedback?.evolved ? 'evolving' : ''}">
          ${renderPally(prog.index, L.palette, esc(`Pally, ${stageName(prog.index)}`))}
        </div>
        <div class="level-row">
          <span class="level-chip">${esc(t.level(prog.index + 1))}</span>
          <span class="stage-name">${esc(stageName(prog.index))}</span>
        </div>
        <p class="blurb">${esc(t.stages[prog.index].blurb)}</p>
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(prog.fraction * 100)}">
          <div class="progress-fill" style="width:${prog.fraction * 100}%"></div>
        </div>
        <div class="progress-label">
          ${prog.next ? t.xpUntil(prog.remaining, esc(stageName(prog.index + 1))) : esc(t.fullyEvolved)}
        </div>
        <ol class="stage-track" aria-label="${esc(t.evolutionStages)}">
          ${STAGES.map((s, i) => `<li class="${i <= prog.index ? 'reached' : ''}" title="${esc(stageName(i))}: ${s.min} XP"></li>`).join('')}
        </ol>
        <dl class="stats">
          <div><dt>${esc(t.statXp)}</dt><dd>${S.xp}</dd></div>
          <div><dt>${esc(t.statWords)}</dt><dd>${count}</dd></div>
          <div><dt>${esc(t.statBest)}</dt><dd>${S.bestRun}</dd></div>
        </dl>
      </section>

      <section class="panel card-panel" aria-live="polite">
        ${renderCardArea()}
      </section>

      ${isLeaderboardEnabled() ? `<section class="panel board-panel" id="board-panel" aria-live="polite">${boardHtml()}</section>` : ''}

      <section class="panel dictionary-panel">
        <div class="section-head">
          <h2>${esc(t.dictionaryTitle(courseName()))}</h2>
          <span class="muted">${esc(t.countOf(count, L.words.length))}</span>
        </div>
        ${renderDictionary()}
      </section>
    </main>

    ${isDev ? `
      <footer class="devbar">
        <span>Dev tools · today is ${today()}${app.devDayOffset ? ` (+${app.devDayOffset}d)` : ''}</span>
        <button data-action="dev-tomorrow">Skip to tomorrow</button>
        <button data-action="dev-reset">Reset all progress</button>
      </footer>` : ''}
  `;

  const focusTarget = root.querySelector('[data-autofocus]');
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function renderCardArea() {
  const S = langState();
  const session = S.session;
  const t = T();
  const course = lang();

  const runMeta = (n) =>
    `<span class="run">${esc(t.run)} <strong>${n}</strong><span class="muted"> · ${esc(t.best)} ${S.bestRun}</span></span>`;

  if (feedback) {
    const { card, result, matched, evolved, gained, isNewWord, run, newRecord } = feedback;
    const others = card.word.answers.filter((a) => a !== matched);
    const newStage = stageName(stageProgress(S.xp).index);
    return `
      <div class="card-meta"><span class="badge ok">${esc(result === 'close' ? t.closeEnough : t.correct)} · +${gained} XP</span>
        ${runMeta(run)}</div>
      <div class="flashcard flipped ${card.hard ? 'hard' : ''}">
        <div class="term" lang="${course.target}">${termHtml(card.word)}</div>
        <div class="meaning" lang="${course.speaker}">${esc(matched)}</div>
        ${others.length ? `<div class="also">${esc(t.also)} ${others.map(esc).join(', ')}</div>` : ''}
        ${isNewWord ? `<div class="added">${esc(t.added)}</div>` : ''}
      </div>
      ${evolved ? `<div class="evolve-banner">${t.evolved(esc(newStage))}</div>` : ''}
      ${newRecord && !evolved ? `<div class="evolve-banner">${esc(t.newBest)}</div>` : ''}
      <button class="primary" data-action="next" data-autofocus>${esc(t.nextWord)}</button>`;
  }

  if (!session || session.status === 'complete') {
    return `
      <div class="card-meta"><span class="badge">${esc(t.doneToday)}</span></div>
      <div class="flashcard calm">
        <div class="calm-title">${esc(t.noMoreWords)}</div>
        <p>${esc(t.moreComing)}</p>
      </div>
      ${countdownHtml(t.nextWotdIn)}`;
  }

  if (session.status === 'locked') {
    const word = findWord(session.missed.wordId);
    const run = session.index;
    const record = run > 0 && run === S.bestRun;
    return `
      <div class="card-meta"><span class="badge miss">${esc(t.runOver)}</span>${runMeta(run)}</div>
      <div class="flashcard missed">
        <div class="term" lang="${course.target}">${termHtml(word)}</div>
        <div class="you-typed">${esc(t.youWrote)} <em>${esc(session.missed.input || t.nothing)}</em></div>
        <div class="meaning" lang="${course.speaker}">${esc(word.answers[0])}</div>
        ${word.answers.length > 1 ? `<div class="also">${esc(t.also)} ${word.answers.slice(1).map(esc).join(', ')}</div>` : ''}
      </div>
      <p class="rest-note">
        ${t.todaysRun(esc(t.correctAnswers(run)), session.xp, record)}<br/>
        ${esc(t.restNote)}
      </p>
      ${resultCardHtml()}
      <button class="primary share-button" data-action="share">${esc(t.share)}</button>
      ${countdownHtml(t.backIn)}`;
  }

  const card = currentCard(S, lang().words);
  const label = card.isWordOfTheDay
    ? t.wordOfTheDay
    : card.hard
      ? t.hardWord(XP_HARD)
      : card.kind === 'review'
        ? t.review
        : t.newWord;
  const badgeClass = card.isWordOfTheDay ? 'wotd' : card.hard ? 'hard' : '';
  return `
    <div class="card-meta"><span class="badge ${badgeClass}">${esc(label)}</span>${runMeta(session.index)}</div>
    <div class="flashcard ${card.hard ? 'hard' : ''}">
      <div class="term" lang="${course.target}">${termHtml(card.word)}</div>
      <div class="pos">${esc(t.pos[card.word.pos] ?? card.word.pos)}</div>
    </div>
    <form class="answer-form" id="answer-form" autocomplete="off">
      <label for="answer" class="sr-only">${esc(t.translation)}</label>
      <input id="answer" name="answer" type="text" lang="${course.speaker}" placeholder="${esc(t.typeItIn)}"
        autocapitalize="off" autocorrect="off" spellcheck="false" data-autofocus />
      <button class="primary" type="submit">${esc(t.check)}</button>
    </form>
    <p class="hint">${esc(t.hint)}</p>`;
}

/** The run as a card: what the shared text shows, drawn for the app. */
function resultCardHtml() {
  const S = langState();
  const L = lang();
  const t = T();
  const prog = stageProgress(S.xp);
  const cards = sessionCards(S.session, L.words);
  const shown = cards.slice(-MAX_SQUARES);
  const hidden = cards.length - shown.length;
  const tile = (c, i) => `<span class="tile ${cardKind(c)}" style="--i:${i}"></span>`;
  const run = S.session.index;
  return `
    <figure class="result-card" aria-label="${esc(t.todaysResult)}">
      <div class="rc-head"><span>Pally · ${esc(capitalize(courseName()))}</span><span>${esc(shortDate(S.session.day, t.locale))}</span></div>
      <div class="rc-main">
        <div class="rc-pally" aria-hidden="true">${renderPally(prog.index, L.palette, '')}</div>
        <div>
          <div class="rc-run">${run}</div>
          <div class="rc-label">${esc(t.inARow(run))}</div>
          <div class="rc-sub">${esc(t.resultSub(S.session.xp, stageName(prog.index), prog.index + 1))}</div>
        </div>
      </div>
      <div class="rc-tiles" role="img" aria-label="${esc(t.tilesLabel(t.correctAnswers(run)))}">
        ${hidden ? `<span class="rc-more">+${hidden}</span>` : ''}${shown.map(tile).join('')}
      </div>
      <figcaption class="rc-key">
        <span><span class="tile correct"></span>${esc(t.keyWord)}</span>
        <span><span class="tile hard"></span>${esc(t.keyHard)}</span>
        <span><span class="tile miss"></span>${esc(t.keyMiss)}</span>
      </figcaption>
    </figure>`;
}

function shareText() {
  const S = langState();
  const prog = stageProgress(S.xp);
  // Friends get a link in the same language setup, e.g. …/pally/?speak=pt
  const url = location.origin + location.pathname + (app.speaker === 'en' ? '' : `?speak=${app.speaker}`);
  return buildShareText({
    languageName: capitalize(courseName()),
    day: S.session.day,
    run: S.session.index,
    xp: S.session.xp,
    cards: sessionCards(S.session, lang().words),
    stageName: stageName(prog.index),
    level: prog.index + 1,
    url,
    labels: T().shareLabels,
  });
}

/** Phones get the share sheet; everything else copies to the clipboard. */
async function shareResult(button) {
  const text = shareText();
  const usesShareSheet = navigator.share && matchMedia('(pointer: coarse)').matches;
  try {
    if (usesShareSheet) {
      await navigator.share({ text });
      return;
    }
    await copyText(text);
    flashButton(button, T().copied);
  } catch (err) {
    if (err?.name === 'AbortError') return; // closed the share sheet
    flashButton(button, T().copyFailed);
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older or embedded browsers: copy through a hidden text box.
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;opacity:0;';
    document.body.append(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    if (!ok) throw new Error('copy failed');
  }
}

function flashButton(button, message) {
  const original = button.textContent;
  button.textContent = message;
  button.disabled = true;
  setTimeout(() => {
    button.textContent = original;
    button.disabled = false;
  }, 2500);
}

function countdownHtml(label) {
  return `<div class="countdown">${label} <strong data-countdown>${formatCountdown(msUntilNextDay())}</strong></div>`;
}

function renderDictionary() {
  const S = langState();
  const entries = lang().words
    .filter((w) => S.dictionary[w.id])
    .sort((a, b) => S.dictionary[b.id].learnedOn.localeCompare(S.dictionary[a.id].learnedOn));
  if (!entries.length) {
    return `<p class="muted empty">${esc(T().dictionaryEmpty)}</p>`;
  }
  const { target, speaker } = lang();
  return `<ul class="dict-list">
    ${entries.map((w) => `<li><span class="dict-term" lang="${target}">${termHtml(w)}${w.hard ? ` <span class="tag-hard">${esc(T().hardTag)}</span>` : ''}</span>
      <span class="dict-meaning" lang="${speaker}">${w.answers.map(esc).join(', ')}</span></li>`).join('')}
  </ul>`;
}

// ---------- Leaderboard ----------
// The board panel updates on its own (updateBoard) so network responses never
// re-render the flashcard while someone is typing an answer.

let board = { status: 'idle', rows: [], language: null };
let editingNickname = false;
let syncTimer = null;

function boardHtml() {
  const L = lang();
  const nick = app.player.nickname;
  const head = `<div class="section-head"><h2>Leaderboard</h2><span class="muted">Best run · ${esc(courseName(L))}</span></div>`;

  const you = !nick || editingNickname
    ? `<form id="nickname-form" class="nickname-form" autocomplete="off">
         <label for="nickname" class="sr-only">Nickname</label>
         <input id="nickname" name="nickname" maxlength="${NICKNAME_MAX}" placeholder="Pick a nickname"
           value="${esc(nick)}" spellcheck="false" />
         <button class="primary" type="submit">${nick ? 'Save' : 'Join'}</button>
       </form>
       ${nick ? '' : '<p class="muted small">Join to put your best run in each language on the board.</p>'}`
    : `<p class="playing-as">Playing as <strong>${esc(nick)}</strong>
         <button class="link-button" data-action="edit-nickname">change</button></p>`;

  let list;
  const sameLang = board.language === app.activeLanguage;
  if (sameLang && board.rows.length) {
    list = `<ol class="board-list">${board.rows
      .map((r, i) => `<li class="${nick && r.nickname === nick ? 'me' : ''}">
          <span class="rank">${i + 1}</span><span class="name">${esc(r.nickname)}</span>
          <span class="score">${r.best_run}</span></li>`)
      .join('')}</ol>`;
  } else if (board.status === 'error') {
    list = '<p class="muted">Couldn’t load the leaderboard. Check your connection.</p>';
  } else if (board.status === 'ready' && sameLang) {
    list = '<p class="muted">No scores yet. Be the first!</p>';
  } else {
    list = '<p class="muted">Loading…</p>';
  }
  return head + you + list;
}

function updateBoard() {
  const el = root.querySelector('#board-panel');
  if (el) el.innerHTML = boardHtml();
}

async function loadBoard() {
  if (!isLeaderboardEnabled()) return;
  const language = app.activeLanguage;
  board = { ...board, status: 'loading' };
  if (board.language !== language) board = { status: 'loading', rows: [], language };
  updateBoard();
  try {
    const rows = await fetchLeaderboard(language);
    if (language !== app.activeLanguage) return;
    board = { status: 'ready', rows, language };
  } catch (err) {
    console.warn(err);
    board = { ...board, status: 'error' };
  }
  updateBoard();
}

/** Sends a language's best run if it beats what the board already has. */
async function syncScore(langId = app.activeLanguage) {
  if (!isLeaderboardEnabled() || !app.player.nickname) return;
  const best = app.languages[langId].bestRun;
  if (!best || best <= (app.submitted?.[langId] || 0)) return;
  try {
    await submitScore({ playerId: app.player.id, nickname: app.player.nickname, language: langId, bestRun: best });
    app = { ...app, submitted: { ...app.submitted, [langId]: best } };
    saveAppState(app);
    if (langId === app.activeLanguage) loadBoard();
  } catch (err) {
    console.warn(err);
  }
}

function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncScore(), 2500);
}

// ---------- Events ----------

root.addEventListener('submit', (e) => {
  if (e.target.id === 'nickname-form') {
    e.preventDefault();
    const nickname = cleanNickname(e.target.nickname.value);
    if (!nickname) return;
    // A new nickname resubmits every language so the board shows the new name.
    app = { ...app, player: { ...app.player, nickname }, submitted: {} };
    saveAppState(app);
    editingNickname = false;
    updateBoard();
    COURSE_IDS.forEach((id) => syncScore(id));
    loadBoard();
    return;
  }
  if (e.target.id !== 'answer-form') return;
  e.preventDefault();
  const input = e.target.answer.value;
  if (!input.trim()) return;
  const { state, outcome } = submitAnswer(langState(), lang().words, input, today());
  setLangState(state);
  feedback = outcome && outcome.result !== 'wrong' ? outcome : null;
  render();
  if (outcome?.result === 'wrong') syncScore();
  else scheduleSync();
});

root.addEventListener('change', (e) => {
  if (e.target.id !== 'speaker') return;
  const speaker = e.target.value;
  app = { ...app, speaker, activeLanguage: coursesFor(speaker)[0] };
  feedback = null;
  refreshSession();
  render();
  loadBoard();
});

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  switch (el.dataset.action) {
    case 'lang':
      app = { ...app, activeLanguage: el.dataset.lang };
      feedback = null;
      refreshSession();
      render();
      loadBoard();
      return;
    case 'share':
      shareResult(el);
      return;
    case 'edit-nickname':
      editingNickname = true;
      updateBoard();
      root.querySelector('#nickname')?.focus();
      return;
    case 'next':
      feedback = null;
      break;
    case 'dev-tomorrow':
      app = { ...app, devDayOffset: (app.devDayOffset || 0) + 1 };
      feedback = null;
      refreshSession();
      break;
    case 'dev-reset':
      if (!confirm('Reset all Pally progress in every language?')) return;
      app = createAppState(COURSE_IDS, app.speaker, coursesFor(app.speaker)[0]);
      feedback = null;
      refreshSession();
      break;
  }
  render();
});

// Tick the countdown, and roll over to a new session at midnight.
setInterval(() => {
  if (langState().session?.day !== today()) {
    feedback = null;
    refreshSession();
    render();
    return;
  }
  const text = formatCountdown(msUntilNextDay());
  root.querySelectorAll('[data-countdown]').forEach((el) => (el.textContent = text));
}, 1000);

refreshSession();
render();
loadBoard();
// Catch up on any best runs that couldn't be sent earlier (e.g. while offline).
COURSE_IDS.forEach((id) => syncScore(id));
