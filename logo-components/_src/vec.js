// Traces the flat-colour cut-outs into layered vector SVGs (one smooth path per colour).
const sharp = require('sharp');
const fs = require('fs');
const { Potrace } = require('potrace');

const SRC = process.argv[2] || 'cut';
const OUT = process.argv[3] || 'vec';
fs.mkdirSync(OUT, { recursive: true });

// name -> number of colours (1 = single-colour silhouette taken from the alpha)
const SPEC = {
  'sun-clouds': 1, pine: 1, 'word-zensation': 1, 'word-dojo': 1, 'o-blossom': 1,
  'player-man': 3, 'player-woman': 4, 'dojo-man': 3, 'dojo-woman': 4,
  'plum-left': 3, 'plum-right': 3, 'sakura-left': 3, 'sakura-right': 3,
  'fan-ribs': 3, 'shoji-screen': 3, 'game-board': 3, 'flying-card': 3, 'crane-card': 3,
  fuji: 5, 'sword-rack': 6, seigaiha: 2, asanoha: 2, 'petal-1': 1, 'petal-2': 1, 'petal-3': 1, 'petal-4': 1,
  temari: 4, daruma: 6, 'top-left': 6, 'top-right': 6, 'shogi-king': 4, 'shogi-pawn': 4,
  'origami-cream': 8, 'origami-blue': 8, 'origami-crane': 8, chabudai: 6, 'dojo-room': 10, hanafuda: 8, wordmark: 2,
};

const MASTER = ['#0C0A08', '#C60C11', '#8E0A0B', '#E6D29E', '#F6F3EE', '#F5C595', '#A98B55', '#B57E43', '#573822', '#2B7CC8', '#F6F0E2', '#D9222C'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const NOSNAP = process.env.NOSNAP === "1";
const snap = (c) => { if (NOSNAP) return c; let b = c, bd = 1e12; for (const m of MASTER) { const d = Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2]); if (d < bd) { bd = d; b = m; } } return bd < 32 ? b : c; };
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function kmeans(px, n, k, ok) {
  // k-means++ seeding on a subsample, then Lloyd iterations
  const pts = [];
  const step = Math.max(1, Math.floor(n / 60000));
  for (let i = 0; i < n; i += step) if (ok[i]) pts.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let cs = [pts[Math.floor(pts.length / 2)]];
  while (cs.length < k) {
    let best = null, bd = -1;
    for (const p of pts) { const d = Math.min(...cs.map((c) => d2(p, c))); if (d > bd) { bd = d; best = p; } }
    cs.push(best);
  }
  for (let it = 0; it < 10; it++) {
    const sum = cs.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      let bi = 0, bd = 1e12;
      cs.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } });
      sum[bi][0] += p[0]; sum[bi][1] += p[1]; sum[bi][2] += p[2]; sum[bi][3]++;
    }
    cs = cs.map((c, i) => (sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c));
  }
  // per-channel medians are steadier than means when a cluster holds a few blended pixels
  const groups = cs.map(() => [[], [], []]);
  for (const p of pts) {
    let bi = 0, bd = 1e12;
    cs.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } });
    for (let j = 0; j < 3; j++) groups[bi][j].push(p[j]);
  }
  return cs.map((c, i) => (groups[i][0].length ? groups[i].map((a) => a.sort((x, y) => x - y)[a.length >> 1]) : c));
}

function trace(buf, turd) {
  return new Promise((res, rej) => {
    const p = new Potrace({ turdSize: turd, alphaMax: 1.05, optCurve: true, optTolerance: 0.35, threshold: 128, blackOnWhite: true });
    p.loadImage(buf, (err) => {
      if (err) return rej(err);
      const m = p.getSVG().match(/<path[^>]* d="([^"]*)"/);
      res(m ? m[1] : '');
    });
  });
}

// black shapes on white from a 0/255 mask, softened so thin anti-alias slivers disappear
async function maskPng(mask, W, H, sigma, cutoff) {
  const soft = await sharp(Buffer.from(mask), { raw: { width: W, height: H, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(W * H);
  for (let i = 0; i < out.length; i++) out[i] = soft[i] > cutoff ? 0 : 255;
  const rgb = Buffer.alloc(W * H * 3); for (let i = 0; i < out.length; i++) rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = out[i];
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

async function one(name, k) {
  const meta = await sharp(`${SRC}/${name}.png`).metadata();
  const long = Math.max(meta.width, meta.height);
  const target = Math.min(2600, Math.max(1800, long));
  const f = target / long;
  const W = Math.round(meta.width * f), H = Math.round(meta.height * f);
  const px = await sharp(`${SRC}/${name}.png`).ensureAlpha().resize(W, H, { kernel: 'lanczos3' }).raw().toBuffer();
  const n = W * H;
  const alpha = new Uint8Array(n);
  for (let i = 0; i < n; i++) alpha[i] = px[i * 4 + 3] > 120 ? 255 : 0;
  const turd = Math.max(6, Math.round(W * H / 90000));
  const sil = await trace(await maskPng(alpha, W, H, 1.2, 110), turd);
  let layers = [];
  if (k === 1) {
    // single-colour: use the mean opaque colour
    let r = 0, g = 0, b = 0, c = 0;
    for (let i = 0; i < n; i++) if (alpha[i]) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; c++; }
    layers.push({ fill: hex([r / c, g / c, b / c]), d: sil, area: c });
  } else {
    // colours come from flat interior pixels only, so blended edge pixels never form a colour of their own
    const rgbBuf = Buffer.alloc(n * 3);
    for (let i = 0; i < n; i++) { rgbBuf[i * 3] = px[i * 4]; rgbBuf[i * 3 + 1] = px[i * 4 + 1]; rgbBuf[i * 3 + 2] = px[i * 4 + 2]; }
    const blurred = await sharp(rgbBuf, { raw: { width: W, height: H, channels: 3 } }).blur(2.2).raw().toBuffer();
    const aBlur = await sharp(Buffer.from(alpha), { raw: { width: W, height: H, channels: 1 } }).blur(3).extractChannel(0).raw().toBuffer();
    const ok = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const d = Math.max(Math.abs(rgbBuf[i * 3] - blurred[i * 3]), Math.abs(rgbBuf[i * 3 + 1] - blurred[i * 3 + 1]), Math.abs(rgbBuf[i * 3 + 2] - blurred[i * 3 + 2]));
      ok[i] = aBlur[i] > 250 && d < 22 ? 1 : 0;
    }
    const cs0 = kmeans(px, n, k, ok).map(snap);
    // merge centres that snapped to the same colour
    const cs = [];
    for (const c of cs0) if (!cs.some((q) => q[0] === c[0] && q[1] === c[1] && q[2] === c[2])) cs.push(c);
    const label = new Uint8Array(n).fill(255);
    const area = cs.map(() => 0);
    for (let i = 0; i < n; i++) {
      if (!alpha[i]) continue;
      let bi = 0, bd = 1e12;
      for (let j = 0; j < cs.length; j++) {
        const d = (px[i * 4] - cs[j][0]) ** 2 + (px[i * 4 + 1] - cs[j][1]) ** 2 + (px[i * 4 + 2] - cs[j][2]) ** 2;
        if (d < bd) { bd = d; bi = j; }
      }
      label[i] = bi; area[bi]++;
    }
    const order = cs.map((_, i) => i).sort((a, b) => area[b] - area[a]);
    layers.push({ fill: hex(cs[order[0]]), d: sil, area: area[order[0]] });
    for (const j of order.slice(1)) {
      if (area[j] < n * 0.0008) continue;
      const m = new Uint8Array(n);
      for (let i = 0; i < n; i++) m[i] = label[i] === j ? 255 : 0;
      const d = await trace(await maskPng(m, W, H, 1.4, 105), turd);
      if (d) layers.push({ fill: hex(cs[j]), d, area: area[j] });
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    layers.map((l) => `<path fill="${l.fill}" fill-rule="evenodd" d="${l.d}"/>`).join('') + '</svg>';
  fs.writeFileSync(`${OUT}/${name}.svg`, svg);
  return { name, W, H, layers: layers.length, kb: Math.round(svg.length / 1024) };
}

(async () => {
  const only = process.argv.slice(4);
  for (const [name, k] of Object.entries(SPEC)) {
    if (only.length && !only.includes(name)) continue;
    if (!fs.existsSync(`${SRC}/${name}.png`)) continue;
    const t = Date.now();
    const r = await one(name, k);
    console.log(r.name, `${r.W}x${r.H}`, r.layers + ' layers', r.kb + 'KB', ((Date.now() - t) / 1000).toFixed(1) + 's');
  }
})();
