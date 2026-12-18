/* Sushi Slice — the puzzle engine.
   grid():     turns a level's bento boxes into one grid of squares (sections, garnishes, ingredient rules).
   pack():     fills every free square of the bento with the pieces: nothing overlaps, nothing crosses a divider
               or sits on a garnish, and every piece lies in a section that takes its ingredient.
   minCuts():  the fewest straight cuts that turn the sushi into pieces that pack and meet the order,
               found by iterative deepening. Used for hints in the browser and by tools/build-levels.js.
   validate(): checks a finished bento from scratch. A level is only won when this says so. */
(function () {
  'use strict';
  const SS = window.SS, PL = SS.poly;
  const S = (SS.solver = {});
  const ABORT = { abort: true };
  const NK = SS.kinds.length;

  /* ---------- the bento as one grid ---------- */
  /**
   * boxes: [{ map: ['..A', '#.A'], rules: { A: 'salmon' } }]
   *   map squares: '.' plain section, a letter = a named section (dividers run between sections), '#' a garnish.
   *   rules: section letter (or '.') → ingredient, or several joined by '|'.
   * Boxes sit side by side, one empty column apart. Returns { W, H, comp, allow, sections, parts }:
   *   comp[y * W + x] = section number, or -1 where there is no free square.
   */
  S.grid = function (boxes) {
    let W = 0, H = 0;
    const parts = boxes.map(b => {
      const w = Math.max(...b.map.map(r => r.length)), h = b.map.length, x0 = W ? W + 1 : 0;
      W = x0 + w;
      H = Math.max(H, h);
      return { b, x0, w, h };
    });
    const comp = new Int16Array(W * H).fill(-1), sections = [];
    parts.forEach((pt, bi) => {
      const ids = {};
      pt.blocked = [];
      pt.b.map.forEach((row, y) => {
        for (let x = 0; x < pt.w; x++) {
          const ch = row[x] || '#';
          if (ch === '#') { pt.blocked.push([x, y]); continue; }
          const name = ch;
          if (ids[name] == null) {
            const rule = pt.b.rules && pt.b.rules[name];
            let mask = 0;
            if (rule) String(rule).split('|').forEach(r => { const i = SS.kindIndex(r); if (i >= 0) mask |= 1 << i; });
            ids[name] = sections.length;
            sections.push({ box: bi, name, allow: mask, n: 0 });
          }
          comp[y * W + pt.x0 + x] = ids[name];
          sections[ids[name]].n++;
        }
      });
    });
    return { W, H, comp, allow: sections.map(s => s.allow), sections, parts };
  };
  S.freeCount = G => G.comp.reduce((a, v) => a + (v >= 0 ? 1 : 0), 0);

  /* ---------- order goals ---------- */
  /**
   * goal: { count: { salmon: 3 }, same: ['tuna'], max: 2, min: 2 }
   *   count: exactly this many pieces of an ingredient   same: every piece of it the same size
   *   max / min: no piece bigger / smaller than this many squares
   */
  S.normGoal = function (goal) {
    const g = { count: new Array(NK).fill(-1), same: 0, max: Infinity, min: 0, any: false };
    if (!goal) return g;
    if (goal.count) for (const k in goal.count) { const i = SS.kindIndex(k); if (i >= 0) { g.count[i] = goal.count[k]; g.any = true; } }
    if (goal.same) goal.same.forEach(k => { const i = SS.kindIndex(k); if (i >= 0) { g.same |= 1 << i; g.any = true; } });
    if (goal.max) { g.max = goal.max; g.any = true; }
    if (goal.min) { g.min = goal.min; g.any = true; }
    return g;
  };
  /** Does a list of pieces ([{kind, n}]) meet the goal? Returns the first broken rule or '' */
  S.goalBreak = function (g, pieces) {
    const cnt = new Array(NK).fill(0), size = new Array(NK).fill(-1);
    for (const p of pieces) {
      cnt[p.kind]++;
      if (p.n > g.max) return 'max';
      if (p.n < g.min) return 'min';
      if (g.same & (1 << p.kind)) {
        if (size[p.kind] < 0) size[p.kind] = p.n;
        else if (size[p.kind] !== p.n) return 'same';
      }
    }
    for (let k = 0; k < NK; k++) if (g.count[k] >= 0 && cnt[k] !== g.count[k]) return 'count';
    return '';
  };

  /* ---------- does one piece fit anywhere on its own? ---------- */
  function fitsAlone(G, cells, kind, turn) {
    for (const o of PL.orients(cells, turn)) {
      for (let y = 0; y + o.h <= G.H; y++) {
        for (let x = 0; x + o.w <= G.W; x++) {
          const c0 = G.comp[(y + o.cells[0][1]) * G.W + x + o.cells[0][0]];
          if (c0 < 0 || (G.allow[c0] && !(G.allow[c0] & (1 << kind)))) continue;
          let ok = true;
          for (const q of o.cells) if (G.comp[(y + q[1]) * G.W + x + q[0]] !== c0) { ok = false; break; }
          if (ok) return true;
        }
      }
    }
    return false;
  }
  S.fitsAlone = fitsAlone;

  /* ---------- packing ---------- */
  /**
   * Fill every free square with the pieces (an exact fit: the levels always have exactly as much sushi as bento).
   * pieces: [{cells, kind}] (cells normalized). opt: { turn (default true), taken (Uint8Array of squares already
   * filled), limit (search steps), rnd }.
   * Returns [{i, rot, x, y, cells}] where rot turns pieces[i].cells into the placed shape and cells are absolute
   * squares; null when it can't be done; undefined when it gave up.
   */
  S.pack = function (G, pieces, opt) {
    opt = opt || {};
    const W = G.W, N = W * G.H, comp = G.comp, allow = G.allow, limit = opt.limit || 150000;
    const occ = new Uint8Array(N);
    let free = 0;
    for (let i = 0; i < N; i++) { if (comp[i] < 0 || (opt.taken && opt.taken[i])) occ[i] = 1; else free++; }
    let need = 0;
    for (const p of pieces) need += p.cells.length;
    if (need !== free) return null;
    if (!pieces.length) return [];
    const types = [], byKey = {};
    pieces.forEach((p, i) => {
      const k = p.kind + '|' + PL.canon(p.cells, opt.turn);
      let t = byKey[k];
      if (!t) {
        let orients = PL.orients(p.cells, opt.turn);
        if (opt.rnd) orients = SS.shuffle(orients.slice(), opt.rnd);
        t = byKey[k] = { kind: p.kind, n: p.cells.length, orients, ids: [], left: 0, r: opt.rnd ? opt.rnd() : 0 };
        types.push(t);
      }
      t.ids.push(i);
      t.left++;
    });
    types.sort((a, b) => b.n - a.n || a.r - b.r);
    const out = [], seen = new Int32Array(N), stack = new Int32Array(N);
    let nodes = 0, stamp = 0;

    // a closed-off pocket smaller than every piece left can never be filled
    function pocketsOK() {
      let m = Infinity;
      for (const t of types) if (t.left && t.n < m) m = t.n;
      if (m === Infinity || m <= 1) return true;
      stamp++;
      for (let i = 0; i < N; i++) {
        if (occ[i] || seen[i] === stamp) continue;
        const c = comp[i];
        let sp = 0, size = 0;
        stack[sp++] = i;
        seen[i] = stamp;
        while (sp) {
          const j = stack[--sp], x = j % W;
          size++;
          if (x > 0 && !occ[j - 1] && seen[j - 1] !== stamp && comp[j - 1] === c) { seen[j - 1] = stamp; stack[sp++] = j - 1; }
          if (x < W - 1 && !occ[j + 1] && seen[j + 1] !== stamp && comp[j + 1] === c) { seen[j + 1] = stamp; stack[sp++] = j + 1; }
          if (j >= W && !occ[j - W] && seen[j - W] !== stamp && comp[j - W] === c) { seen[j - W] = stamp; stack[sp++] = j - W; }
          if (j + W < N && !occ[j + W] && seen[j + W] !== stamp && comp[j + W] === c) { seen[j + W] = stamp; stack[sp++] = j + W; }
        }
        if (size < m) return false;
      }
      return true;
    }
    function rec(p, left) {
      if (!left) return true;
      if (++nodes > limit) throw ABORT;
      while (p < N && occ[p]) p++;
      if (p >= N) return false;
      const px = p % W, py = (p / W) | 0, c = comp[p], al = allow[c];
      for (const t of types) {
        if (!t.left || (al && !(al & (1 << t.kind)))) continue;
        for (const o of t.orients) {
          let ok = true;
          for (const r of o.rel) {
            const x = px + r[0];
            if (x < 0 || x >= W) { ok = false; break; }
            const j = (py + r[1]) * W + x;
            if (j >= N || occ[j] || comp[j] !== c) { ok = false; break; }
          }
          if (!ok) continue;
          for (const r of o.rel) occ[(py + r[1]) * W + px + r[0]] = 1;
          t.left--;
          out.push({ t, o, x: px - o.cells[0][0], y: py - o.cells[0][1] });
          if (pocketsOK() && rec(p + 1, left - 1)) return true;
          out.pop();
          t.left++;
          for (const r of o.rel) occ[(py + r[1]) * W + px + r[0]] = 0;
        }
      }
      return false;           // this square has to be covered and nothing fits it
    }
    try {
      if (!rec(0, pieces.length)) return null;
    } catch (e) {
      if (e === ABORT) return undefined;
      throw e;
    }
    // identical pieces may lie turned differently, so each one gets its own turn for the shape that was placed
    const pool = new Map(types.map(t => [t, t.ids.slice()]));
    return out.map(s => {
      const i = pool.get(s.t).shift();
      return { i, rot: PL.turnTo(pieces[i].cells, s.o.cells), x: s.x, y: s.y, cells: s.o.cells.map(q => [s.x + q[0], s.y + q[1]]) };
    });
  };

  /* ---------- fewest cuts ---------- */
  /** Replay one cut the way minCuts() records it: piece i leaves the list and its parts join the end. */
  S.applyCut = function (pieces, step) {
    const p = pieces[step.i];
    const parts = PL.cut(p.cells, step.axis, step.k).map(c => Object.assign({}, p, { cells: PL.norm(c).cells }));
    return pieces.slice(0, step.i).concat(pieces.slice(step.i + 1), parts);
  };

  /**
   * The fewest cuts that make the pieces fit the bento and meet the order.
   * pieces: [{cells, kind, lock}] as they lie now (cells normalized; lock = may not be cut).
   * opt: { turn (default true), goal (normalized), max (deepest search, default 8), min (start depth),
   *        limit (work budget), rnd (shuffles the search, for variety) }
   * Returns { cuts, steps: [{i, axis, k}], pieces, placed } (replay steps with applyCut, then pack `pieces`
   * with `placed`), null when there is no way within opt.max cuts, or undefined when it ran out of budget.
   */
  S.minCuts = function (G, pieces0, opt) {
    opt = opt || {};
    const turn = opt.turn !== false, g = opt.goal || S.normGoal(null), budget = opt.limit || 300000;
    const rnd = opt.rnd || null;
    let work = 0;
    const fitCache = new Map(), packCache = new Map();
    const mk = p => {
      const cells = PL.norm(p.cells).cells;
      return { cells, kind: p.kind, lock: !!p.lock, n: cells.length, key: p.kind + (p.lock ? 'L' : '') + '|' + PL.canon(cells, turn) };
    };
    const fits = p => {
      let f = fitCache.get(p.key);
      if (f == null) {
        f = fitsAlone(G, p.cells, p.kind, turn);
        fitCache.set(p.key, f);
      }
      return f;
    };
    const st0 = pieces0.map(mk);
    // a straight cut adds exactly one piece when every sushi is "orthoconvex"; otherwise it can add more
    const oneGain = st0.every(p => PL.orthoConvex(p.cells));
    // with "same size" and an exact count, every piece of that ingredient ends up exactly this big
    const unit = new Array(NK).fill(0);
    for (let k = 0; k < NK; k++) {
      if ((g.same & (1 << k)) && g.count[k] > 0) {
        const A = st0.filter(p => p.kind === k).reduce((a, p) => a + p.n, 0);
        unit[k] = A % g.count[k] ? -1 : A / g.count[k];
      }
    }
    const mustCut = p => !fits(p) || p.n > g.max || (unit[p.kind] > 0 && p.n > unit[p.kind]);
    function dead(st) {
      const cnt = new Array(NK).fill(0);
      for (const p of st) {
        cnt[p.kind]++;
        if (p.n < g.min) return true;
        if (p.lock && mustCut(p)) return true;
        const u = unit[p.kind];
        if (u < 0 || (u > 0 && p.n % u)) return true;
      }
      for (let k = 0; k < NK; k++) if (g.count[k] >= 0 && cnt[k] > g.count[k]) return true;
      return false;
    }
    function lowerBound(st) {
      const must = new Array(NK).fill(0), cnt = new Array(NK).fill(0);
      for (const p of st) { cnt[p.kind]++; if (mustCut(p)) must[p.kind]++; }
      let lb = 0;
      for (let k = 0; k < NK; k++) {
        const def = g.count[k] >= 0 ? g.count[k] - cnt[k] : 0;
        lb += Math.max(must[k], def > 0 ? (oneGain ? def : 1) : 0);
      }
      return lb;
    }
    const stateKey = st => st.map(p => p.key).sort().join('/');
    function tryPack(st, k) {
      if (packCache.has(k)) return packCache.get(k);
      const r = S.pack(G, st, { turn, limit: 80000, rnd });
      work += 50;
      packCache.set(k, r);
      return r;
    }
    let memo = null;
    function dfs(st, rem) {
      if (++work > budget) throw ABORT;
      const k = stateKey(st);
      const seen = memo.get(k);
      if (seen != null && seen >= rem) return null;
      memo.set(k, rem);
      if (dead(st)) return null;
      const need = lowerBound(st);
      if (need > rem) return null;
      if (need === 0 && !S.goalBreak(g, st)) {
        const placed = tryPack(st, k);
        if (placed) return { steps: [], st, placed };
      }
      if (!rem) return null;
      // cuts on different pieces can happen in any order, so when some piece has to be cut anyway, cut it first
      let cand = [];
      const must = [];
      st.forEach((p, i) => { if (!p.lock && p.n > 1) { cand.push(i); if (mustCut(p)) must.push(i); } });
      if (must.length) {
        must.sort((a, b) => PL.lines(st[a].cells).length - PL.lines(st[b].cells).length);
        cand = [must[0]];
      } else if (rnd) SS.shuffle(cand, rnd);
      for (const i of cand) {
        const p = st[i], tried = new Set();
        let lines = PL.lines(p.cells);
        const s = PL.size(p.cells);
        lines.sort((a, b) => Math.abs(a.k - (a.axis === 'v' ? s.w : s.h) / 2) - Math.abs(b.k - (b.axis === 'v' ? s.w : s.h) / 2));
        if (rnd) lines = SS.shuffle(lines, rnd);
        for (const ln of lines) {
          const kids = PL.cut(p.cells, ln.axis, ln.k).map(c => mk({ cells: c, kind: p.kind }));
          const ck = kids.map(q => q.key).sort().join('/');
          if (tried.has(ck)) continue;
          tried.add(ck);
          const r = dfs(st.slice(0, i).concat(st.slice(i + 1), kids), rem - 1);
          if (r) { r.steps.unshift({ i, axis: ln.axis, k: ln.k }); return r; }
        }
      }
      return null;
    }
    const maxD = opt.max == null ? 8 : opt.max;
    try {
      for (let d = opt.min || 0; d <= maxD; d++) {
        memo = new Map();
        const r = dfs(st0, d);
        if (r) return { cuts: r.steps.length, steps: r.steps, pieces: r.st, placed: r.placed, work };
      }
    } catch (e) {
      if (e === ABORT) return undefined;
      throw e;
    }
    return null;
  };

  /* ---------- checking a finished bento ---------- */
  /**
   * Checks everything from scratch, trusting nothing the game remembered while the player worked.
   * placed: [{cells: absolute squares in the grid, kind, n}] for the pieces in the bento; loose = pieces left out.
   * Returns { ok, problems: [code...] } with codes:
   *   loose, outside, garnish, overlap, divider, rule, empty, cuts, count, same, max, min
   */
  S.validate = function (G, placed, loose, g, cuts, limit) {
    const probs = [];
    const add = c => { if (probs.indexOf(c) < 0) probs.push(c); };
    if (loose > 0) add('loose');
    if (cuts > limit) add('cuts');
    const owner = new Int32Array(G.W * G.H).fill(-1);
    placed.forEach((p, pi) => {
      let sec = null;
      for (const q of p.cells) {
        const x = q[0], y = q[1];
        if (x < 0 || y < 0 || x >= G.W || y >= G.H) { add('outside'); continue; }
        const j = y * G.W + x, c = G.comp[j];
        if (c < 0) { add('garnish'); continue; }
        if (owner[j] >= 0) add('overlap');
        owner[j] = pi;
        if (sec === null) sec = c;
        else if (sec !== c) add('divider');
        if (G.allow[c] && !(G.allow[c] & (1 << p.kind))) add('rule');
      }
    });
    for (let j = 0; j < G.W * G.H; j++) if (G.comp[j] >= 0 && owner[j] < 0) { add('empty'); break; }
    const gb = S.goalBreak(g, placed.map(p => ({ kind: p.kind, n: p.cells.length })));
    if (gb && !loose) add(gb);
    return { ok: probs.length === 0, problems: probs };
  };
})();
