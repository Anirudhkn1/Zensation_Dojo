/* ZENSATION DOJO — opening film and living hero (scenery: js/scene.js, path-traced frames in assets/scenes/)
 *
 *  0.0 – 3.2   dusk, under the blossoms: the camera pushes in toward the torii; a gust of petals carries it into the night
 *  2.4 – 6.4   night, at the foot of the great sakura: close on the roots, then up the trunk into the blossom-laden boughs
 *  6.1 – 7.7   a huge gust tears the petals off and drives them to the right
 *  7.1 – 8.8   there the closed fan appears and unfolds like a real fan (pleated slices swing out from the pivot)
 *  8.6 – 10.8  the camera draws back and shows the rest: lake, torii, Fuji, moon; the fan settles in the middle
 *  10 – 12     the wordmark is brushed in, light passes over the gold. The scene then stays, alive, as the hero backdrop.
 *
 *  Without WebGL (or on a very slow line) the still picture in css/style.css stays and only the fan part plays.
 *  Reduced motion: one still frame. */
(function () {
  'use strict';

  const RUNTIME = 12, CUT0 = 2.35, CUT1 = 3.2, GUST = 6.1, CUT2 = 6.85, CUT3 = 7.7, FAN = 7.15, OPEN0 = 7.75, OPEN1 = 8.75, OUT0 = 8.55, OUT1 = 10.8;
  const FANN = 19, FA = 72, WM = { x: 400, y: 1130, w: 1600, h: 540 };
  const RED = '#c8202c', GOLD = '#c9a24a', CREAM = '#efe3c4', LINE = '#0e0a0a', LACQUER = '#1a100d';

  /* lan = lanterns [x, y of the hook, distance from hook to lantern foot] in image space */
  const HAZE = [0.42, 0.40, 0.78, 0.10], DUSK = [1.0, 0.62, 0.52, 0.10];
  const TREE = { base: 'assets/scenes/tree', maps: 'gzm', aspect: 3 / 4, vp: [0.5, 0.71], stars: true, haze: HAZE,
    lan: [[0.3298, 0.1510, 0.206], [0.7749, 0.2537, 0.188], [0.1513, 0.2812, 0.168], [0.3674, 0.4174, 0.147]] };
  /* framing [centre x, centre y, zoom]: foot = roots, bough = blossoms, from = the hero shot before it draws back; fan = where the fan opens [dx, dy, scale] */
  const SHOT = {
    wide: { foot: [0.33, 0.765, 0.62], bough: [0.47, 0.30, 0.94], from: [0.40, 0.36, 0.56], fan: [0.17, 0.17, 1.12] },
    tall: { foot: [0.29, 0.74, 0.46], bough: [0.42, 0.33, 0.56], from: [0.34, 0.47, 0.62], fan: [0.09, 0.0, 0.84] }
  };
  const SETS = {
    wide: {
      hero: { base: 'assets/scenes/hero-wide', aspect: 16 / 9, vp: [0.49, 0.62], stars: true, haze: HAZE,
        lan: [[0.2895, 0.4175, 0.122], [0.0642, 0.3639, 0.130], [0.2174, 0.3947, 0.132], [0.0320, 0.3969, 0.122], [0.1253, 0.4646, 0.123]] },
      near: { base: 'assets/scenes/bough-wide', aspect: 16 / 9, vp: [0.58, 0.66], only: 'd', maps: 'zm', haze: DUSK, flick: 0,
        lan: [[0.4337, -0.1845, 0.405], [0.0760, -0.2182, 0.420]] }
    },
    tall: {
      hero: { base: 'assets/scenes/hero-tall', aspect: 9 / 16, vp: [0.5, 0.611], stars: true, haze: HAZE,
        lan: [[0.2934, 0.5353, 0.048], [0.0, 0.5115, 0.053], [0.1834, 0.5223, 0.054], [0.0354, 0.5471, 0.052]] },
      near: { base: 'assets/scenes/bough-tall', aspect: 9 / 16, vp: [0.58, 0.64], only: 'd', maps: 'zm', haze: DUSK, flick: 0, lan: [[0.4692, 0.2119, 0.242]] }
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
    let V = null, hero = null, near = null, tree = null, shapeNow = null, token = 0, rw = 1, rh = 1;
    const glc = still ? null : add('canvas', 'zi-gl');
    if (glc) { V = Z.view(glc); if (!V) glc.remove(); }
    const shade = add('div', 'zi-shade');
    const fanc = add('canvas', 'zi-fan'), fg = fanc.getContext('2d');
    const petc = still ? null : add('canvas', 'zi-petals'), petals = petc && Z.Drift(petc, { density: 1.35 });
    const gov = still ? null : Z.governor(() => sizeGL());
    function sizeGL() { if (V) { const p = Z.pixels(rw, rh, gov.q); V.resize(p[0], p[1]); } }
    function loadHero(shape) {
      const my = ++token; shapeNow = shape;
      return V.load({ ...SETS[shape].hero, maps: 'gzm' }).then((h) => {
        if (my !== token) { V.free(h); return; }
        if (hero) V.free(hero); hero = h; draw(); glc.classList.add('is-on');
      });
    }
    if (V) {
      V.onlost = () => glc.classList.remove('is-on');
      V.onrestored = () => { hero = near = tree = null; loadHero(shapeNow || 'wide').catch(() => {}); };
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
      const key = t < FAN ? 0 : t >= RUNTIME - 0.3 ? RUNTIME : t; if (key === fanAt) return; fanAt = key;
      fg.clearRect(0, 0, W, H); shade.style.opacity = smooth(prog(t, OUT0 + 0.4, OUT1)).toFixed(3); if (!key) return;
      const back = 1 - out(t), at = shot().fan, cx = W / 2, cy = piv.y - Lr * 0.5, z = 1 + (at[2] - 1) * back;               // opens on the right, drifts to the middle as the view widens
      fg.save(); fg.translate(cx + at[0] * W * back, cy + at[1] * H * back); fg.scale(z, z); fg.translate(-cx, -cy); fan(t); fg.restore();
    }
    const out = (t) => { const p = prog(t, OUT0, OUT1); return p * p * p * (p * (p * 6 - 15) + 10); }, shot = () => SHOT[Z ? Z.shape(rw, rh) : 'wide'];
    function fan(t) {
      const rise = eOut3(prog(t, FAN, FAN + 0.7)), wind = smooth(prog(t, OPEN0 - 0.3, OPEN0));
      let s = 0.01, tilt = lerp(-12 + 2.2 * Math.sin((t - FAN) * 3.2), -17, wind), sc = lerp(1, 0.955, wind), dy = lerp(70, 0, rise) + 6 * wind;
      if (t >= OPEN0) {
        const p = prog(t, OPEN0, OPEN1), d = Math.max(0, t - OPEN1 + 0.25), ring = Math.exp(-d * 5) * Math.sin(d * 9);     // swings out, runs a touch past, settles
        s = lerp(0.01, 1, eIO3(Math.pow(p, 0.86))); tilt = -17 * (1 - eIO3(p)) + 2.6 * ring; sc = lerp(0.955, 1, eOut3(p)) + 0.018 * ring; dy = 6 * (1 - p);
      }
      if (t >= RUNTIME - 0.3) { s = 1; tilt = dy = 0; sc = 1; }
      drawFan(fg, s, tilt, sc, dy, smooth(prog(t, FAN, FAN + 0.4)));
      const sh = prog(t, 10.6, 11.65);
      if (sh > 0 && sh < 1) {                                              // light passes over the paper and the gold
        const x = lerp(-0.35, 1.2, smooth(sh)) * 1900 * sL + LX(250), b = 260 * sL, g = fg.createLinearGradient(x - b, 0, x + b, b * 0.9), a = Math.sin(Math.PI * sh) * 0.42;
        g.addColorStop(0, 'rgba(255,238,200,0)'); g.addColorStop(0.5, 'rgba(255,240,206,' + a + ')'); g.addColorStop(1, 'rgba(255,238,200,0)');
        fg.save(); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = g; fg.fillRect(-W, -H, W * 3, H * 3); fg.restore();
      }
      const wp = prog(t, 9.95, 10.85);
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
    const windAt = (t) => 1.5 * bell(t, 1.9, 2.85, 4.2) - 2.3 * bell(t, GUST - 0.3, GUST + 0.75, 9.2) - (t > 9.4 ? Z.gust(clock) * smooth(prog(t, 9.4, RUNTIME)) : 0);   // + blows left, − blows right
    function draw() {
      drawLogo(ft);
      if (V && hero) {
        const t = ft, asp = hero.S.aspect, pan = 0.015 / Math.max(1, asp * 0.75), wind = windAt(t);
        const sx = px * pan + Math.sin(clock * 0.21) * 0.003, sy = py * 0.007 + Math.sin(clock * 0.29) * 0.0016;
        const shake = Math.max(0, -wind) * 0.0011, q = { t: clock, wind, px: sx, py: sy + Math.sin(clock * 21) * shake };
        if (!tree || t >= CUT2) {                                          // the lake: held close on the boughs, then drawing back
          const e = out(t), f = shot().from;
          V.draw(hero, { ...q, cx: lerp(f[0], 0.5, e), cy: lerp(f[1], 0.5, e), zm: lerp(f[2], 1, e), dolly: 0.02 + 0.10 * (1 - e) + scroll * 0.34 });
        }
        if (tree && t >= CUT0 && t < CUT3) {                               // the great sakura: roots → trunk → boughs
          const c = shot(), a = c.foot, b = c.bough, p = prog(t, 3.35, 6.5), e = p * p * p * (p * (p * 6 - 15) + 10), push = 0.07 * (1 - smooth(prog(t, CUT0, 4.4)));
          V.draw(tree, { ...q, cx: lerp(a[0], b[0], smooth(e)), cy: lerp(a[1], b[1], e), zm: lerp(a[2], b[2], e) + push - 0.05 * smooth(prog(t, 5.9, CUT3)), py: q.py + lerp(-0.03, 0.03, e), dolly: 0.02 + 0.08 * e,
            dir: -1, alpha: t < CUT2 ? 1 : 1 - prog(t, CUT2, CUT3) });
        }
        if (near && t < CUT1) V.draw(near, { ...q, px: sx + lerp(-0.012, 0.016, prog(t, 0, CUT1)), exp: smooth(prog(t, 0, 0.9)),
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
      if (playing) { if (ft < 1.95 && ft + dt >= 1.95) petals.flock(Math.round(70 + rw / 14)); if (ft < GUST && ft + dt >= GUST) petals.flock(Math.round(170 + rw / 4.5), true); ft = Math.min(RUNTIME, ft + dt); if (ft >= RUNTIME) { playing = false; finish(); } }
      px += (Z.mouse.x - px) * e; py += (Z.mouse.y - py) * e;
      const target = done ? cl(window.scrollY / rh) : 0; scroll += (target - scroll) * (1 - Math.exp(-dt * 9)); if (Math.abs(target - scroll) < 0.0004) scroll = target;
      draw(); petals.step(dt, windAt(ft)); if (hero && document.visibilityState === 'visible') gov.tick(raw);
      wake();
    }
    function wake() { if (!raf && !still && (playing || alive)) raf = requestAnimationFrame(frame); }
    function start() { last = performance.now(); if (gov) gov.reset(); wake(); }
    function finish() {
      if (done) return; done = true; [near, tree].forEach((h) => { if (h) V.free(h); }); near = tree = null;
      if (opts.onDone) opts.onDone(); ambient(true);
    }
    function ambient(on) { if (still || on === alive) return; alive = on; if (on) start(); }
    function render(t) { ft = cl(t, 0, RUNTIME); clock = ft; draw(); if (petals) petals.step(0, 0); }

    let rz = 0;
    function fit() {
      clearTimeout(rz); rz = setTimeout(() => {
        const w = root.clientWidth, h = root.clientHeight; if (w === rw && h === rh) return;
        layout(); if (V && hero && Z.shape(rw, rh) !== shapeNow) loadHero(Z.shape(rw, rh)).catch(() => {}); draw();
      }, 100);
    }

    layout();
    if (V && full) {                                                       // the film waits for its pictures, but never long
      const shape = Z.shape(rw, rh);
      try { await within(Promise.all([loadHero(shape), V.load(SETS[shape].near).then((h) => { near = h; }), V.load(TREE).then((h) => { tree = h; })]), 8000); }
      catch (e) { ft = FAN - 0.2; }
      if (hero && near && tree) for (const t of [CUT0 + 0.3, CUT2 + 0.3, 0]) { ft = t; draw(); }                                 // warm the GPU behind the loading veil
    } else if (V) loadHero(Z.shape(rw, rh)).catch(() => {});        // returning visitor: the still picture is already there, life fades in over it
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
      get time() { return ft; }, ambient, fit, render, RUNTIME, dims: { W, H }, isDone: () => done
    };
  }

  window.ZensationIntro = { create: createIntro };
})();
