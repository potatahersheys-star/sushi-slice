/* Sushi Slice — the puzzle engine.
   grid():     turns a level's bento boxes into one grid of squares (sections, garnishes, ingredient rules).
   pack():     fills every free square of the bento with the pieces: nothing overlaps, nothing crosses a divider
               or sits on a garnish, and every piece lies in a section that takes its ingredient.
   minCuts():  the fewest straight cuts that turn the sushi into pieces that pack and meet the order,
               found by iterative deepening, one piece per cut. Sets each level's cut limit.
   minSlices(): the same when one slice of the knife can cut several pieces lined up on the cutting board:
               the three-star target, and what the hints follow.
   stackLayout(): how to line pieces up on the board so one slice cuts each of them where it should.
   boardRun(): which pieces on the board one slice really goes through (the game's stacking rule).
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
  /**
   * Replay one slice of the knife: a list of cuts [{i, axis, k}], all working on the list as it was before the slice
   * (one cut on its own works too). The cut pieces leave the list and their parts join the end, cut by cut.
   */
  S.applyStep = function (pieces, step) {
    const cuts = Array.isArray(step) ? step : [step];
    const gone = new Set(cuts.map(c => c.i)), parts = [];
    for (const c of cuts) {
      const p = pieces[c.i], cut = p && PL.cut(p.cells, c.axis, c.k);
      if (!cut) throw new Error('That cut does not go through piece ' + c.i);
      cut.forEach(cells => parts.push(Object.assign({}, p, { cells: PL.norm(cells).cells })));
    }
    return pieces.filter((p, i) => !gone.has(i)).concat(parts);
  };
  /** Replay one cut the way minCuts() records it: piece i leaves the list and its parts join the end. */
  S.applyCut = (pieces, step) => S.applyStep(pieces, [step]);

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

  /* ---------- fewest slices: one slice can cut several pieces lined up on the board ---------- */
  /**
   * The fewest slices of the knife when one slice may go through any number of pieces, each along one straight line
   * (the player lines them up on the cutting board first). Without turning, every cut in a slice runs the same way.
   * Arguments as minCuts (rnd is not used), plus opt.stack (default true: every slice must pass stackLayout) and
   * opt.fewest (default true: of the answers with the fewest slices, find one with the fewest cuts in all, so nothing
   * is stacked for nothing). Returns { cuts, steps, pieces, placed, work } like minCuts, except that each step is one
   * slice: a list of cuts [{i, axis, k}], replayed with applyStep. Cuts that can wait are left as late as they can,
   * so the first slice holds only what has to be cut straight away. null when there is no way within opt.max
   * slices, undefined when it ran out of budget (if that happens while looking for fewer cuts in all, it keeps the
   * answer it has).
   *
   * How: one slice can cut every piece at once, so d slices can make whatever cutting each sushi on its own, at
   * most d cuts deep, can make. The search fills the bento square by square (like pack) and takes the piece for each
   * square from the sushi, cutting it on the way while it has slices to spare; the other parts wait on the board.
   */
  S.minSlices = function (G, pieces0, opt) {
    opt = opt || {};
    const turn = opt.turn !== false, g = opt.goal || S.normGoal(null), budget = opt.limit || 300000;
    const W = G.W, N = W * G.H, comp = G.comp, allow = G.allow;
    let work = 0;
    const mk = (cells, kind, lock) => {
      const c = PL.norm(cells).cells, tag = kind + (lock ? 'L' : '') + '|';
      return { cells: c, kind, lock: !!lock, n: c.length, key: tag + PL.canon(c, turn), ex: tag + PL.key(c) };
    };
    const st0 = pieces0.map(p => mk(p.cells, p.kind, p.lock));
    if (st0.reduce((a, p) => a + p.n, 0) !== S.freeCount(G)) return null;
    // with "same size" and an exact count, every piece of that ingredient ends up exactly this big
    const unit = new Array(NK).fill(0), counted = [];
    for (let k = 0; k < NK; k++) {
      if ((g.same & (1 << k)) && g.count[k] > 0) {
        const A = st0.filter(p => p.kind === k).reduce((a, p) => a + p.n, 0);
        if (A % g.count[k]) return null;
        unit[k] = A / g.count[k];
      }
      if (g.count[k] >= 0 || (g.same & (1 << k))) counted.push(k);
    }
    const sizeOK = p => p.n <= g.max && p.n >= g.min && !(unit[p.kind] > 0 && p.n !== unit[p.kind]);
    const partOK = p => p.n >= g.min && !(unit[p.kind] > 0 && p.n % unit[p.kind]);   // can still end up as good pieces
    if (!st0.every(partOK)) return null;
    const areaOf = new Array(NK).fill(0);
    for (const p of st0) areaOf[p.kind] += p.n;

    // ---- how deep it has to go at least, whatever the bento looks like ----
    const fitC = new Map(), needC = new Map(), mostC = new Map();
    const fine = p => {
      let f = fitC.get(p.key);
      if (f == null) { f = sizeOK(p) && fitsAlone(G, p.cells, p.kind, turn); fitC.set(p.key, f); }
      return f;
    };
    // slices this piece needs before every part of it fits somewhere on its own
    function need(p) {
      if (fine(p)) return 0;
      if (p.lock || p.n === 1) return Infinity;
      let v = needC.get(p.key);
      if (v != null) return v;
      v = Infinity;
      for (const ln of PL.lines(p.cells)) {
        let worst = 0;
        for (const c of PL.cut(p.cells, ln.axis, ln.k)) {
          const q = mk(c, p.kind, false);
          worst = partOK(q) ? Math.max(worst, need(q)) : Infinity;
          if (worst + 1 >= v) break;
        }
        v = Math.min(v, worst + 1);
      }
      needC.set(p.key, v);
      return v;
    }
    // the most pieces d slices can make of p
    function most(p, d) {
      if (d <= 0 || p.lock || p.n === 1) return 1;
      const k = p.key + '#' + d;
      let v = mostC.get(k);
      if (v != null) return v;
      v = 1;
      for (const ln of PL.lines(p.cells)) {
        let s = 0;
        for (const c of PL.cut(p.cells, ln.axis, ln.k)) s += most(mk(c, p.kind, false), d - 1);
        if (s > v) v = s;
        if (v >= p.n) break;
      }
      mostC.set(k, v);
      return v;
    }
    let lb = opt.min || 0;
    for (const p of st0) lb = Math.max(lb, need(p));
    for (let k = 0; k < NK; k++) {
      if (g.count[k] < 0) continue;
      const mine = st0.filter(p => p.kind === k);
      if (mine.length > g.count[k]) return null;
      let d = 0;
      while (mine.reduce((a, p) => a + most(p, d), 0) < g.count[k]) if (++d > 12) return null;
      lb = Math.max(lb, d);
    }
    const maxD = opt.max == null ? 8 : opt.max;
    if (lb > maxD) return null;

    // ---- the search for D slices (and, without turning, which way each slice runs: pat) ----
    let D = 0, pat = null, exC = null, memo = null;
    const oriC = new Map();
    const orients = p => { let o = oriC.get(p.ex); if (!o) { o = PL.orients(p.cells, turn); oriC.set(p.ex, o); } return o; };
    // the slice a cut along `axis` can go in, for a piece whose next free slice is t (-1: none)
    const sliceFor = (t, axis) => {
      if (!pat) return t < D ? t : -1;
      for (let s = t; s < D; s++) if (pat[s] === axis) return s;
      return -1;
    };
    /* Every piece that p (next free slice t) can give right now, grouped by that piece and biggest first:
       [{ F, ori, vars: [{ chain, rest }] }]. chain: the cuts on the way, {ln, s, j, parts} = cut along ln in slice s
       and keep part j; rest: the other parts, which wait on the board for later, {q, t, ci, j}. */
    function extract(p, t) {
      const ck = p.ex + '@' + t;
      let out = exC.get(ck);
      if (out) return out;
      const groups = new Map();
      const add = (F, chain, rest) => {
        if (++work > budget) throw ABORT;
        let gr = groups.get(F.key);
        if (!gr) { gr = { F, ori: orients(F), vars: [], seen: new Set() }; groups.set(F.key, gr); }
        const rk = rest.map(r => r.q.key + '@' + r.t).sort().join('/');
        if (gr.seen.has(rk)) return;
        gr.seen.add(rk);
        gr.vars.push({ chain, rest });
      };
      if (sizeOK(p)) add(p, [], []);
      if (!p.lock && p.n > 1) {
        const done = new Set();
        for (const ln of PL.lines(p.cells)) {
          const s = sliceFor(t, ln.axis);
          if (s < 0) continue;
          const parts = PL.cut(p.cells, ln.axis, ln.k).map(c => mk(c, p.kind, false));
          if (!parts.every(partOK)) continue;
          const pk = parts.map(q => q.key).sort().join('/') + '@' + s;
          if (done.has(pk)) continue;
          done.add(pk);
          const used = new Set();
          parts.forEach((q, j) => {
            if (used.has(q.key)) return;
            used.add(q.key);
            const others = [];
            parts.forEach((o, jj) => { if (jj !== j) others.push({ q: o, t: s + 1, ci: 0, j: jj }); });
            for (const gr of extract(q, s + 1)) {
              for (const v of gr.vars) add(gr.F, [{ ln, s, j, parts }].concat(v.chain), others.concat(v.rest.map(r => ({ q: r.q, t: r.t, ci: r.ci + 1, j: r.j }))));
            }
          });
        }
      }
      out = [...groups.values()].sort((a, b) => b.F.n - a.F.n);
      exC.set(ck, out);
      return out;
    }
    const base = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (comp[i] < 0) base[i] = 1;
    const occ = new Uint8Array(N), cnt = new Array(NK).fill(0), size = new Array(NK).fill(0);
    // squares still empty in each section, and the sections an ingredient may go in
    const secs = G.sections, room = new Int32Array(secs.length), openArea = new Array(NK).fill(0);
    const ruled = secs.map((s, i) => i).filter(i => allow[i]);
    function roomOK(open) {
      openArea.fill(0);
      for (const e of open) openArea[e.p.kind] += e.p.n;
      for (const c of ruled) {           // a section that takes only some ingredients needs enough of them left
        let have = 0;
        for (let k = 0; k < NK; k++) if (allow[c] & (1 << k)) have += openArea[k];
        if (have < room[c]) return false;
      }
      if (ruled.length) {
        for (let k = 0; k < NK; k++) {   // and each ingredient needs somewhere left to go
          if (!openArea[k]) continue;
          let space = 0;
          for (let c = 0; c < secs.length; c++) if (!allow[c] || (allow[c] & (1 << k))) space += room[c];
          if (space < openArea[k]) return false;
        }
      }
      return true;
    }
    const seen = new Int32Array(N), stack = new Int32Array(N), trail = [];
    let stamp = 0;
    // a closed-off pocket smaller than anything the waiting sushi can still make can never be filled
    function pocketsOK(open) {
      let m = Infinity;
      for (const e of open) {
        const ex = extract(e.p, e.t);
        if (!ex.length) return false;
        m = Math.min(m, ex[ex.length - 1].F.n);
      }
      if (m <= 1) return true;
      stamp++;
      for (let i = 0; i < N; i++) {
        if (occ[i] || seen[i] === stamp) continue;
        const c = comp[i];
        let sp = 0, sz = 0;
        stack[sp++] = i;
        seen[i] = stamp;
        while (sp) {
          const j = stack[--sp], x = j % W;
          sz++;
          if (x > 0 && !occ[j - 1] && seen[j - 1] !== stamp && comp[j - 1] === c) { seen[j - 1] = stamp; stack[sp++] = j - 1; }
          if (x < W - 1 && !occ[j + 1] && seen[j + 1] !== stamp && comp[j + 1] === c) { seen[j + 1] = stamp; stack[sp++] = j + 1; }
          if (j >= W && !occ[j - W] && seen[j - W] !== stamp && comp[j - W] === c) { seen[j - W] = stamp; stack[sp++] = j - W; }
          if (j + W < N && !occ[j + W] && seen[j + W] !== stamp && comp[j + W] === c) { seen[j + W] = stamp; stack[sp++] = j + W; }
        }
        if (sz < m) return false;
      }
      return true;
    }
    // can the order still come out right?
    function countsOK(open) {
      for (const k of counted) {
        if (size[k]) {                // "same size": everything left of this ingredient must split into that size, in time
          for (const e of open) if (e.p.kind === k && (e.p.n % size[k] || most(e.p, D - e.t) < e.p.n / size[k])) return false;
        }
        if (g.count[k] < 0) continue;
        let lo = cnt[k], hi = cnt[k];
        for (const e of open) if (e.p.kind === k) { lo++; hi += most(e.p, D - e.t); }
        if (lo > g.count[k] || hi < g.count[k]) return false;
      }
      return true;
    }
    // cap: the most cuts in all (the search runs again with smaller caps to find the answer with the fewest cuts)
    let cap = Infinity, used = 0;
    function capOK(open) {
      if (cap === Infinity) return true;
      let need = used;
      for (const e of open) if (!fine(e.p)) need++;
      return need <= cap;
    }
    function stateKey(pos, open) {
      let s = pos + '|';
      for (let i = pos; i < N; i++) s += occ[i];
      s += '|' + open.map(e => e.p.key + '@' + e.t).sort().join('/');
      for (const k of counted) s += '|' + cnt[k] + ':' + size[k];
      if (cap !== Infinity) s += '|' + used;
      return s;
    }
    function dfs(pos, open) {
      if (++work > budget) throw ABORT;
      while (pos < N && occ[pos]) pos++;
      if (pos >= N) {
        if (open.length) return false;
        for (const k of counted) if (g.count[k] >= 0 && cnt[k] !== g.count[k]) return false;
        return finish();
      }
      if (!open.length) return false;
      const key = stateKey(pos, open);
      if (memo.has(key)) return false;
      memo.add(key);
      if (!capOK(open) || !countsOK(open) || !roomOK(open) || !pocketsOK(open)) return false;
      const px = pos % W, py = (pos / W) | 0, c = comp[pos], al = allow[c];
      const tried = new Set();
      for (let ei = 0; ei < open.length; ei++) {
        const e = open[ei], ek = e.p.key + '@' + e.t, k = e.p.kind;
        if (tried.has(ek)) continue;
        tried.add(ek);
        if (al && !(al & (1 << k))) continue;
        if (g.count[k] >= 0 && cnt[k] >= g.count[k]) continue;
        const same = (g.same & (1 << k)) !== 0;
        for (const gr of extract(e.p, e.t)) {
          const F = gr.F;
          if (same && (size[k] ? F.n !== size[k] : areaOf[k] % F.n)) continue;
          for (const o of gr.ori) {
            work++;
            let ok = true;
            for (const r of o.rel) {
              const x = px + r[0];
              if (x < 0 || x >= W) { ok = false; break; }
              const j = (py + r[1]) * W + x;
              if (j >= N || occ[j] || comp[j] !== c) { ok = false; break; }
            }
            if (!ok) continue;
            for (const r of o.rel) occ[(py + r[1]) * W + px + r[0]] = 1;
            room[c] -= F.n;
            cnt[k]++;
            const s0 = size[k];
            if (same) size[k] = F.n;
            const others = open.slice(0, ei).concat(open.slice(ei + 1));
            for (const v of gr.vars) {
              if (used + v.chain.length > cap) continue;
              const made = v.rest.map(r => ({ p: r.q, t: r.t, ci: r.ci, j: r.j }));
              trail.push({ e, v, o, x: px - o.cells[0][0], y: py - o.cells[0][1], made });
              used += v.chain.length;
              const ok = dfs(pos + 1, others.concat(made));
              used -= v.chain.length;
              if (ok) return true;
              trail.pop();
            }
            cnt[k]--;
            size[k] = s0;
            room[c] += F.n;
            for (const r of o.rel) occ[(py + r[1]) * W + px + r[0]] = 0;
          }
        }
      }
      return false;
    }
    // a full bento: keep it if every slice can really be lined up on the board (cuts as late as they can go, or else
    // as early as they can)
    let roots0 = null, found = null;
    function finish() {
      for (const lateFirst of [true, false]) {
        const r = build(roots0, lateFirst);
        if (opt.stack === false || stackable(r)) { found = r; return true; }
      }
      return false;
    }
    function stackable(r) {
      let st = st0;
      for (const step of r.steps) {
        if (step.length > 1 && !S.stackLayout(step.map(c => ({ cells: st[c.i].cells, axis: c.axis, k: c.k })), turn)) return false;
        st = S.applyStep(st, step);
      }
      return true;
    }
    // turn the winning path back into slices: the cutting trees, when each cut happens, then slice by slice
    function build(roots0, lateFirst) {
      const nodeOf = new Map(), blank = p => ({ p, cut: null, kids: null, place: null });
      const roots = roots0.map(e => { const n = blank(e.p); nodeOf.set(e, n); return n; });
      for (const a of trail) {
        let cur = nodeOf.get(a.e);
        a.v.chain.forEach((c, ci) => {
          cur.cut = { axis: c.ln.axis, k: c.ln.k, s: c.s };
          cur.kids = c.parts.map(blank);
          for (const m of a.made) if (m.ci === ci) nodeOf.set(m, cur.kids[m.j]);
          cur = cur.kids[c.j];
        });
        cur.place = { o: a.o, x: a.x, y: a.y };
      }
      const late = n => {
        if (!n.cut) return D;
        let s = Math.min(...n.kids.map(late)) - 1;
        if (pat) while (s >= 0 && pat[s] !== n.cut.axis) s--;
        n.cut.s = Math.max(s, n.cut.s);       // never earlier than the search had it
        return n.cut.s;
      };
      if (lateFirst) roots.forEach(late);
      let list = roots;
      const steps = [];
      for (let s = 0; s < D; s++) {
        const idx = [];
        list.forEach((n, i) => { if (n.cut && n.cut.s === s) idx.push(i); });
        if (!idx.length) continue;
        steps.push(idx.map(i => ({ i, axis: list[i].cut.axis, k: list[i].cut.k })));
        const gone = new Set(idx), kids = [];
        idx.forEach(i => kids.push(...list[i].kids));
        list = list.filter((n, i) => !gone.has(i)).concat(kids);
      }
      const placed = list.map((n, i) => ({
        i, rot: PL.turnTo(n.p.cells, n.place.o.cells), x: n.place.x, y: n.place.y,
        cells: n.place.o.cells.map(q => [n.place.x + q[0], n.place.y + q[1]])
      }));
      return { cuts: steps.length, steps, pieces: list.map(n => n.p), placed, work };
    }
    const patterns = d => {
      let out = [[]];
      for (let i = 0; i < d; i++) out = out.flatMap(a => [a.concat('v'), a.concat('h')]);
      return out;
    };
    const exByPat = new Map();
    function search(d, p, c) {
      D = d; pat = p; cap = c; used = 0;
      const pk = d + ':' + (p ? p.join('') : '');
      if (!exByPat.has(pk)) exByPat.set(pk, new Map());
      exC = exByPat.get(pk);
      memo = new Set();
      trail.length = 0;
      occ.set(base);
      cnt.fill(0);
      size.fill(0);
      secs.forEach((s, i) => { room[i] = s.n; });
      roots0 = st0.map(q => ({ p: q, t: 0 }));
      return dfs(0, roots0);
    }
    // the fewest cuts in all could be: every sushi that doesn't fit has to be cut, and so must enough for the order
    let lbC = 0;
    for (let k = 0; k < NK; k++) {
      const mine = st0.filter(p => p.kind === k);
      lbC += Math.max(mine.filter(p => !fine(p)).length, g.count[k] >= 0 ? g.count[k] - mine.length : 0);
    }
    const cutsIn = r => r.steps.reduce((a, s) => a + s.length, 0);
    try {
      for (let d = lb; d <= maxD; d++) {
        for (const p of turn ? [null] : patterns(d)) {
          if (!search(d, p, Infinity)) continue;
          let best = found;
          // as few slices as can be: now the same number of slices with the fewest cuts in all (nothing extra to stack)
          if (opt.fewest !== false) {
            try {
              for (let c = lbC; c < cutsIn(best); c++) {
                let hit = null;
                for (const p2 of turn ? [null] : patterns(d)) if (search(d, p2, c)) { hit = found; break; }
                if (hit) { best = hit; break; }
              }
            } catch (e) {
              if (e !== ABORT) throw e;
            }
          }
          best.work = work;
          return best;
        }
      }
    } catch (e) {
      if (e === ABORT) return undefined;
      throw e;
    }
    return null;
  };

  /**
   * How to line pieces up on the cutting board so that one slice goes through all of them: one after another along
   * the knife, each touching the next. items: [{cells, axis, k}], the pieces as they lie and where each is cut.
   * The knife runs down the board; with turn === false the pieces can't turn, so it runs the way their cuts do.
   * Returns { vert, cols, rows, line, place: [{ i, rot, bx, by }] } in stacking order: rot = extra turn (degrees),
   * (bx, by) = top-left of the turned piece, line = the knife's column (vert) or row; or null if they can't be.
   */
  S.stackLayout = function (items, turn) {
    if (!items.length || items.length > 6) return null;
    if (turn === false && items.some(it => it.axis !== items[0].axis)) return null;
    const vert = turn !== false || items[0].axis === 'v';
    // each way a piece can lie with its cut running down the board: its squares with the knife at x = 0, and the
    // rows where the knife touches it
    const opts = items.map((it, i) => {
      const s = PL.size(it.cells), out = [];
      const rots = turn === false ? [0] : it.axis === 'v' ? [0, 180] : [90, 270];
      for (const rot of rots) {
        let cells = PL.rotate(it.cells, rot), k = it.k;
        if (turn !== false) k = it.axis === 'v' ? (rot ? s.w - it.k : it.k) : (rot === 90 ? s.h - it.k : it.k);
        if (!vert) cells = PL.norm(cells.map(q => [q[1], q[0]])).cells;       // work sideways, then swap back
        const at = [...new Set(cells.filter(q => q[0] === k - 1 || q[0] === k).map(q => q[1]))];
        out.push({ i, rot, k, h: PL.size(cells).h, cells: cells.map(q => [q[0] - k, q[1]]), at });
      }
      return out;
    });
    // add the pieces one at a time; each must touch the knife next to (or level with) a row it already touches.
    // Pieces may tuck into each other's gaps, as long as no squares overlap.
    const n = items.length, used = new Array(n).fill(false), chosen = [], taken = new Set(), rows = new Set();
    let tries = 0, best = null;
    const box = () => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of chosen) for (const q of c.o.cells) {
        x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1] + c.dy); y1 = Math.max(y1, q[1] + c.dy);
      }
      return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    };
    (function rec() {
      if (++tries > 4000) return;
      const b = chosen.length ? box() : null, size = b ? b.w * b.h + b.w : 0;   // smaller and narrower is better
      if (best && size >= best.size) return;
      if (chosen.length === n) { best = { size, b, list: chosen.map(c => ({ o: c.o, dy: c.dy })) }; return; }
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        for (const o of opts[i]) {
          const cand = [];
          if (!chosen.length) cand.push(0);
          else {
            const lo = Math.min(...rows), hi = Math.max(...rows);
            for (let dy = lo - 1 - Math.max(...o.at); dy <= hi + 1 - Math.min(...o.at); dy++) {
              if (!o.at.some(a => rows.has(a + dy) || rows.has(a + dy - 1) || rows.has(a + dy + 1))) continue;
              if (o.cells.some(q => taken.has(q[0] + ',' + (q[1] + dy)))) continue;
              cand.push(dy);
            }
            cand.sort((a, b) => Math.abs(a) - Math.abs(b));
          }
          for (const dy of cand) {
            used[i] = true;
            chosen.push({ o, dy });
            o.cells.forEach(q => taken.add(q[0] + ',' + (q[1] + dy)));
            const added = o.at.map(a => a + dy).filter(r => !rows.has(r));
            added.forEach(r => rows.add(r));
            rec();
            added.forEach(r => rows.delete(r));
            o.cells.forEach(q => taken.delete(q[0] + ',' + (q[1] + dy)));
            chosen.pop();
            used[i] = false;
          }
        }
      }
    })();
    if (!best) return null;
    const b = best.b;
    const place = best.list.map(c => ({ i: c.o.i, rot: c.o.rot, bx: -c.o.k - b.x0, by: c.dy - b.y0 }));
    if (vert) return { vert, cols: b.w, rows: b.h, line: -b.x0, place };
    return { vert, cols: b.h, rows: b.w, line: -b.x0, place: place.map(r => ({ i: r.i, rot: r.rot, bx: r.by, by: r.bx })) };
  };

  /**
   * Which pieces on the cutting board one slice goes through: the rule stackLayout() lines pieces up for.
   * pieces: [{ cells (as they lie), bx, by (top-left square on the board), ok (may be cut) }]; the knife runs down
   * board column line X (axis 'v') or along row line X ('h'), aimed at pieces[start]. A piece joins when the line
   * crosses it and it touches the knife level with, or one square along from, a piece already in the run.
   * Returns [{ i, k }] with k = the cut within that piece, the aimed piece first ([] if the line misses it).
   */
  S.boardRun = function (pieces, axis, X, start) {
    const vert = axis === 'v', cand = new Map();
    pieces.forEach((p, i) => {
      if (i !== start && !p.ok) return;
      const s = PL.size(p.cells), a0 = vert ? p.bx : p.by, w = vert ? s.w : s.h;
      if (!(a0 < X && X < a0 + w)) return;
      const k = X - a0, b0 = vert ? p.by : p.bx, at = new Set();
      for (const q of p.cells) {
        const across = vert ? q[0] : q[1];
        if (across === k - 1 || across === k) at.add(b0 + (vert ? q[1] : q[0]));
      }
      cand.set(i, { i, k, at });
    });
    if (!cand.has(start)) return [];
    const first = cand.get(start), run = [first], rows = new Set(first.at);
    cand.delete(start);
    for (let grew = true; grew;) {
      grew = false;
      for (const [i, c] of cand) {
        if (![...c.at].some(r => rows.has(r) || rows.has(r - 1) || rows.has(r + 1))) continue;
        run.push(c);
        c.at.forEach(r => rows.add(r));
        cand.delete(i);
        grew = true;
      }
    }
    return run.map(c => ({ i: c.i, k: c.k }));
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
