# Pally

A word-of-the-day flashcard game. Translate each word into English: get it
right and it joins your dictionary, get it wrong and you wait until tomorrow.
Your Pally evolves as your dictionary grows: Egg, Hatchling, Sprout, Explorer, Scholar, Sage.

Languages: Portuguese, French and Spanish (each with its own Pally and progress).

**Pick the language you speak** with "I speak" at the top. English speakers learn Portuguese,
French or Spanish. Portuguese, French and Spanish speakers learn English: they see an English
word and answer in their own language, and the whole game switches to their language.
The first visit follows the browser's language, and a link can choose it:
https://laracro.github.io/pally/?speak=pt (also `fr`, `es`).

**▶ Play it: https://laracro.github.io/pally/**

## Run it

No build step and no dependencies. From this folder:

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173. Tests run in the browser at http://localhost:5173/tests/.

On localhost a **dev bar** appears at the bottom with "Skip to tomorrow" and
"Reset all progress". Add `?dev` to the URL to show it elsewhere.

## How a day works

- Each day is one **endless run** per language. It opens with the word of the day
  and keeps going until your first wrong answer, which locks that language until local midnight.
- Every 3rd card (`HARD_EVERY`) is a **hard word**: a false friend or less common word, worth 3 XP.
- Every 5th card (`REVIEW_EVERY`) reviews a word already in your dictionary.
- A correct new word joins your dictionary. Each correct answer earns XP (1, or 3 for hard words).
- **Pally evolves on XP**, with widening gaps: Hatchling 5, Sprout 40, Explorer 120,
  Scholar 300, Sage 600 (`src/core/levels.js`).
- Once every word is learned, runs continue on reviews. One typo is forgiven on words of 4+ letters.
- New words are picked by the day from the next 30 unlearned ones (`NEW_WORD_WINDOW`), so the
  order changes daily while easier words still come first. A given day always deals the same
  cards, so reloading doesn't reshuffle.
- When a run ends you get a **result card** and a **Share result** button that copies a
  spoiler-free summary (🟩 word, 🟪 hard word, 🟥 miss), or opens the share sheet on phones.
- Your best run per language is tracked.

## Layout

```
index.html            page shell
src/core/             game rules: pure JS, no DOM (reusable in a mobile app)
  game.js             sessions, answers, dictionary, streaks
  answer.js           answer normalisation and typo tolerance
  levels.js           evolution stages and thresholds
  date.js, random.js  day keys, seeded shuffle
src/data/             word lists (pt.js, fr.js, es.js); languages.js builds the courses
                      (pt, fr, es, plus en-pt, en-fr, en-es: the same lists turned around)
src/storage.js        localStorage persistence (swap for mobile)
src/ui/               web UI: app.js (screens), i18n.js (interface text per language),
                      pally.js (character SVG), styles.css
tests/                in-browser tests for src/core
```

## Extending

- **More words:** append rows to `words` (regular) or `hard` in `src/data/pt.js`, `fr.js` or `es.js`.
- **New language:** add `src/data/<code>.js` exporting `words` and `hard`, an entry in
  `src/data/languages.js`, and its interface text in `src/ui/i18n.js` (a test checks nothing is missing).
  Words added to a list show up in both directions automatically.
- **New evolution stage:** add to `STAGES` in `src/core/levels.js` and draw it in `src/ui/pally.js`.

## Toward mobile

`src/core` and `src/data` have no browser dependencies. Two likely paths:
wrap this web app with Capacitor, or rebuild the UI in React Native/Expo and
reuse `src/core` as-is, replacing `src/storage.js` with AsyncStorage.
