/* Sushi Slice — gameplay: cutting, moving, turning and packing.
   A level is a cutting board with sushi on it next to one or more bento boxes.
   - Tap a piece to aim the knife at the grid line nearest your finger. A dashed line shows exactly where the
     cut will go. Tap Slice! (or the same spot again, or press Enter) to cut. Cuts are always straight, along the
     lines between squares, right through the piece.
   - Stacking: pieces on the cutting board sit on its grid. One slice goes on through every piece pushed right up
     against the aimed one along the knife's line (SS.solver.boardRun decides which), and counts as one cut.
     A gap of one square keeps a piece out of it; pieces in the bento are always cut on their own.
   - Drag pieces into the bento. They snap to its squares: a green outline shows where a piece will land and a red
     one that it won't fit (it would overlap, poke out, sit on a garnish, cross a divider or break a section's rule).
   - Turn a piece with the Turn button, a right-click, or R / Space / the mouse wheel while dragging.
   - Undo takes back the last move, whatever it was: a slice (the pieces it cut come back whole, and the cut is
     yours again), or a piece put in the bento, moved, taken out or turned (it goes back where it was). Undo never
     costs a star: an undone slice simply doesn't count. Where a level limits undos, only slices use them up.
   - Hints come from the solver, starting from however things are right now; when the best next slice cuts several
     pieces, the hint lines them up on the board (one move, so Undo puts them back).
   The level is only won when SS.solver.validate() checks the whole bento from scratch and finds nothing wrong. */
(function () {
  'use strict';
  const SS = window.SS, PL = SS.poly, SV = SS.solver, A = SS.art;
  const $ = s => document.querySelector(s);
  const G = (SS.game = {});
  const C = 56, FR = 18, IN = 8;          // square size, bento frame and inner padding (stage px)
  let S = null, drag = null, zTop = 30, hoverKey = '', resizeT = 0, wheelT = 0, coachT = 0, toastT = 0;

  const MSG = {
    out: ['That pokes out of the bento.', 'Not quite inside the box.'],
    occupied: ['Something’s already there.', 'That spot is taken.'],
    garnish: ['Keep the garnish clear!', 'That square belongs to the garnish.'],
    divider: ['Pieces can’t cross a divider.', 'That crosses a divider.'],
    noturn: ['No room to turn it here.', 'It bumps into something when it turns.']
  };
  const WIN = ['Delicious!', 'Perfectly packed!', 'Oishii!', 'Beautiful bento!', 'Chef’s kiss!', 'Neat as a pin!', 'Itadakimasu!', 'So tidy!'];
  const clamp = SS.clamp;
  const kindName = k => SS.kindInfo[k].name;
  const lower = k => kindName(k).toLowerCase();

  /** ★★★ = no more cuts than the target and no hint; one extra cut or a hint costs a star. help: were hints used?
      (Undoing is not help: an undone slice comes off the cut count, and that's all.) */
  G.starsFor = function (cuts, target, help) {
    let s = 3;
    if (cuts > target) s -= cuts > target + 1 ? 2 : 1;
    if (help) s -= 1;
    return Math.max(1, s);
  };

  /* ---------- footprints ---------- */
  const footCache = new Map();
  /** The squares a piece covers as it lies (turned by rot). */
  function foot(p, rot) {
    rot = rot == null ? p.rot : rot;
    rot = ((rot % 360) + 360) % 360;
    const k = p.key + '@' + rot;
    let f = footCache.get(k);
    if (!f) {
      const cells = PL.rotate(p.cells, rot), s = PL.size(cells);
      f = { cells, w: s.w, h: s.h, key: PL.key(cells) };
      footCache.set(k, f);
    }
    return f;
  }
  G.foot = foot;

  /* ---------- the bento (also used by the menus) ---------- */
  /** box: { map, rules, name }. Returns { el, fw, fh, gx, gy } (gx, gy: where the squares start inside el). */
  SS.buildBento = function (box, c, opt) {
    opt = opt || {};
    const g = SV.grid([box]), W = g.W, H = g.H, gw = W * c, gh = H * c;
    const fr = opt.frame == null ? FR : opt.frame, ins = opt.inset == null ? IN : opt.inset;
    const fw = gw + 2 * (fr + ins), fh = gh + 2 * (fr + ins);
    const el = document.createElement('div');
    el.className = 'bento';
    el.style.width = fw + 'px';
    el.style.height = fh + 'px';
    const r = +(c * 0.16).toFixed(1);
    let cells = '', dv = '', gar = '', labels = '';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const s = g.comp[y * W + x];
        if (s < 0) { cells += `<rect class="gc" x="${x * c + 2}" y="${y * c + 2}" width="${c - 4}" height="${c - 4}" rx="${r}"/>`; continue; }
        const al = g.allow[s];
        const tint = al ? ` style="fill:${SS.kindInfo[SS.kinds[Math.log2(al & -al)]].light}"` : '';
        cells += `<rect class="${(x + y) % 2 ? 'o' : ''}${al ? ' rl' : ''}" x="${x * c + 2}" y="${y * c + 2}" width="${c - 4}" height="${c - 4}" rx="${r}"${tint}/>`;
      }
    }
    g.parts[0].blocked.forEach((q, i) => {
      const id = A.garnishIds[SS.hash(box.map.join('/') + ':' + q[0] + ',' + q[1] + ':' + i) % A.garnishIds.length];
      gar += `<g transform="translate(${q[0] * c} ${q[1] * c}) scale(${(c / 56).toFixed(4)})">${A.garnish[id]}</g>`;
    });
    // dividers run between squares of different sections
    const t = Math.max(5, c * 0.13);
    for (let k = 1; k < W; k++) {
      let st = -1;
      for (let y = 0; y <= H; y++) {
        const a = y < H ? g.comp[y * W + k - 1] : -1, b = y < H ? g.comp[y * W + k] : -1;
        const on = a >= 0 && b >= 0 && a !== b;
        if (on && st < 0) st = y;
        if (!on && st >= 0) { dv += `<rect class="dv" x="${(k * c - t / 2).toFixed(1)}" y="${st * c - 4}" width="${t.toFixed(1)}" height="${(y - st) * c + 8}" rx="${(t / 2).toFixed(1)}"/>`; st = -1; }
      }
    }
    for (let k = 1; k < H; k++) {
      let st = -1;
      for (let x = 0; x <= W; x++) {
        const a = x < W ? g.comp[(k - 1) * W + x] : -1, b = x < W ? g.comp[k * W + x] : -1;
        const on = a >= 0 && b >= 0 && a !== b;
        if (on && st < 0) st = x;
        if (!on && st >= 0) { dv += `<rect class="dv" x="${st * c - 4}" y="${(k * c - t / 2).toFixed(1)}" width="${(x - st) * c + 8}" height="${t.toFixed(1)}" rx="${(t / 2).toFixed(1)}"/>`; st = -1; }
      }
    }
    // a little tag on the frame for every section that only takes certain ingredients: on an edge the section
    // touches, never on top of another tag; just the icons when the name won't fit; a badge inside the section
    // when it touches no edge at all
    if (opt.labels !== false) {
      const taken = { t: [], b: [], l: [], r: [] };
      const free = (side, a, b) => taken[side].every(u => b + 4 <= u[0] || a >= u[1] + 4);
      const longest = list => {
        let best = [], run = [];
        list.forEach((v, i) => { run = i && v === list[i - 1] + 1 ? run.concat(v) : [v]; if (run.length > best.length) best = run; });
        return best;
      };
      g.sections.forEach((sec, si) => {
        if (!sec.allow) return;
        const ks = SS.kinds.filter((k, i) => sec.allow & (1 << i));
        const names = ks.map(kindName), title = names.join(' or ') + ' only';
        const edge = { t: [], b: [], l: [], r: [] };
        for (let x = 0; x < W; x++) { if (g.comp[x] === si) edge.t.push(x); if (g.comp[(H - 1) * W + x] === si) edge.b.push(x); }
        for (let y = 0; y < H; y++) { if (g.comp[y * W] === si) edge.l.push(y); if (g.comp[y * W + W - 1] === si) edge.r.push(y); }
        const full = 22 + ks.length * 19 + names.join(' / ').length * 6.6, small = 10 + ks.length * 19;
        let pick = null;
        for (const len of [full, small]) {
          for (const side of ['t', 'b', 'l', 'r']) {
            const run = longest(edge[side]);
            if (!run.length) continue;
            const room = side === 't' || side === 'b' ? fw : fh;
            const mid = SS.clamp(fr + ins + (run[0] + run[run.length - 1] + 1) / 2 * c, len / 2 + 2, room - len / 2 - 2);
            if (!free(side, mid - len / 2, mid + len / 2)) continue;
            pick = { side, mid, len, short: len === small };
            break;
          }
          if (pick) break;
        }
        const icons = ks.map(k => A.swatch(k, 18)).join('');
        if (pick) {
          taken[pick.side].push([pick.mid - pick.len / 2, pick.mid + pick.len / 2]);
          const side = pick.side === 'l' || pick.side === 'r';
          const lx = side ? (pick.side === 'l' ? fr / 2 : fw - fr / 2) : pick.mid;
          const ly = side ? pick.mid : (pick.side === 't' ? fr / 2 : fh - fr / 2);
          labels += `<span class="slabel${side ? ' v' : ''}${pick.short ? ' short' : ''}" style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px" title="${title}">` +
            icons + (pick.short ? '' : `<b>${names.join(' / ')}</b>`) + '</span>';
          return;
        }
        // inside the section: the square nearest its middle
        let sx = 0, sy = 0, n = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g.comp[y * W + x] === si) { sx += x; sy += y; n++; }
        let best = null, bd = Infinity;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (g.comp[y * W + x] !== si) continue;
          const d = (x - sx / n) ** 2 + (y - sy / n) ** 2;
          if (d < bd) { bd = d; best = [x, y]; }
        }
        labels += `<span class="sbadge" style="left:${(fr + ins + (best[0] + 0.5) * c).toFixed(1)}px;top:${(fr + ins + (best[1] + 0.5) * c).toFixed(1)}px" title="${title}">${icons}</span>`;
      });
    }
    el.innerHTML = '<div class="frame"></div>' +
      `<div class="inner" style="left:${fr}px;top:${fr}px;width:${gw + 2 * ins}px;height:${gh + 2 * ins}px"></div>` +
      `<svg class="grid" style="left:${fr + ins}px;top:${fr + ins}px" width="${gw}" height="${gh}" viewBox="0 0 ${gw} ${gh}" aria-hidden="true" focusable="false">${cells}${gar}${dv}</svg>` +
      labels + (box.name ? `<span class="bname">${SS.esc(box.name)}</span>` : '');
    return { el, fw, fh, gx: fr + ins, gy: fr + ins };
  };

  /* ---------- level setup ---------- */
  /**
   * Start a level. opt: { mode, onWin(result), sub (subtitle), noResult }
   */
  G.start = function (lv, opt) {
    G.leave();
    opt = opt || {};
    const info = SS.levelInfo(lv);
    if (!info || info.target == null) { SS.ui.toast('Sorry, that puzzle could not be prepared.'); return false; }
    const boxes = SS.boxesOf(lv), grid = SV.grid(boxes), ch = lv.ch || null;
    const target = info.target, single = info.single != null ? info.single : target;
    const limit = SS.limitFor(lv, info);
    const undo = lv.undo != null ? lv.undo : ch && ch.undo != null ? ch.undo : Infinity;
    S = {
      lv, opt, mode: opt.mode || lv.mode || 'classic', grid, info, target, single, limit, undoLeft: undo, undoMax: undo,
      bg: null, stacks: stackNeed(lv, info),
      goal: SV.normGoal(lv.goal), turnOK: lv.turn !== false, pieces: [], uid: 0, occ: new Int32Array(grid.W * grid.H).fill(-1),
      cuts: 0, undos: 0, hints: 0, history: [], aim: null, sel: null, hintAim: null, done: false, paused: false,
      t0: performance.now(), pausedFor: 0, geom: null, scale: 1, snap: null, tut: null, coachy: !!(lv.coach || (ch && ch.index === 0))
    };
    S.boxes = grid.parts.map((pt, i) => ({ i, x0: pt.x0, W: pt.w, H: pt.h, spec: boxes[i] }));
    $('#result').hidden = true;
    $('#result').classList.remove('show');
    const st = $('#stage');
    st.innerHTML = '';
    st.className = 'stage';
    $('#stagehost').className = 'stagehost';
    // board and bentos
    const board = document.createElement('div');
    board.className = 'board';
    board.innerHTML = '<div class="bgrid"></div>';
    st.appendChild(board);
    S.boardEl = board;
    S.gridEl = board.firstChild;
    S.boxes.forEach(b => {
      const bb = SS.buildBento(b.spec, C);
      b.el = bb.el; b.fw = bb.fw; b.fh = bb.fh; b.ix = bb.gx; b.iy = bb.gy;
      st.appendChild(bb.el);
    });
    const gh = document.createElement('div');
    gh.className = 'ghost';
    gh.innerHTML = '<svg aria-hidden="true" focusable="false"><path/></svg>';
    st.appendChild(gh);
    S.ghost = gh;
    const knl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    knl.setAttribute('class', 'knl');
    knl.innerHTML = '<g class="kn-hover"></g><g class="kn-hint"></g><g class="kn-aim"></g>';
    st.appendChild(knl);
    S.knl = knl;
    // the sushi
    lv.sushi.forEach((s, i) => makePiece({ kind: s[0], cells: PL.parse(s[1]), rot: 0, lock: !!(s[2] && s[2].lock), src: i, off: [0, 0] }));
    S.geom = null;
    hud();
    actbar();
    orderCard();
    compose();
    S.tut = lv.tut ? { steps: lv.tut, i: 0 } : null;
    if (S.tut) showTut();
    else coach(lv.tip || lv.twist || '', 7000);
    return true;
  };

  /** How big the stacks in the known solution get ([{cols, rows}]), so the cutting board can be made big enough. */
  function stackNeed(lv, info) {
    const out = [];
    if (!info.sol) return out;
    let st = SS.piecesOf(lv);
    try {
      for (const step of info.sol.steps) {
        const cuts = [].concat(step);
        if (cuts.length > 1) {
          const lay = SV.stackLayout(cuts.map(c => ({ cells: st[c.i].cells, axis: c.axis, k: c.k })), lv.turn !== false);
          if (lay) out.push({ cols: lay.cols, rows: lay.rows });
        }
        st = SV.applyStep(st, cuts);
      }
    } catch (e) { /* a stale solution: the board just uses its usual size */ }
    return out;
  }

  G.leave = function () {
    if (drag) endDragListeners();
    drag = null;
    if (S) { clearTimeout(S.hintT); clearTimeout(S.winT1); clearTimeout(S.winT2); clearTimeout(S.handT); }
    S = null;
    clearTimeout(coachT);
    const c = $('#coach');
    if (c) c.classList.remove('show');
    hand(null);
    const host = $('#stagehost');
    if (host) host.classList.remove('grab', 'grabbing', 'knifey');
  };
  G.restart = function () {
    if (!S) return;
    const lv = S.lv, opt = S.opt;
    G.start(lv, opt);
  };
  G.active = () => !!S;
  G.peek = () => S;
  G.pause = function (on) {
    if (!S) return;
    if (on && !S.paused) { S.paused = true; S.pauseAt = performance.now(); }
    if (!on && S.paused) { S.paused = false; S.pausedFor += performance.now() - S.pauseAt; }
  };
  G.elapsed = () => S ? ((S.paused ? S.pauseAt : performance.now()) - S.t0 - S.pausedFor) / 1000 : 0;

  /* ---------- pieces ---------- */
  function makePiece(o) {
    const s = PL.size(o.cells);
    const p = Object.assign({ uid: ++S.uid, x: 0, y: 0, inBox: false, box: -1, gx: 0, gy: 0, z: 0, lift: false }, o);
    p.w = s.w; p.h = s.h; p.n = p.cells.length; p.key = PL.key(p.cells); p.ki = SS.kindIndex(p.kind);
    // the face goes on the square nearest the middle
    const mx = p.cells.reduce((a, q) => a + q[0] + 0.5, 0) / p.n, my = p.cells.reduce((a, q) => a + q[1] + 0.5, 0) / p.n;
    let fc = p.cells[0], bd = Infinity;
    for (const q of p.cells) { const d = Math.hypot(q[0] + 0.5 - mx, q[1] + 0.5 - my); if (d < bd - 1e-6) { bd = d; fc = q; } }
    const el = document.createElement('div');
    el.className = 'pc k-' + p.kind + (p.lock ? ' locked' : '');
    p.bw = p.w * C; p.bh = p.h * C;
    el.style.width = p.bw + 'px';
    el.style.height = p.bh + 'px';
    el.style.setProperty('--blink', (3.2 + Math.random() * 4).toFixed(2) + 's');
    el.style.setProperty('--bdl', (-Math.random() * 6).toFixed(2) + 's');
    el.innerHTML = `<div class="shade"><div class="rot">${A.sushiSVG(p.kind, p.cells, C, p.off)}` +
      `<div class="facew" style="left:${fc[0] * C}px;top:${fc[1] * C}px;width:${C}px;height:${C}px"><div class="facer">${A.face}` +
      (p.lock ? `<i class="lockb" title="Can’t be cut">${A.icon('lock')}</i>` : '') + '</div></div></div></div>';
    p.el = el;
    p.rotEl = el.querySelector('.rot');
    p.faceEl = el.querySelector('.facer');
    el.style.zIndex = p.z = ++zTop;
    $('#stage').appendChild(el);
    S.pieces.push(p);
    setRot(p);
    return p;
  }
  function dropPiece(p) {
    const i = S.pieces.indexOf(p);
    if (i >= 0) S.pieces.splice(i, 1);
    p.el.remove();
    if (S.sel === p) S.sel = null;
    if (S.aim && S.aim.p === p) S.aim = null;
  }
  function snapshot(p) {
    return { uid: p.uid, kind: p.kind, cells: p.cells, rot: p.rot, lock: p.lock, src: p.src, off: p.off.slice(), x: p.x, y: p.y, inBox: p.inBox, box: p.box, gx: p.gx, gy: p.gy, bx: p.bx, by: p.by };
  }
  /** Where a piece lies and how it's turned: what a move changes, and what undoing the move puts back. */
  function stateOf(p) {
    return { inBox: p.inBox, box: p.box, gx: p.gx, gy: p.gy, rot: p.rot, bx: p.bx, by: p.by };
  }
  function sameState(a, b) {
    if ((((a.rot - b.rot) % 360) + 360) % 360 || a.inBox !== b.inBox) return false;
    return a.inBox ? a.box === b.box && a.gx === b.gx && a.gy === b.gy : a.bx === b.bx && a.by === b.by;
  }
  function setPos(p, x, y) {
    p.x = x; p.y = y;
    p.el.style.transform = `translate(${(x - p.bw / 2).toFixed(1)}px,${(y - p.bh / 2).toFixed(1)}px)`;
  }
  function setRot(p) {
    p.rotEl.style.transform = `rotate(${p.rot}deg)${p.lift ? ' scale(1.04)' : ''}`;
    p.faceEl.style.transform = `rotate(${-p.rot}deg)`;
  }
  function fly(p, x, y) {
    p.el.classList.add('fly');
    setPos(p, x, y);
    clearTimeout(p.flyT);
    p.flyT = setTimeout(() => p.el.classList.remove('fly'), 360);
  }
  function flash(p, cls, ms) {
    p.el.classList.remove(cls);
    void p.el.offsetWidth;
    p.el.classList.add(cls);
    clearTimeout(p[cls + 'T']);
    p[cls + 'T'] = setTimeout(() => p.el && p.el.classList.remove(cls), ms || 600);
  }
  const nope = p => flash(p, 'nope', 480);
  function toStage(e) {
    const r = $('#stage').getBoundingClientRect();
    return { x: (e.clientX - r.left) / S.scale, y: (e.clientY - r.top) / S.scale };
  }
  /** stage px → screen px (for things drawn outside the scaled stage) */
  function toScreen(x, y) {
    const r = $('#stage').getBoundingClientRect();
    return { x: r.left + x * S.scale, y: r.top + y * S.scale };
  }
  const boxCenter = (p, b, gx, gy, f) => [b.gx + (gx - b.x0 + f.w / 2) * C, b.gy + (gy + f.h / 2) * C];

  /* ---------- the bento grid ---------- */
  function mark(p, v) {
    const f = foot(p);
    for (const q of f.cells) S.occ[(p.gy + q[1]) * S.grid.W + p.gx + q[0]] = v;
  }
  /** Can footprint f sit with its top-left at local (x, y) in bento b? */
  function fitsIn(b, f, x, y, p) {
    if (x < 0 || y < 0 || x + f.w > b.W || y + f.h > b.H) return { ok: false, why: 'out' };
    let sec = null, taken = false;
    for (const q of f.cells) {
      const j = (y + q[1]) * S.grid.W + b.x0 + x + q[0], c = S.grid.comp[j];
      if (c < 0) return { ok: false, why: 'garnish' };
      if (sec === null) sec = c;
      else if (sec !== c) return { ok: false, why: 'divider' };
      const al = S.grid.allow[c];
      if (al && !(al & (1 << p.ki))) return { ok: false, why: 'rule', allow: al };
      const o = S.occ[j];
      if (o >= 0 && o !== p.uid) taken = true;
    }
    return taken ? { ok: false, why: 'occupied' } : { ok: true };
  }
  function whyText(r) {
    if (r.why === 'rule') {
      const ks = SS.kinds.filter((k, i) => r.allow & (1 << i)).map(kindName);
      return `That section is for ${ks.join(' or ').toLowerCase()} only.`;
    }
    return SS.pick(MSG[r.why] || MSG.out);
  }

  /* ---------- the cutting board's grid ---------- */
  // S.bg = { x0, y0, cols, rows }: where the board's squares start (stage px) and how many there are. A piece on the
  // board has its top-left square at (p.bx, p.by).
  const onBoard = q => !q.inBox && !q.lift && q.bx != null;
  /** Which board squares are taken: the piece's uid, or -1. skip: pieces to leave out. */
  function boardOcc(skip) {
    const bg = S.bg, occ = new Int32Array(bg.cols * bg.rows).fill(-1);
    for (const q of S.pieces) {
      if (!onBoard(q) || (skip && skip.indexOf(q) >= 0)) continue;
      for (const c of foot(q).cells) {
        const x = q.bx + c[0], y = q.by + c[1];
        if (x >= 0 && y >= 0 && x < bg.cols && y < bg.rows) occ[y * bg.cols + x] = q.uid;
      }
    }
    return occ;
  }
  /** Is footprint f free at (bx, by)? Returns 0 if not, 1 if free, 2 if free and touching nothing (not even corners). */
  function spotAt(f, bx, by, occ) {
    const bg = S.bg;
    if (bx < 0 || by < 0 || bx + f.w > bg.cols || by + f.h > bg.rows) return 0;
    let alone = true;
    for (const c of f.cells) {
      const x = bx + c[0], y = by + c[1];
      if (occ[y * bg.cols + x] >= 0) return 0;
      if (alone) {
        for (let dy = -1; dy <= 1 && alone; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < bg.cols && ny < bg.rows && occ[ny * bg.cols + nx] >= 0) { alone = false; break; }
          }
        }
      }
    }
    return alone ? 2 : 1;
  }
  /** The free spot for footprint f nearest the (fractional) top-left (fx, fy). opt.gap: the cost in squares of a spot
      that touches another piece; opt.within: only this close. Returns { bx, by } or null. */
  function boardSpot(f, fx, fy, occ, opt) {
    opt = opt || {};
    const bg = S.bg;
    let best = null, bd = Infinity;
    for (let by = 0; by + f.h <= bg.rows; by++) {
      for (let bx = 0; bx + f.w <= bg.cols; bx++) {
        const d = Math.hypot(bx - fx, by - fy);
        if (d >= bd || (opt.within != null && d > opt.within)) continue;
        const s = spotAt(f, bx, by, occ);
        if (!s) continue;
        const cost = d + (s === 1 && opt.gap ? opt.gap : 0);
        if (cost < bd) { bd = cost; best = { bx, by }; }
      }
    }
    return best;
  }
  /** Put a piece on board square (bx, by), gliding there unless quick. */
  function setBoard(p, bx, by, quick) {
    const f = foot(p);
    p.bx = bx; p.by = by;
    const x = S.bg.x0 + (bx + f.w / 2) * C, y = S.bg.y0 + (by + f.h / 2) * C;
    if (quick) setPos(p, x, y); else fly(p, x, y);
  }
  /** Where a piece's top-left square would be if its middle were at stage point (x, y). */
  function boardAt(p, x, y) {
    const f = foot(p);
    return { fx: (x - S.bg.x0) / C - f.w / 2, fy: (y - S.bg.y0) / C - f.h / 2 };
  }

  /** The pieces one slice through piece p goes through: [{ p, k }], p first. On the board that is p and every piece
      lined up touching it along the line; in a bento, p alone. */
  function runOf(p, axis, k) {
    if (!S.bg || !onBoard(p)) return [{ p, k }];
    const list = S.pieces.filter(onBoard);
    const items = list.map(q => ({ cells: foot(q).cells, bx: q.bx, by: q.by, ok: !q.lock && q.n > 1 }));
    const run = SV.boardRun(items, axis, (axis === 'v' ? p.bx : p.by) + k, list.indexOf(p));
    return run.length ? run.map(r => ({ p: list[r.i], k: r.k })) : [{ p, k }];
  }
  /** Does piece p (on the board) now touch another piece along a line that would cut both? */
  function stacked(p) {
    if (!S.bg || !onBoard(p) || p.lock || p.n < 2) return null;
    const f = foot(p);
    for (const axis of ['v', 'h']) {
      for (let k = 1; k < (axis === 'v' ? f.w : f.h); k++) {
        const run = runOf(p, axis, k);
        if (run.length > 1) return run;
      }
    }
    return null;
  }

  /* ---------- layout: board and bentos side by side (wide) or stacked (tall) ---------- */
  function compose() {
    if (!S) return;
    const host = $('#stagehost'), vw = host.clientWidth, vh = host.clientHeight;
    if (!vw || !vh) return;
    const land = vw >= vh * 1.05;
    if ((!S.geom || S.geom.land !== land) && !drag) layoutStage(land, vw, vh);
    const g = S.geom;
    if (!g) return;
    const s = Math.min(vw / g.SW, vh / g.SH, 1.25);
    S.scale = s;
    const st = $('#stage');
    st.style.width = g.SW + 'px';
    st.style.height = g.SH + 'px';
    st.style.transform = `translate(${((vw - g.SW * s) / 2).toFixed(1)}px,${((vh - g.SH * s) / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
    S.knl.setAttribute('width', g.SW);
    S.knl.setAttribute('height', g.SH);
    S.knl.setAttribute('viewBox', `0 0 ${g.SW} ${g.SH}`);
    requestAnimationFrame(() => { if (S) { redrawLines(); showTut(true); } });
  }
  G.compose = compose;

  function shelf(rects, maxW, gap) {
    rects.sort((a, b) => b.h - a.h || b.w - a.w);
    let x = 0, y = 0, rowH = 0, W = 0;
    for (const r of rects) {
      if (x > 0 && x + r.w > maxW) { y += rowH + gap; x = 0; rowH = 0; }
      r.x = x; r.y = y;
      x += r.w + gap;
      rowH = Math.max(rowH, r.h);
      W = Math.max(W, x - gap);
    }
    return { W, H: y + rowH };
  }

  const M = 30, GAP = 46, BP = 24;           // stage margin, board-to-bento gap, the board's rim (stage px)
  /** The bentos in a row: their size together (and each one's place in the row, b.ox). */
  function bentoRow() {
    let bw = 0, bh = 0;
    S.boxes.forEach((b, i) => { b.ox = bw + (i ? 40 : 0); bw = b.ox + b.fw; bh = Math.max(bh, b.fh); });
    return { bw, bh, labelTop: S.boxes.some(b => b.spec.rules || b.spec.name) ? 18 : 0 };
  }
  /** The stage's size [w, h] with a board of cols × rows squares (k: bentoRow()). */
  function stageSize(land, cols, rows, k) {
    const BW = cols * C + 2 * BP, BH = rows * C + 2 * BP;
    return land ? [M + BW + GAP + k.bw + M, M + Math.max(BH, k.bh + k.labelTop) + M] : [M + Math.max(BW, k.bw) + M, M + k.labelTop + k.bh + GAP + BH + M];
  }
  /** Set out the stage with a board of cols × rows squares, and put every piece back on its square. */
  function placeStage(land, cols, rows, k) {
    const iw = cols * C, ih = rows * C;
    const BW = iw + 2 * BP, BH = ih + 2 * BP;
    const [SW, SH] = stageSize(land, cols, rows, k);
    let bx, by, kx, ky;
    if (land) {
      const H = Math.max(BH, k.bh + k.labelTop);
      bx = M; by = M + (H - BH) / 2; kx = M + BW + GAP; ky = M + (H - k.bh - k.labelTop) / 2 + k.labelTop;
    } else {
      const W = Math.max(BW, k.bw);
      kx = M + (W - k.bw) / 2; ky = M + k.labelTop; bx = M + (W - BW) / 2; by = M + k.labelTop + k.bh + GAP;
    }
    S.boardEl.style.left = bx + 'px';
    S.boardEl.style.top = by + 'px';
    S.boardEl.style.width = BW + 'px';
    S.boardEl.style.height = BH + 'px';
    S.boxes.forEach(b => {
      b.sx = kx + b.ox; b.sy = ky + (k.bh - b.fh) / 2;
      b.el.style.left = b.sx + 'px';
      b.el.style.top = b.sy + 'px';
      b.gx = b.sx + b.ix; b.gy = b.sy + b.iy;
    });
    S.geom = { land, SW, SH, board: { x: bx + BP - 6, y: by + BP - 6, w: iw + 12, h: ih + 12 } };
    S.bg = { x0: bx + BP, y0: by + BP, cols, rows };
    S.gridEl.style.cssText = `left:${BP}px;top:${BP}px;width:${iw}px;height:${ih}px;background-size:${C}px ${C}px;background-position:${-C / 2}px ${-C / 2}px`;
    S.pieces.forEach(p => {
      if (p.inBox) setPos(p, ...boxCenter(p, S.boxes[p.box], p.gx, p.gy, foot(p)));
      else if (onBoard(p)) setBoard(p, p.bx, p.by, true);
    });
  }

  function layoutStage(land, vw, vh) {
    const k = bentoRow();
    // the board is measured in squares: the loose pieces go in rows with a square between them
    const loose = S.pieces.filter(p => !p.inBox);
    const n = S.pieces.reduce((a, p) => a + p.n, 0);
    const widest = Math.max(2, ...loose.map(p => foot(p).w));
    /** The board when rows of pieces may be up to maxRow squares long. */
    const plan = maxRow => {
      const rects = loose.map(p => { const f = foot(p); return { w: f.w, h: f.h, p }; });
      const pk = shelf(rects, maxRow, 1);
      let cols = Math.max(pk.W + 1, 3, Math.ceil(Math.sqrt(n * 2))), rows = Math.max(pk.H + 1, 2);
      if (land) {
        rows = Math.max(rows, Math.floor((k.bh + k.labelTop - 2 * BP) / C));
        cols = Math.max(cols, Math.ceil(n * 2.5 / rows));
      } else {
        cols = Math.max(cols, Math.floor((k.bw - 2 * BP) / C));
        rows = Math.max(rows, Math.ceil(n * 2.4 / cols));
      }
      // room for the biggest stack in the known solution, and a square to spare (either way round if pieces turn)
      for (const s of S.stacks) {
        const a = [Math.max(cols, s.cols + 1), Math.max(rows, s.rows + 1)];
        const b = S.turnOK ? [Math.max(cols, s.rows + 1), Math.max(rows, s.cols + 1)] : a;
        [cols, rows] = a[0] * a[1] <= b[0] * b[1] ? a : b;
      }
      const [sw, sh] = stageSize(land, cols, rows, k);
      return { rects, pk, cols, rows, scale: vw && vh ? Math.min(vw / sw, vh / sh, 1.25) : 1 };
    };
    // the row length that lets the whole stage show biggest (then the smallest board)
    let best = null;
    const longest = loose.reduce((a, p) => a + foot(p).w + 1, 0);
    for (let w = widest; w <= Math.max(widest, longest); w++) {
      const pl = plan(w);
      if (!best || pl.scale > best.scale + 1e-6 || (pl.scale > best.scale - 1e-6 && pl.cols * pl.rows < best.cols * best.rows)) best = pl;
    }
    const { rects, pk, cols, rows } = best;
    placeStage(land, cols, rows, k);
    // the loose pieces in the middle of the board
    const ox = Math.floor((cols - pk.W) / 2), oy = Math.floor((rows - pk.H) / 2);
    rects.forEach(r => setBoard(r.p, ox + r.x, oy + r.y, true));
  }
  /** No free spot on the board for piece p (say a long piece just turned on a small board): the board grows, by rows
      at the bottom or columns at the right, so everything on it keeps its square. Picks the bigger board that still
      shows biggest. False if no bigger board would help. */
  function growBoard(p) {
    const f = foot(p), bg = S.bg, k = bentoRow(), host = $('#stagehost');
    const vw = host.clientWidth || 1, vh = host.clientHeight || 1;
    let best = null;
    for (let dc = 0; dc <= f.w + f.h; dc++) {
      for (let dr = 0; dr <= f.w + f.h; dr++) {
        if (!dc && !dr) continue;
        const cols = bg.cols + dc, rows = bg.rows + dr;
        S.bg = { x0: bg.x0, y0: bg.y0, cols, rows };         // (just to look for a spot)
        const room = !!boardSpot(f, 0, 0, boardOcc([p]));
        S.bg = bg;
        if (!room) continue;
        const [sw, sh] = stageSize(S.geom.land, cols, rows, k), scale = Math.min(vw / sw, vh / sh, 1.25);
        if (!best || scale > best.scale + 1e-6 || (scale > best.scale - 1e-6 && cols * rows < best.cols * best.rows)) best = { cols, rows, scale };
      }
    }
    if (!best) return false;
    placeStage(S.geom.land, best.cols, best.rows, k);
    compose();
    return true;
  }

  /** The free board spot nearest where a piece is (or the stage point near). gap: how many squares further it would
      rather go than touch another piece, so pieces only line up when you put them together. */
  function findSpot(p, near, gap) {
    const c = near || p, at = boardAt(p, c.x, c.y);
    return boardSpot(foot(p), at.fx, at.fy, boardOcc([p]), { gap: gap == null ? 2.5 : gap });
  }
  /** A piece put down on the board goes to the nearest free spot of its grid (the board grows if there's none). */
  function settle(p, quick, near, gap) {
    if (!S.bg) return;
    let s = findSpot(p, near, gap);
    if (!s) {
      const c = near || p, at = boardAt(p, c.x, c.y), f = foot(p);
      if (growBoard(p)) s = findSpot(p, { x: S.bg.x0 + (at.fx + f.w / 2) * C, y: S.bg.y0 + (at.fy + f.h / 2) * C }, gap);
    }
    if (s) { setBoard(p, s.bx, s.by, quick); return; }
    p.bx = null;                 // (no bigger board would help: it never comes to this) lay everything out afresh
    S.geom = null;
    compose();
  }

  /* ---------- hit testing ---------- */
  function hitPiece(pt, touch) {
    const reach = (touch ? 14 : 4) / S.scale;
    let best = null, bd = Infinity;
    for (const p of S.pieces.slice().sort((a, b) => b.z - a.z)) {
      const f = foot(p), x0 = p.x - f.w * C / 2, y0 = p.y - f.h * C / 2;
      let d = Infinity;
      for (const q of f.cells) {
        const rx = x0 + q[0] * C, ry = y0 + q[1] * C;
        const dx = Math.max(rx - pt.x, 0, pt.x - rx - C), dy = Math.max(ry - pt.y, 0, pt.y - ry - C);
        d = Math.min(d, Math.hypot(dx, dy));
        if (!d) return p;
      }
      if (d < bd) { bd = d; best = p; }
    }
    return bd <= reach ? best : null;
  }

  /* ---------- aiming the knife ---------- */
  /** The cut line nearest to a point on a piece (or null for a single square). */
  function lineAt(p, pt) {
    const f = foot(p), L = p.x - f.w * C / 2, T = p.y - f.h * C / 2;
    const fx = (pt.x - L) / C, fy = (pt.y - T) / C;
    let best = null, bd = Infinity;
    const consider = (axis, k) => {
      const runs = PL.lineRuns(f.cells, axis, k);
      const along = axis === 'v' ? fy : fx, across = Math.abs((axis === 'v' ? fx : fy) - k);
      let da = Infinity;
      for (const r of runs) da = Math.min(da, along < r[0] ? r[0] - along : along > r[1] ? along - r[1] : 0);
      const d = Math.hypot(across, da);
      if (d < bd - 1e-9) { bd = d; best = { axis, k }; }
    };
    for (let k = 1; k < f.w; k++) consider('v', k);
    for (let k = 1; k < f.h; k++) consider('h', k);
    return best;
  }
  function lineGeom(p, axis, k) {
    const f = foot(p), L = p.x - f.w * C / 2, T = p.y - f.h * C / 2;
    const runs = PL.lineRuns(f.cells, axis, k);
    if (axis === 'v') {
      const X = L + k * C;
      return { vert: true, L, T, f, x1: X, y1: T - 14, x2: X, y2: T + f.h * C + 14, segs: runs.map(r => [X, T + r[0] * C + 3, X, T + r[1] * C - 3]) };
    }
    const Y = T + k * C;
    return { vert: false, L, T, f, x1: L - 14, y1: Y, x2: L + f.w * C + 14, y2: Y, segs: runs.map(r => [L + r[0] * C + 3, Y, L + r[1] * C - 3, Y]) };
  }
  function lineSVG(gm, cls, knife) {
    let s = `<line class="kg ${cls}" x1="${gm.x1.toFixed(1)}" y1="${gm.y1.toFixed(1)}" x2="${gm.x2.toFixed(1)}" y2="${gm.y2.toFixed(1)}"/>`;
    const d = gm.segs.map(q => `M${q[0].toFixed(1)} ${q[1].toFixed(1)}L${q[2].toFixed(1)} ${q[3].toFixed(1)}`).join('');
    s += `<path class="kb ${cls}" d="${d}"/><path class="kc ${cls}" d="${d}"/>`;
    if (knife) {
      const tf = gm.vert ? `translate(${gm.x1.toFixed(1)} ${(gm.y1 + 6).toFixed(1)}) rotate(90) scale(.46) translate(-138 -19.5)`
        : `translate(${(gm.x1 + 6).toFixed(1)} ${gm.y1.toFixed(1)}) scale(.46) translate(-138 -19.5)`;
      s += `<g class="kk" transform="${tf}">${A.knife(SS.look ? SS.look('knife') : 'classic')}</g>`;
    }
    return s;
  }
  /** The knife's line through a whole run of pieces (they all share one line of the board). */
  function runGeom(run, axis) {
    const gs = run.map(r => lineGeom(r.p, axis, r.k)), g = Object.assign({}, gs[0]);
    g.segs = [].concat(...gs.map(q => q.segs));
    if (g.vert) { g.y1 = Math.min(...gs.map(q => q.y1)); g.y2 = Math.max(...gs.map(q => q.y2)); }
    else { g.x1 = Math.min(...gs.map(q => q.x1)); g.x2 = Math.max(...gs.map(q => q.x2)); }
    return g;
  }
  /** Is line ln on piece p the line already aimed (through p or any piece of the aimed run)? */
  const aimedAt = (p, ln) => !!(S.aim && ln && S.aim.axis === ln.axis && (S.aim.run || [S.aim]).some(r => r.p === p && r.k === ln.k));
  function setAim(p, ln, quiet) {
    S.sel = p;
    S.aim = ln && canCut(p) ? { p, axis: ln.axis, k: ln.k } : null;
    if (S.aim) S.aim.run = runOf(p, ln.axis, ln.k);
    if (S.aim && !quiet) SS.sfx.aim();
    redrawLines();
    actbar();
    if (S.aim) {
      S.aim.run.forEach(r => flash(r.p, 'wow', 500));
      tutEvent('aim', { line: p.src + ln.axis + ln.k, p, run: S.aim.run });
    }
  }
  function clearAim() {
    S.sel = null;
    S.aim = null;
    redrawLines();
    actbar();
  }
  function canCut(p) {
    return !p.lock && p.n > 1 && S.cuts < S.limit && !S.done;
  }
  function redrawLines() {
    if (!S) return;
    const g = S.knl;
    const aimG = g.querySelector('.kn-aim'), hintG = g.querySelector('.kn-hint');
    const a = S.aim && S.pieces.indexOf(S.aim.p) >= 0 ? S.aim : null;
    if (a) a.run = runOf(a.p, a.axis, a.k);
    const run = a ? a.run : [];
    aimG.innerHTML = a ? lineSVG(runGeom(run, a.axis), 'aim', true) : '';
    const h = S.hintAim;
    hintG.innerHTML = h && S.pieces.indexOf(h.p) >= 0 && !aimedAt(h.p, h) ? lineSVG(runGeom(runOf(h.p, h.axis, h.k), h.axis), 'hintl', false) : '';
    S.pieces.forEach(p => {
      p.el.classList.toggle('sel', p === S.sel);
      p.el.classList.toggle('inrun', run.length > 1 && p !== S.sel && run.some(r => r.p === p));
    });
  }
  function hover(pt) {
    const hg = S.knl.querySelector('.kn-hover');
    const p = pt && hitPiece(pt, false);
    const ln = p && canCut(p) ? lineAt(p, pt) : null;
    const key = ln ? p.uid + ln.axis + ln.k : '';
    if (key === hoverKey) return;
    hoverKey = key;
    hg.innerHTML = ln && !aimedAt(p, ln) ? lineSVG(runGeom(runOf(p, ln.axis, ln.k), ln.axis), 'hov', false) : '';
    $('#stagehost').classList.toggle('knifey', !!ln);
    $('#stagehost').classList.toggle('grab', !!p && !ln);
  }
  function clearHover() { hoverKey = '~'; hover(null); }

  /* ---------- cutting ---------- */
  G.slice = function () {
    if (!S || S.done || S.paused) return;
    const a = S.aim;
    if (!a) { SS.ui.toast('Tap a piece of sushi first to aim the knife.'); return; }
    const p = a.p;
    if (S.cuts >= S.limit) { outOfCuts(); return; }
    if (p.lock) { SS.ui.toast('This one has to stay whole.'); nope(p); return; }
    const run = runOf(p, a.axis, a.k);
    if (!tutAllowsCut(p, a, run)) return;
    const t0 = tutAt(), gm = runGeom(run, a.axis), vert = a.axis === 'v';
    const snaps = [], kids = [], sides = [];
    for (const r of run) {
      const q = r.p, f = foot(q), parts = PL.cut(f.cells, a.axis, r.k);
      if (!parts) continue;          // can't happen: the line goes through every piece of the run
      const g1 = lineGeom(q, a.axis, r.k), sn = snapshot(q), side = { near: [], far: [] };
      snaps.push(sn);
      sides.push(side);
      if (q.inBox) mark(q, -1);
      dropPiece(q);
      for (const part of parts) {
        const nf = PL.norm(part);
        const base = PL.norm(PL.unrotate(part, q.rot, f.w, f.h));
        const o = makePiece({ kind: q.kind, cells: base.cells, rot: q.rot, lock: false, src: q.src, off: [q.off[0] + base.dx, q.off[1] + base.dy] });
        setPos(o, g1.L + (nf.dx + nf.w / 2) * C, g1.T + (nf.dy + nf.h / 2) * C);
        if (sn.inBox) {
          o.inBox = true; o.box = sn.box; o.gx = sn.gx + nf.dx; o.gy = sn.gy + nf.dy;
          mark(o, o.uid);
          o.el.classList.add('placed');
          o.el.style.zIndex = o.z = 5;
        } else if (sn.bx != null) {
          o.bx = sn.bx + nf.dx; o.by = sn.by + nf.dy;
          side[(vert ? nf.dx : nf.dy) >= r.k ? 'far' : 'near'].push(o);
        }
        flash(o, 'wow', 700);
        kids.push(o);
      }
    }
    S.history.push({ type: 'cut', snaps, kids: kids.map(q => q.uid), tut: t0 });
    S.cuts++;
    S.aim = null;
    S.sel = null;
    S.hintAim = null;
    clearHover();
    redrawLines();
    sweep(gm);
    crumbs(gm);
    SS.sfx.slice();
    if (kids.some(q => !q.inBox)) {
      // the pieces on the board move a square apart, so the cut shows
      partAfterSlice(sides, vert);
      setTimeout(() => kids.forEach(q => { if (S && S.pieces.indexOf(q) >= 0 && onBoard(q)) setBoard(q, q.bx, q.by); }), 90);
    }
    if (run.length > 1) {
      combo(run.length, gm);
      SS.sfx.combo(run.length);
      if (SS.progress) { SS.progress.stat('stack2', 1); if (run.length > 2) SS.progress.stat('stack3', 1); }
    }
    SS.progress && SS.progress.stat('cuts', 1);
    hud();
    actbar();
    orderCard();
    tutEvent('cut', { run });
    if (S.coachy && !S.tut) setTimeout(() => { if (S && !S.done) coachAfterCut(); }, 450);
    checkWin();
  };
  /** After a slice on the board the halves part by a square: the far side of every cut piece moves on if it can, else
      the near side moves back (all together, so stacked pieces stay lined up); else piece by piece; else a free spot. */
  function partAfterSlice(sides, vert) {
    const shift = (group, d) => {
      if (!group.length) return true;
      const occ = boardOcc(group), bg = S.bg;
      for (const q of group) {
        const f = foot(q), nx = q.bx + (vert ? d : 0), ny = q.by + (vert ? 0 : d);
        if (nx < 0 || ny < 0 || nx + f.w > bg.cols || ny + f.h > bg.rows) return false;
        if (f.cells.some(c => occ[(ny + c[1]) * bg.cols + nx + c[0]] >= 0)) return false;
      }
      group.forEach(q => { if (vert) q.bx += d; else q.by += d; });
      return true;
    };
    const far = [].concat(...sides.map(s => s.far)), near = [].concat(...sides.map(s => s.near));
    if (shift(far, 1) || shift(near, -1)) return;
    for (const s of sides) {
      if (shift(s.far, 1) || shift(s.near, -1)) continue;
      for (const q of s.far) {
        const sp = findSpot(q);
        if (sp) { q.bx = sp.bx; q.by = sp.by; }
      }
    }
  }
  /** "2 in 1!" over the line when one slice cut several pieces. */
  function combo(n, gm) {
    const el = document.createElement('div');
    el.className = 'combo';
    el.innerHTML = `<b>${n} in 1!</b>`;
    el.style.left = ((gm.x1 + gm.x2) / 2).toFixed(1) + 'px';
    el.style.top = ((gm.y1 + gm.y2) / 2).toFixed(1) + 'px';
    $('#stage').appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
  function outOfCuts() {
    SS.sfx.wrong();
    coach(cutUndoable() ? 'Out of cuts! Undo one, or start over with ↻.' : 'Out of cuts! Start over with ↻ to try another way.', 4500, 'undo');
  }
  function coachAfterCut() {
    const rem = S.limit - S.cuts;
    const r = SV.minSlices(S.grid, stateList(), { turn: S.turnOK, goal: S.goal, max: Math.max(0, rem), limit: 40000, fewest: false });
    const undo = cutUndoable();
    if (r === null) coach(undo ? 'Uh-oh, this can’t all fit any more. Tap Undo to put that cut back together.' : 'Uh-oh, this can’t all fit any more. Start over with ↻ to try another way.', 6500, undo ? 'undo' : null);
    else if (r && S.cuts + r.cuts > S.target) coach(undo ? 'That can still work, but it will take an extra cut. Undo it if you want three stars.' : 'That can still work, but it will take an extra cut.', 6000, undo ? 'undo' : null);
  }
  function stateList() {
    return S.pieces.map(p => ({ cells: foot(p).cells, kind: p.ki, lock: p.lock }));
  }
  function sweep(gm) {
    const k = document.createElement('div');
    k.className = 'sweep';
    k.innerHTML = A.knifeSVG(SS.look ? SS.look('knife') : 'classic', 66);
    const st = $('#stage');
    const rot = gm.vert ? 90 : 0;
    const from = `translate(${gm.x1}px,${gm.y1}px) rotate(${rot}deg) translate(-62px,-9px)`;
    const to = `translate(${gm.x2}px,${gm.y2}px) rotate(${rot}deg) translate(-62px,-9px)`;
    k.style.transform = from;
    st.appendChild(k);
    requestAnimationFrame(() => requestAnimationFrame(() => { k.style.transform = to; k.classList.add('go'); }));
    setTimeout(() => k.remove(), 520);
  }
  function crumbs(gm) {
    const fx = SS.look ? SS.lookInfo('knife').fx : 'rice';
    const st = $('#stage');
    const n = 12;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = gm.x1 + (gm.x2 - gm.x1) * t, y = gm.y1 + (gm.y2 - gm.y1) * t;
      const s = document.createElement('i');
      s.className = 'crumb fx-' + fx;
      const side = Math.random() < 0.5 ? -1 : 1, spread = 16 + Math.random() * 26;
      const dx = gm.vert ? side * spread : (Math.random() * 2 - 1) * 10, dy = gm.vert ? (Math.random() * 2 - 1) * 10 : side * spread;
      s.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--dx:${dx.toFixed(1)}px;--dy:${(dy - 8).toFixed(1)}px;--r:${Math.floor(Math.random() * 360)}deg;--d:${(i * 14)}ms`;
      st.appendChild(s);
      setTimeout(() => s.remove(), 900);
    }
  }

  /* ---------- history and undo ---------- */
  // S.history holds every move, newest last, and Undo takes back the newest:
  //   { type: 'cut', snaps, kids, tut }   a slice: snaps = the pieces it went through, kids = ids of the pieces it made
  //   { type: 'move', moves, tut }        pieces put somewhere else or turned (a drag, a turn, a hint lining pieces
  //                                       up): moves = [{ uid, from: stateOf(piece) before }]
  // tut is the tutorial step the move started on. Pieces keep their ids, so a move noted before a slice still finds
  // its piece once that slice is undone.
  /** The tutorial step we're on (the number of steps once it's over), or null if the level has none. */
  function tutAt() { return S.tut ? S.tut.i : S.lv.tut ? S.lv.tut.length : null; }
  /** Note a move: list = [{ p, from }], where each piece was before. Pieces that ended up where they were don't count. */
  function noteMoves(list, tut) {
    const moves = list.filter(m => S.pieces.indexOf(m.p) >= 0 && !sameState(m.from, stateOf(m.p))).map(m => ({ uid: m.p.uid, from: m.from }));
    if (!moves.length) return;
    S.history.push({ type: 'move', moves, tut });
    hud();
  }
  /** Can the last move be undone? A slice needs one of the level's undos; taking back a move is always free. */
  function canUndo() {
    const last = S.history[S.history.length - 1];
    return !!last && !S.done && (last.type !== 'cut' || S.undoLeft > 0);
  }
  /** Is there a slice Undo can still reach (taking back any moves after it first)? */
  const cutUndoable = () => S.undoLeft > 0 && S.history.some(h => h.type === 'cut');

  G.undo = function () {
    if (!S || S.done || S.paused || (drag && drag.moved)) return;
    const rec = S.history[S.history.length - 1];
    if (!rec) { SS.ui.toast('Nothing to undo yet.'); return; }
    if (rec.type === 'cut' && S.undoLeft <= 0) {
      SS.ui.toast(S.undoMax === 0 ? 'Slices can’t be undone in this puzzle.' : 'No undos left for slices in this puzzle.');
      SS.sfx.wrong();
      return;
    }
    S.history.pop();
    clearHintMarks();
    if (rec.type === 'cut') {
      unslice(rec);
      S.cuts--;
      S.undos++;
      S.undoLeft--;
    } else unmove(rec);
    S.aim = null; S.sel = null; S.hintAim = null;
    redrawLines();
    SS.sfx.undo();
    hud();
    actbar();
    orderCard();
    rewindTut(rec.tut);
    tutEvent('undo');
  };
  /** Undo a move: every piece it moved goes back where it was, turned the way it was (if that spot is still free). */
  function unmove(rec) {
    const list = rec.moves.map(m => ({ from: m.from, p: S.pieces.find(q => q.uid === m.uid) })).filter(m => m.p);
    // pick them all up first, so none is in the way of another going back
    list.forEach(({ p }) => {
      if (p.inBox) { mark(p, -1); p.inBox = false; p.box = -1; p.el.classList.remove('placed'); }
      p.bx = p.by = null;
    });
    list.forEach(({ p, from }) => {
      p.rot = from.rot;
      setRot(p);
      const b = from.inBox ? S.boxes[from.box] : null;
      if (b && fitsIn(b, foot(p), from.gx - b.x0, from.gy, p).ok) place(p, b, from.gx - b.x0, from.gy, true);
      else {
        p.el.style.zIndex = p.z = ++zTop;
        if (!from.inBox && S.bg && from.bx != null && spotAt(foot(p), from.bx, from.by, boardOcc([p]))) setBoard(p, from.bx, from.by);
        else settle(p);
      }
      flash(p, 'pop', 450);
    });
  }
  /** Undoing a move the tutorial was waiting for takes the tutorial back to that step. */
  function rewindTut(t) {
    const steps = S.lv.tut;
    if (t == null || !steps || t >= tutAt()) return;
    // a cut step that follows aiming goes back to the aiming: after Undo nothing is aimed
    if (t > 0 && steps[t].until === 'cut' && steps[t - 1].until === 'aim') t--;
    S.tut = { steps, i: t };
    showTut();
  }
  /** Undo a slice: the pieces it made go, and every piece it went through comes back whole. */
  function unslice(rec) {
    rec.kids.forEach(uid => {
      const q = S.pieces.find(o => o.uid === uid);
      if (!q) return;
      if (q.inBox) mark(q, -1);
      dropPiece(q);
    });
    // every piece the slice went through comes back where it was, if that spot is still free
    for (const sn of rec.snaps) {
      // it comes back with its old id: an earlier cut that made this piece must still find it when that cut is undone
      const p = makePiece({ uid: sn.uid, kind: sn.kind, cells: sn.cells, rot: sn.rot, lock: sn.lock, src: sn.src, off: sn.off });
      setPos(p, sn.x, sn.y);
      const b = sn.inBox ? S.boxes[sn.box] : null;
      if (b && fitsIn(b, foot(p), sn.gx - b.x0, sn.gy, p).ok) {
        p.inBox = true; p.box = sn.box; p.gx = sn.gx; p.gy = sn.gy;
        mark(p, p.uid);
        p.el.classList.add('placed');
        p.el.style.zIndex = p.z = 5;
      } else if (!sn.inBox && S.bg && sn.bx != null && spotAt(foot(p), sn.bx, sn.by, boardOcc([p]))) setBoard(p, sn.bx, sn.by, true);
      else settle(p);
      flash(p, 'pop', 450);
    }
  }

  /* ---------- turning ---------- */
  G.turnSelected = function (dir) {
    if (!S || !S.sel) return;
    turn(S.sel, dir || 1);
  };
  function turn(p, dir) {
    if (!S || S.done || S.paused) return;
    if (!S.turnOK) { SS.ui.toast('No turning in this puzzle!'); nope(p); return; }
    if (drag && drag.p === p && drag.moved) {    // (the drag notes the move when the piece is put down)
      p.rot += 90 * dir;
      setRot(p);
      SS.sfx.turn();
      updateSnap(p);
      tutEvent('turn');
      return;
    }
    const keepSel = S.sel === p, from = stateOf(p), t0 = tutAt();
    S.aim = null;
    S.hintAim = null;
    if (p.inBox) { turnInBox(p, dir); }
    else {
      p.rot += 90 * dir;
      p.el.style.zIndex = p.z = ++zTop;
      setRot(p);
      SS.sfx.turn();
      settle(p, false, null, 0);      // as near as it fits: turning is often how pieces get lined up
      tutEvent('turn');
    }
    noteMoves([{ p, from }], t0);
    S.sel = keepSel ? p : S.sel;
    clearHover();
    setTimeout(() => { if (S) redrawLines(); }, 0);
    actbar();
  }
  /** Turn a packed piece where it lies, nudging it a square or so if that helps it fit. */
  function turnInBox(p, dir) {
    const b = S.boxes[p.box], f0 = foot(p), nr = p.rot + 90 * dir, f = foot(p, nr);
    const fx = p.gx - b.x0 + f0.w / 2 - f.w / 2, fy = p.gy + f0.h / 2 - f.h / 2;
    const spots = [];
    for (let y = Math.floor(fy) - 1; y <= Math.ceil(fy) + 1; y++) {
      for (let x = Math.floor(fx) - 1; x <= Math.ceil(fx) + 1; x++) spots.push({ x, y, d: Math.hypot(x - fx, y - fy) });
    }
    spots.sort((a, c) => a.d - c.d);
    const ok = spots.find(q => q.d < 1.6 && fitsIn(b, f, q.x, q.y, p).ok);
    if (!ok) { SS.sfx.wrong(); SS.ui.toast(SS.pick(MSG.noturn)); nope(p); return; }
    mark(p, -1);
    p.rot = nr; p.gx = b.x0 + ok.x; p.gy = ok.y;
    mark(p, p.uid);
    setRot(p);
    fly(p, ...boxCenter(p, b, p.gx, p.gy, f));
    SS.sfx.turn();
    tutEvent('turn');
    checkWin();
  }

  /* ---------- snapping + the landing outline ---------- */
  function snapFor(p) {
    const f = foot(p), half = C * 0.5;
    let fallback = null;
    for (const b of S.boxes) {
      if (p.x < b.gx - half || p.x > b.gx + b.W * C + half || p.y < b.gy - half || p.y > b.gy + b.H * C + half) continue;
      const fx = (p.x - f.w * C / 2 - b.gx) / C, fy = (p.y - f.h * C / 2 - b.gy) / C;
      const ix = Math.round(fx), iy = Math.round(fy);
      let best = null, bd = 1.3;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = ix + dx, y = iy + dy, d = Math.hypot(x - fx, y - fy);
          if (d < bd && fitsIn(b, f, x, y, p).ok) { bd = d; best = { b, x, y, f, ok: true }; }
        }
      }
      if (best) return best;
      const x = clamp(ix, 0, Math.max(0, b.W - f.w)), y = clamp(iy, 0, Math.max(0, b.H - f.h));
      const r = f.w > b.W || f.h > b.H ? { why: 'out' } : fitsIn(b, f, x, y, p);
      fallback = { b, x, y, f, ok: false, r };
    }
    return fallback;
  }
  /** Over the cutting board: the free grid spot nearest the dragged piece ({ board: true, bx, by, f }), or null. */
  function boardSnap(p) {
    if (!S.bg) return null;
    const g = S.geom.board, f = foot(p), m = C * 0.5;
    if (p.x < g.x - m || p.x > g.x + g.w + m || p.y < g.y - m || p.y > g.y + g.h + m) return null;
    const at = boardAt(p, p.x, p.y), s = boardSpot(f, at.fx, at.fy, boardOcc([p]), { within: 1.6 });
    return s ? { board: true, bx: s.bx, by: s.by, f, ok: true, px: S.bg.x0 + s.bx * C, py: S.bg.y0 + s.by * C } : null;
  }
  function showGhost(sn, kind) {
    const gh = S.ghost;
    if (!sn) { gh.className = 'ghost'; S.ghostKey = ''; return; }
    const cls = 'ghost show ' + (kind || (sn.board ? 'board' : sn.ok ? 'ok' : 'bad'));
    const px = sn.px != null ? sn.px : sn.b.gx + sn.x * C, py = sn.py != null ? sn.py : sn.b.gy + sn.y * C;
    const key = sn.f.key + '@' + px + ',' + py + cls;
    if (key === S.ghostKey) return;
    S.ghostKey = key;
    const w = sn.f.w * C, h = sn.f.h * C, svg = gh.firstChild;
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.firstChild.setAttribute('d', PL.outline(sn.f.cells, C, 2, C * 0.2));
    gh.style.transform = `translate(${px}px,${py}px)`;
    gh.className = cls;
  }
  function updateSnap(p) {
    S.snap = snapFor(p) || boardSnap(p);
    showGhost(S.snap);
  }

  /* ---------- pointer handling ---------- */
  function down(e) {
    if (!S || S.done || S.paused || SS.ui.current !== 'game') return;
    if (drag) {                                    // a second finger while dragging turns the piece
      if (drag.moved && e.pointerId !== drag.id) { e.preventDefault(); turn(drag.p, 1); }
      return;
    }
    const pt = toStage(e), p = hitPiece(pt, e.pointerType === 'touch');
    SS.sfx.unlock();
    if (!p) { if (S.sel) { clearAim(); } return; }
    e.preventDefault();
    if (e.button === 2) { turn(p, -1); return; }
    if (e.button) return;
    try { $('#stagehost').setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
    drag = { p, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: pt.x - p.x, dy: pt.y - p.y, moved: false, ox: p.x, oy: p.y, rot0: p.rot, from: null, pt };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  function endDragListeners() {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  }
  function lift(p) {
    clearHintMarks();
    if (p.inBox) {
      drag.from = { box: p.box, gx: p.gx, gy: p.gy, rot: p.rot };
      mark(p, -1);
      p.inBox = false;
      p.box = -1;
      p.el.classList.remove('placed');
      orderCard();
    }
    S.aim = null;
    S.sel = null;
    redrawLines();
    actbar();
    clearHover();
    p.lift = true;
    p.el.classList.add('lift');
    p.el.classList.remove('fly', 'hint', 'nope');
    p.el.style.zIndex = p.z = ++zTop + 5000;
    setRot(p);
    $('#stagehost').classList.add('grabbing');
    SS.sfx.pick();
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id || !S) return;
    const p = drag.p;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return;
      drag.moved = true;
      drag.st0 = stateOf(p);         // where it was, for Undo
      drag.tut0 = tutAt();
      lift(p);
    }
    const pt = toStage(e), g = S.geom;
    setPos(p, clamp(pt.x - drag.dx, 0, g.SW), clamp(pt.y - drag.dy, 0, g.SH));
    updateSnap(p);
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    endDragListeners();
    const d = drag;
    drag = null;
    if (!S) return;
    const p = d.p;
    if (!d.moved) { if (e.type === 'pointerup') tap(p, d.pt); return; }
    putDown(p, d);
    noteMoves([{ p, from: d.st0 }], d.tut0);
  }
  /** Let go of a dragged piece: where the outline showed (in a bento or on the board), else back where it came from. */
  function putDown(p, d) {
    $('#stagehost').classList.remove('grabbing');
    p.lift = false;
    p.el.classList.remove('lift');
    p.el.style.zIndex = p.z = ++zTop;
    setRot(p);
    const sn = S.snap;
    S.snap = null;
    showGhost(null);
    if (sn && sn.board) {                         // on the cutting board, where the outline showed
      setBoard(p, sn.bx, sn.by);
      if (!afterBoardDrop(p)) SS.sfx.drop();
      orderCard();
      return;
    }
    if (sn && sn.ok) { place(p, sn.b, sn.x, sn.y); return; }
    if (sn) {                                     // over a bento, but it can't go there
      SS.sfx.wrong();
      SS.ui.toast(whyText(sn.r || { why: 'out' }));
      nope(p);
      if (d.from) {                               // back where it was in the bento
        p.rot = d.from.rot;
        setRot(p);
        const b = S.boxes[d.from.box];
        if (fitsIn(b, foot(p), d.from.gx - b.x0, d.from.gy, p).ok) { place(p, b, d.from.gx - b.x0, d.from.gy, true); return; }
        settle(p);
      } else if (p.rot === d.rot0 && p.bx != null && spotAt(foot(p), p.bx, p.by, boardOcc([p]))) setBoard(p, p.bx, p.by);
      else settle(p, false, { x: d.ox, y: d.oy });
      orderCard();
      return;
    }
    settle(p, false, null, 0);                    // put down off the board's grid: the nearest free spot on it
    if (!afterBoardDrop(p)) SS.sfx.drop();
    orderCard();
  }
  /** A piece just put down on the board: if it now touches another along a line, both glow and click together. */
  function afterBoardDrop(p) {
    const run = stacked(p);
    if (!run) return false;
    SS.sfx.stack();
    run.forEach(r => flash(r.p, 'wow', 520));
    const st = tutStep();
    if (st && st.until === 'stack' && !PL.lines(foot(p).cells).some(ln => { const r = runOf(p, ln.axis, ln.k); return r.length > 1 && fitsAfter(r, ln.axis); })) {
      coach('They touch, but no single slice through both would leave pieces that fit. Try lining up the left ends.', 0);
      return true;
    }
    tutEvent('stack', { run });
    return true;
  }
  function tap(p, pt) {
    if (S.done) return;
    const ln = lineAt(p, pt);
    if (aimedAt(p, ln)) { G.slice(); return; }  // a second tap on the aimed line (on any piece it goes through) cuts
    if (!ln || !canCut(p)) {
      setAim(p, null);
      if (p.lock) { SS.ui.toast('This one has to stay whole. You can still move and turn it.'); nope(p); }
      else if (p.n === 1) SS.ui.toast('That’s a single bite. Too small to cut!');
      else if (S.cuts >= S.limit) outOfCuts();
      SS.sfx.click();
      return;
    }
    setAim(p, ln);
  }

  function place(p, b, x, y, quiet) {
    p.inBox = true;
    p.box = b.i;
    p.gx = b.x0 + x;
    p.gy = y;
    p.bx = p.by = null;
    p.lift = false;
    mark(p, p.uid);
    p.el.classList.remove('lift', 'hint');
    p.el.classList.add('placed');
    p.el.style.zIndex = p.z = 5;
    const [cx, cy] = boxCenter(p, b, p.gx, p.gy, foot(p));
    fly(p, cx, cy);
    setRot(p);
    if (!quiet) {
      const n = S.pieces.filter(q => q.inBox).length;
      SS.sfx.snap(Math.min(n - 1, 11));
      flash(p, 'happy', 1100);
      setTimeout(() => sparkle(cx, cy, Math.max(foot(p).w, foot(p).h) * C * 0.5), 110);
      tutEvent('place');
    }
    hud();
    orderCard();
    checkWin();
  }

  /* ---------- winning ---------- */
  function placedList() {
    return S.pieces.filter(p => p.inBox).map(p => {
      const f = foot(p);
      return { kind: p.ki, cells: f.cells.map(q => [p.gx + q[0], p.gy + q[1]]) };
    });
  }
  function checkWin() {
    if (!S || S.done) return;
    const loose = S.pieces.filter(p => !p.inBox).length;
    if (loose) return;
    const v = SV.validate(S.grid, placedList(), 0, S.goal, S.cuts, S.limit);
    if (v.ok) { win(); return; }
    const pr = v.problems;
    if (pr.indexOf('count') >= 0 || pr.indexOf('same') >= 0 || pr.indexOf('max') >= 0 || pr.indexOf('min') >= 0) {
      SS.sfx.wrong();
      coach('Everything fits, but the order isn’t quite right yet. Check the order card!', 5000);
      const oc = $('#order');
      oc.classList.remove('shake');
      void oc.offsetWidth;
      oc.classList.add('shake');
    }
  }
  function win() {
    S.done = true;
    S.aim = null; S.sel = null; S.hintAim = null;
    clearHover();
    redrawLines();
    clearHintMarks();
    hand(null);
    actbar();
    coach('');
    const secs = Math.round(G.elapsed());
    const help = S.hints > 0;                    // (undos cost nothing: an undone slice is off the count already)
    const stars = G.starsFor(S.cuts, S.target, help);
    const res = { lv: S.lv, mode: S.mode, stars, cuts: S.cuts, target: S.target, limit: S.limit, hints: S.hints, undos: S.undos, secs, help };
    S.pieces.forEach((p, i) => { p.el.style.setProperty('--wd', (i * 70) + 'ms'); p.el.classList.add('cheer'); });
    const me = S;
    SS.sfx.win();
    tutEvent('win');
    if (S.opt.quick) {           // time attack: straight on to the next one
      S.winT1 = setTimeout(() => { if (S === me && S.opt.onWin) S.opt.onWin(res); }, 900);
      return;
    }
    S.winT1 = setTimeout(() => { if (S === me) closeLids(); }, 750);
    S.winT2 = setTimeout(() => {
      if (S !== me) return;
      if (S.opt.onWin) S.opt.onWin(res);
      else SS.ui.levelDone(res);
    }, 2000);
  }
  function closeLids() {
    SS.sfx.lid();
    S.boxes.forEach((b, i) => {
      const lid = document.createElement('div');
      lid.className = 'lidwrap';
      lid.style.cssText = `left:${b.sx}px;top:${b.sy}px;width:${b.fw}px;height:${b.fh}px`;
      lid.innerHTML = '<div class="lid"><i class="lid-band"></i><i class="lid-knot"></i></div>' +
        (i === 0 ? '<div class="stamp"><b>おいしい</b><span>' + SS.pick(WIN) + '</span></div>' : '');
      $('#stage').appendChild(lid);
      requestAnimationFrame(() => requestAnimationFrame(() => lid.classList.add('closing')));
    });
    confetti();
  }
  G.winWords = () => SS.pick(WIN);

  /* ---------- hints ---------- */
  function clearHintMarks() {
    if (!S) return;
    clearTimeout(S.hintT);
    S.pieces.forEach(p => p.el.classList.remove('hint'));
    if (!drag || !drag.moved) showGhost(null);
    S.hintAim = null;
    redrawLines();
  }
  function flagPiece(p) {
    flash(p, 'hint', 3600);
    if (!p.inBox) p.el.style.zIndex = p.z = ++zTop;
    clearTimeout(S.hintT);
    S.hintT = setTimeout(clearHintMarks, 3600);
  }
  /** A cut on a shape as given, for the same shape turned by rot (quarter turns clockwise, like PL.rotate). */
  function cutTurned(cells, c, rot) {
    let h = PL.size(cells).h, w = PL.size(cells).w, axis = c.axis, k = c.k;
    for (let r = ((rot % 360) + 360) % 360; r > 0; r -= 90) {
      if (axis === 'v') axis = 'h'; else { axis = 'v'; k = h - k; }
      [w, h] = [h, w];
    }
    return { axis, k };
  }
  /** The known solution's first slice for the pieces as they lie now (nothing cut yet, though maybe turned). */
  function knownFirst() {
    const step = [].concat(S.info.sol.steps[0]).map(c => {
      const i = S.pieces.findIndex(q => q.src === c.i);
      return i < 0 ? null : Object.assign({ i }, cutTurned(S.pieces[i].cells, c, S.pieces[i].rot));
    });
    return step.every(Boolean) ? { cuts: S.target, steps: [step] } : undefined;
  }
  /** Hint: aim the knife at the next slice. When it should cut several pieces, line them up on the board first
      (noted as one move, from tutorial step t0, so Undo can put them back). */
  function hintSlice(r, t0) {
    const step = [].concat(r.steps[0]), ps = step.map(c => S.pieces[c.i]), n = step.length;
    const more = r.cuts === 1 ? 'That’s the last cut you need!' : `${r.cuts} cuts to go.`;
    const aimAt = (p, axis, k) => { S.hintAim = { p, axis, k }; setAim(p, { axis, k }, true); };
    // would this line cut exactly these pieces, the way the plan says?
    const exact = (p, axis, k) => {
      const run = runOf(p, axis, k);
      return run.length === n && run.every(x => { const j = ps.indexOf(x.p); return j >= 0 && step[j].axis === axis && step[j].k === x.k; });
    };
    ps.forEach(flagPiece);
    if (exact(ps[0], step[0].axis, step[0].k)) {
      aimAt(ps[0], step[0].axis, step[0].k);
      SS.ui.toast(n > 1 ? `One slice through all ${n} pieces, right here! ${more}` : `Try cutting here. ${more}`);
      return;
    }
    if (n === 1) {                     // other pieces touch it along that line: move it clear of them first
      const p = ps[0], sp = onBoard(p) ? findSpot(p, null, 1000) : null, from = stateOf(p);
      if (sp) { setBoard(p, sp.bx, sp.by); noteMoves([{ p, from }], t0); }
      aimAt(p, step[0].axis, step[0].k);
      SS.ui.toast(`Try cutting here, just this piece. ${more}`);
      return;
    }
    if (lineUp(ps, step, t0)) { SS.ui.toast(`Lined up ${n} pieces for you: one slice cuts them all! ${more}`); return; }
    aimAt(ps[0], step[0].axis, step[0].k);
    SS.ui.toast(`Line these ${n} pieces up touching, so one slice goes through them all. ${more}`);
  }
  /** Move pieces into a stack where one slice cuts them all as planned (SS.solver.stackLayout says how), on a free
      part of the board with a square of space around it, and aim the knife there. False if there's no way or room. */
  function lineUp(ps, step, t0) {
    if (!S.bg) return false;
    const lay = SV.stackLayout(step.map((c, j) => ({ cells: foot(ps[j]).cells, axis: c.axis, k: c.k })), S.turnOK);
    if (!lay) return false;
    const ways = [lay.place.map(pl => ({ p: ps[pl.i], rot: pl.rot, bx: pl.bx, by: pl.by, f: foot(ps[pl.i], ps[pl.i].rot + pl.rot) }))];
    if (S.turnOK) {
      // the whole stack turned a quarter (clockwise, like PL.rot90): the knife then runs across the board
      ways.push(ways[0].map(q => ({ p: q.p, rot: q.rot + 90, bx: lay.rows - (q.by + q.f.h), by: q.bx, f: foot(q.p, q.p.rot + q.rot + 90) })));
    }
    let cx = 0, cy = 0;
    ps.forEach(p => { cx += p.x; cy += p.y; });
    const others = S.pieces.filter(q => onBoard(q) && ps.indexOf(q) < 0), occ = boardOcc(ps);
    let parts = null, at = null, axis = null, X = 0;
    for (const [w, way] of ways.entries()) {
      const vert = lay.vert === (w === 0), cols = w ? lay.rows : lay.cols, rows = w ? lay.cols : lay.rows;
      const shape = { cells: [].concat(...way.map(q => q.f.cells.map(c => [q.bx + c[0], q.by + c[1]]))), w: cols, h: rows };
      const spot = boardSpot(shape, (cx / ps.length - S.bg.x0) / C - cols / 2, (cy / ps.length - S.bg.y0) / C - rows / 2, occ, { gap: 1000 });
      if (!spot) continue;
      // before moving anything: the knife there must go through these pieces and nothing else
      const ax = vert ? 'v' : 'h', line = (vert ? spot.bx : spot.by) + lay.line;
      const items = way.map(q => ({ cells: q.f.cells, bx: spot.bx + q.bx, by: spot.by + q.by, ok: true }))
        .concat(others.map(q => ({ cells: foot(q).cells, bx: q.bx, by: q.by, ok: !q.lock && q.n > 1 })));
      const run = SV.boardRun(items, ax, line, 0);
      if (run.length !== way.length || run.some(x => x.i >= way.length)) continue;
      parts = way; at = spot; axis = ax; X = line;
      break;
    }
    if (!parts) return false;
    const from = parts.map(q => ({ p: q.p, from: stateOf(q.p) }));
    parts.forEach(q => {
      const p = q.p;
      if (p.inBox) { mark(p, -1); p.inBox = false; p.box = -1; p.el.classList.remove('placed'); }
      p.rot += ((q.rot % 360) + 540) % 360 - 180;       // the short way round (never a whole spin)
      setRot(p);
      p.el.style.zIndex = p.z = ++zTop;
      setBoard(p, at.bx + q.bx, at.by + q.by);
    });
    noteMoves(from, t0);
    hud();
    orderCard();
    const p0 = parts[0].p, k0 = X - (axis === 'v' ? p0.bx : p0.by);
    S.hintAim = { p: p0, axis, k: k0 };
    setAim(p0, { axis, k: k0 }, true);
    return true;
  }
  G.hint = function () {
    if (!S || S.done || S.paused || (drag && drag.moved)) return;
    if (S.mode === 'time') { SS.ui.toast('No hints in Time Attack!'); return; }
    clearHintMarks();
    const t0 = tutAt();
    S.hints++;
    hud();
    SS.sfx.hint();
    SS.progress && SS.progress.stat('hints', 1);
    tutEvent('hint');
    const st = stateList();
    const rem = S.limit - S.cuts, o = { turn: S.turnOK, goal: S.goal, max: rem, limit: 700000 };
    let r = SV.minSlices(S.grid, st, o);
    if (r === undefined && S.cuts === 0 && S.info.sol && S.info.sol.steps.length) r = knownFirst();
    if (r === undefined) {                       // too hard to plan stacks from here: one cut at a time will do
      const r1 = SV.minCuts(S.grid, st, Object.assign({}, o, { limit: 250000 }));
      r = r1 ? { cuts: r1.cuts, steps: r1.steps.map(s => [s]), placed: r1.placed } : r1;
    }
    if (r === undefined) { SS.ui.toast('Hmm, even the chef is stumped. Try undoing a cut.'); return; }
    if (r === null) {
      SS.ui.toast(cutUndoable() ? 'It can’t all fit from here. Try Undo.' : 'It can’t all fit from here. Start over with ↻.');
      const b = $(cutUndoable() ? '#g-undo' : '#g-restart');
      b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
      return;
    }
    if (r.cuts > 0) { hintSlice(r, t0); return; }
    // no more cuts needed: show where a loose piece goes, keeping what's already packed if we can
    const loose = S.pieces.filter(p => !p.inBox);
    const taken = new Uint8Array(S.grid.W * S.grid.H);
    S.pieces.forEach(p => { if (p.inBox) foot(p).cells.forEach(q => { taken[(p.gy + q[1]) * S.grid.W + p.gx + q[0]] = 1; }); });
    const sol = loose.length ? SV.pack(S.grid, loose.map(p => ({ cells: foot(p).cells, kind: p.ki })), { turn: S.turnOK, taken, limit: 150000 }) : null;
    if (sol) {
      const pl = sol.slice().sort((a, b) => loose[b.i].n - loose[a.i].n)[0], p = loose[pl.i];
      const b = S.boxes.find(q => pl.x >= q.x0 && pl.x < q.x0 + q.W);
      const f = foot(p, p.rot + pl.rot);
      showGhost({ b, x: pl.x - b.x0, y: pl.y, f, ok: true }, 'hintg');
      flagPiece(p);
      SS.ui.toast(pl.rot ? `Turn this ${lower(p.kind)} piece and try it here.` : `Try this ${lower(p.kind)} piece here.`);
      return;
    }
    // what's packed is in the way: point at a piece that sits differently in a full solution
    const full = r.placed || SV.pack(S.grid, st, { turn: S.turnOK, limit: 150000 });
    const wrong = full && S.pieces.find((p, i) => {
      const pl = full.find(q => q.i === i);
      return p.inBox && pl && (pl.x !== p.gx + 0 || pl.y !== p.gy || foot(p, p.rot + pl.rot).key !== foot(p).key);
    });
    const p = wrong || S.pieces.find(q => q.inBox);
    if (p) { flagPiece(p); SS.ui.toast(`Things won’t all fit like this. Try moving this ${lower(p.kind)} piece.`); }
  };

  /* ---------- feedback ---------- */
  function sparkle(x, y, size) {
    const st = $('#stage');
    const cols = ['#ffd36e', '#ffb39a', '#a8d8b9', '#fff6e0', '#f7b6c8'];
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('i');
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, r = size * 0.4 + 16 + Math.random() * 26;
      s.className = 'spark';
      s.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.cos(a) * r).toFixed(1)}px;--dy:${(Math.sin(a) * r).toFixed(1)}px;--c:${cols[i % cols.length]};--s:${(0.6 + Math.random() * 0.7).toFixed(2)}`;
      st.appendChild(s);
      setTimeout(() => s.remove(), 850);
    }
  }
  function confetti() {
    if (SS.calm && SS.calm()) return;
    const box = $('#confetti');
    const cols = ['#f48a5f', '#f6c845', '#9cc08a', '#f7b6c8', '#fff6e0', '#e98f7a'];
    let h = '';
    for (let i = 0; i < 60; i++) {
      const petal = i % 3 === 0;
      h += `<i class="${petal ? 'pt' : ''}" style="left:${(Math.random() * 100).toFixed(1)}%;--c:${SS.pick(cols)};--t:${(2 + Math.random() * 1.8).toFixed(2)}s;` +
        `--d:${(Math.random() * 0.6).toFixed(2)}s;--r:${Math.floor(Math.random() * 360)}deg;--x:${Math.floor((Math.random() * 2 - 1) * 90)}px"></i>`;
    }
    box.innerHTML = h;
    setTimeout(() => { box.innerHTML = ''; }, 4600);
  }
  G.confetti = confetti;
  function coach(text, ms, point) {
    const el = $('#coach');
    clearTimeout(coachT);
    if (!text) { el.classList.remove('show'); return; }
    el.querySelector('.ct').textContent = text;
    el.querySelector('.cm').innerHTML = A.mascotSVG(SS.look ? SS.look('chef') : 'maki', 46);
    el.classList.add('show');
    if (ms) coachT = setTimeout(() => el.classList.remove('show'), ms);
    if (point === 'undo' || point === 'hint') {
      const b = $(point === 'undo' ? '#g-undo' : '#g-hint');
      b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
    }
  }
  G.coach = coach;

  /* ---------- tutorial ---------- */
  function tutStep() { return S && S.tut ? S.tut.steps[S.tut.i] : null; }
  function showTut(reposition) {
    const st = tutStep();
    if (!st) { if (!reposition && S && S.tut) { hand(null); } return; }
    if (!reposition) coach(st.text, 0);
    hand(st.point || null);
    // buttons slide in: point again once they've settled
    clearTimeout(S.handT);
    if (!reposition) S.handT = setTimeout(() => { if (S && tutStep() === st) hand(st.point || null); }, 380);
  }
  function tutEvent(ev, data) {
    const st = tutStep();
    if (!st) return;
    if (st.until !== ev) return;
    if (ev === 'aim' && st.want && data && data.line !== st.want) {
      coach('Almost! Try the line in the middle, where the hand is pointing.', 0);
      return;
    }
    S.tut.i++;
    if (!tutStep()) { coach('', 0); hand(null); S.tut = null; return; }
    showTut();
  }
  /** Some tutorial steps want one particular kind of cut. False (and the coach says why) if this slice isn't it.
      A step can ask for: want (this line of this sushi, '0v2'), multi (a slice through at least that many pieces,
      leaving pieces that all fit the bento). While a 'stack' step waits for pieces to be lined up, nothing is cut. */
  function tutAllowsCut(p, a, run) {
    const st = tutStep();
    if (!st) return true;
    if (st.until === 'stack') { coach('Line them up first: push one roll right up against the other, so a single slice can go through both.', 0); return false; }
    if (st.until !== 'cut') return true;
    if (st.want && (run.length > 1 || p.src + a.axis + a.k !== st.want)) { coach('Let’s cut right through the middle first. Tap the middle of the roll.', 0); return false; }
    if (st.multi && run.length < st.multi) { coach('That line only goes through one roll. Aim where they touch, so the knife goes through both.', 0); return false; }
    if (st.multi && !fitsAfter(run, a.axis)) { coach('Not that line: one of the pieces would be too long for the bento. Try where the hand points.', 0); return false; }
    return true;
  }
  /** Would everything fit the bento, with no more cuts, after this slice? */
  function fitsAfter(run, axis) {
    const list = S.pieces.map(q => ({ cells: foot(q).cells, kind: q.ki, lock: q.lock }));
    const after = SV.applyStep(list, run.map(r => ({ i: S.pieces.indexOf(r.p), axis, k: r.k })));
    return !!SV.pack(S.grid, after.map(q => ({ cells: q.cells, kind: q.kind })), { turn: S.turnOK, limit: 40000 });
  }
  /** The pointing hand. target: 'line:<sushi>:<axis><k>', 'piece:<sushi>', 'slice', 'turn', 'box', 'counter', 'undo', 'hint' */
  function hand(target) {
    const h = $('#hand');
    if (!h) return;
    if (!target || !S) { h.classList.remove('show'); return; }
    let pos = null;
    const rectPos = sel => {
      const el = $(sel);
      if (!el || !el.offsetParent) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height * 0.55 };
    };
    const whole = i => S.pieces.find(q => q.src === i && q.n === PL.parse(S.lv.sushi[i][1]).length);
    if (target.startsWith('line:')) {
      const m = /^line:(\d+):([vh])(\d+)$/.exec(target);
      const p = m && whole(+m[1]), f = p && foot(p);
      if (p && +m[3] < (m[2] === 'v' ? f.w : f.h)) {         // (turned, the piece may not have that line any more)
        const gm = lineGeom(p, m[2], +m[3]);
        pos = toScreen((gm.x1 + gm.x2) / 2, (gm.y1 + gm.y2) / 2);
      }
    } else if (target.startsWith('piece:')) {
      const p = whole(+target.slice(6));
      if (p) pos = toScreen(p.x, p.y);
    } else if (target === 'box') {
      const b = S.boxes[0];
      pos = toScreen(b.sx + b.fw / 2, b.sy + b.fh / 2);
    } else if (target === 'slice') pos = rectPos('#ab-slice');
    else if (target === 'turn') pos = rectPos('#ab-turn');
    else if (target === 'counter') pos = rectPos('#g-cuts');
    else if (target === 'undo') pos = rectPos('#g-undo');
    else if (target === 'hint') pos = rectPos('#g-hint');
    if (!pos) { h.classList.remove('show'); return; }
    h.classList.toggle('down', pos.y > window.innerHeight * 0.6);
    h.style.left = pos.x + 'px';
    h.style.top = pos.y + 'px';
    h.classList.add('show');
  }

  /* ---------- heads-up display ---------- */
  function hud() {
    if (!S) return;
    const lv = S.lv;
    $('#g-title').textContent = lv.name || 'Sushi Slice';
    $('#g-sub').textContent = S.opt.sub || (lv.ch ? `${lv.ch.name} · ${lv.li + 1}/${lv.ch.levels.length}` : '');
    const dots = $('#g-dots');
    if (S.limit <= 9) {
      let h = '';
      for (let i = 0; i < S.limit; i++) h += `<i class="${i < S.cuts ? 'used' : ''}${i < S.target ? ' par' : ''}"></i>`;
      dots.innerHTML = h;
    } else dots.innerHTML = '';
    const left = S.limit - S.cuts;
    $('#g-left').textContent = left === 0 ? 'no cuts left' : left + (left === 1 ? ' cut left' : ' cuts left');
    $('#g-cuts').classList.toggle('empty', left === 0);
    $('#g-cuts').setAttribute('aria-label', `${S.cuts} of ${S.limit} cuts used. Three stars: ${S.target} or fewer.`);
    const n = G.starsFor(S.cuts, S.target, S.hints > 0);
    document.querySelectorAll('#g-stars i').forEach((el, i) => el.classList.toggle('off', i >= n));
    $('#g-undo').disabled = !canUndo();
    $('#g-undo-n').textContent = S.undoMax === Infinity ? '' : String(Math.max(0, S.undoLeft));
    $('#g-hint').disabled = S.mode === 'time';
  }
  G.hud = hud;
  function actbar() {
    const bar = $('#actbar');
    if (!S) return;
    const p = S.sel;
    bar.classList.toggle('picked', !!p && !S.done);
    bar.classList.toggle('done', S.done);
    const tip = $('#ab-tip');
    if (!p) {
      tip.innerHTML = S.cuts >= S.limit && S.pieces.some(q => !q.inBox)
        ? 'No cuts left. Undo or start over.'
        : '<b>Tap</b> sushi to aim the knife · <b>Drag</b> pieces into the bento';
      return;
    }
    const can = !!S.aim;
    $('#ab-slice').disabled = !can;
    $('#ab-turn').disabled = !S.turnOK || p.n === 1 && foot(p).w === 1;
    let info = '';
    if (p.lock) info = 'Stays whole';
    else if (p.n === 1) info = 'Single bite';
    else if (S.cuts >= S.limit) info = 'No cuts left';
    else if (S.aim && S.aim.run && S.aim.run.length > 1) {
      const n = S.aim.run.length;              // (phones have room only for the short one)
      info = `<span class="long">Cuts ${n} pieces at once!</span><span class="short">${n} at once!</span>`;
    } else if (S.aim) {
      const parts = PL.cut(foot(p).cells, S.aim.axis, S.aim.k);
      info = parts && parts.length > 2 ? `${parts.length} pieces!` : '2 pieces';
    }
    tip.innerHTML = info;
  }
  G.actbar = actbar;

  /* ---------- the order card (customers and goals) ---------- */
  function orderCard() {
    const el = $('#order');
    if (!S) { el.hidden = true; return; }
    const lv = S.lv, g = S.goal;
    if (!lv.customer && !g.any) { el.hidden = true; return; }
    const items = [];
    const cnt = {}, sizes = {};
    S.pieces.forEach(p => { cnt[p.ki] = (cnt[p.ki] || 0) + 1; (sizes[p.ki] = sizes[p.ki] || []).push(p.n); });
    g.count.forEach((n, k) => {
      if (n < 0) return;
      const have = cnt[k] || 0;
      items.push({ ok: have === n, html: `${A.swatch(SS.kinds[k], 18)} <span>${kindName(SS.kinds[k])} pieces: <b>${have}</b> / ${n}</span>` });
    });
    SS.kinds.forEach((k, i) => {
      if (!(g.same & (1 << i))) return;
      const s = sizes[i] || [];
      items.push({ ok: s.length > 0 && s.every(v => v === s[0]), html: `${A.swatch(k, 18)} <span>Every ${kindName(k).toLowerCase()} piece the same size</span>` });
    });
    if (g.max < Infinity) {
      const big = Math.max(...S.pieces.map(p => p.n));
      items.push({ ok: big <= g.max, html: `${A.icon('sparkle')} <span>Bite-size: no piece over <b>${g.max}</b> squares (biggest: ${big})</span>` });
    }
    if (g.min > 0) {
      const small = Math.min(...S.pieces.map(p => p.n));
      items.push({ ok: small >= g.min, html: `${A.icon('sparkle')} <span>Hearty: every piece at least <b>${g.min}</b> squares</span>` });
    }
    const who = lv.customer ? A.customers[lv.customer] : null;
    el.innerHTML = (who ? `<div class="oc-who">${A.customerSVG(lv.customer, 50)}<b>${SS.esc(who.name)}</b></div>` : '') +
      '<div class="oc-body">' + (lv.say ? `<p class="oc-say">“${SS.esc(lv.say)}”</p>` : '') +
      (items.length ? '<ul>' + items.map(it => `<li class="${it.ok ? 'ok' : ''}">${it.html}<i class="tick">${A.icon(it.ok ? 'check' : 'close')}</i></li>`).join('') + '</ul>' : '') + '</div>';
    el.hidden = false;
  }

  /* ---------- testing helper: #dev-…-solve plays the known solution ---------- */
  G.debugSolve = function (leave) {
    if (!S || S.done || !S.info.sol) return;
    // replay the cuts on the sushi as they lie, then place the pieces where the solution puts them
    let st = S.lv.sushi.map((s, i) => ({ cells: PL.parse(s[1]), kind: SS.kindIndex(s[0]), lock: !!(s[2] && s[2].lock), src: i, off: [0, 0] }));
    S.info.sol.steps.forEach(step => {          // a slice: its cuts all work on the list as it was (SS.solver.applyStep)
      const cuts = [].concat(step), gone = new Set(cuts.map(c => c.i)), parts = [];
      cuts.forEach(c => {
        const p = st[c.i];
        PL.cut(p.cells, c.axis, c.k).forEach(cc => { const nn = PL.norm(cc); parts.push(Object.assign({}, p, { cells: nn.cells, off: [p.off[0] + nn.dx, p.off[1] + nn.dy], lock: false })); });
      });
      st = st.filter((p, i) => !gone.has(i)).concat(parts);
    });
    S.pieces.slice().forEach(dropPiece);
    S.occ.fill(-1);
    S.history = [];                              // (all new pieces: nothing before this can be undone)
    S.cuts = S.info.sol.steps.length;
    const todo = S.info.sol.placed.slice(0, Math.max(0, S.info.sol.placed.length - (leave || 0)));
    const placedIdx = new Set(todo.map(q => q[0]));
    st.forEach((o, i) => {
      const p = makePiece({ kind: SS.kinds[o.kind], cells: o.cells, rot: 0, lock: o.lock, src: o.src, off: o.off });
      const pl = S.info.sol.placed.find(q => q[0] === i);
      if (pl && placedIdx.has(i)) {
        p.rot = pl[1];
        setRot(p);
        const b = S.boxes.find(q => pl[2] >= q.x0 && pl[2] < q.x0 + q.W);
        place(p, b, pl[2] - b.x0, pl[3], true);
      }
    });
    S.geom = null;
    compose();
    hud();
    orderCard();
    checkWin();
  };

  /* ---------- global input ---------- */
  window.addEventListener('keydown', e => {
    if (!S || S.done || !SS.ui || SS.ui.current !== 'game' || S.paused) return;
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    const k = e.key;
    if (drag && drag.moved && (k === 'r' || k === 'R' || k === ' ')) { e.preventDefault(); turn(drag.p, e.shiftKey ? -1 : 1); return; }
    if ((k === 'z' || k === 'Z') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); G.undo(); return; }
    if (k === 'u' || k === 'U') { G.undo(); return; }
    if (k === 'h' || k === 'H') { G.hint(); return; }
    if (k === 'Escape') { if (S.sel) { clearAim(); e.preventDefault(); } return; }
    if ((k === 'Enter' || k === ' ') && S.aim && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); G.slice(); return; }
    if ((k === 'r' || k === 'R') && S.sel) { turn(S.sel, e.shiftKey ? -1 : 1); return; }
    // arrow keys slide the aimed line along the piece
    if (S.aim && /^Arrow/.test(k)) {
      e.preventDefault();
      const p = S.aim.p, f = foot(p);
      let axis = S.aim.axis, kk = S.aim.k;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { if (axis !== 'v') { axis = 'v'; kk = Math.ceil(f.w / 2); } else kk += k === 'ArrowLeft' ? -1 : 1; kk = clamp(kk, 1, f.w - 1); }
      else { if (axis !== 'h') { axis = 'h'; kk = Math.ceil(f.h / 2); } else kk += k === 'ArrowUp' ? -1 : 1; kk = clamp(kk, 1, f.h - 1); }
      if ((axis === 'v' && f.w > 1) || (axis === 'h' && f.h > 1)) setAim(p, { axis, k: kk });
    }
  });
  function wire() {
    const host = $('#stagehost');
    host.addEventListener('pointerdown', down);
    host.addEventListener('contextmenu', e => { if (S) e.preventDefault(); });
    host.addEventListener('pointermove', e => {
      if (!S || drag || S.done || S.paused || e.pointerType !== 'mouse' || e.buttons) return;
      hover(toStage(e));
    });
    host.addEventListener('pointerleave', () => { if (S && !drag) clearHover(); });
    // the play area changes size when bars show or hide, not only when the window does
    if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(resizeT); resizeT = setTimeout(compose, 60); }).observe(host);
    host.addEventListener('wheel', e => {
      if (!drag || !drag.moved) return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheelT < 160) return;
      wheelT = now;
      turn(drag.p, e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(compose, 90); });
})();
