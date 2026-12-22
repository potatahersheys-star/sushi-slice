/* Sushi Slice — puzzle maker for Endless, Time Attack and the Daily Challenge (and a design aid for tools/).
   It picks a bento, maybe splits it into sections and drops in a garnish or two, then makes sushi of the
   right sizes from a few friendly shape families. The solver then works out the fewest cuts one piece at a
   time; a puzzle is kept only when that lands in the wanted range, so every puzzle it hands out is known to be
   solvable. Then it works out the fewest slices with pieces stacked, which is the three-star target. */
(function () {
  'use strict';
  const SS = window.SS, PL = SS.poly, S = SS.solver;
  const GEN = (SS.gen = {});

  const ri = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
  const rows = (h, f) => Array.from({ length: h }, (_, y) => f(y)).join('/');

  /* ---------- shape families: each returns a mask for an exact number of squares, or null ---------- */
  const fam = {
    rect(A, rnd, max) {
      const opts = [];
      for (let w = 1; w <= max; w++) if (A % w === 0 && A / w <= max) opts.push([w, A / w]);
      if (!opts.length) return null;
      opts.sort((a, b) => Math.abs(b[0] / b[1] - 1) - Math.abs(a[0] / a[1] - 1));  // long ones first: they need cutting
      const [w, h] = opts[Math.floor(Math.pow(rnd(), 1.6) * opts.length)];
      return rows(h, () => '1'.repeat(w));
    },
    L(A, rnd, max) {           // an arm along the bottom and one up the side, 1 or 2 thick
      const t = A >= 10 && rnd() < 0.4 ? 2 : 1, opts = [];
      for (let w = t + 1; w <= max; w++) {
        for (let h = t + 1; h <= max; h++) if (t * w + t * (h - t) === A) opts.push([w, h]);
      }
      if (!opts.length) return null;
      const [w, h] = SS.pick(opts, rnd);
      const flip = rnd() < 0.5;
      return rows(h, y => y >= h - t ? '1'.repeat(w) : (flip ? '.'.repeat(w - t) + '1'.repeat(t) : '1'.repeat(t) + '.'.repeat(w - t)));
    },
    T(A, rnd, max) {           // a bar with a stem from its middle
      const opts = [];
      for (let w = 3; w <= max; w += 2) { const h = A - w + 1; if (h >= 2 && h <= max) opts.push([w, h]); }
      if (!opts.length) return null;
      const [w, h] = SS.pick(opts, rnd), m = (w - 1) / 2;
      return rows(h, y => y === 0 ? '1'.repeat(w) : '.'.repeat(m) + '1' + '.'.repeat(m));
    },
    S(A, rnd, max) {           // two bars that overlap by one square
      if (A < 4) return null;
      const a = ri(rnd, 2, A - 2), b = A - a;
      if (a + b - 1 > max) return null;
      return '1'.repeat(a) + '.'.repeat(b - 1) + '/' + '.'.repeat(a - 1) + '1'.repeat(b);
    },
    P(A, rnd, max) {           // a block with one corner bitten off
      const opts = [];
      for (let w = 2; w <= max; w++) if ((A + 1) % w === 0 && (A + 1) / w >= 2 && (A + 1) / w <= max) opts.push([w, (A + 1) / w]);
      if (!opts.length) return null;
      const [w, h] = SS.pick(opts, rnd);
      return rows(h, y => y === 0 ? '1'.repeat(w - 1) + '.' : '1'.repeat(w));
    },
    U(A, rnd, max) {           // a bar along the bottom with an arm at each end
      const opts = [];
      for (let w = 3; w <= max; w++) { const h = (A - w) / 2 + 1; if (h >= 2 && h <= max && Number.isInteger(h)) opts.push([w, h]); }
      if (!opts.length) return null;
      const [w, h] = SS.pick(opts, rnd);
      return rows(h, y => y === h - 1 ? '1'.repeat(w) : '1' + '.'.repeat(w - 2) + '1');
    },
    step(A, rnd, max) {        // a staircase of 2-square steps
      if (A % 2 || A < 6) return null;
      const n = A / 2;         // rows of two squares, each one step to the right
      if (n + 1 > max) return null;
      return rows(n, y => '.'.repeat(y) + '11' + '.'.repeat(n - 1 - y));
    }
  };
  GEN.families = fam;

  /** A mask with exactly A squares, from one of the families (falls back to a plain block or a long roll). */
  GEN.shape = function (A, families, rnd, max) {
    const order = SS.shuffle(families.slice(), rnd);
    for (const f of order) { const m = fam[f] && fam[f](A, rnd, max); if (m && PL.parse(m).length === A) return m; }
    return fam.rect(A, rnd, Math.max(max, A)) || '1'.repeat(A);
  };

  /** Split A squares into n sushi sizes of at least `lo` each. */
  function split(A, n, rnd, lo) {
    if (n <= 1) return [A];
    const out = [];
    let left = A;
    for (let i = n; i > 1; i--) {
      const hi = left - lo * (i - 1);
      if (hi < lo) return null;
      const v = ri(rnd, lo, Math.max(lo, Math.min(hi, Math.round(left / i * 1.6))));
      out.push(v);
      left -= v;
    }
    out.push(left);
    return out.some(v => v < lo) ? null : out;
  }

  /**
   * Make one puzzle. cfg:
   *   W, H: [min, max]       bento size          sushi: [min, max] number of sushi
   *   families: [...]        shapes to use        kinds: how many ingredients (1 …)
   *   garnish: [min, max]    garnish squares      sections: 0, 2 or 3; rules: sections take one ingredient each
   *   goal: chance of an order goal   lock: chance of an uncuttable sushi   turn: false = no turning
   *   target: [min, max] fewest cuts   slack: spare cuts on top of that      budget: solver work allowance
   * Returns a level ({boxes, sushi, goal, target, limit, turn, sol}) or null if this try didn't work out.
   */
  GEN.make = function (cfg, rnd) {
    const W = ri(rnd, cfg.W[0], cfg.W[1]), H = ri(rnd, cfg.H[0], cfg.H[1]);
    const map = Array.from({ length: H }, () => new Array(W).fill('.'));
    // sections: one or two straight dividers right across the bento
    const nSec = cfg.sections || 0, secRects = [{ x: 0, y: 0, w: W, h: H }];
    if (nSec >= 2) {
      for (let s = 1; s < nSec; s++) {
        secRects.sort((a, b) => b.w * b.h - a.w * a.h);
        const r = secRects.shift();
        const vert = r.w > r.h || (r.w === r.h && rnd() < 0.5);
        if ((vert ? r.w : r.h) < 2) { secRects.push(r); break; }
        const cut = ri(rnd, 1, (vert ? r.w : r.h) - 1);
        secRects.push(vert ? { x: r.x, y: r.y, w: cut, h: r.h } : { x: r.x, y: r.y, w: r.w, h: cut });
        secRects.push(vert ? { x: r.x + cut, y: r.y, w: r.w - cut, h: r.h } : { x: r.x, y: r.y + cut, w: r.w, h: r.h - cut });
      }
      secRects.forEach((r, i) => {
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) map[y][x] = 'ABCD'[i];
      });
    }
    // garnishes
    const nG = cfg.garnish ? ri(rnd, cfg.garnish[0], cfg.garnish[1]) : 0;
    for (let g = 0, guard = 0; g < nG && guard < 50; guard++) {
      const x = ri(rnd, 0, W - 1), y = ri(rnd, 0, H - 1);
      if (map[y][x] === '#') continue;
      const sec = map[y][x];
      let left = 0;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (map[yy][xx] === sec) left++;
      if (left <= 3) continue;
      map[y][x] = '#';
      g++;
    }
    const mapStr = map.map(r => r.join(''));
    const secNames = [...new Set(mapStr.join('').replace(/#/g, ''))];
    const secArea = n => mapStr.join('').split('').filter(c => c === n).length;
    // ingredients
    const kinds = SS.shuffle(SS.kinds.slice(), rnd).slice(0, Math.max(1, cfg.kinds || 1));
    const rules = {}, need = {};               // need: ingredient → squares of sushi to make
    if (cfg.rules && secNames.length > 1) {
      secNames.forEach((n, i) => { const k = kinds[i % kinds.length]; rules[n] = k; need[k] = (need[k] || 0) + secArea(n); });
    } else {
      const total = secNames.reduce((a, n) => a + secArea(n), 0);
      const nk = Math.min(kinds.length, ri(rnd, cfg.sushi[0], cfg.sushi[1]));
      const parts = split(total, nk, rnd, 2);
      if (!parts) return null;
      parts.forEach((a, i) => { need[kinds[i]] = (need[kinds[i]] || 0) + a; });
    }
    // sushi
    const maxDim = Math.max(W, H) + 2, sushi = [];
    let count = ri(rnd, cfg.sushi[0], cfg.sushi[1]);
    const ks = Object.keys(need);
    for (const k of ks) {
      const share = Math.max(1, Math.round(count / ks.length));
      const n = Math.max(1, Math.min(share, Math.floor(need[k] / 3)));
      const parts = split(need[k], n, rnd, 2);
      if (!parts) return null;
      parts.forEach(a => sushi.push([k, GEN.shape(a, cfg.families, rnd, maxDim)]));
    }
    if (sushi.length > 6) return null;
    const lv = { boxes: [{ map: mapStr, rules: Object.keys(rules).length ? rules : null }], sushi, turn: cfg.turn === false ? false : true };
    return GEN.finish(lv, cfg, rnd);
  };

  /** Solve a level, maybe add an order goal or an uncuttable sushi, and check it lands in the target range. */
  GEN.finish = function (lv, cfg, rnd) {
    const G = S.grid(lv.boxes);
    const pieces = lv.sushi.map(s => ({ kind: SS.kindIndex(s[0]), cells: PL.parse(s[1]), lock: !!(s[2] && s[2].lock) }));
    const budget = cfg.budget || 60000, tmax = cfg.target[1];
    let r = S.minCuts(G, pieces, { turn: lv.turn, max: tmax, limit: budget, rnd });
    if (!r) return null;
    // an uncuttable sushi: one that already fits on its own and stays whole in the solution
    if (cfg.lock && rnd() < cfg.lock) {
      const whole = r.pieces.map(p => PL.canon(p.cells) + p.kind);
      const idx = pieces.findIndex(p => whole.indexOf(PL.canon(p.cells) + p.kind) >= 0 && pieces.length > 1);
      if (idx >= 0) { lv.sushi[idx] = [lv.sushi[idx][0], lv.sushi[idx][1], { lock: true }]; pieces[idx].lock = true; }
    }
    // an order goal that the solution found above already meets
    if (cfg.goal && rnd() < cfg.goal) {
      const sol = r.pieces, kinds = [...new Set(sol.map(p => p.kind))];
      const k = SS.pick(kinds, rnd), name = SS.kinds[k];
      const sizes = sol.filter(p => p.kind === k).map(p => p.n);
      const roll = rnd();
      if (roll < 0.4) lv.goal = { count: { [name]: sizes.length } };
      else if (roll < 0.7 && sizes.every(n => n === sizes[0]) && sizes.length > 1) lv.goal = { same: [name], count: { [name]: sizes.length } };
      else lv.goal = { max: Math.max(...sol.map(p => p.n)) };
    }
    if (lv.goal || pieces.some(p => p.lock)) {
      r = S.minCuts(G, pieces, { turn: lv.turn, goal: S.normGoal(lv.goal), max: tmax, limit: budget, rnd });
      if (!r) return null;
    }
    if (r.cuts < cfg.target[0] || r.cuts > tmax) return null;
    // cutting one piece at a time sets how hard it is and the cut limit; the fewest slices with stacked pieces is the
    // three-star target (if that search runs out of time, one cut per slice is still a fair answer)
    const m = S.minSlices(G, pieces, { turn: lv.turn, goal: S.normGoal(lv.goal), max: r.cuts, limit: budget * 2 }) ||
      { cuts: r.cuts, steps: r.steps.map(s => [s]), placed: r.placed };
    lv.single = r.cuts;
    lv.target = m.cuts;
    lv.limit = r.cuts + (cfg.slack == null ? 1 : cfg.slack);
    lv.sol = { steps: m.steps, placed: m.placed.map(p => [p.i, p.rot, p.x, p.y]) };
    return lv;
  };

  /** Keep trying until a puzzle works out (or give up after `tries`). */
  GEN.find = function (cfg, seed, tries) {
    const rnd = SS.rng(seed);
    for (let t = 0; t < (tries || 60); t++) {
      const lv = GEN.make(cfg, rnd);
      if (lv) { lv.seed = seed; lv.tries = t + 1; return lv; }
    }
    return null;
  };

  /* ---------- difficulty ladders for the generated modes ---------- */
  /** Settings for the n-th puzzle of Endless / Time Attack (n from 0). */
  GEN.ladder = function (n) {
    const d = Math.min(n, 30);
    const cfg = {
      W: [2 + Math.min(3, Math.floor(d / 4)), 3 + Math.min(3, Math.floor(d / 3))],
      H: [2 + Math.min(2, Math.floor(d / 5)), 3 + Math.min(2, Math.floor(d / 4))],
      sushi: [1, Math.min(4, 1 + Math.floor(d / 3))],
      families: d < 3 ? ['rect'] : d < 8 ? ['rect', 'rect', 'L', 'T'] : ['rect', 'L', 'T', 'S', 'P', 'U'],
      kinds: Math.min(3, 1 + Math.floor(d / 4)),
      garnish: d < 5 ? null : [0, Math.min(3, Math.floor(d / 6))],
      sections: d >= 9 && d % 3 === 0 ? 2 : 0,
      rules: d >= 12,
      goal: d >= 7 ? 0.3 : 0,
      lock: d >= 10 ? 0.25 : 0,
      target: [1, Math.min(4, 1 + Math.floor(d / 4))],
      slack: d < 6 ? 2 : 1,
      budget: 50000
    };
    if (cfg.W[0] > cfg.W[1]) cfg.W[0] = cfg.W[1];
    if (cfg.H[0] > cfg.H[1]) cfg.H[0] = cfg.H[1];
    return cfg;
  };
  /** The Daily Challenge: a medium-hard puzzle with a twist, the same for everyone on a given day. */
  GEN.daily = function (dateStr) {
    const seed = SS.hash('daily:' + dateStr), rnd = SS.rng(seed);
    const twist = Math.floor(rnd() * 4);
    const cfg = {
      W: [4, 5], H: [3, 5], sushi: [2, 3], families: ['rect', 'L', 'T', 'S', 'P'], kinds: 2,
      garnish: twist === 1 ? [2, 3] : [0, 1], sections: twist === 2 ? 2 : 0, rules: twist === 2,
      goal: twist === 3 ? 1 : 0.2, lock: 0.2, target: [2, 4], slack: 1, budget: 90000
    };
    for (let i = 0; i < 12; i++) {
      const lv = GEN.find(cfg, seed + i * 7919, 40);
      if (lv) { lv.twist = twist; return lv; }
    }
    return GEN.find(GEN.ladder(8), seed, 80);
  };
})();
