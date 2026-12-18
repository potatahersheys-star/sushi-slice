/* Sushi Slice — grid shapes.
   A piece of sushi is a set of grid squares ("cells", [x, y] with y going down). Cuts run along the lines
   between squares, straight across the whole piece, so one cut can make more than two pieces: a U-shape cut
   across both arms falls into three. Pieces may turn a quarter at a time but never flip (the fish stays on top). */
(function () {
  'use strict';
  const SS = window.SS;
  const P = (SS.poly = {});

  /** Shift cells so the top-left is 0,0 and sort them in reading order. Returns {cells, w, h, dx, dy}. */
  P.norm = function (cells) {
    let mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity;
    for (const c of cells) {
      if (c[0] < mx) mx = c[0];
      if (c[0] > Mx) Mx = c[0];
      if (c[1] < my) my = c[1];
      if (c[1] > My) My = c[1];
    }
    const out = cells.map(c => [c[0] - mx, c[1] - my]);
    out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    return { cells: out, w: Mx - mx + 1, h: My - my + 1, dx: mx, dy: my };
  };

  /** '111/1..' → cells. Rows are separated by '/', any of 1 x # is a square. */
  P.parse = function (mask) {
    const cells = [];
    String(mask).split('/').forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '1' || row[x] === 'x' || row[x] === '#') cells.push([x, y]);
    });
    return P.norm(cells).cells;
  };

  P.size = function (cells) {
    let w = 0, h = 0;
    for (const c of cells) { if (c[0] >= w) w = c[0] + 1; if (c[1] >= h) h = c[1] + 1; }
    return { w, h };
  };

  /** Identity of a normalized, sorted shape. */
  P.key = cells => cells.map(c => c[0] + ',' + c[1]).join(';');

  /** A quarter turn clockwise (x, y) → (h - 1 - y, x). Keeps the shape normalized. */
  P.rot90 = function (cells) {
    const h = P.size(cells).h;
    return P.norm(cells.map(c => [h - 1 - c[1], c[0]])).cells;
  };
  P.rotate = function (cells, rot) {
    let out = P.norm(cells).cells;
    for (let r = ((rot % 360) + 360) % 360; r > 0; r -= 90) out = P.rot90(out);
    return out;
  };
  /** Points inside a W × H frame turned back by `rot` degrees (undoes P.rotate for part of a shape). */
  P.unrotate = function (pts, rot, W, H) {
    let out = pts.map(c => [c[0], c[1]]);
    for (let r = ((rot % 360) + 360) % 360; r > 0; r -= 90) {
      const w = W;
      out = out.map(c => [c[1], w - 1 - c[0]]);
      W = H; H = w;
    }
    return out;
  };

  /** The different turns of a shape: [{rot, cells, w, h, key, rel}]; rel = squares relative to the first one in reading order.
      turn === false keeps only the shape as it lies. */
  P.orients = function (cells, turn) {
    const out = [], seen = {};
    for (let r = 0; r < (turn === false ? 90 : 360); r += 90) {
      const c = P.rotate(cells, r), k = P.key(c);
      if (seen[k]) continue;
      seen[k] = 1;
      const s = P.size(c), a = c[0];
      out.push({ rot: r, cells: c, w: s.w, h: s.h, key: k, rel: c.map(q => [q[0] - a[0], q[1] - a[1]]) });
    }
    return out;
  };
  /** One name for a shape and all its turns. */
  P.canon = function (cells, turn) {
    if (turn === false) return P.key(P.norm(cells).cells);
    let best = null;
    for (let r = 0; r < 360; r += 90) { const k = P.key(P.rotate(cells, r)); if (best === null || k < best) best = k; }
    return best;
  };
  /** Which turn of `from` gives `to` (both normalized), or -1. */
  P.turnTo = function (from, to) {
    const k = P.key(P.norm(to).cells);
    for (let r = 0; r < 360; r += 90) if (P.key(P.rotate(from, r)) === k) return r;
    return -1;
  };

  /** Split a set of squares into its 4-connected parts. */
  P.components = function (cells) {
    const set = new Set(cells.map(c => c[0] + ',' + c[1]));
    const seen = new Set(), out = [];
    for (const c of cells) {
      const k0 = c[0] + ',' + c[1];
      if (seen.has(k0)) continue;
      const comp = [], stack = [c];
      seen.add(k0);
      while (stack.length) {
        const q = stack.pop();
        comp.push([q[0], q[1]]);
        const nb = [[q[0] + 1, q[1]], [q[0] - 1, q[1]], [q[0], q[1] + 1], [q[0], q[1] - 1]];
        for (const n of nb) {
          const k = n[0] + ',' + n[1];
          if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(n); }
        }
      }
      out.push(comp);
    }
    return out;
  };
  P.connected = cells => cells.length > 0 && P.components(cells).length === 1;

  /** Every line that really divides a connected shape: vertical x = 1 … w-1 and horizontal y = 1 … h-1. */
  P.lines = function (cells) {
    const s = P.size(cells), out = [];
    for (let k = 1; k < s.w; k++) out.push({ axis: 'v', k });
    for (let k = 1; k < s.h; k++) out.push({ axis: 'h', k });
    return out;
  };

  /** Cut straight along x = k ('v') or y = k ('h'). Returns the parts (cells in the same frame), or null if
      the line doesn't pass through the shape. */
  P.cut = function (cells, axis, k) {
    const a = [], b = [];
    for (const c of cells) ((axis === 'v' ? c[0] : c[1]) < k ? a : b).push(c);
    if (!a.length || !b.length) return null;
    return P.components(a).concat(P.components(b));
  };

  /** Where a cut line really goes through sushi: runs of [from, to] along the line (in squares). */
  P.lineRuns = function (cells, axis, k) {
    const set = new Set(cells.map(c => c[0] + ',' + c[1]));
    const has = (x, y) => set.has(x + ',' + y);
    const s = P.size(cells), n = axis === 'v' ? s.h : s.w, out = [];
    let start = -1;
    for (let t = 0; t <= n; t++) {
      const on = t < n && (axis === 'v' ? has(k - 1, t) && has(k, t) : has(t, k - 1) && has(t, k));
      if (on && start < 0) start = t;
      if (!on && start >= 0) { out.push([start, t]); start = -1; }
    }
    return out;
  };

  /** Lines between neighbouring squares inside a shape, merged into straight runs: [x1, y1, x2, y2] in squares. */
  P.seams = function (cells) {
    const s = P.size(cells), out = [];
    for (let k = 1; k < s.w; k++) P.lineRuns(cells, 'v', k).forEach(r => out.push([k, r[0], k, r[1]]));
    for (let k = 1; k < s.h; k++) P.lineRuns(cells, 'h', k).forEach(r => out.push([r[0], k, r[1], k]));
    return out;
  };

  /** Every row and column of the shape is one unbroken run (straight cuts then always make exactly two pieces). */
  P.orthoConvex = function (cells) {
    const rows = {}, cols = {};
    for (const c of cells) {
      (rows[c[1]] = rows[c[1]] || []).push(c[0]);
      (cols[c[0]] = cols[c[0]] || []).push(c[1]);
    }
    const run = a => { a.sort((x, y) => x - y); return a[a.length - 1] - a[0] === a.length - 1; };
    return Object.values(rows).every(run) && Object.values(cols).every(run);
  };

  /** SVG path around a set of squares (c px each), pulled in by `inset` px, with rounded corners. */
  P.outline = function (cells, c, inset, radius) {
    const set = new Set(cells.map(q => q[0] + ',' + q[1]));
    const has = (x, y) => set.has(x + ',' + y);
    const edges = new Map();
    const add = (x1, y1, x2, y2) => {
      const k = x1 + ',' + y1;
      if (!edges.has(k)) edges.set(k, []);
      edges.get(k).push([x2, y2]);
    };
    // boundary edges, walking with the shape on the right-hand side
    for (const q of cells) {
      const x = q[0], y = q[1];
      if (!has(x, y - 1)) add(x, y, x + 1, y);
      if (!has(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!has(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!has(x - 1, y)) add(x, y + 1, x, y);
    }
    let d = '';
    while (edges.size) {
      const k0 = edges.keys().next().value;
      const [sx, sy] = k0.split(',').map(Number);
      const pts = [[sx, sy]];
      let cx = sx, cy = sy, pdx = 0, pdy = 0;
      for (let guard = 0; guard < 4000; guard++) {
        const k = cx + ',' + cy, outs = edges.get(k);
        if (!outs) break;
        let idx = 0;
        if (outs.length > 1) {      // where two corners touch, keep turning right so each part stays its own loop
          let bestC = -9;
          outs.forEach(([nx, ny], i) => { const cr = pdx * (ny - cy) - pdy * (nx - cx); if (cr > bestC) { bestC = cr; idx = i; } });
        }
        const [nx, ny] = outs.splice(idx, 1)[0];
        if (!outs.length) edges.delete(k);
        pdx = nx - cx; pdy = ny - cy;
        cx = nx; cy = ny;
        if (cx === sx && cy === sy) break;
        pts.push([cx, cy]);
      }
      const n0 = pts.length, cor = [];
      for (let i = 0; i < n0; i++) {
        const a = pts[(i + n0 - 1) % n0], b = pts[i], e = pts[(i + 1) % n0];
        if ((b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]) !== 0) cor.push(b);
      }
      const n = cor.length;
      if (n < 3) continue;
      const dir = (a, b) => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
      const pt = cor.map((b, i) => {
        const a = cor[(i + n - 1) % n], e = cor[(i + 1) % n];
        const di = dir(a, b), dout = dir(b, e);
        return [b[0] * c + inset * (-di[1] - dout[1]), b[1] * c + inset * (di[0] + dout[0])];
      });
      for (let i = 0; i < n; i++) {
        const a = pt[(i + n - 1) % n], b = pt[i], e = pt[(i + 1) % n];
        const li = Math.hypot(b[0] - a[0], b[1] - a[1]), lo = Math.hypot(e[0] - b[0], e[1] - b[1]);
        const r = Math.min(radius, li / 2, lo / 2);
        const p1 = [b[0] + (a[0] - b[0]) * r / li, b[1] + (a[1] - b[1]) * r / li];
        const p2 = [b[0] + (e[0] - b[0]) * r / lo, b[1] + (e[1] - b[1]) * r / lo];
        d += (i ? 'L' : 'M') + f1(p1[0]) + ' ' + f1(p1[1]) + 'Q' + f1(b[0]) + ' ' + f1(b[1]) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
      }
      d += 'Z';
    }
    return d;
  };
  const f1 = v => +v.toFixed(1);
})();
