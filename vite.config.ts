import {execSync} from 'node:child_process';
import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';

/** Crea sw.js con l'elenco dei file prodotti: dopo la prima apertura l'app parte senza rete. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const names = Object.keys(bundle).filter(f => f !== 'index.html');
      // Le mappe si scaricano con calma dopo l'avvio e restano anche tra una versione e l'altra.
      const maps = names.filter(f => f.endsWith('.webp')), files = names.filter(f => !f.endsWith('.webp'));
      let hash = 5381;
      for (const item of Object.values(bundle)) {
        const text = item.type === 'chunk' ? item.code : String(item.source);
        for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
      }
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const PREFIX = 'golf-medici-';
const CACHE = PREFIX + '${hash.toString(36)}';
const FILES = ${JSON.stringify(['./', ...files.map(f => './' + f)])}.map(f => new URL(f, self.registration.scope).href);
const MAPS = PREFIX + 'mappe';
const MAP_FILES = ${JSON.stringify(maps.map(f => './' + f))}.map(f => new URL(f, self.registration.scope).href);
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(names => Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE && n !== MAPS).map(n => caches.delete(n))))
    .then(() => caches.open(MAPS)).then(c => c.keys().then(old => Promise.all(old.filter(r => !MAP_FILES.includes(r.url)).map(r => c.delete(r))))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.mp4')) return; // i video li chiede direttamente il telefono, a pezzi
  if (MAP_FILES.includes(url.href)) {
    e.respondWith(caches.open(MAPS).then(c => c.match(url.href).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(url.href, r.clone()); return r; }))));
    return;
  }
  const key = e.request.mode === 'navigate' ? FILES[0] : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, {ignoreVary: true})).then(hit => hit || fetch(e.request)));
});
`,
      });
    },
  };
}

/** Numero che cresce a ogni modifica salvata, più il giorno e l'ora in cui è stata preparata: per esempio "1.09 · 28/12/2026, 02:10". */
function version(): string {
  let n = '';
  try { n = `1.${execSync('git rev-list --count HEAD', {stdio: ['ignore', 'pipe', 'ignore']}).toString().trim().padStart(2, '0')} · `; } catch { /* senza git resta la data */ }
  return n + new Date().toLocaleString('it-IT', {timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
}

declare const process: {env: Record<string, string | undefined>};

export default defineConfig({
  // Percorso di pubblicazione, per esempio BASE_PATH=/golf/ npm run build
  base: process.env.BASE_PATH ?? '/',
  define: {__VERSION__: JSON.stringify(version())},
  plugins: [react(), offline()],
});
