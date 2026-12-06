const sharp = require('sharp');
const fs = require('fs');
sharp.cache(false);

const ROOT = 'd:/Zensation_Dojo/';
const K = +process.env.K || 3; // cut-outs are resampled 3x (lanczos) so mask edges stay smooth
const OUT = process.env.OUT || 'cut';
fs.mkdirSync(OUT, { recursive: true });

// view(originX, originY, zoom): turns pixel positions read off a zoomed crop into source pixels
const view = (ox, oy, z) => (pts) => pts.map(([x, y]) => [ox + x / z, oy + y / z]);
const A = view(150, 850, 2.4), B = view(650, 850, 2.4), C = view(1000, 330, 1.5),
  D = view(900, 1180, 1.5), E = view(1870, 400, 2.4), F = view(1900, 850, 1.7),
  G = view(300, 420, 1.8), H = view(700, 1300, 3), I = view(2160, 1270, 3), J = view(900, 1580, 1.4);

const lum = (r, g, b) => Math.max(r, g, b);
const dark = (r, g, b) => lum(r, g, b) < 55;
const black = (r, g, b) => lum(r, g, b) < 42;
const red = (r, g, b) => r > 90 && g < 75 && b < 75 && r - g > 55;
const white = (r, g, b) => r > 205 && g > 195 && b > 185;
const notRed = (r, g, b) => !(r > 80 && g < 55 && b < 55);

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ell = (cx, cy, rx, ry, n = 64) =>
  Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * 2 * Math.PI), cy + ry * Math.sin(i / n * 2 * Math.PI)]);

const kingP = A([[425,790],[580,682],[760,752],[880,1222],[455,1278],[393,1255]]);
const pawnP = A([[972,1042],[1122,948],[1280,1032],[1332,1365],[962,1402],[906,1368]]);
const creamP = A([[765,205],[905,320],[1145,307],[1085,357],[965,356],[1140,382],[983,514],[1010,497],[1065,618],[1032,738],[897,692],[775,672],[770,515],[741,516],[765,478]]);
const blueP = B([[495,207],[495,340],[495,495],[517,517],[488,515],[485,672],[362,690],[227,737],[193,618],[250,495],[122,380],[300,358],[175,357],[115,307],[345,320]]);
const craneP = B([[743,720],[853,832],[924,938],[1064,728],[990,960],[1018,973],[1078,814],[1158,862],[1100,848],[1058,975],[1040,964],[1015,994],[940,1097],[858,1038],[757,982],[660,895],[808,962]]);
const topL = H([[205,0],[560,0],[770,60],[780,100],[765,200],[690,215],[560,235],[690,290],[600,360],[520,395],[430,430],[395,525],[375,535],[340,520],[360,420],[300,340],[240,240],[205,165],[300,190],[210,90]]);
const stickL = B([[500,1090],[530,940],[550,930],[592,945],[580,962],[560,962],[540,1095]]);
const discL = B([[283,1110],[300,1045],[360,1008],[480,1005],[580,1030],[680,1065],[735,1120],[742,1170],[720,1235],[620,1250],[480,1225],[360,1180],[290,1140]]);
const topR = I([[40,110],[75,40],[150,15],[320,35],[345,0],[385,0],[395,50],[520,95],[610,160],[630,235],[605,315],[500,330],[330,310],[450,400],[545,408],[470,465],[390,505],[330,525],[265,545],[230,640],[200,642],[180,625],[205,530],[145,465],[90,385],[38,265],[130,290],[70,215],[40,160]]);
const stickR = F([[610,780],[650,682],[690,690],[665,790]]);

const cardP = F([[232,283],[536,380],[355,948],[90,858],[90,748]]);
const darumaP = F([[800,80],[860,40],[960,28],[1050,45],[1150,100],[1230,180],[1272,270],[1288,400],[1282,560],[1240,680],[1150,762],[1000,808],[850,792],[720,760],[625,690],[578,590],[570,480],[600,380],[660,300],[700,230],[745,130]]);
const temariP = F(ell(1320, 806, 165, 166)).map(([x, y]) => [x, Math.min(y, 850 + (975 - (x - (1900 + 1250 / 1.7)) * 0.0) / 1.7)]);

const cards = [];
for (const [y0, y1] of [[517, 556], [572, 614]])
  for (const [x0, x1] of [[758,822],[826,890],[893,958],[967,1031],[1035,1098],[1103,1167]])
    cards.push(D(rect(x0, y0, x1, y1)));

const petal = (v, x0, y0, x1, y1) => v(rect(x0, y0, x1, y1));
const petalKeep = (r, g, b) => g > 90 && r > 150;

// closed Catmull-Rom curve through the traced points
function spline(p, n = 8) {
  const out = [], L = p.length;
  for (let i = 0; i < L; i++) {
    const [a, b, c, d] = [p[(i + L - 1) % L], p[i], p[(i + 1) % L], p[(i + 2) % L]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  return out;
}

// name -> { add: polygons, sub: polygons, keep: pixel test, always: polygons kept whatever the colour, fill: fill holes }
const parts = {
  'shoji-screen': { add: [C([[1390,68],[1525,128],[1575,152],[1505,700],[1420,1000],[1392,1050]])] },
  'sun-clouds': { add: [C(rect(395, 60, 1360, 590))], keep: red },
  'pine': { add: [C([[170,462],[176,446],[190,435],[206,429],[216,414],[232,398],[260,372],[330,360],[400,385],[448,430],[440,470],[390,480],[455,485],[525,515],[532,545],[480,558],[420,590],[360,600],[300,625],[260,645],[228,665],[228,495],[175,478]])], keep: dark },
  'fuji': { add: [C([[564,889],[630,851],[705,788],[758,732],[795,692],[825,664],[862,682],[897,730],[962,799],[1025,850],[1085,884],[1010,914],[640,914],[600,903]])], keep: (r, g, b) => lum(r, g, b) > 90 && notRed(r, g, b), fill: true },
  'player-man': { add: [C([[440,595],[520,585],[590,610],[622,670],[580,750],[530,778],[495,778],[540,850],[570,900],[640,920],[722,912],[770,962],[740,975],[690,962],[620,975],[580,1028],[530,1035],[580,1120],[570,1180],[505,1212],[222,1212],[220,1060],[248,912],[318,784],[404,712],[445,690]])], fill: true, keep: (r, g, b) => lum(r, g, b) < 130 || red(r, g, b) },
  'player-woman': { add: [C([[1118,568],[1188,556],[1202,615],[1230,650],[1195,690],[1196,722],[1262,750],[1346,872],[1384,972],[1394,1060],[1380,1212],[1060,1212],[1020,1150],[1032,1100],[1090,1050],[1040,990],[960,975],[898,985],[900,958],[950,935],[1030,945],[1095,905],[1135,778],[1065,742],[1032,690],[1040,640],[1090,600]])], fill: true, keep: (r, g, b) => lum(r, g, b) < 130 || red(r, g, b), always: [C(ell(1150, 642, 34, 34))] },
  'game-board': { add: [C([[655,993],[950,993],[997,1075],[997,1122],[952,1122],[983,1214],[932,1214],[900,1122],[695,1122],[668,1214],[625,1214],[645,1122],[610,1122],[610,1075]])], keep: dark, always: [C([[657,996],[948,996],[993,1076],[612,1076]])] },

  'dojo-room': { add: [spline(D([[75,628],[75,628],[75,628],[130,525],[230,402],[350,262],[500,142],[700,52],[950,12],[1200,46],[1420,150],[1600,300],[1700,430],[1790,560],[1835,628],[1835,628],[1835,628],[1722,652],[1722,652],[1722,652],[190,652],[190,652],[190,652]]), 14)] },
  'sword-rack': { add: [
      D([[588,88],[632,76],[1136,74],[1136,56],[1160,56],[1160,74],[1324,76],[1324,100],[1160,102],[1156,120],[1138,116],[1135,100],[632,99]]),
      D(rect(603, 123, 1312, 149)), D(ell(765, 135, 11, 25)),
      D([[592,171],[758,171],[762,150],[778,150],[781,171],[1285,172],[1330,184],[1285,197],[781,197],[777,216],[762,216],[757,197],[592,197]]),
      D(rect(706, 40, 736, 74)), D(rect(1174, 40, 1202, 58)),
      D(rect(706, 99, 736, 123)), D(rect(1174, 100, 1202, 123)),
      D(rect(706, 149, 736, 172)), D(rect(1174, 149, 1202, 172)),
      D(rect(693, 97, 748, 118)), D(rect(1160, 99, 1215, 118)), D(rect(693, 147, 748, 162)), D(rect(1160, 147, 1215, 162)),
      D(rect(583, 70, 619, 316)), D(rect(1284, 70, 1320, 316))] },
  'dojo-man': { add: [D([[622,215],[680,198],[748,232],[752,272],[728,300],[726,322],[690,342],[665,340],[698,398],[722,450],[780,470],[832,452],[857,486],[820,486],[790,500],[720,512],[660,522],[665,545],[690,548],[708,580],[722,646],[428,646],[420,595],[430,540],[472,492],[505,425],[548,355],[598,308]])], fill: true, keep: (r, g, b) => black(r, g, b) || red(r, g, b) || (r > g * 1.7 && g < 55) },
  'dojo-woman': { add: [D([[1158,250],[1200,236],[1218,196],[1265,188],[1297,222],[1292,270],[1262,285],[1262,308],[1322,322],[1398,428],[1432,515],[1488,558],[1505,646],[1170,646],[1188,590],[1165,545],[1190,522],[1150,500],[1060,496],[1055,478],[1110,461],[1190,461],[1232,400],[1240,350],[1200,342],[1180,315],[1160,285]])], fill: true, keep: (r, g, b) => black(r, g, b) || red(r, g, b) || (r > g * 1.7 && g < 55), always: [D(ell(1243, 244, 27, 27))] },
  'flying-card': { add: [D([[955,324],[1006,341],[976,415],[927,397]]), D(rect(898, 352, 930, 372)), D(rect(898, 384, 927, 395)), D(rect(1025, 311, 1046, 333))], keep: (r, g, b) => r > 120 && g < 130, fill: true },
  'hanafuda': { add: cards },
  'plum-left': { add: [D([[180,645],[188,495],[282,350],[392,272],[517,268],[517,312],[472,382],[428,384],[345,470],[425,455],[428,528],[370,540],[330,500],[290,560],[318,556],[318,592],[240,600],[215,645]])], keep: (r, g, b) => red(r, g, b) || lum(r, g, b) < 30, fill: true },
  'plum-right': { add: [D([[1383,272],[1522,283],[1522,320],[1580,355],[1628,360],[1630,442],[1590,448],[1600,495],[1650,495],[1700,492],[1722,550],[1690,575],[1750,645],[1700,650],[1640,590],[1630,600],[1580,590],[1580,540],[1545,530],[1480,535],[1470,455],[1530,430],[1500,380],[1420,372],[1383,315]])], keep: (r, g, b) => red(r, g, b) || lum(r, g, b) < 30, fill: true },

  'sakura-left': { add: [G([[950,370],[1000,300],[1070,272],[1130,300],[1185,370],[1140,500],[1060,520],[1050,590],[1070,570],[1170,560],[1285,650],[1230,770],[1150,785],[1140,860],[1160,930],[1260,1040],[1330,1080],[1200,1080],[1100,950],[900,900],[870,975],[750,985],[690,880],[760,775],[880,800],[930,860],[1050,890],[1020,830],[920,760],[830,740],[830,720],[900,730],[860,660],[760,660],[715,530],[800,430],[880,440],[945,540],[990,600],[1010,610],[1015,500],[960,440]])], keep: (r, g, b) => black(r, g, b) || white(r, g, b), fill: true, always: [G(ell(1068,392,48,48)), G(ell(832,548,48,48)), G(ell(803,878,45,45)), G(ell(1177,672,45,45))] },
  'sakura-right': { add: [E(ell(915,590,165,165)), E(ell(1178,792,140,148)), E(ell(618,928,135,150)), E(ell(853,1272,120,122)), E([[866,735],[900,730],[870,850],[985,850],[996,872],[870,928],[790,1050],[690,1185],[600,1300],[690,1300],[692,1322],[580,1345],[480,1445],[385,1445],[480,1335],[585,1205],[600,1175],[590,1065],[618,1065],[622,1165],[740,1025],[825,890]]), F([[345,0],[392,0],[335,110],[440,155],[432,175],[335,170],[262,275],[228,250],[330,110]])], keep: (r, g, b) => black(r, g, b) || white(r, g, b), fill: true },
  'origami-cream': { add: [creamP], keep: notRed },
  'origami-blue': { add: [blueP], keep: notRed },
  'chabudai': { add: [ell(667, 1150, 253, 62), [[455,1190],[880,1190],[890,1335],[835,1335],[825,1230],[720,1245],[720,1330],[650,1330],[640,1240],[500,1230],[500,1335],[455,1335]], creamP, blueP], sub: [kingP, pawnP, discL, stickL], keep: (r, g, b) => lum(r, g, b) < 45 || (r > 110 && g > 90 && b > 60), always: [creamP, blueP] },
  'shogi-king': { add: [kingP] },
  'shogi-pawn': { add: [pawnP] },
  'top-left': { add: [discL, stickL, H([[205,40],[210,172],[300,330],[362,422],[340,522],[375,537],[402,522],[418,434],[520,397],[602,362],[688,290],[772,185],[770,90]])], flat: true },
  'origami-crane': { add: [craneP] },

  'daruma': { add: [spline(darumaP)], patch: { poly: stickR, rgb: [190, 11, 15] } },
  'crane-card': { add: [cardP], sub: [F([[60,725],[155,792],[238,862],[308,945],[250,975],[40,900]])] },
  'top-right': { add: [I([[40,115],[75,42],[150,15],[320,35],[395,50],[520,95],[610,160],[632,235],[605,315],[500,332],[330,312],[190,262],[70,195]]), stickR, I([[40,130],[40,262],[90,385],[145,466],[208,528],[180,625],[200,643],[232,640],[266,545],[392,505],[470,466],[545,408],[632,215],[600,150]])], flat: true },
  'temari': { add: [F(ell(1320, 806, 162, 166))], keep: (r, g, b) => lum(r, g, b) > 60 },

  'petal-1': { add: [petal(G, 545, 622, 645, 718)], keep: petalKeep },
  'petal-2': { add: [petal(G, 398, 745, 515, 840)], keep: petalKeep },
  'petal-3': { add: [petal(G, 1235, 852, 1328, 945)], keep: petalKeep },
  'petal-4': { add: [petal(B, 615, 452, 750, 565)], keep: petalKeep },

  'seigaiha': { add: [rect(2318, 793, 2462, 846)] },
  'asanoha': { add: [rect(630, 1458, 790, 1528)] },
  'fan-ribs': { add: [J([[430,48],[1395,48],[1400,222],[982,390],[1058,438],[1040,470],[1000,505],[950,532],[890,540],[830,532],[780,505],[740,470],[722,438],[800,390],[425,235]])] },
};

const path = (p) => 'M' + p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';

async function maskOf(polys, box) {
  const [x0, y0, w, h] = box;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * K}" height="${h * K}" viewBox="${x0} ${y0} ${w} ${h}">` +
    polys.map((p) => `<path d="${path(p)}" fill="#fff"/>`).join('') + '</svg>';
  const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const m = new Uint8Array(w * K * h * K);
  for (let i = 0; i < m.length; i++) m[i] = raw[i * 4 + 3];
  return m;
}

// turn enclosed transparent areas (e.g. blossom centres) back on
function dropSpecks(a, W, H, min) {
  const seen = new Uint8Array(W * H);
  for (let s0 = 0; s0 < W * H; s0++) {
    if (seen[s0] || a[s0] < 40) continue;
    const list = [s0]; seen[s0] = 1;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < W * H && !seen[j] && a[j] >= 40) { seen[j] = 1; list.push(j); }
    }
    if (list.length < min) for (const i of list) a[i] = 0;
  }
}

function fillHoles(on, W, H) {
  const seen = new Uint8Array(W * H), stack = [];
  const push = (i) => { if (!seen[i] && !on[i]) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W);
    if (i < W * (H - 1)) push(i + W);
  }
  for (let i = 0; i < on.length; i++) if (!on[i] && !seen[i]) on[i] = 255;
}

const SOLO = { 'dojo-man': 6000, 'dojo-woman': 6000, pine: 3000, 'sakura-left': 1500, 'sakura-right': 1500, chabudai: 4000, 'word-zensation': 1, 'plum-left': 700, 'plum-right': 700, fuji: 3000 };

async function cut(name, s) {
  const all = s.add.flat();
  const x0 = Math.floor(Math.min(...all.map((p) => p[0]))) - 2, y0 = Math.floor(Math.min(...all.map((p) => p[1]))) - 2;
  const w = Math.ceil(Math.max(...all.map((p) => p[0]))) + 2 - x0, h = Math.ceil(Math.max(...all.map((p) => p[1]))) + 2 - y0;
  const W = w * K, H = h * K, box = [x0, y0, w, h];
  const px = await sharp(ROOT + 'fan-final/fan-final.png').ensureAlpha().extract({ left: x0, top: y0, width: w, height: h })
    .resize(W, H, { kernel: 'lanczos3' }).raw().toBuffer();
  const add = await maskOf(s.add, box);
  const sub = s.sub ? await maskOf(s.sub, box) : null;
  const always = s.always ? await maskOf(s.always, box) : null;
  let on = null;
  if (s.keep) {
    on = Buffer.alloc(W * H);
    for (let i = 0; i < W * H; i++) on[i] = add[i] && s.keep(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) ? 255 : 0;
    // median removes specks, a light blur anti-aliases the colour-keyed edge
    on = await sharp(on, { raw: { width: W, height: H, channels: 1 } }).median(5).raw().toBuffer();
    if (on.length !== W * H) on = Buffer.from(Array.from({ length: W * H }, (_, i) => on[i * (on.length / (W * H))]));
    if (s.fill) fillHoles(on, W, H);
    const soft = await sharp(on, { raw: { width: W, height: H, channels: 1 } }).blur(1.1).raw().toBuffer();
    const step = soft.length / (W * H);
    on = Buffer.from(Array.from({ length: W * H }, (_, i) => soft[i * step]));
  }
  for (let i = 0; i < W * H; i++) {
    let a = add[i];
    if (on) a = Math.min(a, on[i]);
    if (always) a = Math.max(a, always[i]);
    if (sub) a = Math.min(a, 255 - sub[i]);
    px[i * 4 + 3] = Math.min(px[i * 4 + 3], a);
  }
  if (s.flat) for (let i = 0; i < W * H; i++) if (lum(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < 80) px.set([11, 10, 9], i * 4);
  if (SOLO[name]) {
    const a = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) a[i] = px[i * 4 + 3];
    dropSpecks(a, W, H, SOLO[name]);
    for (let i = 0; i < W * H; i++) px[i * 4 + 3] = a[i];
  }
  if (s.patch) {
    const m = await maskOf([s.patch.poly], box);
    for (let i = 0; i < W * H; i++) if (m[i] > 127 && px[i * 4 + 3]) px.set(s.patch.rgb, i * 4);
  }
  let img = sharp(px, { raw: { width: W, height: H, channels: 4 } }).png();
  const buf = await img.toBuffer();
  await sharp(buf).trim({ threshold: 1 }).png().toFile(`${OUT}/${name}.png`);
}

// wordmark pieces are keyed out of the 4k lockup's dark background
async function wordmark() {
  const src = ROOT + 'fan-final/fan-final-lockup-4k-no-kanji.png';
  const box = { left: 480, top: 1780, width: 2560, height: 830 };
  const { data, info } = await sharp(src).extract(box).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const make = (test) => {
    const out = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
      const lx = (i % W) + box.left, ly = Math.floor(i / W) + box.top;
      const a = lx > 1660 && lx < 2220 && ly < 1992 ? 0 : test(r, g, b);
      if (a > 0) {
        // undo the blend with the dark background on soft edges
        const k = a / 255;
        out[i * 4] = Math.min(255, Math.max(0, (r - 28 * (1 - k)) / k));
        out[i * 4 + 1] = Math.min(255, Math.max(0, (g - 24 * (1 - k)) / k));
        out[i * 4 + 2] = Math.min(255, Math.max(0, (b - 21 * (1 - k)) / k));
        out[i * 4 + 3] = a;
      }
    }
    return sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  };
  const ramp = (v, lo, hi) => Math.round(255 * Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
  const creamA = (r, g, b) => (g > r * 0.75 ? ramp(g, 45, 215) : 0);
  const redA = (r, g, b) => (g < r * 0.55 ? ramp(r - g, 25, 165) : 0);
  const zen = await make(creamA), dojo = await make(redA);
  const full = await sharp(zen).composite([{ input: dojo }]).png().toBuffer();
  const ring = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="88" fill="#fff"/></svg>');
  const crop = await sharp(zen).extract({ left: 2446 - box.left - 100, top: 2196 - box.top - 100, width: 200, height: 200 }).png().toBuffer();
  await sharp(crop).composite([{ input: ring, blend: 'dest-in' }]).png().toFile(`${OUT}/o-blossom.png`);
  for (const [n, b] of [['word-zensation', zen], ['word-dojo', dojo], ['wordmark', full]])
    await sharp(b).trim({ threshold: 1 }).png().toFile(`${OUT}/${n}.png`);
}

(async () => {
  const only = process.argv.slice(2);
  for (const [n, s] of Object.entries(parts)) {
    if (only.length && !only.includes(n)) continue;
    await cut(n, s);
  }
  if (!only.length) {
    await wordmark();
    await sharp(ROOT + 'fan-final/fan-final.png').trim({ threshold: 1 }).png().toFile(`${OUT}/fan.png`);
  }
  // contact sheet on a checker-free mid tone for checking edges
  const names = (only.length ? only : fs.readdirSync(OUT).map((f) => f.replace('.png', '')));
  const cell = 380, cols = 5, rows = Math.ceil(names.length / cols);
  const comps = [];
  for (let i = 0; i < names.length; i++) {
    const b = await sharp(`${OUT}/${names[i]}.png`).resize(cell - 30, cell - 50, { fit: 'inside' }).png().toBuffer();
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
    comps.push({ input: b, left: x + 15, top: y + 35 });
    comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="30"><text x="8" y="22" font-family="Arial" font-size="20">${names[i]}</text></svg>`), left: x, top: y });
  }
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#7fa8c8' } }).composite(comps).png().toFile('sheet.png');
})();
