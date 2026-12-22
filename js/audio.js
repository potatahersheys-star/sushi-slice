/* Sushi Slice — sound. Everything is made with the Web Audio API (no audio files): soft wooden clicks, a
   gentle knife "shff", a snap that climbs a pentatonic scale as you pack, and five generated music themes.
   Music and sound effects have their own volume. Audio only starts after the player's first tap (a browser rule). */
(function () {
  'use strict';
  const SS = window.SS;
  let ctx = null, master = null, sfxBus = null, musicBus = null, musicOut = null, noiseBuf = null;
  const st = Object.assign({ sound: true, music: true, sfxVol: 0.8, musicVol: 0.6, theme: 'teahouse' }, SS.store.get('audio', {}));
  const save = () => SS.store.set('audio', st);
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = st.sfxVol * 0.9; sfxBus.connect(master);
        // music: through a warm low-pass and a soft echo
        musicOut = ctx.createGain(); musicOut.gain.value = 0; musicOut.connect(master);
        musicBus = ctx.createGain(); musicBus.gain.value = 1;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
        const delay = ctx.createDelay(1); delay.delayTime.value = 0.34;
        const fb = ctx.createGain(); fb.gain.value = 0.28;
        musicBus.connect(lp); lp.connect(musicOut);
        lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(musicOut);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(o) {
    const music = o.bus === 'music';
    if (!music && !st.sound) return;
    const c = ensure(); if (!c) return;
    const t = (o.when != null ? o.when : c.currentTime) + (o.at || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.bend || o.d || 0.15));
    if (o.vib) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = o.vib; lg.gain.value = o.f * 0.012;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + (o.d || 0.15) + 0.1);
    }
    const d = o.d || 0.15, peak = o.g || 0.15, a = o.a || 0.006;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (o.hold) g.gain.setValueAtTime(peak, t + a + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(music ? musicBus : sfxBus);
    osc.start(t); osc.stop(t + d + 0.05);
  }
  function noise(o) {
    const music = o.bus === 'music';
    if (!music && !st.sound) return;
    const c = ensure(); if (!c) return;
    const t = (o.when != null ? o.when : c.currentTime) + (o.at || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.value = o.f || 2000; f.Q.value = o.q || 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.d || 0.05));
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g || 0.1, t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.d || 0.05));
    src.connect(f); f.connect(g); g.connect(music ? musicBus : sfxBus);
    src.start(t, Math.random() * 0.4); src.stop(t + (o.d || 0.05) + 0.05);
  }

  /* ---------- music themes ---------- */
  // Each theme schedules a little ahead of time: step(t, n) plays the n-th beat at time t.
  const M = 'music';
  const pluck = (m, t, g, d) => {          // koto-like: bright attack, quick fall, a breath of bend
    tone({ f: mtof(m) * 1.006, f2: mtof(m), bend: 0.05, d: d || 1.4, g, a: 0.004, type: 'triangle', when: t, bus: M });
    tone({ f: mtof(m) * 2, d: 0.35, g: g * 0.25, a: 0.003, when: t, bus: M });
  };
  const bell = (m, t, g) => {
    tone({ f: mtof(m), d: 1.6, g, a: 0.008, when: t, bus: M });
    tone({ f: mtof(m) * 2.01, d: 0.5, g: g * 0.18, a: 0.004, when: t, bus: M });
  };
  const pad = (ms, t, g, d) => ms.forEach(m => tone({ f: mtof(m), d, g, a: d * 0.35, hold: d * 0.2, when: t, bus: M, type: 'sine' }));
  const yo = [62, 64, 67, 69, 71, 74, 76, 79, 81];            // D E G A B: the bright "yo" pentatonic
  let walk = 4;
  const THEMES = {
    teahouse: {
      beat: 60 / 66 / 2,
      step(t, n) {
        const bar = Math.floor(n / 8), i = n % 8;
        if (i === 0) {
          const root = [50, 55, 52, 57][bar % 4];
          tone({ f: mtof(root), d: 3.4, g: 0.05, a: 0.5, when: t, bus: M, type: 'sine' });
          tone({ f: mtof(root + 7), d: 3.4, g: 0.025, a: 0.7, when: t, bus: M, type: 'sine' });
        }
        if (i === 0 || Math.random() < 0.5) {
          walk = SS.clamp(walk + Math.floor(Math.random() * 5) - 2, 0, yo.length - 1);
          pluck(yo[walk], t, i === 0 ? 0.11 : 0.075);
          if (Math.random() < 0.15) pluck(yo[Math.max(0, walk - 2)], t + 0.07, 0.05, 0.9);   // a little grace note
        }
      }
    },
    musicbox: {
      beat: 60 / 72 / 2,
      prog: [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 53, 55, 60]],
      pats: [[0, 2, 1, 3, 2, 1, 3, 2], [0, 1, 2, 3, 2, 3, 1, 2], [0, 2, 3, 2, 1, 2, 3, 1]],
      step(t, n) {
        const bar = Math.floor(n / 8), i = n % 8, ch = this.prog[bar % 4];
        if (i === 0) {
          if (bar % 4 === 0) this.pat = SS.pick(this.pats);
          tone({ f: mtof(ch[0] - 12), d: this.beat * 7.5, g: 0.06, a: 0.03, when: t, type: 'triangle', bus: M });
        }
        const pat = this.pat || this.pats[0];
        if (i === 0 || Math.random() > 0.22) bell(ch[pat[i]] + 12, t, i === 0 ? 0.075 : 0.05);
      }
    },
    rain: {
      beat: 60 / 58 / 2,
      prog: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]],
      step(t, n) {
        const bar = Math.floor(n / 8), i = n % 8, ch = this.prog[bar % 4];
        if (i === 0) { pad(ch, t, 0.022, this.beat * 8.5); tone({ f: mtof(ch[0] - 12), d: this.beat * 8, g: 0.05, a: 0.6, when: t, bus: M }); }
        if (i % 2 === 0 && Math.random() < 0.55) pluck(SS.pick(ch) + 12, t, 0.05, 1.6);
        // rain on the window
        noise({ when: t, d: this.beat * 1.2, f: 1500, q: 0.4, g: 0.018, a: 0.2, bus: M, type: 'bandpass' });
        for (let k = 0; k < 3; k++) if (Math.random() < 0.6) noise({ when: t + Math.random() * this.beat, d: 0.02, f: 3000 + Math.random() * 3000, q: 6, g: 0.025, bus: M });
      }
    },
    festival: {
      beat: 60 / 92 / 2,
      scale: [60, 62, 64, 67, 69, 72, 74, 76],
      step(t, n) {
        const i = n % 8;
        if (i === 0 || i === 4) tone({ f: 110, f2: 55, bend: 0.25, d: 0.45, g: 0.13, a: 0.004, when: t, bus: M });       // taiko
        if (i === 2 || i === 6) tone({ f: 165, f2: 90, bend: 0.12, d: 0.2, g: 0.05, a: 0.003, when: t, bus: M });
        if (i % 2 === 1) tone({ f: 1250, d: 0.05, g: 0.035, a: 0.002, type: 'triangle', when: t, bus: M });             // wood block
        if (i % 2 === 0 && Math.random() < 0.8) {                                                                      // breathy flute
          walk = SS.clamp(walk + Math.floor(Math.random() * 3) - 1, 0, this.scale.length - 1);
          const m = this.scale[walk] + 12;
          tone({ f: mtof(m), d: this.beat * 1.9, g: 0.045, a: 0.05, hold: this.beat * 0.6, vib: 5.5, when: t, bus: M });
          noise({ when: t, d: 0.12, f: mtof(m) * 2, q: 3, g: 0.012, bus: M });
        }
      }
    },
    lofi: {
      beat: 60 / 74 / 2,
      prog: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]],
      step(t, n) {
        const bar = Math.floor(n / 8), i = n % 8, ch = this.prog[bar % 4];
        const sw = i % 2 ? this.beat * 0.16 : 0;                                   // a lazy swing
        if (i === 0 || i === 3) ch.forEach((m, k) => tone({ f: mtof(m), d: this.beat * 3.4, g: 0.028, a: 0.012, when: t + k * 0.012, bus: M, vib: 4 }));
        if (i === 0) tone({ f: mtof(ch[0] - 24), d: this.beat * 3, g: 0.07, a: 0.02, when: t, bus: M });
        if (i === 0 || i === 4) tone({ f: 95, f2: 45, bend: 0.14, d: 0.22, g: 0.1, a: 0.003, when: t, bus: M });       // soft kick
        if (i === 4) noise({ when: t, d: 0.12, f: 1800, q: 0.8, g: 0.03, bus: M });                                   // brushed snare
        noise({ when: t + sw, d: 0.03, f: 7000, q: 1.2, g: 0.012, type: 'highpass', bus: M });                          // hat
        if (Math.random() < 0.25) bell(SS.pick(ch) + 12, t + sw, 0.03);
        if (Math.random() < 0.3) noise({ when: t + Math.random() * this.beat, d: 0.01, f: 5000, q: 2, g: 0.008, bus: M }); // crackle
      }
    }
  };
  let timer = null, step = 0, nextT = 0, cur = null;
  function schedule() {
    if (!ctx || !cur) return;
    while (nextT < ctx.currentTime + 0.3) {
      cur.step(nextT, step);
      nextT += cur.beat;
      step++;
    }
  }
  function musicOn() {
    const c = ensure(); if (!c) return;
    cur = THEMES[st.theme] || THEMES.teahouse;
    musicOut.gain.cancelScheduledValues(c.currentTime);
    musicOut.gain.setTargetAtTime(st.musicVol * 0.9, c.currentTime, 0.8);
    if (timer) return;
    nextT = c.currentTime + 0.12;
    step = 0;
    timer = setInterval(schedule, 110);
  }
  function musicOff() {
    if (!ctx) return;
    clearInterval(timer); timer = null;
    musicOut.gain.cancelScheduledValues(ctx.currentTime);
    musicOut.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  }

  const penta = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  SS.sfx = {
    state: st,
    unlock() { ensure(); if (st.music && !timer) musicOn(); },
    setSound(v) { st.sound = v; save(); },
    setMusic(v) { st.music = v; save(); if (v) musicOn(); else musicOff(); },
    setVolume(which, v) {
      st[which] = v; save();
      if (!ctx) return;
      if (which === 'sfxVol') sfxBus.gain.setTargetAtTime(v * 0.9, ctx.currentTime, 0.05);
      if (which === 'musicVol' && st.music) musicOut.gain.setTargetAtTime(v * 0.9, ctx.currentTime, 0.1);
    },
    setTheme(id) {
      st.theme = id; save();
      if (!ctx || !st.music) return;
      musicOff();
      setTimeout(() => { if (st.music) musicOn(); }, 400);
    },
    preview(id) {                         // a short taste of a theme in the shop
      const c = ensure(); if (!c) return;
      const th = THEMES[id]; if (!th) return;
      const was = st.music;
      if (was) musicOff();
      musicOut.gain.cancelScheduledValues(c.currentTime);
      musicOut.gain.setTargetAtTime(Math.max(0.3, st.musicVol) * 0.9, c.currentTime, 0.05);
      const t0 = c.currentTime + 0.05;
      for (let n = 0; n < 16; n++) th.step(t0 + n * th.beat, n);
      setTimeout(() => { musicOut.gain.setTargetAtTime(0, ctx.currentTime, 0.3); if (was && st.music) setTimeout(musicOn, 500); }, 16 * th.beat * 1000 + 300);
    },
    click() { tone({ f: 880, f2: 990, d: 0.05, g: 0.045 }); tone({ f: 420, d: 0.04, g: 0.03, type: 'triangle' }); },
    pick() { tone({ f: 520, f2: 760, d: 0.08, g: 0.06 }); },
    drop() { tone({ f: 200, f2: 120, d: 0.12, type: 'triangle', g: 0.09 }); noise({ d: 0.04, f: 900, g: 0.035 }); },
    turn() { tone({ f: 640, f2: 860, d: 0.06, type: 'triangle', g: 0.045 }); noise({ d: 0.03, f: 4200, g: 0.02 }); },
    aim() { tone({ f: 2100, f2: 2600, d: 0.09, g: 0.025 }); tone({ f: 3150, d: 0.12, g: 0.012, at: 0.02 }); },
    slice() {
      noise({ d: 0.17, f: 2400, f2: 6500, q: 1.4, g: 0.12, a: 0.03, type: 'bandpass' });   // shhff
      noise({ d: 0.06, f: 400, q: 0.8, g: 0.09, at: 0.15, type: 'lowpass' });               // soft tok on the board
      tone({ f: 180, f2: 110, d: 0.1, g: 0.07, at: 0.15, type: 'triangle' });
    },
    stack() { noise({ d: 0.03, f: 1700, q: 2, g: 0.08 }); tone({ f: 330, f2: 300, d: 0.08, type: 'triangle', g: 0.07 }); tone({ f: 495, d: 0.12, g: 0.035, at: 0.06 }); },
    combo(n) {                            // one slice through several pieces: a little rising chime, more notes for more
      [0, 4, 7, 12, 16].slice(0, Math.min(n + 1, 5)).forEach((s, i) => tone({ f: mtof(81 + s), d: 0.3, g: 0.06, at: 0.16 + i * 0.065 }));
    },
    snap(n) {
      const m = 72 + penta[Math.min(n, penta.length - 1)];
      noise({ d: 0.03, f: 2400, q: 2.5, g: 0.13 });
      tone({ f: mtof(m), d: 0.4, g: 0.13, at: 0.012 });
      tone({ f: mtof(m + 12), d: 0.22, g: 0.035, at: 0.012 });
    },
    wrong() { tone({ f: 250, f2: 170, d: 0.22, g: 0.09 }); tone({ f: 252, f2: 172, d: 0.22, type: 'triangle', g: 0.035 }); },
    undo() { tone({ f: 760, f2: 420, d: 0.16, g: 0.06, type: 'triangle' }); noise({ d: 0.1, f: 3000, f2: 900, q: 1, g: 0.04 }); },
    hint() { [0, 7, 12].forEach((s, i) => tone({ f: mtof(84 + s), d: 0.35, g: 0.045, at: i * 0.07 })); },
    win() {
      [0, 4, 7, 12, 16].forEach((s, i) => tone({ f: mtof(72 + s), d: 0.6, g: 0.1, at: i * 0.085 }));
      [0, 4, 7].forEach(s => tone({ f: mtof(60 + s), d: 1.4, g: 0.045, at: 0.45, type: 'triangle' }));
    },
    lid() { noise({ d: 0.12, f: 320, q: 0.7, g: 0.15, type: 'lowpass' }); tone({ f: 150, f2: 95, d: 0.18, type: 'triangle', g: 0.1 }); },
    star(i) { tone({ f: mtof(79 + i * 5), d: 0.35, g: 0.08 }); tone({ f: mtof(91 + i * 5), d: 0.2, g: 0.025 }); },
    coin() { tone({ f: mtof(88), d: 0.08, g: 0.05 }); tone({ f: mtof(93), d: 0.2, g: 0.05, at: 0.06 }); },
    buy() { [0, 4, 7, 11].forEach((s, i) => tone({ f: mtof(76 + s), d: 0.3, g: 0.06, at: i * 0.06 })); },
    gift() { [0, 5, 9, 12, 17].forEach((s, i) => { tone({ f: mtof(72 + s), d: 1, g: 0.07, at: i * 0.09 }); tone({ f: mtof(84 + s), d: 0.4, g: 0.015, at: i * 0.09 }); }); },
    tick() { tone({ f: 1500, d: 0.04, g: 0.03, type: 'triangle' }); }
  };
})();
