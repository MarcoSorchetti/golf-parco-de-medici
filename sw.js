const PREFIX = 'golf-medici-';
const CACHE = PREFIX + '13t20u9';
const FILES = ["./","./assets/index-DEkbSWEf.js","./assets/index-B3k-FXFI.css"].map(f => new URL(f, self.registration.scope).href);
const MAPS = PREFIX + 'mappe';
const MAP_FILES = ["./assets/bianco-1-buca-BMNCHkVt.webp","./assets/bianco-1-green-fAQj3zmL.webp","./assets/bianco-2-buca-BNmoSIpF.webp","./assets/bianco-2-green-AnSgFoYk.webp","./assets/bianco-3-buca-DSzDqvoe.webp","./assets/bianco-3-green-BuJJYHvF.webp","./assets/bianco-4-buca-MuRQ4OLC.webp","./assets/bianco-4-green-DgLcCRW7.webp","./assets/bianco-5-buca-rBqa_0Fp.webp","./assets/bianco-5-green-mBkB2wT2.webp","./assets/bianco-6-buca-B42Xb9bC.webp","./assets/bianco-6-green-CCxfLXFy.webp","./assets/bianco-7-buca-uoJ8_UC4.webp","./assets/bianco-7-green-C7SviahS.webp","./assets/bianco-8-buca-DCyvJ6Ed.webp","./assets/bianco-8-green-C-fmSyhj.webp","./assets/bianco-9-buca-Bl8TuJJQ.webp","./assets/bianco-9-green-OwREoeSJ.webp","./assets/blu-1-buca-Cg6gmG-O.webp","./assets/blu-1-green-CWJPMQBU.webp","./assets/blu-2-buca-HmDiuoUm.webp","./assets/blu-2-green-EEvKeLTK.webp","./assets/blu-3-buca-B5VtqXc5.webp","./assets/blu-3-green-CQD6dSft.webp","./assets/blu-4-buca-C8-3zq7T.webp","./assets/blu-4-green-UfxyQiMu.webp","./assets/blu-5-buca-bAicFTnA.webp","./assets/blu-5-green-bn6wwHt7.webp","./assets/blu-6-buca-DJrp2_RW.webp","./assets/blu-6-green-C80u5cij.webp","./assets/blu-7-buca-j61mAjP2.webp","./assets/blu-7-green-Cyz0zoqR.webp","./assets/blu-8-buca-C73yK8D6.webp","./assets/blu-8-green-v_bIbHgO.webp","./assets/blu-9-buca-Dctl-dFj.webp","./assets/blu-9-green-fGhT91ek.webp"].map(f => new URL(f, self.registration.scope).href);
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
