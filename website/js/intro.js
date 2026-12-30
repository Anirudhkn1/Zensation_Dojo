/* ZENSATION DOJO — opening film and living hero (scenery: js/scene.js, path-traced frames in assets/scenes/)
 *
 *  0.0 – 3.1   dusk, under the blossoms: the camera pushes in past the swinging lanterns
 *  2.4 – 3.2   a gust carries petals across the lens and the view opens onto the lake
 *  3.2 – 6.2   the camera draws back while dusk turns to night and the lanterns come up
 *  5.4 – 7.7   the closed fan appears, unfolds like a real fan (pleated slices swing out from the pivot) and settles
 *  7.75 – 10   the wordmark is brushed in, light passes over the gold. The scene then stays, alive, as the hero backdrop.
 *
 *  Without WebGL (or on a very slow line) the still picture in css/style.css stays and only the fan part plays.
 *  Reduced motion: one still frame. */
(function () {
  'use strict';

  const RUNTIME = 10, CUT0 = 2.35, CUT1 = 3.2, FAN = 5.4;
  const FANN = 19, FA = 72, WM = { x: 400, y: 1130, w: 1600, h: 540 };
  const RED = '#c8202c', GOLD = '#c9a24a', CREAM = '#efe3c4', LINE = '#0e0a0a', LACQUER = '#1a100d';

  /* lan = lantern hooks [x, y, height] in image space, exported with the renders */
  const HAZE = [0.42, 0.40, 0.78, 0.10], DUSK = [1.0, 0.62, 0.52, 0.10];
  const SETS = {
    wide: {
      hero: { base: 'assets/scenes/hero-wide', aspect: 16 / 9, vp: [0.49, 0.62], stars: true, haze: HAZE,
        lan: [[0.2895, 0.4175, 0.0802], [0.0642, 0.3639, 0.0768], [0.2174, 0.3947, 0.0723], [0.0320, 0.3969, 0.0704], [0.1253, 0.4646, 0.0647]] },
      near: { base: 'assets/scenes/bough-wide', aspect: 16 / 9, vp: [0.58, 0.66], only: 'd', maps: 'zm', haze: DUSK, flick: 0,
        lan: [[0.4337, -0.1845, 0.2496], [0.0760, -0.2182, 0.2190]] }
    },
    tall: {
      hero: { base: 'assets/scenes/hero-tall', aspect: 9 / 16, vp: [0.5, 0.611], stars: true, haze: HAZE,
        lan: [[0.2934, 0.5353, 0.0316], [0.0, 0.5115, 0.0310], [0.1834, 0.5223, 0.0295], [0.0354, 0.5471, 0.0275]] },
      near: { base: 'assets/scenes/bough-tall', aspect: 9 / 16, vp: [0.58, 0.64], only: 'd', maps: 'zm', haze: DUSK, flick: 0, lan: [] }
    }
  };

  const rad = (d) => d * Math.PI / 180;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const prog = (t, a, b) => cl((t - a) / (b - a));
  const smooth = (p) => p * p * (3 - 2 * p);
  const eOut3 = (p) => 1 - Math.pow(1 - p, 3);
  const eIO3 = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const bell = (t, a, m, b) => (t < m ? smooth(prog(t, a, m)) : 1 - smooth(prog(t, m, b)));
  const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(i); i.src = src; });
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  function poly(g, pts, fill, stroke, lw) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.lineJoin = 'miter'; g.stroke(); }
  }

  async function createIntro(opts) {
    const root = opts.root, full = opts.mode !== 'final', Z = window.ZDScene, still = !Z || Z.reduced;
    const [fanImg, wmImg] = await Promise.all([loadImg(opts.fanSrc), loadImg(opts.wordmarkSrc)]);
    root.querySelectorAll('.zi').forEach((e) => e.remove());
    const add = (tag, cls) => { const e = document.createElement(tag); e.className = 'zi ' + cls; root.appendChild(e); return e; };

    /* ───────── scenery ───────── */
    let V = null, hero = null, near = null, shapeNow = null, token = 0, rw = 1, rh = 1;
    const glc = still ? null : add('canvas', 'zi-gl');
    if (glc) { V = Z.view(glc); if (!V) glc.remove(); }
    const shade = add('div', 'zi-shade');
    const fanc = add('canvas', 'zi-fan'), fg = fanc.getContext('2d');
    const petc = still ? null : add('canvas', 'zi-petals'), petals = petc && Z.Drift(petc, { density: 1.35 });
    const gov = still ? null : Z.governor(() => sizeGL());
    function sizeGL() { if (V) { const p = Z.pixels(rw, rh, gov.q); V.resize(p[0], p[1]); } }
    function loadHero(shape, dusk) {
      const my = ++token; shapeNow = shape;
      return V.load({ ...SETS[shape].hero, maps: dusk ? 'gzmd' : 'gzm' }).then((h) => {
        if (my !== token) { V.free(h); return; }
        if (hero) V.free(hero); hero = h; draw(); glc.classList.add('is-on');
      });
    }
    if (V) {
      V.onlost = () => glc.classList.remove('is-on');
      V.onrestored = () => { hero = near = null; loadHero(shapeNow || 'wide', !done).catch(() => {}); };
    }

    /* ───────── fan + wordmark, in a 1080-based design space scaled to the hero ───────── */
    let W, H, sL, k, piv, Lr, LX, LY, wm, wmPad, tmp;
    const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return { c, g: c.getContext('2d') }; };
    function layout() {
      rw = Math.max(1, root.clientWidth || window.innerWidth); rh = Math.max(1, root.clientHeight || window.innerHeight);
      const portrait = rw < rh, u = Math.min(rw, rh) / 1080, sc = Math.min(u * Math.min(window.devicePixelRatio || 1, 2), 1.7);
      W = rw / u; H = rh / u;
      sL = Math.min((W / 2 - 30) / 1020, 0.66 * H / 1625); k = 1900 * sL / 2760; Lr = 1555 * k;
      const fanL = W / 2 - 950 * sL, top = portrait ? (H - 1625 * sL) / 2 - 0.04 * H : 0.045 * H;
      LX = (x) => fanL + (x - 250) * sL; LY = (y) => top + (y - 90) * sL; piv = { x: fanL + 1380 * k, y: top + 1600 * k };
      fanc.width = Math.round(W * sc); fanc.height = Math.round(H * sc); fg.setTransform(sc, 0, 0, sc, 0, 0);
      wmPad = 24 * sL; const w = (WM.w * sL + wmPad * 2), h = (WM.h * sL + wmPad * 2);      // the soft shadow is baked once
      wm = off(w * sc, h * sc); wm.g.scale(sc, sc); wm.g.shadowColor = 'rgba(4,4,18,.75)'; wm.g.shadowBlur = 16 * sL * sc; wm.g.shadowOffsetY = 6 * sL * sc;
      if (wmImg.naturalWidth) wm.g.drawImage(wmImg, wmPad, wmPad, WM.w * sL, WM.h * sL);
      tmp = off(w * sc, h * sc);
      if (petals) petals.size(rw, rh);
      sizeGL(); fanAt = -1;
    }

    function drawFan(g, s, tilt, sc, dy, alpha) {
      if (!fanImg.naturalWidth) return;
      const ax = -1536 * k, ay = -1880 * k, aw = 3072 * k, ah = 2048 * k;
      g.save(); g.globalAlpha = alpha; g.translate(piv.x, piv.y + dy); g.rotate(rad(tilt)); g.scale(sc, sc);
      const tas = 1 - prog(s, 0.5, 0.9);
      if (tas > 0.01) {                                                    // tassel
        g.globalAlpha = alpha * tas; g.strokeStyle = RED; g.lineWidth = Math.max(3, 9 * k); g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo((6 - tilt) * k, 60 * k, (-4 - tilt * 1.6) * k, 110 * k); g.stroke();
        g.save(); g.translate(-tilt * 1.6 * k, 0); poly(g, [[-14 * k, 118 * k], [14 * k, 118 * k], [22 * k, 200 * k], [-22 * k, 200 * k]], RED, LINE, 2);
        poly(g, [[0, 100 * k], [9 * k, 112 * k], [0, 124 * k], [-9 * k, 112 * k]], GOLD); g.restore(); g.globalAlpha = alpha;
      }
      g.save(); g.beginPath(); g.rect(-aw, 0, aw * 2, ah); g.clip(); g.drawImage(fanImg, ax, ay, aw, ah); g.restore();   // heel + diamond stay in place
      if (s >= 0.999) g.drawImage(fanImg, ax, ay, aw, ah);
      else {
        const span = 2 * FA / FANN, idx = Array.from({ length: FANN }, (_, i) => i).sort((a, b) => Math.abs(b + 0.5 - FANN / 2) - Math.abs(a + 0.5 - FANN / 2));
        const pl = (1 - s) * 0.5 + 0.05, R = 2100 * k, at = (a, r) => [Math.sin(rad(a)) * r, -Math.cos(rad(a)) * r];
        for (const i of idx) {
          const a0 = -FA + i * span, a1 = a0 + span, rot = (s - 1) * (a0 + a1) / 2, even = i % 2 === 0, p0 = at(a0 - 0.12, R), p1 = at(a1 + 0.12, R), q0 = at(a0, Lr), q1 = at(a1, Lr);
          g.save(); g.rotate(rad(rot)); g.beginPath(); g.moveTo(0, 0); g.lineTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.closePath(); g.clip();
          g.drawImage(fanImg, ax, ay, aw, ah);
          const gr = g.createLinearGradient(q0[0], q0[1], q1[0], q1[1]);
          gr.addColorStop(0, 'rgba(0,0,0,' + (even ? pl : 0) + ')'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + (even ? 0 : pl) + ')');
          g.fillStyle = gr; g.globalCompositeOperation = 'source-atop'; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
          g.save(); g.rotate(rad(rot + a0)); g.strokeStyle = GOLD; g.globalAlpha = alpha * 0.6 * (1 - s * s); g.lineWidth = Math.max(1, 2 * k);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -Lr * 0.99); g.stroke(); g.restore();
        }
        const ga = alpha * (1 - prog(s, 0.88, 0.99));                      // the two guard sticks fold away as the paper flattens
        if (ga > 0.01) for (const sd of [-1, 1]) {
          const wb = 38 * k, wt = 66 * k;
          g.save(); g.globalAlpha = ga; g.rotate(rad(sd * (FA - 4.5) + (s - 1) * (sd * (FA - span / 2)))); g.translate(sd * 18 * k, 0);
          poly(g, [[-wb / 2, 0], [-wt / 2, -Lr], [0, -Lr - wt * 0.5], [wt / 2, -Lr], [wb / 2, 0]], LACQUER, GOLD, Math.max(1.5, 4 * k));
          g.fillStyle = CREAM; g.fillRect(-wt / 2, -Lr * 0.8, wt, 14 * k); g.restore();
        }
      }
      g.restore();
    }

    let fanAt = -1;
    function drawLogo(t) {
      const key = t < FAN ? 0 : t >= 9.7 ? RUNTIME : t; if (key === fanAt) return; fanAt = key;
      fg.clearRect(0, 0, W, H); shade.style.opacity = smooth(prog(t, 5.6, 7.4)).toFixed(3); if (!key) return;
      const OPEN0 = 6.5, OPEN1 = 7.5, rise = eOut3(prog(t, FAN, FAN + 0.7)), wind = smooth(prog(t, 6.2, OPEN0));
      let s = 0.01, tilt = lerp(-12 + 2.2 * Math.sin((t - FAN) * 3.2), -17, wind), sc = lerp(1, 0.955, wind), dy = lerp(70, 0, rise) + 6 * wind;
      if (t >= OPEN0) {
        const p = prog(t, OPEN0, OPEN1), d = Math.max(0, t - OPEN1 + 0.25), ring = Math.exp(-d * 5) * Math.sin(d * 9);     // swings out, runs a touch past, settles
        s = lerp(0.01, 1, eIO3(Math.pow(p, 0.86))); tilt = -17 * (1 - eIO3(p)) + 2.6 * ring; sc = lerp(0.955, 1, eOut3(p)) + 0.018 * ring; dy = 6 * (1 - p);
      }
      if (t >= 9.7) { s = 1; tilt = dy = 0; sc = 1; }
      drawFan(fg, s, tilt, sc, dy, smooth(prog(t, FAN, FAN + 0.4)));
      const sh = prog(t, 8.55, 9.65);
      if (sh > 0 && sh < 1) {                                              // light passes over the paper and the gold
        const x = lerp(-0.35, 1.2, smooth(sh)) * 1900 * sL + LX(250), b = 260 * sL, g = fg.createLinearGradient(x - b, 0, x + b, b * 0.9), a = Math.sin(Math.PI * sh) * 0.42;
        g.addColorStop(0, 'rgba(255,238,200,0)'); g.addColorStop(0.5, 'rgba(255,240,206,' + a + ')'); g.addColorStop(1, 'rgba(255,238,200,0)');
        fg.save(); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = g; fg.fillRect(0, 0, W, H); fg.restore();
      }
      const wp = prog(t, 7.7, 8.65);
      if (wp > 0) {                                                        // the wordmark is brushed in behind a soft edge
        const x0 = LX(WM.x) - wmPad, y0 = LY(WM.y) - wmPad + 18 * (1 - eOut3(wp)), w0 = WM.w * sL + wmPad * 2, h0 = WM.h * sL + wmPad * 2; let img = wm.c;
        if (wp < 1) {
          const c = tmp.c, g = tmp.g, e = lerp(-0.25, 1, smooth(wp)) * c.width; g.globalCompositeOperation = 'copy'; g.drawImage(wm.c, 0, 0);
          const m = g.createLinearGradient(e, 0, e + 0.25 * c.width, 0.05 * c.width); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, c.width, c.height); img = c;
        }
        fg.drawImage(img, x0, y0, w0, h0);
      }
    }

    /* ───────── one frame ───────── */
    let ft = full ? 0 : RUNTIME, clock = 0, px = 0, py = 0, scroll = 0, done = false;
    const windAt = (t) => Math.max(1.5 * bell(t, 1.9, 2.85, 4.2), 0.7 * bell(t, 6.3, 6.9, 8.2), t >= 8 ? Z.gust(clock) * smooth(prog(t, 8, 10)) : 0);
    function draw() {
      drawLogo(ft);
      if (V && hero) {
        const t = ft, asp = hero.S.aspect, pan = 0.015 / Math.max(1, asp * 0.75), wind = windAt(t);
        const sx = px * pan + Math.sin(clock * 0.21) * 0.003, sy = py * 0.007 + Math.sin(clock * 0.29) * 0.0016;
        if (t >= CUT0 || !near) V.draw(hero, { t: clock, wind, px: sx, py: sy, mix: smooth(prog(t, 3.3, 5.9)), exp: near ? 1 : prog(t, 0, 0.8),
          dolly: 0.02 + 0.42 * Math.pow(1 - prog(t, CUT0, 6.6), 2.6) + scroll * 0.34 });
        if (near && t < CUT1) V.draw(near, { t: clock, wind, px: sx + lerp(-0.012, 0.016, prog(t, 0, CUT1)), py: sy, exp: smooth(prog(t, 0, 0.9)),
          dolly: 0.01 + 0.24 * Math.pow(prog(t, 0, CUT1), 1.5), alpha: t < CUT0 ? 1 : 1 - prog(t, CUT0, CUT1) });
      }
      const f = cl(1 - scroll * 1.5);
      fanc.style.opacity = f.toFixed(3); fanc.style.transform = 'translate3d(' + (-px * 7).toFixed(2) + 'px,' + (-py * 4 - scroll * rh * 0.16).toFixed(2) + 'px,0) scale(' + (1 + scroll * 0.1).toFixed(4) + ')';
    }

    /* ───────── playback ───────── */
    let raf = 0, last = 0, playing = false, alive = false;
    function frame(now) {
      raf = 0; if (!playing && !alive) return;
      const raw = (now - last) / 1000, dt = Math.min(0.05, raw > 0 ? raw : 0.016), e = 1 - Math.exp(-dt * 3); last = now; clock += dt;
      if (playing) { if (ft < 1.95 && ft + dt >= 1.95) petals.flock(Math.round(70 + rw / 14)); ft = Math.min(RUNTIME, ft + dt); if (ft >= RUNTIME) { playing = false; finish(); } }
      px += (Z.mouse.x - px) * e; py += (Z.mouse.y - py) * e;
      const target = done ? cl(window.scrollY / rh) : 0; scroll += (target - scroll) * (1 - Math.exp(-dt * 9)); if (Math.abs(target - scroll) < 0.0004) scroll = target;
      draw(); petals.step(dt, windAt(ft)); if (hero && document.visibilityState === 'visible') gov.tick(raw);
      wake();
    }
    function wake() { if (!raf && !still && (playing || alive)) raf = requestAnimationFrame(frame); }
    function start() { last = performance.now(); if (gov) gov.reset(); wake(); }
    function finish() {
      if (done) return; done = true; if (near) { V.free(near); near = null; }
      if (opts.onDone) opts.onDone(); ambient(true);
    }
    function ambient(on) { if (still || on === alive) return; alive = on; if (on) start(); }
    function render(t) { ft = cl(t, 0, RUNTIME); clock = ft; draw(); if (petals) petals.step(0, 0); }

    let rz = 0;
    function fit() {
      clearTimeout(rz); rz = setTimeout(() => {
        const w = root.clientWidth, h = root.clientHeight; if (w === rw && h === rh) return;
        layout(); if (V && hero && Z.shape(rw, rh) !== shapeNow) loadHero(Z.shape(rw, rh), !done).catch(() => {}); draw();
      }, 100);
    }

    layout();
    if (V && full) {                                                       // the film waits for its pictures, but never long
      const shape = Z.shape(rw, rh);
      try { await within(Promise.all([loadHero(shape, true), V.load(SETS[shape].near).then((h) => { near = h; })]), 7000); }
      catch (e) { if (!hero) ft = FAN - 0.2; }
      if (hero) { clock = 0; if (near) { ft = CUT0; draw(); } ft = 0; draw(); }                                 // warm the GPU behind the loading veil
    } else if (V) loadHero(Z.shape(rw, rh), false).catch(() => {});        // returning visitor: the still picture is already there, life fades in over it
    else if (full) ft = FAN - 0.2;
    draw();

    return {
      play() { if (still) { this.showFinal(); if (opts.onDone) opts.onDone(); return; } playing = true; start(); },
      pause() { playing = false; },
      seek(t) { playing = false; ambient(false); render(t); },
      skip() {
        if (done) return; playing = false;
        const v = add('div', 'zi-veil'); requestAnimationFrame(() => requestAnimationFrame(() => { v.style.opacity = 0; })); setTimeout(() => v.remove(), 900);
        ft = RUNTIME; finish(); draw();
      },
      showFinal() { done = true; playing = false; ft = RUNTIME; draw(); ambient(true); },
      ambient, fit, render, RUNTIME, dims: { W, H }, isDone: () => done
    };
  }

  window.ZensationIntro = { create: createIntro };
})();
