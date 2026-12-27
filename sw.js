const PREFIX = 'golf-medici-';
const CACHE = PREFIX + '13tuve2';
const FILES = ["./","./assets/index-DSofSIsZ.js","./assets/index-B4D7rl_S.css"].map(f => new URL(f, self.registration.scope).href);
const MAPS = PREFIX + 'mappe';
const MAP_FILES = ["./assets/bianco-1-buca-DB8Hz_9l.webp","./assets/bianco-1-green-DayzNbMD.webp","./assets/bianco-2-buca-Kk4o-D9I.webp","./assets/bianco-2-green-CPvHDZ2c.webp","./assets/bianco-3-buca-CdzassFh.webp","./assets/bianco-3-green-BO0s3uni.webp","./assets/bianco-4-buca-CwYevJP3.webp","./assets/bianco-4-green-AEotGTW4.webp","./assets/bianco-5-buca-CtmEjKVF.webp","./assets/bianco-5-green-BYjT2LLl.webp","./assets/bianco-6-buca-ChHqw8hk.webp","./assets/bianco-6-green-ZkHZpLRJ.webp","./assets/bianco-7-buca-DMSw9243.webp","./assets/bianco-7-green-BmaCTZAh.webp","./assets/bianco-8-buca-4YNMNtz3.webp","./assets/bianco-8-green-BkcSYlCs.webp","./assets/bianco-9-buca-Kn6Qm6AO.webp","./assets/bianco-9-green-DGah0BI3.webp","./assets/blu-1-buca-BwpHzGjT.webp","./assets/blu-1-green-DIT73pd3.webp","./assets/blu-2-buca-DTkQxMnE.webp","./assets/blu-2-green-BSfKHO71.webp","./assets/blu-3-buca-gUBsCdqM.webp","./assets/blu-3-green-JwmD5hlU.webp","./assets/blu-4-buca-CocNnz2-.webp","./assets/blu-4-green-DXzzpEwA.webp","./assets/blu-5-buca-IgeCdDon.webp","./assets/blu-5-green-D1W_PMLf.webp","./assets/blu-6-buca-CNdaDj4C.webp","./assets/blu-6-green-DeDZpAlh.webp","./assets/blu-7-buca-CkUftrXD.webp","./assets/blu-7-green-B2e_Glx4.webp","./assets/blu-8-buca-myolkuc_.webp","./assets/blu-8-green-Dh7t46MD.webp","./assets/blu-9-buca-BoT5y6n4.webp","./assets/blu-9-green-CTbdOW1K.webp"].map(f => new URL(f, self.registration.scope).href);
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(names => Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE && n !== MAPS).map(n => caches.delete(n))))
    .then(() => caches.open(MAPS)).then(c => c.keys().then(old => Promise.all(old.filter(r => !MAP_FILES.includes(r.url)).map(r => c.delete(r))))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (MAP_FILES.includes(url.href)) {
    e.respondWith(caches.open(MAPS).then(c => c.match(url.href).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(url.href, r.clone()); return r; }))));
    return;
  }
  const key = e.request.mode === 'navigate' ? FILES[0] : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, {ignoreVary: true})).then(hit => hit || fetch(e.request)));
});
