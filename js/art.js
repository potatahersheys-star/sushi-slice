/* Sushi Slice — drawings. Everything is SVG written in code, so there are no image files.
   Toppings are SVG patterns in page space, so a topping carries on seamlessly across a cut.
   Shared gradients and patterns are collected in SS.defs and injected once at start-up. */
(function () {
  'use strict';
  const SS = window.SS, PL = SS.poly;
  const A = (SS.art = {});
  SS.defs = {};
  /** Register a shared gradient/pattern once. Once the page is up it goes straight into the hidden <svg id="ss-defs">. */
  const def = (id, markup) => {
    if (!SS.defs[id]) {
      SS.defs[id] = markup;
      const host = typeof document !== 'undefined' && document.querySelector('#ss-defs defs');
      if (host) host.insertAdjacentHTML('beforeend', markup);
    }
    return 'url(#' + id + ')';
  };
  A.def = def;

  /* ---------- shared gradients ---------- */
  const lin = (id, x2, y2, stops) => def(id, `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
    stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('') + '</linearGradient>');
  A.gloss = lin('gloss', 0.6, 1, [[0, '#fff', 0.5], [0.35, '#fff', 0.12], [0.6, '#fff', 0]]);
  A.steel = lin('steel', 0, 1, [[0, '#f4f7f9'], [0.45, '#d5dce2'], [0.55, '#b7c1ca'], [1, '#e9eef2']]);
  A.ball = c => def('bl' + c.slice(1), `<radialGradient id="bl${c.slice(1)}" cx=".36" cy=".32" r=".78"><stop offset="0" stop-color="${SS.shade(c, 0.45)}"/>` +
    `<stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${SS.shade(c, -0.22)}"/></radialGradient>`);
  A.flat = c => lin('fl' + c.slice(1), 0, 1, [[0, SS.shade(c, 0.18)], [1, SS.shade(c, -0.12)]]);

  /* ---------- toppings ---------- */
  const pat = (id, w, h, tf, body) => def(id, `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"${tf ? ` patternTransform="${tf}"` : ''}>${body}</pattern>`);
  const TOP = {
    salmon: () => pat('tp-salmon', 26, 26, 'rotate(32)',
      '<rect width="26" height="26" fill="#f48a5f"/><rect width="26" height="5.4" fill="#ffd9c4"/><rect y="5.4" width="26" height="1.7" fill="#ffb28d" opacity=".8"/>' +
      '<rect y="15" width="26" height="1" fill="#f9a37e" opacity=".7"/>'),
    tuna: () => pat('tp-tuna', 30, 30, 'rotate(-24)',
      '<rect width="30" height="30" fill="#d9475a"/><rect y="11" width="30" height="2.4" fill="#ea7684" opacity=".85"/>' +
      '<rect y="24" width="30" height="1.3" fill="#c13448" opacity=".55"/>'),
    cucumber: () => pat('tp-cucumber', 26, 22, '',
      '<rect width="26" height="22" fill="#6aa84f"/>' +
      [[0, 0], [26, 0], [0, 22], [26, 22], [13, 11]].map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="7.6" fill="#d3eeb0" stroke="#4f8f39" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3.4" fill="#eef8d8"/>` +
        `<circle cx="${x - 1.5}" cy="${y - 1}" r=".8" fill="#9cc77a"/><circle cx="${x + 1.6}" cy="${y + .6}" r=".8" fill="#9cc77a"/>`).join('')),
    avocado: () => pat('tp-avocado', 20, 20, 'rotate(-16)',
      '<rect width="20" height="20" fill="#c3d872"/><path d="M-2 18 Q10 6 22 18" fill="none" stroke="#86ab3f" stroke-width="2.2"/>' +
      '<path d="M-2 9 Q10 -3 22 9" fill="none" stroke="#e7f2b6" stroke-width="2" opacity=".85"/>'),
    egg: () => pat('tp-egg', 20, 11, '',
      '<rect width="20" height="11" fill="#f8cc4c"/><rect y="8.6" width="20" height="1.6" fill="#e6ae32" opacity=".85"/>' +
      '<rect y="3" width="20" height="1.1" fill="#fde391" opacity=".9"/>'),
    crab: () => pat('tp-crab', 18, 18, '',
      '<rect width="18" height="18" fill="#fff4ec"/><rect width="9" height="18" fill="#ec6a50"/><rect x="9" width="2.2" height="18" fill="#f6a593" opacity=".85"/>' +
      '<path d="M3 0V18M6.5 0V18M14 0V18" stroke="#fff" stroke-width=".8" opacity=".35"/>'),
    shrimp: () => pat('tp-shrimp', 28, 16, '',
      '<rect width="28" height="16" fill="#ffdcc8"/><path d="M0 2 Q7 -1 14 2 T28 2 V9.5 Q21 12.5 14 9.5 T0 9.5 Z" fill="#ff9e74"/>' +
      '<path d="M0 9.5 Q7 12.5 14 9.5 T28 9.5" fill="none" stroke="#ef7550" stroke-width="1.4"/>')
  };
  A.topping = kind => TOP[kind]();

  /* ---------- sushi skins: extras painted over the topping (sesame, petals, gold) ---------- */
  pat('ov-sesame', 24, 24, 'rotate(10)', '<ellipse cx="5" cy="6" rx="2.1" ry="1.2" fill="#fff6dc" transform="rotate(30 5 6)"/>' +
    '<ellipse cx="17" cy="9" rx="2.1" ry="1.2" fill="#3a2a22" transform="rotate(-40 17 9)"/><ellipse cx="11" cy="18" rx="2.1" ry="1.2" fill="#fff6dc" transform="rotate(70 11 18)"/>' +
    '<ellipse cx="21" cy="21" rx="2" ry="1.1" fill="#fff6dc" transform="rotate(-10 21 21)"/>');
  pat('ov-sakura', 46, 46, 'rotate(-12)', '<g fill="#ffd0dc" stroke="#f59ab3" stroke-width=".8">' +
    '<path d="M10 9 c-3 -5 3 -7 3 -2 c0 -5 6 -3 3 2 c5 -2 6 4 1 3 c4 3 -1 7 -3 3 c-1 5 -7 3 -4 -1 c-5 1 -5 -5 0 -5z"/>' +
    '<path d="M33 30 c-2 -4 2 -5 2 -1.5 c0 -3.5 4.5 -2 2 1.5 c3.5 -1.5 4.5 3 .7 2 c3 2 -.7 5 -2 2 c-.7 3.5 -5 2 -3 -.7 c-3.5 .7 -3.5 -3.5 .3 -3.3z"/></g>');
  pat('ov-gold', 34, 34, 'rotate(20)', '<g fill="#f7d774" stroke="#d6a93b" stroke-width=".6"><path d="M6 6 l4 -2 l2 3 l-3 3z"/><path d="M24 14 l3 -1 l1 3 l-3 1z"/>' +
    '<path d="M14 26 l5 -1 l0 3 l-4 1z"/><circle cx="29" cy="29" r="1.3"/><circle cx="4" cy="21" r="1"/></g>');
  pat('ov-roe', 30, 30, '', '<g fill="#ff8a3d" stroke="#e5621f" stroke-width=".6"><circle cx="6" cy="7" r="2.3"/><circle cx="20" cy="4" r="2.1"/><circle cx="14" cy="17" r="2.3"/>' +
    '<circle cx="26" cy="21" r="2.2"/><circle cx="5" cy="25" r="2"/></g><g fill="#fff" opacity=".7"><circle cx="5.3" cy="6.2" r=".7"/><circle cx="13.3" cy="16.2" r=".7"/><circle cx="25.3" cy="20.2" r=".7"/></g>');

  /**
   * One piece of sushi as SVG. cells: normalized squares; c: square size in px.
   * off: [x, y] where these squares sat in the original sushi (keeps the topping lined up across cuts).
   */
  A.sushiSVG = function (kind, cells, c, off) {
    const s = PL.size(cells), w = s.w * c, h = s.h * c, ox = (off ? off[0] : 0) * c, oy = (off ? off[1] : 0) * c;
    const rice = PL.outline(cells, c, 1.5, c * 0.24), top = PL.outline(cells, c, c * 0.085, c * 0.19);
    const seams = PL.seams(cells).map(q => `M${q[0] * c} ${q[1] * c}L${q[2] * c} ${q[3] * c}`).join('');
    return `<svg class="sushi" width="${w}" height="${h}" viewBox="${ox} ${oy} ${w} ${h}" aria-hidden="true" focusable="false">` +
      `<g transform="translate(${ox} ${oy})"><path class="rc" d="${rice}"/></g>` +
      `<g transform="translate(${ox} ${oy})" class="tpg"><path class="tp" d="${top}" fill="${A.topping(kind)}"/>` +
      `<path class="ov" d="${top}"/><path class="gl" d="${top}" fill="${A.gloss}"/>` +
      (seams ? `<path class="seam" d="${seams}"/>` : '') + '</g></svg>';
  };

  /** Cute face; which parts show (blinking, happy, surprised) is handled in CSS. */
  A.face = '<svg class="face" viewBox="0 0 40 26" aria-hidden="true" focusable="false">' +
    '<ellipse class="bl" cx="6.5" cy="16.5" rx="4" ry="2.4"/><ellipse class="bl" cx="33.5" cy="16.5" rx="4" ry="2.4"/>' +
    '<g class="eo"><ellipse cx="12" cy="10.5" rx="3" ry="3.7"/><ellipse cx="28" cy="10.5" rx="3" ry="3.7"/>' +
    '<circle cx="13" cy="9.2" r="1.1" fill="#fff"/><circle cx="29" cy="9.2" r="1.1" fill="#fff"/></g>' +
    '<path class="eh" d="M8.5 11.5 Q12 6.5 15.5 11.5 M24.5 11.5 Q28 6.5 31.5 11.5"/>' +
    '<path class="mo" d="M16.5 16 Q20 20 23.5 16"/><ellipse class="mw" cx="20" cy="18" rx="2.4" ry="2.9"/></svg>';

  /* ---------- garnishes (squares that must stay empty) ---------- */
  const shadow = '<ellipse cx="28" cy="45" rx="18" ry="5" fill="#000" opacity=".1"/>';
  A.garnish = {
    wasabi: shadow + `<path d="M11 41 C8 31 18 29 21 23 C24 15 32 15 34 21 C40 20 48 28 45 38 C43 45 15 47 11 41Z" fill="${A.ball('#9fcd5e')}" stroke="#5f8f2e" stroke-width="1.6"/>` +
      '<path d="M22 23 C26 22 29 25 29 29" fill="none" stroke="#c9e79d" stroke-width="2" stroke-linecap="round"/><circle cx="35" cy="33" r="1.4" fill="#5f8f2e" opacity=".5"/>',
    ginger: shadow + '<g stroke="#e58a9b" stroke-width="1.4"><path d="M10 38 C8 27 20 22 27 28 C22 30 18 34 18 41Z" fill="#fbc8d0"/>' +
      '<path d="M46 37 C48 26 36 21 29 27 C34 30 38 34 38 41Z" fill="#f9b6c2"/><path d="M17 42 C16 32 26 24 34 31 C40 36 39 43 36 44 C30 45 22 46 17 42Z" fill="#fdd7dd"/></g>' +
      '<path d="M22 37 C25 33 29 33 32 36" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    shoyu: shadow + `<path d="M9 30 C9 21 21 17 33 21 L41 15 L43 26 L43 35 L41 45 L33 38 C21 43 9 39 9 30Z" fill="#e9f3f7" stroke="#8fb3c2" stroke-width="1.5" opacity=".95"/>` +
      '<path d="M12 31 C12 26 20 24 30 26 C35 27 37 30 37 32 C30 37 18 37 12 31Z" fill="#7a4b2d"/><circle cx="17" cy="27" r="1.7" fill="#3b2a22"/>' +
      '<rect x="3" y="27" width="7" height="6" rx="2" fill="#e5604d" stroke="#b9443a" stroke-width="1"/><path d="M21 22 C25 21 29 21 32 23" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
    shiso: shadow + `<path d="M8 42 C10 22 26 9 48 8 C47 30 33 44 8 42Z" fill="${A.flat('#6db352')}" stroke="#3f7d2c" stroke-width="1.6"/>` +
      '<path d="M10 40 C22 31 32 21 45 11 M20 32 C21 25 22 22 24 20 M28 25 C31 24 34 24 37 26 M33 20 C33 16 34 14 36 13" fill="none" stroke="#3f7d2c" stroke-width="1.2" stroke-linecap="round"/>',
    lemon: shadow + '<circle cx="28" cy="28" r="17" fill="#f7d649" stroke="#d9ad1f" stroke-width="1.8"/><circle cx="28" cy="28" r="13.5" fill="#fff4b8"/>' +
      '<g fill="#fae47a" stroke="#f0cf4a" stroke-width=".8">' + [0, 60, 120, 180, 240, 300].map(a => `<path d="M28 28 L${(28 + 12 * Math.cos((a - 24) * Math.PI / 180)).toFixed(1)} ${(28 + 12 * Math.sin((a - 24) * Math.PI / 180)).toFixed(1)} A12 12 0 0 1 ${(28 + 12 * Math.cos((a + 24) * Math.PI / 180)).toFixed(1)} ${(28 + 12 * Math.sin((a + 24) * Math.PI / 180)).toFixed(1)}Z"/>`).join('') + '</g>' +
      '<circle cx="28" cy="28" r="2" fill="#fff8d0"/>',
    edamame: shadow + `<path d="M8 33 C6 25 13 21 19 24 C22 17 31 17 34 23 C39 18 49 21 48 29 C47 36 40 37 36 35 C33 41 24 42 20 37 C14 40 9 38 8 33Z" fill="${A.flat('#8cc152')}" stroke="#4f8a2a" stroke-width="1.6"/>` +
      '<circle cx="16" cy="30" r="4.4" fill="#b5dd7f"/><circle cx="27" cy="29" r="4.6" fill="#b5dd7f"/><circle cx="38" cy="28" r="4.4" fill="#b5dd7f"/>' +
      '<path d="M14 28 C15 27 16 27 17 27.5 M25 27 C26 26 27 26 28 26.5 M36 26 C37 25 38 25 39 25.5" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>'
  };
  A.garnishIds = Object.keys(A.garnish);
  A.garnishSVG = (id, size) => `<svg class="gar" width="${size}" height="${size}" viewBox="0 0 56 56" aria-hidden="true" focusable="false">${A.garnish[id]}</svg>`;

  /* ---------- the knife ---------- */
  const KNIVES = {
    classic: { handle: '#c99a63', band: '#6b4a32', blade: A.steel },
    sakura: { handle: '#f3a6bb', band: '#c96d89', blade: A.steel, petal: true },
    bamboo: { handle: '#c9c46a', band: '#7f8a3a', blade: A.steel, nodes: true },
    ocean: { handle: '#5f9fcf', band: '#2f5f88', blade: A.steel, wave: true },
    golden: { handle: '#3b2a22', band: '#d9ad55', blade: lin('goldB', 0, 1, [[0, '#fff1c2'], [0.45, '#f0d58c'], [0.55, '#d9ad55'], [1, '#fbe7b0']]) },
    ember: { handle: '#e8743b', band: '#9b3a1c', blade: A.steel, flame: true }
  };
  A.knifeIds = Object.keys(KNIVES);
  /** A yanagiba knife lying flat, point to the right, 140 × 30 units. */
  A.knife = function (id) {
    const k = KNIVES[id] || KNIVES.classic;
    let deco = '';
    if (k.petal) deco = '<path d="M14 13 c-1.6 -2.6 1.6 -3.6 1.6 -1 c0 -2.6 3.2 -1.6 1.6 1 c2.6 -1 3.2 2 .5 1.6 c2 1.6 -.5 3.6 -1.6 1.6 c-.5 2.6 -3.6 1.6 -2 -.5 c-2.6 .5 -2.6 -2.6 0 -2.7z" fill="#fff" opacity=".9"/>';
    if (k.nodes) deco = '<path d="M16 9 V21 M30 9 V21" stroke="#7f8a3a" stroke-width="1.6"/>';
    if (k.wave) deco = '<path d="M7 17 q3 -3 6 0 t6 0 t6 0 t6 0" fill="none" stroke="#dff1ff" stroke-width="1.6"/>';
    if (k.flame) deco = '<path d="M10 20 c2 -6 6 -4 5 -9 c4 3 5 6 4 9 c2 -2 3 -4 3 -6 c3 4 3 7 1 10" fill="#ffd36e" opacity=".85"/>';
    return '<g class="knife">' +
      `<rect x="3" y="8" width="38" height="14" rx="6" fill="${k.handle}" stroke="#3a261b" stroke-opacity=".45" stroke-width="1.5"/>${deco}` +
      `<rect x="38" y="7" width="9" height="16" rx="2.5" fill="${k.band}" stroke="#3a261b" stroke-opacity=".4" stroke-width="1.2"/>` +
      `<path d="M47 9 H118 C127 9 134 13 138 19 C134 21 128 22 118 22 H47 Z" fill="${k.blade}" stroke="#7d8790" stroke-width="1.3"/>` +
      '<path d="M50 11.5 H117 C124 11.5 129 14 132 17" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/>' +
      '<path d="M47 21 H118 C126 21 132 20.5 137 19.5" fill="none" stroke="#8d97a0" stroke-width="1" opacity=".7"/></g>';
  };
  A.knifeSVG = (id, w) => `<svg class="knf" viewBox="0 0 142 30" width="${w}" height="${(w * 30 / 142).toFixed(1)}" aria-hidden="true" focusable="false">${A.knife(id)}</svg>`;

  /* ---------- mascots (sushi chefs) — 120 × 120 ---------- */
  const eyes = (y, open) => open
    ? `<ellipse cx="48" cy="${y}" rx="3.6" ry="4.4" fill="#3d2418"/><ellipse cx="72" cy="${y}" rx="3.6" ry="4.4" fill="#3d2418"/><circle cx="49.2" cy="${y - 1.6}" r="1.3" fill="#fff"/><circle cx="73.2" cy="${y - 1.6}" r="1.3" fill="#fff"/>`
    : `<path d="M44 ${y} Q48 ${y - 5} 52 ${y} M68 ${y} Q72 ${y - 5} 76 ${y}" fill="none" stroke="#3d2418" stroke-width="2.6" stroke-linecap="round"/>`;
  const smile = y => `<path d="M55 ${y} Q60 ${y + 5} 65 ${y}" fill="none" stroke="#3d2418" stroke-width="2.4" stroke-linecap="round"/>`;
  const blush = y => `<ellipse cx="40" cy="${y}" rx="5" ry="3" fill="#ff8f8f" opacity=".5"/><ellipse cx="80" cy="${y}" rx="5" ry="3" fill="#ff8f8f" opacity=".5"/>`;
  const floor = '<ellipse cx="60" cy="110" rx="36" ry="6" fill="#000" opacity=".1"/>';
  const grains = (pts) => pts.map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="1.6" transform="rotate(${a} ${x} ${y})" fill="#fff" stroke="#e8dcc6" stroke-width=".7"/>`).join('');
  A.mascots = {
    maki: {
      name: 'Maki-chan', line: 'Let’s make something tasty!',
      svg: floor + '<circle cx="60" cy="62" r="44" fill="#2f3d33"/><circle cx="60" cy="62" r="44" fill="none" stroke="#4a5d4f" stroke-width="3" stroke-dasharray="2 7" opacity=".6"/>' +
        '<circle cx="60" cy="62" r="36" fill="#fffaf0"/>' + grains([[38, 50, 20], [80, 46, -30], [84, 72, 40], [36, 76, -20], [60, 92, 0], [46, 88, 30], [74, 88, -40]]) +
        '<rect x="47" y="32" width="15" height="14" rx="4" fill="#f48a5f" stroke="#d96a3f" stroke-width="1.2"/><rect x="60" y="35" width="13" height="11" rx="3.5" fill="#7cbf5f" stroke="#57963e" stroke-width="1.2"/>' +
        '<rect x="54" y="41" width="12" height="9" rx="3" fill="#f6c845" stroke="#d9a62d" stroke-width="1.2"/>' +
        eyes(64, true) + smile(73) + blush(73) +
        '<path d="M18 46 C30 30 90 30 102 46" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M18 46 C30 30 90 30 102 46" fill="none" stroke="#f2a165" stroke-width="2.5" stroke-dasharray="5 6"/>' +
        '<path d="M100 44 l11 -6 l-3 9 l9 3 l-12 3z" fill="#fff" stroke="#e8dcc6" stroke-width="1.2"/>'
    },
    tama: {
      name: 'Tama-kun', line: 'Slow and steady… zzz.',
      svg: floor + '<rect x="22" y="62" width="76" height="40" rx="18" fill="#fffaf0" stroke="#e5d6bb" stroke-width="2"/>' + grains([[34, 92, 20], [86, 90, -20], [60, 96, 0]]) +
        '<rect x="16" y="34" width="88" height="44" rx="16" fill="#f8cc4c" stroke="#d9a62d" stroke-width="2.2"/><path d="M22 47 H98 M20 60 H100" stroke="#e6ae32" stroke-width="2" opacity=".8"/>' +
        '<rect x="80" y="30" width="15" height="74" rx="5" fill="#2f3d33"/><path d="M83 36 V98" stroke="#4a5d4f" stroke-width="2" opacity=".7"/>' +
        '<path d="M34 56 Q38 51 42 56 M56 56 Q60 51 64 56" fill="none" stroke="#3d2418" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M45 64 Q49 68 53 64" fill="none" stroke="#3d2418" stroke-width="2.2" stroke-linecap="round"/>' +
        '<ellipse cx="29" cy="63" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".5"/><ellipse cx="69" cy="63" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".5"/>' +
        '<text x="98" y="26" font-size="14" font-weight="700" fill="#8a6a52">z</text><text x="108" y="16" font-size="10" font-weight="700" fill="#8a6a52">z</text>'
    },
    ebi: {
      name: 'Ebi-san', line: 'Every cut counts, friend!',
      svg: floor + '<rect x="24" y="64" width="72" height="38" rx="17" fill="#fffaf0" stroke="#e5d6bb" stroke-width="2"/>' + grains([[36, 92, 20], [84, 90, -20], [60, 96, 0]]) +
        '<path d="M14 58 C14 36 36 30 62 32 C86 34 104 42 104 58 C104 72 84 78 60 76 C36 74 14 74 14 58Z" fill="#ffdcc8" stroke="#ef7550" stroke-width="2"/>' +
        '<path d="M26 40 Q30 58 24 74 M44 34 Q48 56 42 76 M62 33 Q66 56 60 77 M80 36 Q84 56 78 76" fill="none" stroke="#ff9e74" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M100 50 L116 38 L114 56 L118 70 L100 64Z" fill="#ef6a50" stroke="#c94a35" stroke-width="2" stroke-linejoin="round"/>' +
        eyes(56, true) + smile(64) + blush(64)
    },
    onigiri: {
      name: 'Onigiri-chan', line: 'Rice to meet you!',
      svg: floor + '<path d="M60 12 C72 12 106 66 106 84 C106 98 96 104 84 104 H36 C24 104 14 98 14 84 C14 66 48 12 60 12Z" fill="#fffaf0" stroke="#e5d6bb" stroke-width="2.4"/>' +
        grains([[50, 34, 20], [70, 36, -30], [36, 70, 40], [86, 72, -20], [60, 46, 0]]) +
        '<rect x="38" y="78" width="44" height="26" rx="4" fill="#2f3d33"/><path d="M42 84 H78 M42 92 H78" stroke="#4a5d4f" stroke-width="1.5"/>' +
        eyes(60, true) + smile(68) + blush(68)
    },
    kani: {
      name: 'Kani-kun', line: 'Snip snip! I mean… slice slice!',
      svg: floor + '<path d="M14 52 C4 46 4 34 12 30 C14 38 20 40 24 38 C24 44 22 50 14 52Z" fill="#ec6a50" stroke="#c94a35" stroke-width="2"/>' +
        '<path d="M106 52 C116 46 116 34 108 30 C106 38 100 40 96 38 C96 44 98 50 106 52Z" fill="#ec6a50" stroke="#c94a35" stroke-width="2"/>' +
        '<rect x="22" y="64" width="76" height="38" rx="17" fill="#fffaf0" stroke="#e5d6bb" stroke-width="2"/>' + grains([[34, 92, 20], [86, 90, -20], [60, 96, 0]]) +
        '<rect x="18" y="36" width="84" height="40" rx="16" fill="#fff4ec" stroke="#e5c4b8" stroke-width="2"/>' +
        '<path d="M24 37 V75 M40 37 V75 M56 37 V75 M72 37 V75 M88 37 V75" stroke="#ec6a50" stroke-width="9"/>' +
        '<rect x="18" y="36" width="84" height="40" rx="16" fill="none" stroke="#e5a493" stroke-width="2"/>' +
        '<g transform="translate(0 -2)">' + eyes(56, true) + smile(64) + blush(64) + '</g>'
    },
    toro: {
      name: 'Master Toro', line: 'The right cut, not the most cuts.',
      svg: floor + '<rect x="22" y="64" width="76" height="38" rx="17" fill="#fffaf0" stroke="#e5d6bb" stroke-width="2"/>' + grains([[34, 92, 20], [86, 90, -20], [60, 96, 0]]) +
        '<path d="M12 60 C12 38 34 30 60 30 C86 30 108 38 108 60 C108 74 88 80 60 79 C32 80 12 74 12 60Z" fill="#e27a86" stroke="#b9445a" stroke-width="2.2"/>' +
        '<path d="M22 48 Q60 38 98 48 M18 62 Q60 52 102 62" fill="none" stroke="#f3b1b9" stroke-width="3.5" opacity=".85"/>' +
        '<path d="M16 40 C30 26 90 26 104 40" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M104 38 l10 -6 l-2 9 l8 4 l-12 2z" fill="#fff" stroke="#e8dcc6" stroke-width="1.2"/>' +
        eyes(56, false) + '<path d="M50 67 C54 63 58 64 60 66 C62 64 66 63 70 67 C66 69 62 68 60 67 C58 68 54 69 50 67Z" fill="#fff" stroke="#ddd" stroke-width="1"/>' + blush(64)
    }
  };
  A.mascotSVG = (id, size, cls) => `<svg class="${cls || 'mascot'}" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true" focusable="false">${(A.mascots[id] || A.mascots.maki).svg}</svg>`;

  /* ---------- customers — 80 × 80 heads ---------- */
  const cEyes = '<ellipse cx="30" cy="44" rx="3.2" ry="4" fill="#3d2418"/><ellipse cx="50" cy="44" rx="3.2" ry="4" fill="#3d2418"/><circle cx="31" cy="42.6" r="1.1" fill="#fff"/><circle cx="51" cy="42.6" r="1.1" fill="#fff"/>';
  const cBlush = '<ellipse cx="22" cy="52" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".5"/><ellipse cx="58" cy="52" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".5"/>';
  A.customers = {
    neko: { name: 'Neko', svg: '<path d="M14 34 L18 8 L34 22Z M66 34 L62 8 L46 22Z" fill="#f2a654" stroke="#c97a2e" stroke-width="2" stroke-linejoin="round"/><path d="M19 15 L22 26 L28 22Z M61 15 L58 26 L52 22Z" fill="#ffd6c8"/>' +
      '<ellipse cx="40" cy="46" rx="28" ry="24" fill="#f6b468" stroke="#c97a2e" stroke-width="2"/><path d="M30 26 L32 32 M40 24 V31 M50 26 L48 32" stroke="#d98a3e" stroke-width="2.5" stroke-linecap="round"/>' +
      cEyes + '<path d="M38 51 L42 51 L40 53.5Z" fill="#e5604d"/><path d="M40 53.5 Q37 57 34 55 M40 53.5 Q43 57 46 55" fill="none" stroke="#3d2418" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M8 47 L22 49 M8 53 L22 52 M72 47 L58 49 M72 53 L58 52" stroke="#8a6a52" stroke-width="1.3" stroke-linecap="round"/>' + cBlush },
    kuma: { name: 'Kuma', svg: '<circle cx="17" cy="22" r="10" fill="#a8774f" stroke="#7a5233" stroke-width="2"/><circle cx="63" cy="22" r="10" fill="#a8774f" stroke="#7a5233" stroke-width="2"/><circle cx="17" cy="22" r="5" fill="#e4b98f"/><circle cx="63" cy="22" r="5" fill="#e4b98f"/>' +
      '<ellipse cx="40" cy="45" rx="28" ry="26" fill="#b98558" stroke="#7a5233" stroke-width="2"/><ellipse cx="40" cy="54" rx="12" ry="9" fill="#ecc9a3"/>' + cEyes +
      '<ellipse cx="40" cy="50" rx="4" ry="3" fill="#3d2418"/><path d="M40 53 V56 M40 56 Q37 59 34 57 M40 56 Q43 59 46 57" fill="none" stroke="#3d2418" stroke-width="1.6" stroke-linecap="round"/>' + cBlush },
    usagi: { name: 'Usagi', svg: '<path d="M26 30 C18 4 24 -2 30 2 C36 6 36 20 34 30Z M54 30 C62 4 56 -2 50 2 C44 6 44 20 46 30Z" fill="#fff" stroke="#d6c7c0" stroke-width="2"/><path d="M28 26 C24 10 27 6 30 8 C33 11 33 20 32 26Z M52 26 C56 10 53 6 50 8 C47 11 47 20 48 26Z" fill="#ffc9d3"/>' +
      '<ellipse cx="40" cy="48" rx="26" ry="23" fill="#fff" stroke="#d6c7c0" stroke-width="2"/>' + cEyes +
      '<path d="M37.5 51 L42.5 51 L40 54Z" fill="#f48fa4"/><path d="M40 54 Q37 57.5 34.5 55.5 M40 54 Q43 57.5 45.5 55.5" fill="none" stroke="#3d2418" stroke-width="1.6" stroke-linecap="round"/>' + cBlush },
    kitsune: { name: 'Kitsune', svg: '<path d="M12 36 L14 6 L34 24Z M68 36 L66 6 L46 24Z" fill="#ef8a3c" stroke="#bf5f1f" stroke-width="2" stroke-linejoin="round"/><path d="M16 14 L18 28 L28 24Z M64 14 L62 28 L52 24Z" fill="#3d2418" opacity=".8"/>' +
      '<path d="M12 36 C12 22 26 20 40 20 C54 20 68 22 68 36 C68 54 54 70 40 70 C26 70 12 54 12 36Z" fill="#f29a4e" stroke="#bf5f1f" stroke-width="2"/>' +
      '<path d="M14 44 C22 46 30 52 40 68 C50 52 58 46 66 44 C64 58 52 70 40 70 C28 70 16 58 14 44Z" fill="#fff7ee"/>' + cEyes +
      '<ellipse cx="40" cy="58" rx="3.2" ry="2.4" fill="#3d2418"/><path d="M40 60.5 Q38 63 36 62 M40 60.5 Q42 63 44 62" fill="none" stroke="#3d2418" stroke-width="1.4" stroke-linecap="round"/>' + cBlush },
    pengin: { name: 'Pen-chan', svg: '<ellipse cx="40" cy="44" rx="29" ry="28" fill="#34485c" stroke="#1f2d3a" stroke-width="2"/>' +
      '<path d="M16 46 C16 32 26 28 33 34 C36 30 44 30 47 34 C54 28 64 32 64 46 C64 60 54 70 40 70 C26 70 16 60 16 46Z" fill="#fff"/>' + cEyes +
      '<path d="M34 50 Q40 46 46 50 Q40 57 34 50Z" fill="#f5a623" stroke="#c97f10" stroke-width="1.4"/>' + cBlush },
    tanuki: { name: 'Tanuki', svg: '<circle cx="18" cy="22" r="9" fill="#8c6a4f" stroke="#5e4532" stroke-width="2"/><circle cx="62" cy="22" r="9" fill="#8c6a4f" stroke="#5e4532" stroke-width="2"/>' +
      '<ellipse cx="40" cy="45" rx="29" ry="26" fill="#a5835f" stroke="#5e4532" stroke-width="2"/><path d="M14 44 C18 36 28 36 34 44 C30 50 20 52 14 44Z M66 44 C62 36 52 36 46 44 C50 50 60 52 66 44Z" fill="#4a3628"/>' +
      '<ellipse cx="40" cy="56" rx="12" ry="9" fill="#efdcc4"/><ellipse cx="30" cy="44" rx="3" ry="3.8" fill="#fff"/><ellipse cx="50" cy="44" rx="3" ry="3.8" fill="#fff"/><circle cx="30" cy="44.6" r="2.2" fill="#2a1a12"/><circle cx="50" cy="44.6" r="2.2" fill="#2a1a12"/>' +
      '<ellipse cx="40" cy="52" rx="3.6" ry="2.6" fill="#3d2418"/><path d="M40 54.5 Q37 58 34 56 M40 54.5 Q43 58 46 56" fill="none" stroke="#3d2418" stroke-width="1.5" stroke-linecap="round"/>' },
    fukurou: { name: 'Fukurou', svg: '<path d="M16 24 L20 8 L30 20Z M64 24 L60 8 L50 20Z" fill="#9c7a5a" stroke="#6b4f36" stroke-width="2" stroke-linejoin="round"/>' +
      '<ellipse cx="40" cy="44" rx="28" ry="27" fill="#b08b67" stroke="#6b4f36" stroke-width="2"/><circle cx="29" cy="40" r="10" fill="#fff6e6"/><circle cx="51" cy="40" r="10" fill="#fff6e6"/>' +
      '<circle cx="29" cy="40" r="5" fill="#3d2418"/><circle cx="51" cy="40" r="5" fill="#3d2418"/><circle cx="30.5" cy="38.4" r="1.6" fill="#fff"/><circle cx="52.5" cy="38.4" r="1.6" fill="#fff"/>' +
      '<path d="M36 50 L44 50 L40 57Z" fill="#f5a623" stroke="#c97f10" stroke-width="1.3"/><path d="M28 60 q3 3 6 0 q3 3 6 0 q3 3 6 0 q3 3 6 0" fill="none" stroke="#8a6a4a" stroke-width="1.4"/>' }
  };
  A.customerSVG = (id, size) => `<svg class="cust" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true" focusable="false">${(A.customers[id] || A.customers.neko).svg}</svg>`;

  /** A round swatch of a topping (for section labels, order cards and the shop). */
  A.swatch = (kind, size) => `<svg class="sw" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true" focusable="false">` +
    `<circle cx="20" cy="20" r="18" fill="#fffaf0" stroke="#8a6a52" stroke-opacity=".45" stroke-width="2"/><circle cx="20" cy="20" r="14" fill="${A.topping(kind)}"/>` +
    `<circle cx="20" cy="20" r="14" fill="${A.gloss}"/></svg>`;

  /* ---------- small line icons (24 × 24, drawn with the .ic class) ---------- */
  const I = {
    pause: '<path d="M9 6v12M15 6v12"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    hint: '<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    undo: '<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a5 5 0 0 1 0 10h-3"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v5h5"/>',
    turn: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4v5h-5"/>',
    knife: '<path d="M3 15.5h7.5"/><path d="M10.5 13.5h3c3.5 0 6.5-1.5 7.5-4.5-3.5-.4-7.3 0-10.5 1.2z"/><path d="M10.5 12.5v3"/>',
    check: '<path d="M5 12.5 10 17.5 19.5 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="M3.5 11.5 12 4.5l8.5 7"/><path d="M6 10v9.5h12V10"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/>',
    bag: '<path d="M5 8.5h14l-1 11.5H6z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8.5 20h7M10 17h4"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11"/><path d="M12 9C10 5 6.5 5.5 7.5 8 8 9 12 9 12 9zM12 9c2-4 5.5-3.5 4.5-1-.5 1-4.5 1-4.5 1z"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.5M9.5 3h5M12 3v3.5"/>',
    infinity: '<path d="M7.5 15.5c-2 0-3.5-1.6-3.5-3.5s1.5-3.5 3.5-3.5c3.5 0 5.5 7 9 7 2 0 3.5-1.6 3.5-3.5s-1.5-3.5-3.5-3.5c-3.5 0-5.5 7-9 7z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    sparkle: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
    bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5"/>',
    list: '<path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.5M4 12h.5M4 17.5h.5"/>',
    book: '<path d="M4 5.5C7 4 9.5 4.5 12 6.5c2.5-2 5-2.5 8-1V19c-3-1.5-5.5-1-8 1-2.5-2-5-2.5-8-1z"/><path d="M12 6.5V20"/>',
    skip: '<path d="M6 5.5v13l9-6.5z"/><path d="M18 5.5v13"/>',
    download: '<path d="M12 4v10.5"/><path d="M7.5 10 12 14.5 16.5 10"/><path d="M5 19.5h14"/>',
    cut: '<path d="M12 2.5v19" stroke-dasharray="2.6 2.4"/><path d="M6 8l-2 4 2 4M18 8l2 4-2 4"/>'
  };
  A.icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${I[name] || ''}</svg>`;
  A.coin = (size) => `<svg class="coin" viewBox="0 0 24 24" width="${size || 20}" height="${size || 20}" aria-hidden="true" focusable="false">` +
    '<circle cx="12" cy="12" r="10" fill="#f6c453" stroke="#c98f22" stroke-width="1.6"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#e0a73a" stroke-width="1.3"/>' +
    '<rect x="10.2" y="9" width="3.6" height="6" rx="1" fill="none" stroke="#b87a14" stroke-width="1.3"/><path d="M8 7.5a5.5 5.5 0 0 1 4-1.8" stroke="#fff6d8" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
})();
