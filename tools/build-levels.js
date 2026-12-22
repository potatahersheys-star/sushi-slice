#!/usr/bin/env node
/* Sushi Slice — checks every hand-made puzzle and records its answer.

     node tools/build-levels.js            check all puzzles and write js/leveldata.js
     node tools/build-levels.js --check    check only, write nothing
     node tools/build-levels.js beginner   only the levels whose id starts with "beginner"

   For each puzzle it makes sure that
     - the sushi has exactly as many squares as the bento(s) have free squares,
     - it can be solved, and how: the fewest slices when pieces are stacked so one slice cuts several (the
       three-star target), the fewest when every slice cuts one piece ("single"), and one full solution,
     - both answers really work: the slices are replayed from scratch, every slice that cuts more than one piece
       is lined up on a board (SS.solver.stackLayout) to prove the pieces can really touch along the knife, and the
       packed bento goes through SS.solver.validate(), the same check the game uses to decide a win,
     - the cut limit leaves room for the target (it always does unless a level sets `limit` by hand).
   The game reads all this from js/leveldata.js. If a level changes and this file is out of date, the game notices
   (each entry carries a fingerprint of the level) and works the answer out itself. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const only = args.find(a => !a.startsWith('--'));

const ctx = { console, performance, Math, Date };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['js/core.js', 'js/poly.js', 'js/solver.js', 'js/levels.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
}
const SS = ctx.SS, SV = SS.solver, PL = SS.poly;
SS.prepareLevels();

// keep what is already known for levels we are not rebuilding
let known = {};
try {
  const c2 = { window: {} };
  c2.window.SS = {};
  vm.createContext(c2);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/leveldata.js'), 'utf8'), c2);
  known = c2.window.SS.levelData || {};
} catch (e) { /* no data yet */ }

/** Replays a solution from scratch. Returns null when it checks out, else what is wrong. */
function check(lv, G, pieces, goal, r, limit, turn) {
  let st = pieces.map(p => Object.assign({}, p));
  for (const step of r.steps) {
    const slice = [].concat(step);
    if (slice.some(c => st[c.i].lock)) return 'the solution cuts a locked piece';
    if (new Set(slice.map(c => c.i)).size !== slice.length) return 'a slice cuts the same piece twice';
    if (slice.length > 1 && !SV.stackLayout(slice.map(c => ({ cells: st[c.i].cells, axis: c.axis, k: c.k })), turn)) {
      return 'a slice cuts pieces that cannot be lined up on the board';
    }
    try { st = SV.applyStep(st, slice); } catch (e) { return 'a cut misses its piece'; }
  }
  const used = new Set();
  const placed = r.placed.map(pl => {
    used.add(pl.i);
    const c = PL.norm(PL.rotate(st[pl.i].cells, pl.rot)).cells;
    return { kind: st[pl.i].kind, cells: c.map(q => [pl.x + q[0], pl.y + q[1]]) };
  });
  const v = SV.validate(G, placed, st.length - used.size, goal, r.steps.length, limit);
  return v.ok ? null : 'the solution does not check out: ' + v.problems.join(', ');
}

const all = SS.levelList.concat(SS.perfectSet, SS.challengeSet);
const out = {};
let problems = 0;
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('level', 16) + pad('name', 26) + pad('single', 8) + pad('slices', 8) + pad('limit', 7) + pad('stacks', 14) + 'time');

for (const lv of all) {
  const sig = SS.levelSig(lv);
  if (only && !lv.id.startsWith(only)) {
    if (known[lv.id] && known[lv.id].sig === sig) out[lv.id] = known[lv.id];
    continue;
  }
  const fail = msg => { problems++; console.log(pad(lv.id, 16) + pad(lv.name, 26) + 'PROBLEM: ' + msg); };
  const boxes = SS.boxesOf(lv), G = SV.grid(boxes), pieces = SS.piecesOf(lv);
  const area = pieces.reduce((a, p) => a + p.cells.length, 0), free = SV.freeCount(G);
  if (area !== free) { fail(`the sushi has ${area} squares but the bento has ${free}`); continue; }
  const bad = lv.sushi.find(s => !PL.connected(PL.parse(s[1])) || SS.kindIndex(s[0]) < 0);
  if (bad) { fail(`sushi "${bad[0]} ${bad[1]}" is not one connected piece of a known kind`); continue; }
  const goal = SV.normGoal(lv.goal), turn = lv.turn !== false;
  const t0 = Date.now();
  const r1 = SV.minCuts(G, pieces, { turn, goal, max: 10, limit: 3e7 });
  const r = SV.minSlices(G, pieces, { turn, goal, max: 10, limit: 3e7 });
  const ms = Date.now() - t0;
  if (r1 === null || r === null) { fail('it cannot be solved'); continue; }
  if (r1 === undefined || r === undefined) { fail('the solver gave up (too hard to check)'); continue; }
  if (r.cuts > r1.cuts) { fail(`stacking needs more slices (${r.cuts}) than cutting one by one (${r1.cuts})`); continue; }
  const info = { target: r.cuts, single: r1.cuts }, limit = SS.limitFor(lv, info);
  if (limit < r.cuts) { fail(`the cut limit (${limit}) is below the fewest slices (${r.cuts})`); continue; }
  // the one-by-one answer only proves "single" (Perfect Cut levels don't give enough cuts for it)
  const why = check(lv, G, pieces, goal, { steps: r1.steps.map(s => [s]), placed: r1.placed }, Infinity, turn) ||
    check(lv, G, pieces, goal, r, limit, turn);
  if (why) { fail(why); continue; }
  // how big the stacks get, to be sure the cutting board has room
  let st = pieces, stacks = [];
  for (const step of r.steps) {
    if (step.length > 1) {
      const lay = SV.stackLayout(step.map(c => ({ cells: st[c.i].cells, axis: c.axis, k: c.k })), turn);
      stacks.push(lay.cols + 'x' + lay.rows);
    }
    st = SV.applyStep(st, step);
  }
  out[lv.id] = {
    sig, target: r.cuts, single: r1.cuts,
    sol: {
      steps: r.steps.map(s => s.map(c => ({ i: c.i, axis: c.axis, k: c.k }))),
      placed: r.placed.map(p => [p.i, p.rot, p.x, p.y])
    }
  };
  console.log(pad(lv.id, 16) + pad(lv.name, 26) + pad(r1.cuts, 8) + pad(r.cuts + (r.cuts < r1.cuts ? ' *' : ''), 8) +
    pad(limit, 7) + pad(stacks.join(' ') || '-', 14) + ms + 'ms');
}

console.log(problems ? `\n${problems} problem(s) found.` : `\nAll ${Object.keys(out).length} puzzles check out.`);
if (!checkOnly && !problems) {
  const lines = Object.keys(out).map(id => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(out[id]));
  const text = '/* Sushi Slice — for every hand-made puzzle: the fewest slices (target), the fewest without stacking (single)\n' +
    '   and one known solution (steps: one list of cuts per slice; placed: [piece, turn, x, y]).\n' +
    '   Made by tools/build-levels.js: run `node tools/build-levels.js` after changing js/levels.js. */\n' +
    'window.SS.levelData = {\n' + lines.join(',\n') + '\n};\n';
  fs.writeFileSync(path.join(ROOT, 'js/leveldata.js'), text);
  console.log('Wrote js/leveldata.js');
}
process.exitCode = problems ? 1 : 0;
