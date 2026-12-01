// Pally, drawn as SVG. Each stage adds features on top of the previous one:
//   0 Egg · 1 Hatchling · 2 Sprout · 3 Explorer · 4 Scholar · 5 Sage
// Colors come from the language palette so each language has its own Pally.

const INK = '#2b2b3a';
const SHELL = '#fff7e8';
const SHELL_LINE = '#e6d3ad';
const GOLD = '#f5c542';

function eyes(cy, spread = 16, r = 7) {
  return [100 - spread, 100 + spread]
    .map(
      (x) => `<circle cx="${x}" cy="${cy}" r="${r}" fill="${INK}"/>
              <circle cx="${x + r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`
    )
    .join('');
}

function face(cy, spread, eyeR) {
  return `${eyes(cy, spread, eyeR)}
    <ellipse cx="${100 - spread - 10}" cy="${cy + 13}" rx="7" ry="4" fill="#ff8fa3" opacity=".55"/>
    <ellipse cx="${100 + spread + 10}" cy="${cy + 13}" rx="7" ry="4" fill="#ff8fa3" opacity=".55"/>
    <path d="M${100 - 8} ${cy + 14} Q100 ${cy + 22} ${100 + 8} ${cy + 14}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
}

function sparkle(x, y, s, delay) {
  return `<path class="twinkle" style="animation-delay:${delay}s" fill="${GOLD}"
    d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s}
       Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s}Z"/>`;
}

function egg(p) {
  return `<g class="wobble">
    <ellipse cx="100" cy="114" rx="50" ry="62" fill="${SHELL}" stroke="${SHELL_LINE}" stroke-width="3"/>
    <circle cx="78" cy="94" r="9" fill="${p.body}" opacity=".5"/>
    <circle cx="118" cy="132" r="12" fill="${p.body}" opacity=".5"/>
    <circle cx="114" cy="80" r="6" fill="${p.body}" opacity=".5"/>
    <circle cx="82" cy="146" r="7" fill="${p.body}" opacity=".5"/>
    <path d="M64 112 l10 -8 l8 10 l10 -9 l8 9" fill="none" stroke="${SHELL_LINE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

function hatchling(p) {
  return `<g class="bob">
    <circle cx="100" cy="122" r="40" fill="${p.body}"/>
    <path d="M96 84 q2 -14 12 -8" fill="none" stroke="${p.shade}" stroke-width="4" stroke-linecap="round"/>
    ${face(104, 14, 6)}
    <path d="M56 134 L66 126 L76 136 L88 126 L100 136 L112 126 L124 136 L134 126 L144 134 Q146 172 100 174 Q54 172 56 134Z"
      fill="${SHELL}" stroke="${SHELL_LINE}" stroke-width="3" stroke-linejoin="round"/>
  </g>`;
}

function grown(stage, p) {
  const r = [0, 0, 46, 50, 52, 54][stage];
  const cx = 100;
  const cy = 120;
  const ry = r * 0.95;
  const top = cy - ry;
  const parts = [];

  // Behind the body
  if (stage >= 5) {
    parts.push(`<path d="M${cx - r + 4} ${cy - 14} Q${cx} ${cy - 34} ${cx + r - 4} ${cy - 14}
      L${cx + r + 14} ${cy + ry + 2} Q${cx} ${cy + ry + 14} ${cx - r - 14} ${cy + ry + 2}Z" fill="${p.accent}"/>`);
  }
  parts.push(`<ellipse cx="${cx - 18}" cy="${cy + ry - 2}" rx="13" ry="7" fill="${p.shade}"/>
              <ellipse cx="${cx + 18}" cy="${cy + ry - 2}" rx="13" ry="7" fill="${p.shade}"/>`);

  // Body, arms, face
  parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}" fill="${p.body}"/>`);
  parts.push(`<ellipse cx="${cx - r + 2}" cy="${cy + 10}" rx="9" ry="15" fill="${p.shade}" transform="rotate(25 ${cx - r + 2} ${cy + 10})"/>
              <ellipse cx="${cx + r - 2}" cy="${cy + 10}" rx="9" ry="15" fill="${p.shade}" transform="rotate(-25 ${cx + r - 2} ${cy + 10})"/>`);
  parts.push(face(cy - 6, 17, 7));

  // Explorer: scarf
  if (stage >= 3) {
    const y = cy + 24;
    const w = r * 0.9;
    parts.push(`<path d="M${cx - w} ${y} Q${cx} ${y + 12} ${cx + w} ${y} L${cx + w - 2} ${y + 11} Q${cx} ${y + 23} ${cx - w + 2} ${y + 11}Z" fill="${p.accent}"/>
      <rect x="${cx + 14}" y="${y + 10}" width="12" height="24" rx="4" fill="${p.accent}" transform="rotate(-14 ${cx + 20} ${y + 10})"/>`);
  }

  // Scholar: glasses and a book
  if (stage >= 4) {
    const ey = cy - 6;
    parts.push(`<g fill="#fff" fill-opacity=".18" stroke="${INK}" stroke-width="2.5">
      <circle cx="${cx - 17}" cy="${ey}" r="12"/><circle cx="${cx + 17}" cy="${ey}" r="12"/></g>
      <path d="M${cx - 5} ${ey} h10" stroke="${INK}" stroke-width="2.5"/>`);
    parts.push(`<g transform="rotate(-10 ${cx - 40} ${cy + 30})">
      <rect x="${cx - 58}" y="${cy + 18}" width="34" height="26" rx="3" fill="${SHELL}" stroke="${p.shade}" stroke-width="2.5"/>
      <path d="M${cx - 41} ${cy + 19} v24" stroke="${p.shade}" stroke-width="2"/></g>`);
  }

  // Headwear: sprout → flower → graduation cap → crown
  if (stage === 2 || stage === 3) {
    parts.push(`<path d="M${cx} ${top + 2} q-2 -12 2 -22" fill="none" stroke="#3a8f4a" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="${cx - 9}" cy="${top - 14}" rx="10" ry="5" fill="#5cc26d" transform="rotate(-30 ${cx - 9} ${top - 14})"/>
      <ellipse cx="${cx + 11}" cy="${top - 16}" rx="10" ry="5" fill="#5cc26d" transform="rotate(30 ${cx + 11} ${top - 16})"/>`);
    if (stage === 3) {
      parts.push(`<g transform="translate(${cx + 2} ${top - 24})">
        ${[0, 72, 144, 216, 288].map((a) => `<circle r="5" cx="0" cy="-6" fill="#ff9fb8" transform="rotate(${a})"/>`).join('')}
        <circle r="4" fill="${GOLD}"/></g>`);
    }
  } else if (stage === 4) {
    parts.push(`<rect x="${cx - 18}" y="${top - 8}" width="36" height="11" rx="2" fill="${INK}"/>
      <polygon points="${cx},${top - 24} ${cx + 40},${top - 10} ${cx},${top + 2} ${cx - 40},${top - 10}" fill="${INK}"/>
      <path d="M${cx} ${top - 11} L${cx + 32} ${top - 5} v16" fill="none" stroke="${GOLD}" stroke-width="2.5"/>
      <circle cx="${cx + 32}" cy="${top + 12}" r="3.5" fill="${GOLD}"/>`);
  } else if (stage >= 5) {
    parts.push(`<path d="M${cx - 22} ${top + 6} L${cx - 24} ${top - 16} L${cx - 11} ${top - 5} L${cx} ${top - 22}
      L${cx + 11} ${top - 5} L${cx + 24} ${top - 16} L${cx + 22} ${top + 6}Z" fill="${GOLD}" stroke="#c9971c" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${cx}" cy="${top - 4}" r="3.5" fill="${p.accent}"/>`);
    parts.push(sparkle(36, 60, 9, 0), sparkle(166, 48, 7, 0.6), sparkle(170, 128, 8, 1.2), sparkle(30, 140, 6, 0.9));
  }

  return `<g class="bob">${parts.join('')}</g>`;
}

export function renderPally(stage, palette, label) {
  const body = stage === 0 ? egg(palette) : stage === 1 ? hatchling(palette) : grown(stage, palette);
  return `<svg class="pally-svg" viewBox="0 0 200 200" role="img" aria-label="${label}">
    <ellipse cx="100" cy="186" rx="48" ry="7" fill="currentColor" opacity=".12"/>
    ${body}
  </svg>`;
}
