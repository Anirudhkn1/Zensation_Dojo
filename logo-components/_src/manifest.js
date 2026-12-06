const sharp = require('sharp'), fs = require('fs');
const src = fs.readFileSync('build.js', 'utf8');
const grab = (re) => eval('(' + src.match(re)[1] + ')');
const PALETTE = grab(/const PALETTE = (\[[\s\S]*?\n\]);/);
const pages = grab(/const pages = (\[[\s\S]*?\n\]);\n/);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
async function swatches(file) {
  const { data, info } = await sharp(file).ensureAlpha().resize(500, 500, { fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  const count = PALETTE.map(() => 0); let total = 0;
  for (let i = 0; i < info.width * info.height * 4; i += 4) {
    if (data[i + 3] < 200) continue;
    let best = 0, bd = 1e12;
    PALETTE.forEach(([, hex], k) => { const [r, g, b] = rgb(hex); const d = 2 * (data[i] - r) ** 2 + 4 * (data[i + 1] - g) ** 2 + 3 * (data[i + 2] - b) ** 2; if (d < bd) { bd = d; best = k; } });
    count[best]++; total++;
  }
  return count.map((n, k) => [n / total, k]).filter(([s]) => s >= 0.07).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, k]) => PALETTE[k]);
}
(async () => {
  const out = [];
  for (const p of pages) {
    const items = [];
    for (const [files, en, jp, romaji, tone, c, r, cs, rs] of p.items) {
      let chips = [];
      if (files === '@lockup') chips = [PALETTE[0], PALETTE[1], PALETTE[3], PALETTE[4]];
      else if (files !== '@palette') chips = await swatches('cut/' + files.split(',')[0] + '.png');
      items.push({ files, en, jp, romaji, tone, c, r, cs, rs, chips });
    }
    out.push({ en: p.en, jp: p.jp, items });
  }
  fs.writeFileSync('manifest.json', JSON.stringify({ PALETTE, pages: out }));
  console.log(JSON.stringify(out.map((p) => p.items.length)), fs.statSync('manifest.json').size);
})();
