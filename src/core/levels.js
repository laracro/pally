// Pally's evolution stages. A stage is reached once you have earned at least
// `min` XP in that language (1 XP per correct answer, 3 per hard word).
// The gaps grow on purpose, so evolving gets slower over time.
// Add stages here; the character art lives in src/ui/pally.js.

export const STAGES = [
  { min: 0, name: 'Egg', blurb: 'Something is stirring inside. Earn a few XP to hatch it.' },
  { min: 5, name: 'Hatchling', blurb: 'Pally hatched! Keep your runs going to help it grow.' },
  { min: 40, name: 'Sprout', blurb: 'Pally is growing, and so is your vocabulary.' },
  { min: 120, name: 'Explorer', blurb: 'Scarf on, ready to wander new streets.' },
  { min: 300, name: 'Scholar', blurb: 'Glasses on, nose in a book.' },
  { min: 600, name: 'Sage', blurb: 'A true word sage. Fully evolved!' },
];

export function stageIndexFor(xp) {
  let index = 0;
  STAGES.forEach((s, i) => {
    if (xp >= s.min) index = i;
  });
  return index;
}

export function stageProgress(xp) {
  const index = stageIndexFor(xp);
  const stage = STAGES[index];
  const next = STAGES[index + 1] ?? null;
  if (!next) return { index, stage, next, fraction: 1, remaining: 0 };
  return {
    index,
    stage,
    next,
    fraction: (xp - stage.min) / (next.min - stage.min),
    remaining: next.min - xp,
  };
}
