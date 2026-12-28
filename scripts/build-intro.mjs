// Crea il video di presentazione dalla mappa del campo. Uso: node scripts/build-intro.mjs (serve ffmpeg)
import {chromium} from 'playwright';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const course = JSON.parse(readFileSync(new URL('../src/course/course.json', import.meta.url)));
const out = new URL('../public/', import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), 'intro-'));
const FPS = 24, LOGO = 1.6, FRAMES = Math.round((5 + LOGO) * FPS);
const browser = await chromium.launch(), page = await browser.newPage({viewport: {width: 600, height: 600}});
await page.setContent(`<style>body{margin:0;background:#000;overflow:hidden;font-family:-apple-system,"Helvetica Neue",sans-serif;color:#fff;text-align:center}
svg{position:absolute;inset:0}#t{position:absolute;inset:0;display:grid;align-content:center;gap:10px}b{font-size:60px;letter-spacing:-1px}i{font-style:normal;font-size:30px;color:#8dff9a}</style>
<svg width="600" height="600" viewBox="0 0 600 600"></svg><img id="logo" src="data:image/webp;base64,${readFileSync(new URL('../public/logo.webp', import.meta.url)).toString('base64')}" style="position:absolute;inset:0;margin:auto;height:380px;opacity:0"><div id="t"><b>Parco de’ Medici</b><i>Golf · Roma</i></div>`);
await page.evaluate(({shapes, holes}) => {
  const lat0 = holes[0].line[0][0], kx = Math.cos(lat0 * Math.PI / 180);
  const all = holes.flatMap(h => h.line), xs = all.map(p => p[1] * kx), ys = all.map(p => -p[0]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = 530 / Math.max(x1 - x0, y1 - y0);
  const pt = p => `${(300 + (p[1] * kx - (x0 + x1) / 2) * k).toFixed(1)} ${(300 + (-p[0] - (y0 + y1) / 2) * k).toFixed(1)}`;
  const d = s => [...s.outer, ...s.inner].map(r => 'M' + r.map(pt).join('L') + 'Z').join('');
  const color = {fairway: '#2f7d3b', water: '#2f8fff', bunker: '#f0d998', green: '#8dff9a'};
  const byId = new Map(shapes.map(s => [s.id, s])), done = new Set(), svg = document.querySelector('svg');
  svg.innerHTML = holes.map((h, i) => `<g data-i="${i}">` + ['fairway', 'water', 'bunker'].flatMap(kind => h.near.map(id => byId.get(id)).filter(s => s.kind === kind && !done.has(s.id) && done.add(s.id)))
    .map(s => `<path fill="${color[s.kind]}" fill-rule="evenodd" d="${d(s)}"/>`).join('') + `<path fill="${color.green}" d="${d(byId.get(h.green))}"/></g>`).join('')
    + holes.map((h, i) => `<path data-l="${i}" pathLength="1" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="1" d="M${h.line.map(pt).join('L')}"/>`).join('')
    + holes.map((h, i) => { const [x, y] = pt(h.line.at(-1)).split(' '); return `<g data-n="${i}"><circle cx="${x}" cy="${y}" r="13" fill="${h.nine === 'blu' ? '#2f6fff' : '#fff'}"/><text x="${x}" y="${y}" dy="6" text-anchor="middle" font-size="17" font-weight="700" fill="${h.nine === 'blu' ? '#fff' : '#000'}">${h.n}</text></g>`; }).join('');
  const ease = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  window.draw = t => {
    holes.forEach((_, i) => {
      const a = 0.1 + i * 0.13;
      document.querySelector(`[data-i="${i}"]`).style.opacity = ease(t, a, a + 0.4);
      document.querySelector(`[data-l="${i}"]`).style.strokeDashoffset = 1 - ease(t, a, a + 0.5);
      document.querySelector(`[data-n="${i}"]`).style.opacity = ease(t, a + 0.2, a + 0.5);
      document.querySelector(`[data-l="${i}"]`).style.opacity = 1 - ease(t, a + 0.6, a + 0.9);
    });
    svg.style.opacity = 1 - 0.8 * ease(t, 2.9, 3.4);
    document.querySelector('#t').style.opacity = ease(t, 3, 3.6);
  };
}, course);
for (let f = 0; f < FRAMES; f++) {
  await page.evaluate(([t, logo]) => { window.draw(Math.max(0, t - logo)); document.querySelector('#logo').style.opacity = Math.min(1, t / 0.35, Math.max(0, (logo + 0.15 - t) / 0.35)); }, [f / FPS, LOGO]);
  writeFileSync(join(dir, `${String(f).padStart(3, '0')}.png`), await page.screenshot());
}
await browser.close();
const encode = (...args) => { const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%03d.png'), '-an', '-pix_fmt', 'yuv420p', ...args], {stdio: 'inherit'}); if (r.status) throw new Error('ffmpeg'); };
encode('-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryslow', '-crf', '30', '-movflags', '+faststart', out + 'intro.mp4');
rmSync(dir, {recursive: true});
