// Crea voli 3D e mappe dall'alto. Uso: node scripts/build-flights.mjs blu 1 2 3 [--mappe]
// Per ogni buca: presentazione (blu-1.mp4) e buca perfetta (blu-1-perfetta.mp4), ognuna anche in versione telefono (-hd).   (serve ffmpeg)
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createServer} from 'vite';
import sharp from 'sharp';
const mapsOnly = process.argv.includes('--mappe'), [nine, ...list] = process.argv.slice(2).filter(a => a !== '--mappe'), root = new URL('..', import.meta.url).pathname, FPS = 30, STEP = 3;
const course = JSON.parse(readFileSync(root + 'src/course/course.json')), M = 111194.93;
mkdirSync(root + 'public/voli', {recursive: true}); mkdirSync(root + 'src/maps', {recursive: true});
const server = await createServer({configFile: false, root, logLevel: 'error', cacheDir: `/tmp/golf-3d-${nine}-${list[0]}`, server: {port: 4230 + +list[0] + (nine === 'blu' ? 0 : 10), host: '127.0.0.1', hmr: false, watch: null, fs: {strict: false, allow: ['..']}}});
await server.listen();
const browser = await chromium.launch({channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
const xy = (o, p) => [(p[1] - o[1]) * M * Math.cos(o[0] * Math.PI / 180), (p[0] - o[0]) * M];
function centroid(p) { let a = 0, x = 0, y = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = xy(p[0], p[i]), [bx, by] = xy(p[0], p[i + 1]), c = ax * by - bx * ay; a += c; x += (ax + bx) * c; y += (ay + by) * c; } return [p[0][0] + y / (3 * a) / M, p[0][1] + x / (3 * a) / (M * Math.cos(p[0][0] * Math.PI / 180))]; }
for (const n of list) {
  const key = `${nine}-${n}`, h = course.holes.find(x => x.nine === nine && x.n === +n), green = course.shapes.find(s => s.id === h.green).outer[0], from = h.line[0], to = centroid(green), t0 = Date.now();
  const open = async more => {
    const p = await browser.newPage({viewport: {width: 600, height: 600}}); p.on('pageerror', e => { console.log(key, e.message); process.exitCode = 1; });
    await p.goto(`${server.resolvedUrls.local[0]}scripts/3d/index.html?dpr=2&nine=${nine}&n=${n}${more}`); await p.waitForFunction(() => window.ready, null, {timeout: 60000}); return p;
  };
  const page = await open('');
  const [gx, gy] = xy(from, to), d = Math.hypot(gx, gy), place = p => { const [x, y] = xy(from, p); return [(x * gy - y * gx) / d, -(x * gx + y * gy) / d]; };
  const frame = (pts, m) => { const q = pts.map(place), x = q.map(p => p[0]), y = q.map(p => p[1]); return [Math.min(...x) - m, Math.min(...y) - m, Math.max(...x) - Math.min(...x) + 2 * m, Math.max(...y) - Math.min(...y) + 2 * m].map(v => +v.toFixed(1)); };
  const enc = (size, crf, file) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${size}:${size}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf, '-movflags', '+faststart', file], {stdio: ['pipe', 'inherit', 'inherit']});
  if (!mapsOnly) {
  await Promise.all(['', '-perfetta'].map(async kind => {
  const extra = kind && '&perfetta=1', view = kind ? await open(extra) : page, name = key + kind;
  const story = await view.evaluate(() => window.story), FRAMES = Math.round(story.dur * FPS) + 1;
  const out = [enc(600, '30', `${root}public/voli/${name}.mp4`), enc(1080, '30', `${root}public/voli/${name}-hd.mp4`)], pages = [view, await open(extra + '&sky=1')], closed = out.map(f => new Promise((ok, no) => f.on('close', c => (c ? no(new Error('ffmpeg')) : ok()))));
  // Occhiali: fondo nero, cioè trasparente. Telefono (-hd): cielo e sfondo.
  await Promise.all(pages.map(async (p, k) => { for (let i = 0; i < FRAMES; i++) { const u = await p.evaluate(([t, dt, blur]) => { if (blur) return window.shot(t, dt); window.fly(t); return document.querySelector('canvas').toDataURL('image/jpeg', 0.95); }, [i / (FRAMES - 1), 1 / (FRAMES - 1), k]); out[k].stdin.write(Buffer.from(u.split(',')[1], 'base64')); } }));
  out.forEach(f => f.stdin.end()); await Promise.all(closed); await pages[1].close();
  writeFileSync(`${root}public/voli/${name}.json`, JSON.stringify({fps: FPS, step: STEP, ...story, cam: await view.evaluate(([f, s]) => window.track(f, s), [FRAMES, STEP])}));
  if (kind) await view.close();
  }));
  }
  const box = {buca: frame([...h.line, ...green], 55), green: frame(green, 75)};
  for (const [name, [x, y, width, height]] of Object.entries(box)) {
    const k = (name === 'buca' ? 1300 : 1250) / Math.max(width, height), w = Math.round(width * k), hh = Math.round(height * k);
    const u = await page.evaluate(a => { window.top3d(a); return document.querySelector('canvas').toDataURL('image/png'); }, {x, y, width, height, w: w * 2, h: hh * 2, from, to});
    await sharp(Buffer.from(u.split(',')[1], 'base64')).resize(w, hh).webp({quality: 72, effort: 6}).toFile(`${root}src/maps/${key}-${name}.webp`);
  }
  writeFileSync(`${root}src/maps/${key}.json`, JSON.stringify(box));
  const hidden = await page.evaluate(() => window.hidden); await page.close(); console.log(key, 'alberi tolti dalla ripresa', hidden, Math.round((Date.now() - t0) / 1000) + ' s');
}
await browser.close(); await server.close(); process.exit();
