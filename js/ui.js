/* Sushi Slice — screens, menus, game modes, rewards, the shop, settings, saving and boot. */
(function () {
  'use strict';
  const SS = window.SS, A = SS.art;
  const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
  const UI = (SS.ui = { current: 'title' });
  let unlockAll = false, viewCh = 0, shopCat = 'skin', setKind = 'perfect';

  /* ---------- progress ---------- */
  const fresh = () => ({
    v: 1, stars: {}, best: {}, coins: 0, earned: 0, xp: 0, owned: {}, equip: Object.assign({}, SS.shopDefault), ach: {}, stats: {},
    gift: { last: '', n: 0 }, dc: { last: '', streak: 0, days: 0 }, endless: { level: 0, best: 0 }, time: { best: 0 }, chDone: {}, last: null
  });
  const saved = SS.store.get('progress', null);
  const P = (SS.progress = {
    data: Object.assign(fresh(), saved || {}),
    save() { SS.store.set('progress', this.data); },
    stars(id) { return this.data.stars[id] || 0; },
    done(id) { return this.stars(id) > 0; },
    stat(name, n) { this.data.stats[name] = (this.data.stats[name] || 0) + n; this.save(); checkAch(); },
    addCoins(n) { this.data.coins += n; this.data.earned += n; this.save(); coinsUI(); },
    owns(cat, id) { const it = SS.shopItem(cat, id); return !it.price && !it.reward ? true : !!this.data.owned[cat + ':' + id]; },
    totalStars() { return SS.levelList.reduce((a, lv) => a + this.stars(lv.id), 0); },
    chapterStars(ch) { return ch.levels.reduce((a, lv) => a + this.stars(lv.id), 0); },
    chapterDone(ch) { return ch.levels.length > 0 && ch.levels.every(lv => this.done(lv.id)); },
    levelOpen(lv) {
      if (unlockAll) return true;
      if (lv.li > 0) return this.done(lv.ch.levels[lv.li - 1].id);
      return lv.ci === 0 || this.chapterDone(SS.chapters[lv.ci - 1]);
    },
    chapterOpen(ci) { return unlockAll || ci === 0 || this.chapterDone(SS.chapters[ci - 1]); }
  });
  P.data.equip = Object.assign({}, SS.shopDefault, P.data.equip);
  SS.look = cat => P.data.equip[cat] || SS.shopDefault[cat];
  SS.lookInfo = cat => SS.shopItem(cat, SS.look(cat));
  const settings = Object.assign({ guides: true, faces: true, calm: false }, SS.store.get('settings', {}));
  SS.calm = () => settings.calm || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const RANKS = [[0, 'Rice Rinser'], [60, 'Nori Folder'], [180, 'Roll Apprentice'], [400, 'Knife Keeper'], [700, 'Bento Builder'],
    [1100, 'Sushi Artisan'], [1600, 'Sushi Master'], [2300, 'Grand Sushi Chef']];
  function rank() {
    const xp = P.data.xp;
    let i = 0;
    while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
    const next = RANKS[i + 1];
    return { name: RANKS[i][1], lvl: i + 1, pct: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1, next: next ? next[0] - xp : 0 };
  }

  /* ---------- achievements ---------- */
  const chDone = id => !!P.data.chDone[id];
  const ACH = [
    { id: 'first_cut', name: 'First Slice', desc: 'Make your very first cut.', coins: 10, test: d => (d.stats.cuts || 0) >= 1 },
    { id: 'first_clear', name: 'Order Up!', desc: 'Pack your first bento.', coins: 10, test: d => (d.stats.clears || 0) >= 1 },
    { id: 'three_star', name: 'Clean Cut', desc: 'Earn three stars on a level.', coins: 20, test: d => Object.values(d.stars).some(s => s >= 3) },
    { id: 'ch_beginner', name: 'Beginner Chef', desc: 'Finish Chapter 1.', coins: 50, test: () => chDone('beginner') },
    { id: 'ch_apprentice', name: 'Sushi Apprentice', desc: 'Finish Chapter 2.', coins: 75, test: () => chDone('apprentice') },
    { id: 'ch_cutter', name: 'Skilled Cutter', desc: 'Finish Chapter 3.', coins: 100, test: () => chDone('cutter') },
    { id: 'ch_bento', name: 'Bento Specialist', desc: 'Finish Chapter 4.', coins: 125, test: () => chDone('bento') },
    { id: 'ch_master', name: 'Sushi Master', desc: 'Finish Chapter 5.', coins: 150, test: () => chDone('master') },
    { id: 'ch_grand', name: 'Grand Sushi Chef', desc: 'Finish Chapter 6.', coins: 200, test: () => chDone('grand') },
    { id: 'stars_30', name: 'Star Pupil', desc: 'Collect 30 stars.', coins: 50, test: () => P.totalStars() >= 30 },
    { id: 'stars_90', name: 'Shining Chef', desc: 'Collect 90 stars.', coins: 100, test: () => P.totalStars() >= 90 },
    { id: 'stars_all', name: 'Galaxy of Sushi', desc: 'Collect every star in Classic.', coins: 300, test: () => SS.levelList.length && P.totalStars() >= SS.levelList.length * 3 },
    { id: 'flawless', name: 'Flawless Chapter', desc: 'Three stars on every level of a chapter.', coins: 120, test: () => SS.chapters.some(ch => ch.levels.length && ch.levels.every(lv => P.stars(lv.id) >= 3)) },
    { id: 'self_taught', name: 'Self-Taught', desc: 'Finish 10 puzzles without hints or undos.', coins: 60, test: d => (d.stats.nohelp || 0) >= 10 },
    { id: 'cuts_100', name: 'Busy Blade', desc: 'Make 100 cuts.', coins: 40, test: d => (d.stats.cuts || 0) >= 100 },
    { id: 'cuts_500', name: 'Five Hundred Slices', desc: 'Make 500 cuts.', coins: 100, test: d => (d.stats.cuts || 0) >= 500 },
    { id: 'stack_2', name: 'Two for One', desc: 'Cut two pieces with one slice.', coins: 20, test: d => (d.stats.stack2 || 0) >= 1 },
    { id: 'stack_3', name: 'Triple Decker', desc: 'Cut three or more pieces with one slice.', coins: 60, test: d => (d.stats.stack3 || 0) >= 1 },
    { id: 'orders_10', name: 'Happy Customers', desc: 'Complete 10 customer orders.', coins: 80, test: d => (d.stats.orders || 0) >= 10 },
    { id: 'time_5', name: 'Quick Hands', desc: 'Solve 5 puzzles in one Time Attack.', coins: 50, test: d => d.time.best >= 5 },
    { id: 'time_12', name: 'Lightning Knife', desc: 'Solve 12 puzzles in one Time Attack.', coins: 120, test: d => d.time.best >= 12 },
    { id: 'endless_10', name: 'Bottomless Bento', desc: 'Reach puzzle 10 in Endless.', coins: 60, test: d => d.endless.best >= 10 },
    { id: 'endless_25', name: 'Endless Appetite', desc: 'Reach puzzle 25 in Endless.', coins: 150, test: d => d.endless.best >= 25 },
    { id: 'daily_1', name: 'Daily Special', desc: 'Finish a Daily Challenge.', coins: 30, test: d => d.dc.days >= 1 },
    { id: 'daily_7', name: 'Regular', desc: 'Finish Daily Challenges on 7 days.', coins: 150, test: d => d.dc.days >= 7 },
    { id: 'perfect_10', name: 'Precision', desc: 'Solve 10 Perfect Cut puzzles.', coins: 100, test: () => SS.perfectSet.filter(lv => P.done(lv.id)).length >= 10 },
    { id: 'challenger', name: 'Challenger', desc: 'Finish every Challenge.', coins: 200, test: () => SS.challengeSet.length && SS.challengeSet.every(lv => P.done(lv.id)) },
    { id: 'buy_1', name: 'Treat Yourself', desc: 'Buy something in the shop.', coins: 20, test: d => (d.stats.buys || 0) >= 1 },
    { id: 'collector', name: 'Collector', desc: 'Own 12 shop items.', coins: 100, test: d => Object.keys(d.owned).length >= 12 },
    { id: 'gifts_7', name: 'Welcome Back', desc: 'Open 7 daily gifts.', coins: 50, test: d => d.gift.n >= 7 }
  ];
  SS.achievements = ACH;
  let achQueue = [], achShowing = false;
  function checkAch() {
    ACH.forEach(a => {
      if (P.data.ach[a.id] || !a.test(P.data)) return;
      P.data.ach[a.id] = SS.today();
      P.data.coins += a.coins;
      P.data.earned += a.coins;
      achQueue.push(a);
    });
    P.save();
    coinsUI();
    showAch();
  }
  function showAch() {
    if (achShowing || !achQueue.length) return;
    const a = achQueue.shift(), el = $('#achpop');
    achShowing = true;
    el.innerHTML = `<i>${A.icon('trophy')}</i><div><small>Achievement!</small><b>${SS.esc(a.name)}</b></div><span class="pill">+${a.coins} ${A.coin(16)}</span>`;
    el.classList.add('show');
    SS.sfx.gift();
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => { achShowing = false; showAch(); }, 400); }, 2600);
  }

  /* ---------- screens ---------- */
  const SCREENS = ['title', 'levels', 'modes', 'set', 'game', 'shop', 'settings', 'trophies'];
  function show(name) {
    SCREENS.forEach(n => { $('#s-' + n).hidden = n !== name; });
    const prev = UI.current;
    UI.current = name;
    $('#app').dataset.screen = name;
    if (name !== 'game') {
      SS.game.leave(); stopTimer(); $('#pause').hidden = true;
      hideResult();
      // a tip from the puzzle we just left means nothing out here
      if (prev === 'game') { clearTimeout(UI.toastT); $('#toast').classList.remove('show'); }
    }
    const el = $('#s-' + name);
    el.classList.remove('enter');
    void el.offsetWidth;
    if (prev !== name) el.classList.add('enter');
    if (name === 'title') renderTitle();
    if (name === 'levels') renderLevels();
    if (name === 'modes') renderModes();
    if (name === 'set') renderSet();
    if (name === 'shop') renderShop();
    if (name === 'settings') renderSettings();
    if (name === 'trophies') renderTrophies();
    coinsUI();
  }
  UI.show = show;
  function coinsUI() { $$('.coins-n').forEach(el => { el.textContent = P.data.coins; }); }
  UI.toast = function (text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(UI.toastT);
    UI.toastT = setTimeout(() => t.classList.remove('show'), 2600);
  };
  function confirmBox(text, yes, onYes) {
    const o = $('#confirm');
    $('#cf-text').textContent = text;
    $('#cf-yes').textContent = yes;
    o.hidden = false;
    requestAnimationFrame(() => o.classList.add('show'));
    UI.onConfirm = onYes;
  }
  function closeConfirm() { const o = $('#confirm'); o.classList.remove('show'); o.hidden = true; UI.onConfirm = null; }

  /* ---------- looks ---------- */
  function applyLooks() {
    const app = $('#app');
    app.className = app.className.replace(/\b(sk|bx|rm|bd)-\S+/g, '').trim();
    app.classList.add('sk-' + SS.look('skin'), 'bx-' + SS.look('bento'), 'rm-' + SS.look('room'), 'bd-' + SS.look('board'));
    app.classList.toggle('no-faces', !settings.faces);
    app.classList.toggle('no-guides', !settings.guides);
    app.classList.toggle('calm', SS.calm());
    if (SS.sfx.state.theme !== SS.look('music')) SS.sfx.setTheme(SS.look('music'));
  }

  /* ---------- title ---------- */
  function nextClassic() {
    const lv = SS.levelList.find(l => P.levelOpen(l) && !P.done(l.id));
    return lv || SS.levelList.find(l => l.id === P.data.last) || SS.levelList[0];
  }
  function renderTitle() {
    const r = rank();
    $('#t-rank').innerHTML = `<b>${r.name}</b><span class="meter"><i style="width:${(r.pct * 100).toFixed(0)}%"></i></span>`;
    const nx = nextClassic();
    $('#b-cont-sub').textContent = nx ? `${nx.ch.name.replace('The ', '')} · ${nx.li + 1}` : '';
    $('#b-gift').classList.toggle('ready', P.data.gift.last !== SS.today());
    $('#hero').innerHTML = heroScene();
    if (!$('#floaters').childElementCount) {
      let h = '';
      const shapes = ['11', '1/1', '11/11', '1./11', '111', '11/1.'];
      for (let i = 0; i < 14; i++) {
        const k = SS.pick(SS.kinds), cells = SS.poly.parse(SS.pick(shapes));
        h += `<div class="fl" style="left:${((i / 14) * 100 + Math.random() * 4).toFixed(1)}%;--d:${(26 + Math.random() * 18).toFixed(1)}s;` +
          `--del:-${(Math.random() * 40).toFixed(1)}s;--r:${Math.floor(Math.random() * 70 - 35)}deg;--s:${(0.55 + Math.random() * 0.4).toFixed(2)}">${A.sushiSVG(k, cells, 34, [i, i])}</div>`;
      }
      $('#floaters').innerHTML = h;
    }
  }
  function heroScene() {
    // a salmon roll with the knife lined up, a half-packed bento and the chef
    const c = 46, roll = SS.poly.parse('1111');
    const bb = SS.buildBento({ map: ['..', '..'] }, c, { labels: false, frame: 14, inset: 6 });
    const tmp = document.createElement('div');
    tmp.appendChild(bb.el);
    const piece = (cells, k, x, y, off) => `<div class="hp" style="left:${x}px;top:${y}px">${A.sushiSVG(k, cells, c, off)}<div class="hface" style="left:${c * 0.5 - 15}px;top:${c * 0.5 - 10}px">${A.face}</div></div>`;
    const inBento = piece(SS.poly.parse('11'), 'salmon', bb.gx, bb.gy, [0, 0]);
    tmp.querySelector('.bento').insertAdjacentHTML('beforeend', inBento);
    return `<div class="hero-in">` +
      `<div class="hero-board"></div>` +
      `<div class="hero-roll">${A.sushiSVG('salmon', roll, c, [0, 0])}<div class="hface" style="left:${c - 15}px;top:${c * 0.5 - 10}px">${A.face}</div>` +
      `<svg class="hero-cut" viewBox="0 0 ${4 * c} ${c}" width="${4 * c}" height="${c}"><line x1="${2 * c}" y1="-14" x2="${2 * c}" y2="${c + 14}"/></svg>` +
      `<div class="hero-knife">${A.knifeSVG(SS.look('knife'), 90)}</div></div>` +
      `<div class="hero-bento">${tmp.innerHTML}</div>` +
      `<div class="hero-chef">${A.mascotSVG(SS.look('chef'), 130)}<p class="bubble">${SS.esc(A.mascots[SS.look('chef')].line)}</p></div></div>`;
  }

  /* ---------- classic: chapters and levels ---------- */
  function miniMap(lv, size) {
    const boxes = SS.boxesOf(lv), G = SS.solver.grid(boxes);
    const cs = Math.floor(size / Math.max(G.W, G.H + 0.5));
    let h = '';
    for (let y = 0; y < G.H; y++) {
      for (let x = 0; x < G.W; x++) {
        const part = G.parts.find(p => x >= p.x0 && x < p.x0 + p.w);
        if (!part || y >= part.h) continue;
        const s = G.comp[y * G.W + x];
        if (s < 0) { h += `<circle cx="${x * cs + cs / 2}" cy="${y * cs + cs / 2}" r="${cs * 0.3}" fill="#8cc152"/>`; continue; }
        const al = G.allow[s];
        const fill = al ? SS.kindInfo[SS.kinds[Math.log2(al & -al)]].light : '#fffaf0';
        h += `<rect x="${x * cs + 1}" y="${y * cs + 1}" width="${cs - 2}" height="${cs - 2}" rx="${cs * 0.2}" fill="${fill}"/>`;
      }
    }
    return `<svg class="mm" viewBox="0 0 ${G.W * cs} ${G.H * cs}" width="${G.W * cs}" height="${G.H * cs}" aria-hidden="true">${h}</svg>`;
  }
  function renderLevels() {
    $('#lv-stars').innerHTML = `${P.totalStars()} / ${SS.levelList.length * 3} ★`;
    $('#chtabs').innerHTML = SS.chapters.map((ch, ci) => {
      const open = P.chapterOpen(ci);
      return `<button class="chtab${ci === viewCh ? ' on' : ''}${open ? '' : ' locked'}" data-ci="${ci}" style="--tint:${ch.tint}"` +
        ` aria-label="Chapter ${ci + 1}: ${SS.esc(ch.name)}${open ? '' : ' (locked)'}"><b>${ci + 1}</b><span>${SS.esc(ch.name.replace('The ', ''))}</span>${open ? '' : A.icon('lock')}</button>`;
    }).join('');
    const ch = SS.chapters[viewCh], open = P.chapterOpen(viewCh);
    const got = P.chapterStars(ch), max = ch.levels.length * 3, done = ch.levels.filter(lv => P.done(lv.id)).length;
    const rw = [].concat(ch.reward || []).map(r => SS.shopItem(r.cat, r.id).name).join(' + ');
    let h = `<div class="chhead" style="--tint:${ch.tint}"><div class="chjp">${ch.jp}</div><div class="chinfo"><h3>Chapter ${viewCh + 1}: ${SS.esc(ch.name)}</h3>` +
      `<p>${SS.esc(ch.blurb)}</p><div class="chprog"><span class="meter"><i style="width:${(done / Math.max(1, ch.levels.length) * 100).toFixed(0)}%"></i></span>` +
      `<b>${done}/${ch.levels.length}</b><span class="pill">${got}/${max} ★</span></div>` +
      (rw ? `<p class="chreward">${A.icon('gift')} Chapter reward: <b>${SS.esc(rw)}</b>${P.data.chDone[ch.id] ? ' (unlocked!)' : ''}</p>` : '') + '</div></div>';
    if (!open) h += `<p class="chlock">${A.icon('lock')} Finish ${SS.esc(SS.chapters[viewCh - 1].name)} to open this chapter.</p>`;
    h += '<div class="lvgrid">' + ch.levels.map(lv => {
      const ok = P.levelOpen(lv), n = P.stars(lv.id);
      return `<button class="lvt${n ? ' done' : ''}${ok ? '' : ' locked'}" data-id="${lv.id}"${ok ? '' : ' disabled'} aria-label="Level ${lv.li + 1}: ${SS.esc(lv.name)}${ok ? '' : ' (locked)'}">` +
        `<span class="lvn">${lv.li + 1}</span><span class="lvmap">${ok ? miniMap(lv, 64) : A.icon('lock')}</span>` +
        `<span class="lvname">${SS.esc(lv.name)}</span><span class="st">${'★'.repeat(n)}<span class="no">${'★'.repeat(3 - n)}</span></span>` +
        (lv.customer ? `<span class="lvcust">${A.customerSVG(lv.customer, 26)}</span>` : '') + '</button>';
    }).join('') + '</div>';
    $('#chview').innerHTML = h;
  }

  /* ---------- starting levels ---------- */
  function startLevel(lv, opt) {
    show('game');
    opt = opt || {};
    if (!opt.sub && (lv.mode === 'perfect' || lv.mode === 'challenge')) {
      const set = lv.mode === 'perfect' ? SS.perfectSet : SS.challengeSet;
      opt.sub = `${lv.mode === 'perfect' ? 'Perfect Cut' : 'Challenge'} · ${lv.li + 1}/${set.length}`;
    }
    $('#g-tbox').hidden = opt.mode !== 'time';
    $('#g-skip').hidden = opt.mode !== 'time';
    const ok = SS.game.start(lv, opt);
    if (ok && lv.mode === 'classic') { P.data.last = lv.id; P.save(); }
    return ok;
  }
  UI.startLevel = startLevel;
  const levelById = id => SS.levelList.find(l => l.id === id) || SS.perfectSet.find(l => l.id === id) || SS.challengeSet.find(l => l.id === id);

  /* ---------- results and rewards ---------- */
  function reward(res) {
    const lv = res.lv, d = P.data, id = lv.id, old = P.stars(id), first = !old;
    const lines = [];
    let coins = 0, xp = 0;
    const add = (label, n) => { if (n > 0) { lines.push([label, n]); coins += n; } };
    const base = lv.ch ? lv.ch.coins : 15;
    if (first) add('First time', base);
    const newStars = Math.max(0, res.stars - old);
    add(`New star${newStars > 1 ? 's' : ''}`, newStars * 5);
    if (res.stars === 3 && old < 3) add('Perfect cut!', 10);
    if (lv.customer && first) { add('Happy customer', 15); d.stats.orders = (d.stats.orders || 0) + 1; xp += 10; }
    if (!first && !newStars) add('Practice', 2);
    xp += (first ? 20 : 0) + newStars * 10;
    if (res.stars > old) d.stars[id] = res.stars;
    if (d.best[id] == null || res.cuts < d.best[id]) d.best[id] = res.cuts;
    d.stats.clears = (d.stats.clears || 0) + 1;
    if (!res.help) d.stats.nohelp = (d.stats.nohelp || 0) + 1;
    d.xp += xp;
    d.coins += coins;
    d.earned += coins;
    // a whole chapter done for the first time: its reward
    let unlocked = null;
    if (lv.ch && !d.chDone[lv.ch.id] && P.chapterDone(lv.ch)) {
      d.chDone[lv.ch.id] = SS.today();
      [].concat(lv.ch.reward || []).forEach(r => { d.owned[r.cat + ':' + r.id] = 1; });
      lines.push(['Chapter complete!', 100]);
      d.coins += 100; d.earned += 100; coins += 100;
      unlocked = [].concat(lv.ch.reward || []).map(r => ({ cat: r.cat, it: SS.shopItem(r.cat, r.id) }));
    }
    P.save();
    return { lines, coins, xp, unlocked };
  }
  /** Classic, Perfect Cut and Challenge levels end here. */
  UI.levelDone = function (res) {
    const rw = reward(res);
    const lv = res.lv;
    let next = null;
    if (lv.mode === 'classic') {
      const i = SS.levelList.indexOf(lv);
      next = SS.levelList[i + 1] && P.levelOpen(SS.levelList[i + 1]) ? SS.levelList[i + 1] : null;
    } else {
      const set = lv.mode === 'perfect' ? SS.perfectSet : SS.challengeSet;
      next = set[lv.li + 1] || null;
    }
    showResult({
      title: SS.game.winWords(), stars: res.stars,
      stats: `${res.cuts} cut${res.cuts === 1 ? '' : 's'} (three stars at ${res.target}) · ${fmtTime(res.secs)}` + (res.help ? ` · ${[res.hints && res.hints + ' hint' + (res.hints > 1 ? 's' : ''), res.undos && res.undos + ' undo' + (res.undos > 1 ? 's' : '')].filter(Boolean).join(', ')}` : ' · no help!'),
      lines: rw.lines, coins: rw.coins, unlocked: rw.unlocked,
      menu: lv.mode === 'classic' ? ['Levels', () => { viewCh = lv.ci; show('levels'); }] : ['List', () => { setKind = lv.mode; show('set'); }],
      again: () => startLevel(lv, { mode: lv.mode }),
      next: next ? [next.ch && next.ch !== lv.ch ? 'Next chapter' : 'Next', () => { if (next.ch) viewCh = next.ci; startLevel(next, { mode: next.mode }); }] : null
    });
    checkAch();
  };
  function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  /** o: { title, stars, stats, lines, coins, unlocked, menu: [label, fn], again, next: [label, fn], extra } */
  function showResult(o) {
    const R = $('#result');
    $('#r-title').textContent = o.title;
    $('#r-stats').textContent = o.stats || '';
    const stEls = R.querySelectorAll('.rstars i');
    R.querySelector('.rstars').hidden = o.stars == null;
    stEls.forEach(el => { el.className = ''; });
    $('#r-coins').innerHTML = (o.lines || []).map(l => `<li><span>${SS.esc(l[0])}</span><b>+${l[1]}</b></li>`).join('') +
      (o.coins ? `<li class="tot"><span>Coins</span><b>${A.coin(18)} <span id="r-count">0</span></b></li>` : '');
    $('#r-new').innerHTML = (o.unlocked || []).length ? '<p>Unlocked in the shop</p><div>' + o.unlocked.map(u => `<span class="unl">${shopArt(u.cat, u.it, 64)}<small>${SS.esc(u.it.name)}</small></span>`).join('') + '</div>' : (o.extra || '');
    const [ml, mf] = o.menu;
    $('#r-menu').textContent = ml;
    UI.rMenu = mf;
    $('#r-again').hidden = !o.again;
    UI.rAgain = o.again;
    $('#r-next').hidden = !o.next;
    if (o.next) { $('#r-next').textContent = o.next[0]; UI.rNext = o.next[1]; }
    R.hidden = false;
    requestAnimationFrame(() => R.classList.add('show'));
    if (o.stars != null) {
      stEls.forEach((el, i) => setTimeout(() => {
        if (i < o.stars) { el.className = 'on'; SS.sfx.star(i); } else el.className = 'off';
      }, 380 + i * 260));
    }
    if (o.coins) {
      const el = $('#r-count'), t0 = performance.now(), dur = 900;
      const tick = now => {
        const k = Math.min(1, (now - t0 - 900) / dur);
        if (k > 0) el.textContent = Math.round(o.coins * k);
        if (k < 1 && el.isConnected) requestAnimationFrame(tick); else { el.textContent = o.coins; }
      };
      requestAnimationFrame(tick);
      setTimeout(() => SS.sfx.coin(), 1200);
    }
    coinsUI();
    setTimeout(() => $('#r-next').hidden ? $('#r-menu').focus() : $('#r-next').focus(), 400);
  }
  function hideResult() { const R = $('#result'); R.classList.remove('show'); R.hidden = true; }

  /* ---------- game modes ---------- */
  const MODES = [
    { id: 'classic', name: 'Classic', icon: 'book', desc: 'Six chapters of hand-made puzzles, from first slices to Grand Chef.', open: () => true },
    { id: 'time', name: 'Time Attack', icon: 'timer', desc: 'Three minutes. How many bentos can you pack?', open: () => chDone('beginner'), lock: 'Finish Chapter 1 to open.' },
    { id: 'endless', name: 'Endless', icon: 'infinity', desc: 'Puzzle after puzzle, each a little trickier. Pick up where you left off.', open: () => chDone('beginner'), lock: 'Finish Chapter 1 to open.' },
    { id: 'daily', name: 'Daily Challenge', icon: 'calendar', desc: 'A fresh special every day, with a twist. Extra coins!', open: () => chDone('beginner'), lock: 'Finish Chapter 1 to open.' },
    { id: 'perfect', name: 'Perfect Cut', icon: 'target', desc: 'You get exactly the fewest cuts possible, stacking included. Not one more.', open: () => chDone('apprentice'), lock: 'Finish Chapter 2 to open.' },
    { id: 'challenge', name: 'Challenge', icon: 'trophy', desc: 'Special puzzles, each with its own odd rule.', open: () => chDone('cutter'), lock: 'Finish Chapter 3 to open.' }
  ];
  function modeStatus(m) {
    const d = P.data;
    if (m.id === 'classic') return `${P.totalStars()} / ${SS.levelList.length * 3} ★`;
    if (m.id === 'time') return d.time.best ? `Best: ${d.time.best} solved` : 'No runs yet';
    if (m.id === 'endless') return `Next: puzzle ${d.endless.level + 1}` + (d.endless.best ? ` · best ${d.endless.best}` : '');
    if (m.id === 'daily') return d.dc.last === SS.today() ? `Done today! Streak ${d.dc.streak}` : (d.dc.streak ? `Streak ${d.dc.streak} · today’s is waiting` : 'Today’s puzzle is waiting');
    const set = m.id === 'perfect' ? SS.perfectSet : SS.challengeSet;
    return `${set.filter(lv => P.done(lv.id)).length} / ${set.length} done`;
  }
  function renderModes() {
    $('#modes').innerHTML = MODES.map(m => {
      const ok = unlockAll || m.open();
      return `<button class="mode${ok ? '' : ' locked'}" data-mode="${m.id}"${ok ? '' : ' disabled'}><span class="mi">${A.icon(m.icon)}</span>` +
        `<span class="mt"><b>${m.name}</b><span>${m.desc}</span><em>${ok ? modeStatus(m) : A.icon('lock') + ' ' + m.lock}</em></span></button>`;
    }).join('');
  }
  function startMode(id) {
    if (id === 'classic') { show('levels'); return; }
    if (id === 'perfect' || id === 'challenge') { setKind = id; show('set'); return; }
    if (id === 'endless') { playEndless(); return; }
    if (id === 'daily') { playDaily(); return; }
    if (id === 'time') { playTime(); return; }
  }
  const CUST = Object.keys(A.customers);
  const SAY = ['One bento, please!', 'Something tasty for lunch?', 'I’m starving!', 'Pack it neatly, please.', 'Surprise me, chef!', 'For my picnic, please!'];
  function dressUp(lv, seed) {
    const rnd = SS.rng(seed);
    if (lv.goal || rnd() < 0.5) { lv.customer = SS.pick(CUST, rnd); lv.say = SS.pick(SAY, rnd); }
    return lv;
  }
  // Endless
  function playEndless() {
    const n = P.data.endless.level;
    const lv = SS.gen.find(SS.gen.ladder(n), SS.hash('endless:' + n + ':' + (P.data.endless.seed || (P.data.endless.seed = Date.now() % 100000))), 80);
    if (!lv) { UI.toast('The kitchen is busy. Try again!'); return; }
    lv.name = 'Endless #' + (n + 1);
    lv.id = 'endless-' + (n + 1);
    lv.mode = 'endless';
    dressUp(lv, n * 31 + 7);
    startLevel(lv, { mode: 'endless', sub: `Endless · best ${P.data.endless.best}`, onWin: endlessWin });
  }
  function endlessWin(res) {
    const d = P.data, n = d.endless.level + 1;
    d.endless.level = n;
    d.endless.best = Math.max(d.endless.best, n);
    const coins = 3 + Math.floor(n / 3) + (res.stars === 3 ? 2 : 0);
    d.coins += coins; d.earned += coins; d.xp += 5;
    d.stats.clears = (d.stats.clears || 0) + 1;
    if (!res.help) d.stats.nohelp = (d.stats.nohelp || 0) + 1;
    P.save();
    showResult({
      title: SS.game.winWords(), stars: res.stars, stats: `Puzzle ${n} done · ${res.cuts} cut${res.cuts === 1 ? '' : 's'} · ${fmtTime(res.secs)}`,
      lines: [['Endless puzzle', coins]], coins, menu: ['Menu', () => show('modes')], next: ['Next puzzle', playEndless]
    });
    checkAch();
  }
  // Daily Challenge
  const TWIST = ['A tricky shape to master.', 'Garnish garden: keep the greens clear!', 'Two sections, each with its own ingredient.', 'A customer with a special order.'];
  function playDaily() {
    const today = SS.today();
    const lv = SS.gen.daily(today);
    if (!lv) { UI.toast('Today’s special isn’t ready. Try again!'); return; }
    lv.name = 'Daily Special';
    lv.id = 'daily-' + today;
    lv.mode = 'daily';
    dressUp(lv, SS.hash(today));
    lv.tip = TWIST[lv.twist || 0];
    const nice = new Date(today + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    startLevel(lv, { mode: 'daily', sub: 'Daily Challenge · ' + nice, onWin: dailyWin });
  }
  function dailyWin(res) {
    const d = P.data, today = SS.today();
    let lines = [], coins = 0, extra = '';
    if (d.dc.last !== today) {
      const yesterday = SS.today(new Date(Date.now() - 86400000));
      d.dc.streak = d.dc.last === yesterday ? d.dc.streak + 1 : 1;
      d.dc.last = today;
      d.dc.days++;
      coins = 50 + Math.min(30, (d.dc.streak - 1) * 5);
      lines.push(['Daily special', 50]);
      if (coins > 50) lines.push([`Streak ×${d.dc.streak}`, coins - 50]);
      d.coins += coins; d.earned += coins; d.xp += 15;
      extra = `<p class="rdaily">${A.icon('calendar')} Streak: <b>${d.dc.streak} day${d.dc.streak > 1 ? 's' : ''}</b>. A new special arrives tomorrow!</p>`;
    } else extra = '<p class="rdaily">Already done today, so no coins this time. Come back tomorrow!</p>';
    d.stats.clears = (d.stats.clears || 0) + 1;
    P.save();
    showResult({ title: SS.game.winWords(), stars: res.stars, stats: `${res.cuts} cut${res.cuts === 1 ? '' : 's'} (three stars at ${res.target}) · ${fmtTime(res.secs)}`, lines, coins, extra, menu: ['Menu', () => show('modes')], again: playDaily });
    checkAch();
  }
  // Time Attack
  let TA = null, taTimer = 0;
  function playTime() {
    TA = { left: 180, solved: 0, n: 0, seed: Date.now() % 1000000, last: performance.now() };
    nextTime();
    stopTimer();
    taTimer = setInterval(tickTime, 200);
    timeHud();
  }
  function nextTime() {
    const lv = SS.gen.find(SS.gen.ladder(Math.min(24, TA.n * 2)), TA.seed + TA.n * 7919, 80);
    if (!lv) { TA.n++; nextTime(); return; }
    lv.name = 'Order ' + (TA.solved + 1);
    lv.id = 'time-' + TA.n;
    lv.mode = 'time';
    lv.undo = Infinity;
    startLevel(lv, { mode: 'time', quick: true, sub: 'Time Attack', onWin: () => { TA.solved++; TA.n++; SS.sfx.coin(); nextTime(); } });
    $('#g-tbox').hidden = false;
    $('#g-skip').hidden = false;
    timeHud();
  }
  UI.skipTime = function () { if (!TA) return; TA.n++; TA.left = Math.max(0, TA.left - 10); UI.toast('Skipped (−10 seconds)'); nextTime(); };
  function tickTime() {
    if (!TA) return;
    const now = performance.now(), dt = (now - TA.last) / 1000;
    TA.last = now;
    const S = SS.game.peek();
    if (UI.current !== 'game' || !S || S.paused || !$('#pause').hidden) return;
    const before = Math.ceil(TA.left);
    TA.left -= dt;
    if (Math.ceil(TA.left) !== before && TA.left <= 10 && TA.left > 0) SS.sfx.tick();
    timeHud();
    if (TA.left <= 0) endTime();
  }
  function timeHud() {
    if (!TA) return;
    $('#g-time').textContent = fmtTime(Math.max(0, TA.left));
    $('#g-solved').textContent = TA.solved;
    $('#g-tbox').classList.toggle('low', TA.left <= 15);
  }
  function stopTimer() { clearInterval(taTimer); taTimer = 0; }
  function endTime() {
    stopTimer();
    const d = P.data, n = TA.solved;
    const best = n > d.time.best;
    if (best) d.time.best = n;
    const coins = n * 5;
    d.coins += coins; d.earned += coins; d.xp += n * 3;
    P.save();
    SS.game.leave();
    TA = null;
    showResult({
      title: 'Time’s up!', stars: null, stats: `${n} bento${n === 1 ? '' : 's'} packed` + (best && n ? ' · a new best!' : ` · best ${d.time.best}`),
      lines: n ? [['Puzzles solved', coins]] : [], coins, menu: ['Menu', () => show('modes')], again: playTime
    });
    checkAch();
  }

  /* ---------- Perfect Cut / Challenge lists ---------- */
  function renderSet() {
    const set = setKind === 'perfect' ? SS.perfectSet : SS.challengeSet;
    $('#set-title').textContent = setKind === 'perfect' ? 'Perfect Cut' : 'Challenge';
    $('#set-pill').textContent = `${set.reduce((a, lv) => a + P.stars(lv.id), 0)} / ${set.length * 3} ★`;
    $('#set-blurb').textContent = setKind === 'perfect'
      ? 'You get exactly the fewest cuts possible, and that often means stacking pieces. One wrong slice and you’ll need to undo.'
      : 'Each puzzle has its own twist. Read the rule before you cut!';
    $('#setlist').innerHTML = set.map((lv, i) => {
      const ok = unlockAll || i === 0 || P.done(set[i - 1].id), n = P.stars(lv.id);
      return `<button class="lvt${n ? ' done' : ''}${ok ? '' : ' locked'}" data-id="${lv.id}"${ok ? '' : ' disabled'}>` +
        `<span class="lvn">${i + 1}</span><span class="lvmap">${ok ? miniMap(lv, 64) : A.icon('lock')}</span>` +
        `<span class="lvname">${SS.esc(lv.name)}</span>${lv.twist ? `<span class="lvtw">${SS.esc(lv.twist)}</span>` : ''}` +
        `<span class="st">${'★'.repeat(n)}<span class="no">${'★'.repeat(3 - n)}</span></span></button>`;
    }).join('') || '<p class="empty">Coming soon!</p>';
  }

  /* ---------- shop ---------- */
  function shopArt(cat, it, size) {
    const s = size || 84;
    if (cat === 'skin') return `<span class="sa sk-${it.id}"><span class="sa-pc">${A.sushiSVG('salmon', SS.poly.parse('11/1.'), s * 0.36, [0, 0])}</span><span class="sa-pc b">${A.sushiSVG('egg', SS.poly.parse('11'), s * 0.36, [1, 0])}</span></span>`;
    if (cat === 'bento') {
      const bb = SS.buildBento({ map: ['..', '..'] }, s * 0.26, { labels: false, frame: s * 0.1, inset: s * 0.04 });
      const t = document.createElement('div'); t.appendChild(bb.el);
      return `<span class="sa bx-${it.id}">${t.innerHTML}</span>`;
    }
    if (cat === 'room') return `<span class="sa rm-${it.id}"><span class="sa-room"><i class="w"></i><i class="c"></i></span></span>`;
    if (cat === 'board') return `<span class="sa bd-${it.id}"><span class="board sa-board" style="width:${s * 0.9}px;height:${s * 0.6}px"></span></span>`;
    if (cat === 'knife') return `<span class="sa">${A.knifeSVG(it.id, s)}</span>`;
    if (cat === 'chef') return `<span class="sa">${A.mascotSVG(it.id, s * 0.86)}</span>`;
    return `<span class="sa sa-music">${A.icon('music')}</span>`;
  }
  UI.shopArt = shopArt;
  function renderShop() {
    $('#shop-tabs').innerHTML = SS.shopCats.map(c => `<button class="tab${c.id === shopCat ? ' on' : ''}" data-cat="${c.id}">${A.icon(c.icon)}<span>${c.name}</span></button>`).join('');
    const cat = SS.shopCats.find(c => c.id === shopCat);
    $('#shop-blurb').textContent = cat.blurb;
    $('#shop-grid').innerHTML = SS.shopItems[shopCat].map(it => {
      const own = P.owns(shopCat, it.id), eq = SS.look(shopCat) === it.id;
      const ch = it.reward ? SS.chapterById[it.reward] : null;
      let btn;
      if (eq) btn = `<button class="btn sm on" disabled>${A.icon('check')} Using</button>`;
      else if (own) btn = `<button class="btn sm" data-equip="${it.id}">Use</button>`;
      else if (ch) btn = `<button class="btn sm" disabled>${A.icon('lock')} Chapter ${ch.index + 1}</button>`;
      else btn = `<button class="btn sm primary" data-buy="${it.id}"${P.data.coins < it.price ? ' data-short="1"' : ''}>${A.coin(18)} ${it.price}</button>`;
      return `<article class="sitem${eq ? ' eq' : ''}${own ? '' : ' notown'}">${shopArt(shopCat, it)}<h4>${SS.esc(it.name)}</h4><p>${SS.esc(it.desc)}</p>` +
        (shopCat === 'music' ? `<button class="chip" data-listen="${it.id}">${A.icon('play')} Listen</button>` : '') + btn + '</article>';
    }).join('');
    shopPreview();
  }
  function shopPreview() {
    const c = 40;
    const bb = SS.buildBento({ map: ['...', '...'] }, c, { labels: false, frame: 13, inset: 6 });
    const t = document.createElement('div'); t.appendChild(bb.el);
    const pc = (k, m, x, y, off) => `<div class="hp" style="left:${x}px;top:${y}px">${A.sushiSVG(k, SS.poly.parse(m), c, off)}<div class="hface" style="left:${c * 0.5 - 15}px;top:${c * 0.5 - 10}px">${A.face}</div></div>`;
    t.querySelector('.bento').insertAdjacentHTML('beforeend', pc('tuna', '111', bb.gx, bb.gy, [0, 0]) + pc('egg', '11', bb.gx, bb.gy + c, [0, 0]));
    $('#shop-pv').innerHTML = `<div class="pv-room"><div class="pv-board board">${pc('salmon', '11/1.', 18, 16, [0, 0])}${pc('cucumber', '11', 22 + c * 2.3, 22 + c * 0.2, [0, 0])}</div>` +
      `<div class="pv-bento">${t.innerHTML}</div><div class="pv-knife">${A.knifeSVG(SS.look('knife'), 110)}</div><div class="pv-chef">${A.mascotSVG(SS.look('chef'), 76)}</div></div>`;
  }
  function buy(id) {
    const it = SS.shopItem(shopCat, id);
    if (P.data.coins < it.price) { UI.toast(`You need ${it.price - P.data.coins} more coins.`); SS.sfx.wrong(); return; }
    confirmBox(`Buy ${it.name} for ${it.price} coins?`, 'Buy', () => {
      P.data.coins -= it.price;
      P.data.owned[shopCat + ':' + id] = 1;
      P.data.equip[shopCat] = id;
      P.data.stats.buys = (P.data.stats.buys || 0) + 1;
      P.save();
      SS.sfx.buy();
      applyLooks();
      renderShop();
      coinsUI();
      UI.toast(`${it.name} is yours!`);
      checkAch();
    });
  }
  function equip(id) {
    P.data.equip[shopCat] = id;
    P.save();
    applyLooks();
    renderShop();
    SS.sfx.click();
  }

  /* ---------- settings ---------- */
  function renderSettings() {
    const st = SS.sfx.state;
    $('#set-music').checked = st.music;
    $('#set-sound').checked = st.sound;
    $('#set-mvol').value = Math.round(st.musicVol * 100);
    $('#set-svol').value = Math.round(st.sfxVol * 100);
    $('#set-guides').checked = settings.guides;
    $('#set-faces').checked = settings.faces;
    $('#set-calm').checked = settings.calm;
    $$('.vol output').forEach(o => { o.textContent = o.previousElementSibling.value; });
  }
  function saveSettings() { SS.store.set('settings', settings); applyLooks(); }

  /* ---------- trophies ---------- */
  function renderTrophies() {
    const got = ACH.filter(a => P.data.ach[a.id]).length, d = P.data, r = rank();
    $('#tr-n').textContent = `${got} / ${ACH.length}`;
    $('#tr-stats').innerHTML = [
      ['Chef rank', `${r.name}`], ['Stars', P.totalStars()], ['Cuts made', d.stats.cuts || 0], ['Bentos packed', d.stats.clears || 0],
      ['Orders served', d.stats.orders || 0], ['Coins earned', d.earned], ['Time Attack best', d.time.best], ['Endless best', d.endless.best]
    ].map(s => `<li><span>${s[0]}</span><b>${s[1]}</b></li>`).join('');
    $('#tr-list').innerHTML = ACH.map(a => {
      const on = !!P.data.ach[a.id];
      return `<li class="${on ? 'on' : ''}"><i>${A.icon(on ? 'trophy' : 'lock')}</i><div><b>${SS.esc(a.name)}</b><span>${SS.esc(a.desc)}</span></div><em>+${a.coins} ${A.coin(15)}</em></li>`;
    }).join('');
  }

  /* ---------- daily gift ---------- */
  const GIFTS = [20, 30, 40, 50, 60, 80, 150];
  function showGift(force) {
    const d = P.data;
    if (!force && d.gift.last === SS.today()) return;
    const day = d.gift.n % 7, ready = d.gift.last !== SS.today();
    $('#gift-days').innerHTML = GIFTS.map((g, i) => `<li class="${i < day ? 'got' : ''}${i === day && ready ? ' now' : ''}"><small>Day ${i + 1}</small>${i === 6 ? A.icon('gift') : A.coin(22)}<b>${g}</b></li>`).join('');
    $('#gift-claim').disabled = !ready;
    $('#gift-claim').textContent = ready ? `Open today’s gift (+${GIFTS[day]})` : 'Come back tomorrow!';
    const o = $('#gift');
    o.hidden = false;
    requestAnimationFrame(() => o.classList.add('show'));
  }
  function claimGift() {
    const d = P.data;
    if (d.gift.last === SS.today()) return;
    const amt = GIFTS[d.gift.n % 7];
    d.gift.last = SS.today();
    d.gift.n++;
    d.coins += amt; d.earned += amt;
    P.save();
    SS.sfx.gift();
    SS.game.confetti();
    coinsUI();
    UI.toast(`+${amt} coins! See you tomorrow.`);
    closeGift();
    renderTitle();
    checkAch();
  }
  function closeGift() { const o = $('#gift'); o.classList.remove('show'); o.hidden = true; }

  /* ---------- pause ---------- */
  function pause(on) {
    const S = SS.game.peek();
    if (!S) return;
    if (on) {
      if (S.done) return;
      SS.game.pause(true);
      const lv = S.lv;
      $('#p-rules').innerHTML = `<li>${A.icon('star')} <span><b>★★★</b> Pack it with <b>${S.target}</b> cut${S.target === 1 ? '' : 's'} or fewer, with no hint and no slice undone.</span></li>` +
        `<li>${A.icon('knife')} <span>You can make up to <b>${S.limit}</b> cut${S.limit === 1 ? '' : 's'}.</span></li>` +
        (S.target < S.single ? `<li>${A.icon('sparkle')} <span>Stack to save cuts: pieces pushed together along the knife’s line on the board are cut by one slice.</span></li>` : '') +
        (S.undoMax !== Infinity ? `<li>${A.icon('undo')} <span>${S.undoMax === 0 ? 'Slices can’t be undone in this puzzle.' : `<b>${S.undoLeft}</b> undo${S.undoLeft === 1 ? '' : 's'} left for slices.`} Taking back a move is always free.</span></li>` : '') +
        (!S.turnOK ? `<li>${A.icon('turn')} <span>No turning in this puzzle!</span></li>` : '') +
        (lv.twist ? `<li>${A.icon('sparkle')} <span>${SS.esc(lv.twist)}</span></li>` : '');
      syncToggles();
      $('#pause').hidden = false;
      requestAnimationFrame(() => $('#pause').classList.add('show'));
    } else {
      $('#pause').classList.remove('show');
      $('#pause').hidden = true;
      SS.game.pause(false);
    }
  }
  function quitGame() {
    const S = SS.game.peek();
    pause(false);
    const mode = S ? S.mode : 'classic';
    if (mode === 'time') { if (TA) endTime(); return; }
    if (mode === 'classic') { if (S) viewCh = S.lv.ci; show('levels'); return; }
    if (mode === 'perfect' || mode === 'challenge') { setKind = mode; show('set'); return; }
    show('modes');
  }
  function syncToggles() {
    $$('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', SS.sfx.state[b.dataset.toggle] ? 'true' : 'false'));
  }

  /* ---------- testing routes: #unlock  #rich  #dev-<chapter>-<n>[-solve[N]]  #dev-perfect-<n>  #dev-challenge-<n> ---------- */
  function route() {
    const h = (location.hash || '').slice(1);
    if (h === 'unlock' || h.startsWith('dev-')) unlockAll = true;
    if (h === 'rich') { P.data.coins += 5000; P.save(); }
    const dev = /^dev-([a-z]+)-(\d+)(-solve(\d*))?$/.exec(h);
    if (dev) {
      const lv = levelById(dev[1] + '-' + dev[2]);
      if (lv) {
        startLevel(lv, { mode: lv.mode });
        if (dev[3]) setTimeout(() => SS.game.debugSolve(+dev[4] || 0), 400);
        return;
      }
    }
    const m = /^mode-([a-z]+)$/.exec(h);
    if (m) { startMode(m[1]); return; }
    if (h === 'levels' || h === 'unlock') { show('levels'); return; }
    if (h === 'shop') { show('shop'); return; }
    show('title');
  }

  /* ---------- the room's decorations (one per restaurant look; CSS shows the one in use) ---------- */
  function roomDeco() {
    const branch = '<path d="M300 6 C262 16 228 34 190 56 C160 74 128 90 92 98 C76 101 60 102 44 101" fill="none" stroke="#8a5a3c" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M228 34 C222 52 224 66 232 80 M160 74 C150 86 146 100 150 116 M120 90 C112 82 100 78 88 78" fill="none" stroke="#8a5a3c" stroke-width="4" stroke-linecap="round"/>';
    const flower = (x, y, r) => {
      let p = '';
      for (let i = 0; i < 5; i++) p += `<ellipse cx="${x}" cy="${(y - r * 0.52).toFixed(1)}" rx="${(r * 0.44).toFixed(1)}" ry="${(r * 0.6).toFixed(1)}" transform="rotate(${i * 72 + r * 7} ${x} ${y})"/>`;
      return `<g fill="#ffd6e0" stroke="#f09ab1" stroke-width="1.2">${p}</g><circle cx="${x}" cy="${y}" r="${(r * 0.26).toFixed(1)}" fill="#f6c845"/>`;
    };
    const leafPath = 'M0 -1L.18 -.55L.45 -.72L.38 -.3L.86 -.4L.62 -.05L.92 .12L.4 .2L.46 .46L.08 .3L0 .76L-.08 .3L-.46 .46L-.4 .2L-.92 .12L-.62 -.05L-.86 -.4L-.38 -.3L-.45 -.72L-.18 -.55Z';
    const leaf = (x, y, r, a, c) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${r})"><path d="${leafPath}" fill="${c}" stroke="rgba(120,40,20,.45)" stroke-width="${(1.2 / r).toFixed(3)}" stroke-linejoin="round"/>` +
      `<path d="M0 .3V1.1" stroke="#8a5a3c" stroke-width="${(1.6 / r).toFixed(3)}"/></g>`;
    const sakura = '<svg class="deco d-sakura" viewBox="0 0 300 180">' + branch +
      [[262, 16, 15], [236, 30, 12], [210, 46, 16], [186, 62, 13], [232, 80, 13], [158, 80, 15], [150, 112, 12], [124, 92, 14], [96, 98, 13], [88, 78, 11], [62, 100, 12], [44, 101, 9]].map(f => flower(...f)).join('') + '</svg>';
    const cols = ['#e8703f', '#d9473a', '#f2a93b', '#e98a3a', '#c8452e'];
    const maple = '<svg class="deco d-maple" viewBox="0 0 300 180">' + branch +
      [[262, 20, 17, 20], [232, 40, 14, -30], [208, 52, 18, 10], [232, 84, 15, 40], [182, 70, 14, -15], [154, 86, 17, 25], [150, 118, 13, -40], [118, 96, 15, 5], [90, 80, 12, -25], [80, 104, 14, 30], [50, 104, 11, -10]]
        .map((l, i) => leaf(l[0], l[1], l[2], l[3], cols[i % cols.length])).join('') + '</svg>';
    const sea = '<svg class="deco d-sea" viewBox="0 0 220 220"><defs><clipPath id="seaclip"><circle cx="110" cy="110" r="94"/></clipPath></defs>' +
      '<g clip-path="url(#seaclip)"><rect width="220" height="220" fill="#d3eef8"/><circle cx="150" cy="78" r="22" fill="#ffe9a8"/>' +
      '<path d="M40 70 q10 -8 22 0 q8 -6 16 0 M120 46 q8 -6 18 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
      '<rect y="118" width="220" height="102" fill="#86c4e0"/>' +
      [128, 146, 166, 186].map((y, i) => `<path d="M${-20 + i * 9} ${y} q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#e8f6fc" stroke-width="3.5" stroke-linecap="round" opacity="${(0.95 - i * 0.15).toFixed(2)}"/>`).join('') +
      '<path d="M66 116 h30 l-6 7 h-18z" fill="#c98a5a"/><path d="M80 116 V88 L96 112Z" fill="#fff"/></g>' +
      '<path d="M110 16 V204 M16 110 H204" stroke="#c9a27a" stroke-width="4"/><circle cx="110" cy="110" r="96" fill="none" stroke="#c9a27a" stroke-width="12"/>' +
      '<circle cx="110" cy="110" r="102" fill="none" stroke="#a8784d" stroke-width="3"/></svg>';
    let lan = '';
    const lc = ['#ff9550', '#f47a8f', '#ffc04d', '#ff8a5c'];
    for (let k = 0; k < 8; k++) {
      const x = 125 + k * 250, c = lc[k % lc.length];
      lan += `<path d="M${x} 24 v10" stroke="#5b3f2e" stroke-width="2"/><rect x="${x - 9}" y="33" width="18" height="5" rx="2" fill="#4a3326"/>` +
        `<ellipse cx="${x}" cy="56" rx="17" ry="21" fill="${c}"/><ellipse cx="${x - 4}" cy="50" rx="7" ry="9" fill="#fff" opacity=".35"/>` +
        `<path d="M${x - 15} 50 h30 M${x - 16} 60 h32" stroke="rgba(0,0,0,.1)" stroke-width="1.5"/><rect x="${x - 9}" y="74" width="18" height="5" rx="2" fill="#4a3326"/>` +
        `<circle cx="${x}" cy="56" r="30" fill="${c}" opacity=".18"/>`;
    }
    let rope = 'M0 6';
    for (let k = 0; k < 8; k++) rope += ` Q${125 + k * 250} 42 ${250 + k * 250} 6`;
    const string = `<svg class="deco d-string" viewBox="0 0 2000 110" preserveAspectRatio="xMidYMin slice" height="110"><path d="${rope}" fill="none" stroke="#6b4a32" stroke-width="2.5"/>${lan}</svg>`;
    return sakura + maple + sea + string;
  }

  /* ---------- boot ---------- */
  function boot() {
    SS.prepareLevels();
    SS.kinds.forEach(A.topping);
    $('#ss-defs defs').innerHTML = Object.values(SS.defs).join('');
    $$('[data-ic]').forEach(el => { el.outerHTML = A.icon(el.dataset.ic); });
    $$('[data-coin]').forEach(el => { el.outerHTML = A.coin(+el.dataset.coin || 20); });
    $('#room-deco').innerHTML = roomDeco();
    applyLooks();
    syncToggles();
    const click = (sel, fn) => $(sel).addEventListener('click', fn);
    click('#b-play', () => show('levels'));
    click('#b-continue', () => { const lv = nextClassic(); if (lv) { viewCh = lv.ci; startLevel(lv, { mode: 'classic' }); } });
    click('#b-modes', () => show('modes'));
    click('#b-shop', () => show('shop'));
    click('#b-settings', () => show('settings'));
    click('#b-trophies', () => show('trophies'));
    click('#b-gift', () => showGift(true));
    $$('[data-back]').forEach(b => b.addEventListener('click', () => show(b.dataset.back)));
    click('#chtabs', e => {
      const b = e.target.closest('.chtab');
      if (!b) return;
      viewCh = +b.dataset.ci;
      renderLevels();
    });
    click('#chview', e => {
      const b = e.target.closest('.lvt');
      if (b && !b.disabled) startLevel(levelById(b.dataset.id), { mode: 'classic' });
    });
    click('#setlist', e => {
      const b = e.target.closest('.lvt');
      if (b && !b.disabled) { const lv = levelById(b.dataset.id); startLevel(lv, { mode: lv.mode }); }
    });
    click('#modes', e => { const b = e.target.closest('.mode'); if (b && !b.disabled) startMode(b.dataset.mode); });
    // game
    click('#g-pause', () => pause(true));
    click('#g-undo', () => SS.game.undo());
    click('#g-restart', () => {
      const S = SS.game.peek();
      if (!S || S.done) return;
      if (S.cuts || S.pieces.some(p => p.inBox)) confirmBox('Start this puzzle again from the beginning?', 'Start over', () => SS.game.restart());
      else SS.game.restart();
    });
    click('#g-hint', () => SS.game.hint());
    click('#g-skip', () => UI.skipTime());
    click('#ab-slice', () => SS.game.slice());
    click('#ab-turn', () => SS.game.turnSelected(1));
    click('#ab-cancel', () => { const S = SS.game.peek(); if (S) { S.sel = null; S.aim = null; SS.game.actbar(); SS.game.compose(); } });
    click('#p-resume', () => pause(false));
    click('#p-restart', () => { pause(false); SS.game.restart(); });
    click('#p-quit', quitGame);
    click('#r-menu', () => { hideResult(); UI.rMenu && UI.rMenu(); });
    click('#r-again', () => { hideResult(); UI.rAgain && UI.rAgain(); });
    click('#r-next', () => { hideResult(); UI.rNext && UI.rNext(); });
    // shop
    click('#shop-tabs', e => { const b = e.target.closest('.tab'); if (b) { shopCat = b.dataset.cat; renderShop(); } });
    click('#shop-grid', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.buy) buy(b.dataset.buy);
      else if (b.dataset.equip) equip(b.dataset.equip);
      else if (b.dataset.listen) SS.sfx.preview(b.dataset.listen);
    });
    // settings
    $('#set-music').addEventListener('change', e => { SS.sfx.setMusic(e.target.checked); syncToggles(); });
    $('#set-sound').addEventListener('change', e => { SS.sfx.setSound(e.target.checked); syncToggles(); });
    $('#set-mvol').addEventListener('input', e => { SS.sfx.setVolume('musicVol', e.target.value / 100); e.target.nextElementSibling.textContent = e.target.value; });
    $('#set-svol').addEventListener('input', e => { SS.sfx.setVolume('sfxVol', e.target.value / 100); e.target.nextElementSibling.textContent = e.target.value; });
    $('#set-svol').addEventListener('change', () => SS.sfx.snap(4));
    $('#set-guides').addEventListener('change', e => { settings.guides = e.target.checked; saveSettings(); });
    $('#set-faces').addEventListener('change', e => { settings.faces = e.target.checked; saveSettings(); });
    $('#set-calm').addEventListener('change', e => { settings.calm = e.target.checked; saveSettings(); });
    click('#set-reset', () => confirmBox('Erase all stars, coins, unlocks and shop items? This can’t be undone.', 'Erase everything', () => {
      SS.store.del('progress');
      P.data = fresh();
      P.save();
      applyLooks();
      UI.toast('Progress erased. A fresh start!');
      show('title');
    }));
    // dialogs
    click('#cf-no', closeConfirm);
    click('#cf-yes', () => { const f = UI.onConfirm; closeConfirm(); if (f) f(); });
    click('#gift-claim', claimGift);
    click('#gift-close', closeGift);
    // sound + music toggles anywhere
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-toggle]');
      if (t) {
        SS.sfx.unlock();
        if (t.dataset.toggle === 'sound') SS.sfx.setSound(!SS.sfx.state.sound);
        else SS.sfx.setMusic(!SS.sfx.state.music);
        syncToggles();
        SS.sfx.click();
        return;
      }
      if (e.target.closest('button')) { SS.sfx.unlock(); SS.sfx.click(); }
    });
    document.addEventListener('pointerdown', () => SS.sfx.unlock(), { once: true });
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!$('#confirm').hidden) { closeConfirm(); return; }
      if (!$('#gift').hidden) { closeGift(); return; }
      if (UI.current === 'game') {
        const S = SS.game.peek();
        if (!$('#pause').hidden) pause(false);
        else if (S && !S.sel && !S.done) pause(true);
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && UI.current === 'game') pause(true); });
    window.addEventListener('hashchange', route);
    route();
    if (UI.current === 'title' && P.data.gift.last !== SS.today() && P.data.stats.clears) setTimeout(() => { if (UI.current === 'title') showGift(); }, 900);
    checkAch();
  }
  boot();
})();
