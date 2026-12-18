/* Sushi Slice — core helpers: namespace, ingredients, colour maths, saving, random numbers.
   Every other script hangs off window.SS. Nothing here touches the page, so tools/ can load it in Node. */
(function () {
  'use strict';
  const SS = (window.SS = window.SS || {});

  /* ---------- ingredients (the order is fixed: the solver stores them as bit numbers) ---------- */
  SS.kinds = ['salmon', 'tuna', 'cucumber', 'avocado', 'egg', 'crab', 'shrimp'];
  SS.kindInfo = {
    salmon: { name: 'Salmon', jp: 'サーモン', color: '#f48a5f', light: '#ffd9c4' },
    tuna: { name: 'Tuna', jp: 'まぐろ', color: '#d9475a', light: '#f7c3c9' },
    cucumber: { name: 'Cucumber', jp: 'きゅうり', color: '#7cbf5f', light: '#d6edc6' },
    avocado: { name: 'Avocado', jp: 'アボカド', color: '#b5cf5e', light: '#e6f0bf' },
    egg: { name: 'Egg', jp: 'たまご', color: '#f6c845', light: '#fbecb4' },
    crab: { name: 'Crab', jp: 'かに', color: '#ec6a50', light: '#fbd0c4' },
    shrimp: { name: 'Shrimp', jp: 'えび', color: '#ffa477', light: '#ffe0cc' }
  };
  SS.kindIndex = name => SS.kinds.indexOf(name);

  /* ---------- colour ---------- */
  function rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hex(r, g, b) {
    return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  }
  /** amt > 0 mixes toward white, amt < 0 toward black */
  SS.shade = function (c, amt) {
    const [r, g, b] = rgb(c), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    return hex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
  };

  /* ---------- saving (localStorage may be missing in sandboxed frames) ---------- */
  SS.store = {
    get(key, d) {
      try { const v = localStorage.getItem('sushislice.' + key); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(key, v) {
      try { localStorage.setItem('sushislice.' + key, JSON.stringify(v)); } catch (e) { /* ignore */ }
    },
    del(key) {
      try { localStorage.removeItem('sushislice.' + key); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- randomness ---------- */
  SS.rng = function (seed) {             // mulberry32
    let s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  SS.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  SS.shuffle = function (a, rnd) {
    rnd = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  SS.pick = (a, rnd) => a[Math.floor((rnd || Math.random)() * a.length)];
  SS.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SS.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Today's date on the player's own clock, as YYYY-MM-DD (daily rewards and the daily puzzle). */
  SS.today = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  /** Whole days between two YYYY-MM-DD dates (b - a). */
  SS.dayDiff = function (a, b) {
    const t = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((t(b) - t(a)) / 86400000);
  };
})();
