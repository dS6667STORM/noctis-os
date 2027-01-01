// Rebuilds site/assets/desktop/games.json, the list the Games app shows.
//   node tools/update-games.js [pages]
// The games come from GamePix, which offers them for other sites to embed. Best-rated first.
const fs = require('fs'), path = require('path');
const pages = +process.argv[2] || 32, out = path.join(__dirname, '../site/assets/desktop/games.json');
const SKIP = /\b(sexy|strip|hentai|adult|18\+|casino|slots?|betting|poker|gambl)/i;
(async () => {
  const seen = new Set(), cats = [], list = [];
  const grab = async (n, tries = 3) => {
    try { return (await (await fetch(`https://feeds.gamepix.com/v2/json/?order=quality&page=${n}&pagination=96&sid=1`, { signal: AbortSignal.timeout(15000) })).json()).items; }
    catch (e) { if (tries) return grab(n, tries - 1); throw e; }
  };
  const got = []; let next = 1;
  await Promise.all([...Array(8)].map(async () => { while (next <= pages) { const n = next++; got[n] = await grab(n); } }));
  for (const g of got.flat()) {
    if (!g || seen.has(g.namespace) || SKIP.test(g.title)) continue;
    if (g.url !== `https://play.gamepix.com/${g.namespace}/embed?sid=1` || !g.banner_image.startsWith(`https://img.gamepix.com/games/${g.namespace}/cover/${g.namespace}.png`)) continue;
    seen.add(g.namespace);
    let c = cats.indexOf(g.category); if (c < 0) c = cats.push(g.category) - 1;
    list.push([g.title.trim(), g.namespace, c, g.orientation === 'portrait' ? 1 : 0]);
  }
  fs.writeFileSync(out, JSON.stringify({ made: new Date().toISOString().slice(0, 10), cats, games: list }));
  const n = {}; list.forEach(g => { n[cats[g[2]]] = (n[cats[g[2]]] || 0) + 1; });
  console.log(list.length + ' games, ' + Math.round(fs.statSync(out).size / 1024) + ' KB'); console.log(Object.entries(n).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
})();
