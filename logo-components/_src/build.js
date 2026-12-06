// Builds the 5 component pages (A3 at 600 dpi + one PDF) from ../cutouts
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const OUT = path.resolve(process.argv[2]);
const CUT = path.join(OUT, 'cutouts');
const LOCKUP = 'd:/Zensation_Dojo/fan-final/fan-final-lockup-4k-no-kanji.png';
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const PALETTE = [
  ['Lacquer Black', '#0C0A08'], ['Dojo Red', '#C60C11'], ['Deep Red', '#8E0A0B'], ['Washi Cream', '#E6D29E'],
  ['Blossom White', '#F6F3EE'], ['Shogi Peach', '#F5C595'], ['Fuji Gold', '#A98B55'], ['Floor Wood', '#B57E43'],
  ['Dark Wood', '#573822'], ['Origami Blue', '#2B7CC8'],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const C = Object.fromEntries(PALETTE);

async function swatches(file) {
  const { data, info } = await sharp(file).ensureAlpha().resize(500, 500, { fit: 'inside', withoutEnlargement: true })
    .raw().toBuffer({ resolveWithObject: true });
  const count = PALETTE.map(() => 0);
  let total = 0;
  for (let i = 0; i < info.width * info.height * 4; i += 4) {
    if (data[i + 3] < 200) continue;
    let best = 0, bd = 1e12;
    PALETTE.forEach(([, hex], k) => {
      const [r, g, b] = rgb(hex);
      const d = 2 * (data[i] - r) ** 2 + 4 * (data[i + 1] - g) ** 2 + 3 * (data[i + 2] - b) ** 2;
      if (d < bd) { bd = d; best = k; }
    });
    count[best]++; total++;
  }
  return count.map((n, k) => [n / total, k]).filter(([s]) => s >= 0.07).sort((a, b) => b[0] - a[0]).slice(0, 4)
    .map(([, k]) => PALETTE[k]);
}

const bg = { cream: '#EBDCAF', red: '#B50D12', black: '#15110E', white: '#F6F3EE', wood: '#573822' };
const ink = { cream: '#15110E', red: '#F6F3EE', black: '#F6F3EE', white: '#15110E', wood: '#F6F3EE' };

// [file(s), english, japanese, romaji, panel colour, column, row, colSpan, rowSpan]   grid: 6 x 12
const pages = [
  { en: 'The Name & The Fan', jp: '名と扇', items: [
    ['@lockup', 'Full Logo', '紋章', 'Monshō', 'black', 1, 1, 6, 4],
    ['word-zensation', 'Zensation', '題字', 'Daiji', 'black', 1, 5, 4, 2],
    ['word-dojo', 'Dojo', '道場', 'Dōjō', 'cream', 5, 5, 2, 2],
    ['fan', 'Folding Fan', '扇子', 'Sensu', 'white', 1, 7, 4, 4],
    ['o-blossom', 'Blossom Emblem', '花紋', 'Kamon', 'red', 5, 7, 2, 2],
    ['fan-ribs', 'Ribs & Pivot', '扇骨と要', 'Senkotsu · Kaname', 'cream', 5, 9, 2, 2],
    ['@palette', 'Logo Colours', '色', 'Iro', 'white', 1, 11, 6, 2],
  ] },
  { en: 'The Centre Scene', jp: '中央の景', items: [
    ['sun-clouds', 'Rising Sun & Mist', '日の出と霞', 'Hinode · Kasumi', 'cream', 1, 1, 4, 4],
    ['shoji-screen', 'Shoji Screen', '障子', 'Shōji', 'white', 5, 1, 2, 4],
    ['pine', 'Pine Branch', '松', 'Matsu', 'cream', 1, 5, 3, 3],
    ['fuji', 'Mount Fuji', '富士山', 'Fujisan', 'white', 4, 5, 3, 3],
    ['player-man', 'Player, Left', '打ち手（左）', 'Uchite', 'cream', 1, 8, 3, 3],
    ['player-woman', 'Player, Right', '打ち手（右）', 'Uchite', 'cream', 4, 8, 3, 3],
    ['game-board', 'Game Board', '盤', 'Ban', 'white', 1, 11, 6, 2],
  ] },
  { en: 'The Dojo Room', jp: '道場の間', items: [
    ['dojo-room', 'The Room', '道場', 'Dōjō', 'black', 1, 1, 6, 3],
    ['sword-rack', 'Sword Rack', '刀掛け', 'Katana-kake', 'cream', 1, 4, 4, 2],
    ['flying-card', 'Flying Card', '取り札', 'Torifuda', 'cream', 5, 4, 2, 2],
    ['dojo-man', 'Card Player, Left', '取り手（左）', 'Torite', 'cream', 1, 6, 3, 3],
    ['dojo-woman', 'Card Player, Right', '取り手（右）', 'Torite', 'cream', 4, 6, 3, 3],
    ['hanafuda', 'Twelve Flower Cards', '花札', 'Hanafuda', 'wood', 1, 9, 6, 2],
    ['plum-left', 'Red Plum, Left', '紅梅（左）', 'Kōbai', 'white', 1, 11, 3, 2],
    ['plum-right', 'Red Plum, Right', '紅梅（右）', 'Kōbai', 'white', 4, 11, 3, 2],
  ] },
  { en: 'The Left Wing', jp: '左の扇面', items: [
    ['sakura-left', 'White Plum, Left', '白梅（左）', 'Hakubai', 'red', 1, 1, 3, 4],
    ['chabudai', 'Low Table', 'ちゃぶ台', 'Chabudai', 'cream', 4, 1, 3, 4],
    ['origami-cream', 'Origami, Cream', '折り紙（生成）', 'Origami', 'red', 1, 5, 2, 3],
    ['origami-blue', 'Origami, Blue', '折り紙（青）', 'Origami', 'cream', 3, 5, 2, 3],
    ['origami-crane', 'Paper Crane', '折り鶴', 'Orizuru', 'black', 5, 5, 2, 3],
    ['shogi-king', 'King Piece', '王将', 'Ōshō', 'black', 1, 8, 2, 5],
    ['shogi-pawn', 'Pawn Piece', '歩兵', 'Fuhyō', 'black', 3, 8, 2, 5],
    ['top-left', 'Spinning Top, Left', '独楽（左）', 'Koma', 'white', 5, 8, 2, 5],
  ] },
  { en: 'The Right Wing & Patterns', jp: '右の扇面と文様', items: [
    ['daruma', 'Daruma', '達磨', 'Daruma', 'cream', 1, 1, 4, 5],
    ['sakura-right', 'White Plum, Right', '白梅（右）', 'Hakubai', 'red', 5, 1, 2, 5],
    ['crane-card', 'Crane Card', '鶴の札', 'Tsuru no Fuda', 'black', 1, 6, 2, 3],
    ['temari', 'Temari Ball', '手毬', 'Temari', 'white', 3, 6, 2, 3],
    ['top-right', 'Spinning Top, Right', '独楽（右）', 'Koma', 'cream', 5, 6, 2, 3],
    ['petal-1,petal-2,petal-3,petal-4', 'Falling Petals', '花びら', 'Hanabira', 'red', 1, 9, 6, 2],
    ['seigaiha', 'Wave Pattern', '青海波', 'Seigaiha', 'white', 1, 11, 3, 2],
    ['asanoha', 'Hemp-leaf Pattern', '麻の葉', 'Asanoha', 'white', 4, 11, 3, 2],
  ] },
];

const HERO = path.join(__dirname, 'hero.png');
const url = (p) => pathToFileURL(p).href;
const chip = ([name, hex]) => `<li><i style="background:${hex}"></i><span>${name}<b>${hex}</b></span></li>`;

async function panel([files, en, jp, romaji, tone, c, r, cs, rs]) {
  let art, chips = '';
  if (files === '@palette') {
    art = `<ul class="palette">${PALETTE.map(([n, h]) => `<li><i style="background:${h}"></i><span>${n}</span><b>${h}</b></li>`).join('')}</ul>`;
  } else {
    const list = files === '@lockup' ? [HERO] : files.split(',').map((f) => path.join(CUT, f + '.png'));
    const sw = files === '@lockup' ? [PALETTE[0], PALETTE[1], PALETTE[3], PALETTE[4]] : await swatches(list[0]);
    chips = `<ul class="chips">${sw.map(chip).join('')}</ul>`;
    const swatchPattern = files === 'seigaiha' || files === 'asanoha';
    art = `<div class="art${list.length > 1 ? ' row' : ''}${swatchPattern ? ' tile' : ''}${files === '@lockup' ? ' full' : ''}">` +
      list.map((f) => `<img src="${url(f)}">`).join('') + '</div>';
  }
  const accent = tone === 'cream' || tone === 'white' ? C['Dojo Red'] : C['Washi Cream'];
  return `<section style="grid-area:${r}/${c}/span ${rs}/span ${cs};--bg:${bg[tone]};--ink:${ink[tone]};--accent:${accent}">
    <header><h2>${en}</h2><p><em>${jp}</em> ${romaji}</p></header>${art}${chips}</section>`;
}

async function html(page, n) {
  const fonts = ['shippori-mincho-b1/800', 'shippori-mincho-b1/500', 'zen-kaku-gothic-new/500', 'zen-kaku-gothic-new/700']
    .map((f) => `<link rel="stylesheet" href="${url(path.join(__dirname, 'node_modules/@fontsource', f + '.css'))}">`).join('');
  const panels = (await Promise.all(page.items.map(panel))).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${fonts}<style>
  @page{size:297mm 420mm;margin:0}
  *{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{width:1122.52px;height:1587.4px;overflow:hidden;background:#15110E;font-family:'Zen Kaku Gothic New',sans-serif}
  main{width:1122.52px;height:1587.4px;padding:34px;display:flex;flex-direction:column;gap:16px}
  .top{display:flex;align-items:flex-end;justify-content:space-between;color:#F6F3EE;border-bottom:3px solid #C60C11;padding-bottom:12px}
  h1{font:800 40px/1.05 'Shippori Mincho B1',serif}
  .top p{font:500 15px 'Shippori Mincho B1',serif;color:#E6D29E;margin-top:4px;letter-spacing:.12em}
  .brand{width:190px}
  .grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(12,minmax(0,1fr));gap:10px}
  section{background:var(--bg);color:var(--ink);padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;
    clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
  h2{font:800 18px/1.15 'Shippori Mincho B1',serif;color:var(--accent)}
  header p{font-size:10.5px;letter-spacing:.04em;margin-top:1px}
  header em{font:500 12px 'Shippori Mincho B1',serif;font-style:normal;margin-right:6px}
  .art{flex:1;min-height:0;position:relative}
  .art img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
  .art.row{display:flex;gap:40px;justify-content:center}
  .art.row img{position:static;width:18%;height:100%}
  .art.tile img{object-fit:contain}
  .art.full img{object-fit:contain}
  ul{list-style:none}
  .chips{display:flex;flex-wrap:wrap;gap:4px 12px}
  .chips li{display:flex;align-items:center;gap:5px;font-size:8.5px;line-height:1.2}
  .chips i{width:18px;height:18px;border:1px solid rgba(128,118,100,.8)}
  .chips b{display:block;font-weight:700}
  .palette{flex:1;display:grid;grid-template-columns:repeat(10,1fr);gap:8px}
  .palette li{display:flex;flex-direction:column;font-size:9.5px;line-height:1.3}
  .palette i{flex:1;border:1px solid rgba(128,118,100,.8);margin-bottom:5px}
  .foot{display:flex;justify-content:space-between;color:#A98B55;font-size:10px;letter-spacing:.1em}
  </style></head><body><main>
  <div class="top"><div><h1>${page.en}</h1><p>${page.jp}</p></div><img class="brand" src="${url(path.join(CUT, 'wordmark.png'))}"></div>
  <div class="grid">${panels}</div>
  <div class="foot"><span>ZENSATION DOJO · LOGO COMPONENTS</span><span>${n} / 5</span></div>
  </main></body></html>`;
}

(async () => {
  // crop the lockup's wide margins and feather its backdrop into the page colour
  const crop = { left: 330, top: 110, width: 3200, height: 2580 };
  const feather = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3200" height="2580"><defs><filter id="f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="45"/></filter></defs><rect x="100" y="60" width="3000" height="2460" fill="#fff" filter="url(#f)"/></svg>`);
  const cropped = await sharp(LOCKUP).extract(crop).ensureAlpha().png().toBuffer();
  await sharp(cropped).composite([{ input: feather, blend: 'dest-in' }]).png().toFile(HERO);
  const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] });
  const scale = 7016 / 1122.52;
  const tab = await browser.newPage({ viewport: { width: 1123, height: 1588 }, deviceScaleFactor: scale });
  const bodies = [];
  for (let i = 0; i < pages.length; i++) {
    const doc = await html(pages[i], i + 1);
    const file = path.join(__dirname, `page-${i + 1}.html`);
    fs.writeFileSync(file, doc);
    await tab.goto(url(file), { waitUntil: 'networkidle' });
    await tab.evaluate(() => document.fonts.ready);
    const name = `${i + 1}-${pages[i].en.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    const shot = await tab.screenshot({ timeout: 180000 });
    await sharp(shot, { limitInputPixels: false }).withMetadata({ density: 600 }).png().toFile(path.join(OUT, 'pages', name + '.png'));
    await tab.pdf({ path: path.join(__dirname, `page-${i + 1}.pdf`), width: '297mm', height: '420mm', printBackground: true, pageRanges: '1' });
    bodies.push(doc);
    console.log(name);
  }
  // one 5-page PDF: each page keeps its own document inside the combined file
  const { PDFDocument } = require('pdf-lib');
  const all = await PDFDocument.create();
  for (let i = 1; i <= 5; i++) {
    const one = await PDFDocument.load(fs.readFileSync(path.join(__dirname, `page-${i}.pdf`)));
    const [p] = await all.copyPages(one, [0]);
    all.addPage(p);
  }
  fs.writeFileSync(path.join(OUT, 'logo-components-5-pages.pdf'), await all.save());
  await browser.close();
})();
