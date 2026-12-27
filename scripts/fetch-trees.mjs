// Scarica l'altezza degli alberi intorno al campo (Meta e WRI, Global Canopy Height, CC BY 4.0) e trova le chiome.
import {fromUrl} from 'geotiff';
import {writeFileSync} from 'node:fs';
const [S, W, N, E] = [41.8092, 12.3980, 41.8184, 12.4201], R = 6378137, rad = Math.PI / 180;
const mx = lon => lon * rad * R, my = lat => Math.asinh(Math.tan(lat * rad)) * R;
const image = await (await fromUrl('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/120232221.tif')).getImage();
const [ox, oy] = image.getOrigin(), res = image.getResolution()[0];
const win = [Math.floor((mx(W) - ox) / res), Math.floor((oy - my(N)) / res), Math.ceil((mx(E) - ox) / res), Math.ceil((oy - my(S)) / res)];
const w = win[2] - win[0], rows = win[3] - win[1], h = new Float32Array(w * rows), STEP = 48;
// A pezzi e con nuovi tentativi: il server chiude le connessioni quando le richieste sono troppe.
const parts = Array.from({length: Math.ceil(rows / STEP)}, (_, i) => i * STEP);
await Promise.all(Array.from({length: 4}, async () => {
  for (let y = parts.shift(); y !== undefined; y = parts.shift()) for (let n = 1; ; n++) try {
    const [part] = await image.readRasters({window: [win[0], win[1] + y, win[2], Math.min(win[3], win[1] + y + STEP)]});
    h.set(part, y * w); break;
  } catch (e) { if (n === 5) throw e; await new Promise(r => setTimeout(r, 400 * n)); }
}));
const cell = res * Math.cos(41.814 * rad);
// Una chioma è un massimo locale; il raggio di ricerca cresce con l'altezza.
const trees = [];
for (let y = 3; y < rows - 3; y++) for (let x = 3; x < w - 3; x++) {
  const v = h[y * w + x];
  if (v < 3) continue;
  const r = Math.max(2, Math.min(5, Math.round((1.3 + v * 0.14) / cell)));
  let top = true;
  for (let j = -r; j <= r && top; j++) for (let i = -r; i <= r; i++) {
    if (!i && !j || i * i + j * j > r * r) continue;
    const u = h[(y + j) * w + x + i] ?? 0;
    if (u > v || (u === v && (j < 0 || (j === 0 && i < 0)))) { top = false; break; }
  }
  if (!top) continue;
  const X = ox + (win[0] + x + 0.5) * res, Y = oy - (win[1] + y + 0.5) * res;
  trees.push([+(Math.atan(Math.sinh(Y / R)) / rad).toFixed(6), +(X / R / rad).toFixed(6), Math.round(v)]);
}
writeFileSync(new URL('../../golf-dati/alberi.json', import.meta.url), JSON.stringify({source: 'Global Canopy Height, Meta e World Resources Institute, CC BY 4.0', trees}));
const hist = {}; trees.forEach(t => hist[t[2]] = (hist[t[2]] || 0) + 1);
console.log(w, rows, trees.length, 'alberi', JSON.stringify(hist));
