// Prova l'app costruita, solo da tastiera, con posizioni simulate. Uso: npm run build && npm run e2e
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdirSync, readFileSync} from 'node:fs';
const holes = JSON.parse(readFileSync(new URL('../src/course/course.json', import.meta.url))).holes;
const shots = new URL('../.wearables-test/', import.meta.url).pathname; mkdirSync(shots, {recursive: true});
const server = await preview({preview: {port: 4199, host: '127.0.0.1'}});
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({args: ['--enable-spatial-navigation']});
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, cond ? '' : extra); if (!cond) process.exitCode = 1; };
setTimeout(() => { console.log("FAIL tempo scaduto"); process.exit(1); }, 150_000).unref();
const at = (p, accuracy = 6) => ({latitude: p[0], longitude: p[1], accuracy});
const blu4 = holes.find(h => h.nine === 'blu' && h.n === 4).line;
const near = m => { const a = blu4.at(-2), b = blu4.at(-1), d = Math.hypot((b[0] - a[0]) * 111195, (b[1] - a[1]) * 111195 * Math.cos(b[0] * Math.PI / 180)); return mix(b, a, m / d); };
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// Le parti non dipendono una dall'altra: girano insieme.
const glasses = async () => {
const ctx = await browser.newContext({viewport: {width: 600, height: 600}, permissions: ['geolocation'], geolocation: at(holes[0].line[0])});
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const settle = (ms = 700) => page.waitForTimeout(ms);
const shot = n => page.screenshot({path: `${shots}${n}.png`});
/** Sposta il fuoco con le frecce fino al comando voluto, poi preme Invio. */
async function choose(name, keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
  const label = () => page.evaluate(() => { const e = document.activeElement; return (e?.getAttribute('aria-label') || e?.innerText || '').replace(/\s+/g, ' ').trim(); });
  for (const key of ['', ...keys]) for (let i = 0; i < (key ? 14 : 1); i++) {
    if (key) { await page.keyboard.press(key); await page.waitForTimeout(90); }
    if ((await label()).startsWith(name)) { await page.keyboard.press('Enter'); await settle(); return true; }
  }
  ok(`raggiunge "${name}"`, false, await label()); return false;
}
const clipped = () => page.evaluate(() => [...document.querySelectorAll('.action-dock [class*=Button]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > 600); }).length);
const back = async () => { await page.evaluate(() => history.back()); await settle(); };

let t0 = '';
await page.goto(url); await settle(1500);
ok('video in riproduzione', await page.evaluate(() => document.querySelector('video')?.currentTime > 0.3)); await shot('11-video');
await page.waitForFunction(() => !document.querySelector('video'), null, {timeout: 16000}); await settle(); ok('dopo il video si apre la buca, con il fuoco sui comandi', /Blu 1/.test(await text()) && await page.evaluate(() => document.activeElement !== document.body));
await page.evaluate(() => localStorage.removeItem('golf-medici.video.v1')); await page.reload(); await settle(); await choose('Salta'); ok('Salta', /Blu 1/.test(await text()), await text());
await page.reload(); await settle(); ok('nello stesso giorno il video non si ripete', await page.locator('video').count() === 0);
ok('apertura senza GPS mostra la buca', /Blu 1/.test(await text()) && /GPS spento/.test(await text()), await text());
ok('comandi interi nello schermo, GPS spento', await clipped() === 0);
await choose('Attiva GPS'); await settle(1000); ok('comandi interi nello schermo, GPS acceso', await clipped() === 0);
ok('sul tee: disegno, dati e driver', /Par 4 · 363 m · Hcp 9/.test(await text()) && /Driver · 220 m/.test(await text()) && await page.locator('[data-view=intro] [data-me]').count() === 1, await text());
await shot('1-tee');
ok('sul tee: ostacoli del primo colpo', /Bunker sinistra 2\d\d–2\d\d/.test(await text()) && await page.locator('.danger-in').count() === 1, await text());
await choose('Vedi buca'); await settle(3800); t0 = await text(); ok('volo sulla buca 1: ostacoli, driver e fairway', /Blu 1 · Par 4 · Hcp 9 · 363 m/.test(t0) && /fairway è largo \d+ m/.test(t0) && /Bunker 20\d–23\d/.test(await page.evaluate(() => document.querySelector('.flight svg')?.textContent ?? '')), t0); await shot('13-volo');
await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 0.3; }); await page.waitForURL(/mappa/, {timeout: 16000}); await settle(); ok('dopo il volo resta la mappa', await page.locator('svg.hole-map image').count() === 1); await shot('14-mappa');
await back(); ok('un solo Indietro torna alla buca', /Driver · 220 m/.test(await text()), page.url());
await choose('Menu'); await choose('Gioca la buca perfetta', ['ArrowUp', 'ArrowDown']); await settle(3400); t0 = await text(); ok('buca perfetta: primo colpo annunciato', /perfetta/.test(page.url()) && /1° colpo: Driver · 220 m/.test(t0), t0); await shot('15-perfetta');
await back(); await back(); ok('dalla buca perfetta si torna alla buca', /Driver · 220 m/.test(await text()), page.url());
for (let i = 0; i < 3; i++) await choose('Dopo');
ok('buca 4', /Blu 4/.test(await text()), await text());
await ctx.setGeolocation(at(near(115))); await settle(1000);
let t = await text(); const metres = +t.match(/(\d+) m inizio/)?.[1];
ok('in gioco: numero grande e ferro', await page.locator('[data-view=play]').count() === 1 && /inizio \d+ · fondo \d+/.test(t) && /oppure/.test(t), t); await shot('2-gioco');
await ctx.setGeolocation(at(near(115), 40)); await settle(1000);
t = await text(); ok('GPS debole: nessun consiglio', /GPS debole ±40 m/.test(t) && !/oppure/.test(t) && t.includes(`${metres} m`), t); await shot('3-debole');
await ctx.setGeolocation(at(blu4.at(-1))); await settle(1000); ok('sul green', /Sei sul green/.test(await text()), await text()); await shot('9-sul-green');
await ctx.setGeolocation(at(near(60))); await settle(1000); t = await text(); ok('vicino: green ingrandito', await page.locator('[data-view=near] [data-green]').count() === 1 && /inizio \d+ · fondo \d+/.test(t), t); await shot('8-green');
await choose('Vedi buca'); await shot('10-green-intero'); ok('green a tutto schermo, senza scritte', await page.locator('[data-green]').count() === 1 && !/[a-z]/i.test(await text()), await text());
await page.keyboard.press('Enter'); await settle(); ok('Invio riporta le informazioni', /Blu 4/.test(await text()), await text());
await ctx.setGeolocation(at(blu4.at(-1), 60)); await settle(1000); ok('green con GPS debole: non lo dà per certo', !/Sei sul green/.test(await text()) && /GPS debole/.test(await text()), await text());
await ctx.setGeolocation(at([41.9, 12.5])); await settle(1000); ok('lontano dal campo', /Non sei al campo/.test(await text()), await text());
await ctx.setGeolocation(at(mix(blu4[0], blu4[1], 0.6))); await settle(800);
await choose('Vedi buca'); await shot('4-mappa'); ok('mappa con giocatore', await page.locator('svg.hole-map [data-me]').count() >= 1 && /mappa/.test(page.url()));
await back(); ok('Indietro torna alla buca', !/mappa/.test(page.url()));
await choose('Menu'); await shot('5-menu'); await choose('Sacca', ['ArrowUp', 'ArrowDown']); await shot('6-sacca');
await choose('Ferro 7', ['ArrowDown', 'ArrowUp']); await choose('Aggiungi 5 metri'); await choose('Aggiungi 1 metro'); await shot('7-bastone');
ok('ferro 7 a 146', /146 m/.test(await text()), await text());
await page.locator('textarea').fill('145 metri'); await page.locator('textarea').press('Enter'); await settle();
ok('numero dettato', /145 m/.test(await text()), await text());
await back(); await back(); await back(); ok('tre Indietro tornano alla buca', /Blu 4/.test(await text()), page.url());
for (let i = 0; i < 6; i++) await choose('Dopo'); ok('nessun fuoco perso', await page.evaluate(() => document.activeElement !== document.body)); ok('dopo la 9 arriva il Bianco', /Bianco 1/.test(await text()), await text());
await choose('Menu'); await choose('Tee di partenza', ['ArrowDown', 'ArrowUp']); await choose('Bianchi', ['ArrowUp', 'ArrowDown']); await back(); await back(); ok('tee bianchi: 415 m', /415 m/.test(await text()), await text());
await page.evaluate(() => navigator.serviceWorker.ready); await settle(500);
ok('le 36 mappe restano senza rete', await page.evaluate(async () => (await (await caches.open('golf-medici-mappe')).keys()).length) === 36, String(await page.evaluate(async () => (await (await caches.open('golf-medici-mappe')).keys()).length)));
await ctx.setOffline(true); await page.reload(); await settle(1500);
ok('senza rete riparte da Bianco 1', /Bianco 1/.test(await text()), await text());
const before = errors.length; await page.goto(url + 'volo'); await settle(1500); ok('senza rete il volo passa alla mappa', /mappa/.test(page.url()), page.url());
errors.push(...errors.splice(before).filter(e => !/ERR_FAILED|ERR_INTERNET/.test(e))); // senza rete il video non si scarica: è previsto
await page.goto(url); await settle();
await page.goto(url + 'sacca/ferro7'); await settle(); ok('la modifica è rimasta', /145 m/.test(await text()), await text());
ok('nessun errore', !errors.length, errors.join(' | '));
};
const denial = async () => {
const denied = await (await browser.newContext({viewport: {width: 600, height: 600}})).newPage();
await denied.goto(url); await denied.waitForTimeout(700); await denied.getByText('Salta').first().click(); await denied.waitForTimeout(700); await denied.getByText('Attiva GPS').first().click(); await denied.waitForTimeout(900);
ok('permesso negato', /Permesso GPS negato/.test(await denied.innerText('body')) && /Riprova/.test(await denied.innerText('body')), await denied.innerText('body'));
};
const phones = async () => {
const phone = await (await browser.newContext({viewport: {width: 390, height: 763}, hasTouch: true, isMobile: true, permissions: ['geolocation'], geolocation: at(holes[0].line[0])})).newPage();
await phone.goto(url); await phone.waitForTimeout(1500); ok('telefono: la versione si legge all\'apertura', /Versione \d\.\d\d · \d\d\/\d\d\/\d{4}/.test(await phone.innerText('.ph-intro')), await phone.innerText('.ph-intro')); ok('telefono: si apre con il logo', await phone.evaluate(() => { const i = document.querySelector('.ph-logo'); return i?.naturalWidth > 0 && i.dataset.small === 'false'; })); ok('telefono: all\'apertura parte il video del circolo', /Parco de’ Medici/.test(await phone.innerText('body')) && await phone.evaluate(() => document.querySelector('video')?.currentTime > 0.2)); await phone.screenshot({path: `${shots}17-telefono-apertura.png`}); await phone.getByRole('button', {name: 'Entra'}).tap(); await phone.waitForTimeout(600);
await phone.getByText('Benvenuto in campo').waitFor({timeout: 5000}); await phone.getByLabel('Nome').fill('Prova'); await phone.getByLabel('Il tuo HCP').fill('99'); await phone.getByRole('button', {name: 'Salva'}).tap(); ok('telefono: hcp impossibile rifiutato', /da 0 a 54/.test(await phone.innerText('.ph')));
await phone.getByLabel('Il tuo HCP').fill('18,4'); await phone.getByRole('button', {name: /La tua sacca/}).tap(); await phone.waitForTimeout(600); await phone.getByRole('button', {name: 'Ferro 7: aggiungi 5 metri'}).tap(); await phone.getByRole('button', {name: 'Sand 56°', exact: true}).tap(); ok('telefono: sacca personalizzata', await phone.getByLabel('Metri Ferro 7').inputValue() === '145' && /non in sacca/.test(await phone.innerText('.ph')));
await phone.getByRole('button', {name: 'Sacca di base'}).tap(); await phone.getByRole('button', {name: /Sicuro/}).tap(); ok('telefono: si torna alla sacca di base', await phone.getByLabel('Metri Ferro 7').inputValue() === '140' && !/non in sacca/.test(await phone.innerText('.ph'))); await phone.getByRole('button', {name: 'Fatto'}).tap(); await phone.waitForTimeout(600);
ok('telefono: profilo salvato e colpi ricevuti', /Prova\s*HCP 18,4/.test(await phone.innerText('.ph-hero')) && /ricevi un colpo/.test(await phone.innerText('.ph-rows')), await phone.innerText('.ph-hero'));
ok('telefono: si apre il menu con le nove buche', await phone.locator('.ph-card').count() === 9); await phone.screenshot({path: `${shots}16-telefono-menu.png`});
await phone.getByRole('button', {name: 'Bianco'}).tap(); await phone.waitForTimeout(200); await phone.getByRole('button', {name: /^Buca 7,/}).tap(); ok('telefono: toccando una buca parte subito il suo video', await phone.waitForFunction(() => { const v = document.querySelector('video'); return /bianco-7/.test(v?.src ?? '') && v.currentTime > 0.5; }, null, {timeout: 9000}).then(() => true, () => false)); await phone.getByRole('button', {name: 'Chiudi'}).tap(); await phone.waitForTimeout(600); ok('telefono: scheda di Bianco 7', /Bianco 7/.test(await phone.innerText('.ph')));
await phone.getByRole('button', {name: 'Buche', exact: true}).tap(); await phone.waitForTimeout(600); await phone.getByRole('button', {name: 'Blu'}).tap(); await phone.waitForTimeout(200); await phone.getByRole('button', {name: /^Buca 1,/}).tap(); await phone.waitForTimeout(700); await phone.getByRole('button', {name: 'Chiudi'}).tap(); await phone.waitForTimeout(600);
await phone.getByRole('button', {name: 'Presentazione della buca'}).tap(); await phone.waitForTimeout(3400); ok('telefono: senza GPS il video parte con le scritte', /volo/.test(phone.url()) && /Driver · 220 m/.test(await phone.innerText('body')) && await phone.locator('.flight-tag').count() > 0, await phone.innerText('body'));
await phone.touchscreen.tap(200, 300); await phone.waitForTimeout(400); ok('telefono: un tocco non chiude il video', /volo/.test(phone.url()), phone.url());
await phone.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 0.2; }); await phone.getByRole('button', {name: 'Rivedi'}).waitFor({timeout: 8000}); await phone.getByRole('button', {name: 'Gioca la buca perfetta'}).tap(); await phone.waitForTimeout(2500); ok('telefono: poi la buca perfetta', /perfetta/.test(phone.url()) && /1° colpo/.test(await phone.innerText('body')), phone.url());
await phone.getByRole('button', {name: 'Chiudi'}).tap(); await phone.waitForTimeout(600); await phone.getByRole('button', {name: 'Mappa e distanze'}).tap(); await phone.waitForTimeout(700); await phone.getByText('Attiva GPS').first().tap(); await phone.waitForTimeout(900);
const boxes = await phone.evaluate(() => [...document.querySelectorAll('.action-dock [class*=Button-module__button_]')].map(e => e.getBoundingClientRect()).map(r => [r.left, r.right, r.top + r.height / 2, r.bottom]));
ok('telefono: quattro pulsanti interi su una riga', boxes.length === 4 && boxes.every(b => b[0] >= 0 && b[1] <= 390 && b[3] <= 763 && Math.abs(b[2] - boxes[0][2]) < 4), JSON.stringify(boxes)); await phone.screenshot({path: `${shots}12-telefono.png`});
await phone.getByText('Vedi buca').first().tap(); await phone.waitForTimeout(700); ok('telefono: solo buca', /mappa/.test(phone.url()) && !/[a-z]/i.test(await phone.innerText('body')), await phone.innerText('body'));
await phone.touchscreen.tap(200, 400); await phone.waitForTimeout(700); ok('telefono: un tocco riporta le informazioni', /Driver · 220 m/.test(await phone.innerText('body')), phone.url());
// iPhone Duo: chiuso, chiuso girato, aperto, aperto girato (misure WebKit per Safari 27.1)
for (const [width, height] of [[382, 618], [618, 382], [951, 620], [620, 951]]) {
  await phone.setViewportSize({width, height}); await phone.waitForTimeout(500);
  const out = await phone.evaluate(() => [...document.querySelectorAll('.facts p, .action-dock [class*=Button-module__button_], svg.hole-map')].map(e => e.getBoundingClientRect()).filter(r => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).length);
  ok(`iPhone Duo ${width}×${height}: tutto dentro lo schermo`, out === 0, `${out} elementi fuori`);
}
};
const game = async () => {
  // La partita: «Sono qui» sul tee, dopo il tiro, sul green
  const errors = [], c = await browser.newContext({viewport: {width: 382, height: 618}, hasTouch: true, isMobile: true, permissions: ['geolocation'], geolocation: at(holes[0].line[0])}), g = await c.newPage(), tap = (name, exact = false) => g.getByRole('button', {name, exact}).first().tap(), read = () => g.innerText('.ph'), src = () => g.evaluate(() => document.querySelector('video')?.src ?? ''), wait = (ms = 700) => g.waitForTimeout(ms);
  g.on('pageerror', e => errors.push(e.message)); await g.addInitScript(() => { sessionStorage.setItem('golf-medici.video.v1', '1'); if (!localStorage.getItem('golf-medici.impostazioni.v1')) localStorage.setItem('golf-medici.impostazioni.v1', JSON.stringify({asked: true, hcp: 18})); });
  await g.goto(url); await wait(); await tap(/Inizia la partita/); await wait(); ok('gioco: prima il video della buca', /blu-1(-hd)?\.mp4$/.test(await src())); await tap('Salta'); await wait(1000);
  const start = await read(); ok('gioco: dal tee inizio, centro, fondo, bastone e difficoltà', /fondo\s*3\d\d\s*centro\s*3\d\d\s*inizio\s*3\d\d/.test(start) && /Driver/.test(start) && /facile|media|difficile/i.test(start), start);
  await tap('Sono qui'); await wait(500); ok('gioco: sul tee segna solo la partenza', await g.getByText(/^1° /).count() === 0 && await g.locator('[data-step=choose]').count() === 1);
  await wait(5500); await c.setGeolocation(at(mix(holes[0].line[0], holes[0].line[1], 0.5))); await wait(1200); ok('gioco: camminando le distanze sono da dove sei', /da dove sei ora/.test(await read()), await read());
  const t = Date.now(); await tap('Sono qui'); await g.getByText(/1° Driver/).waitFor({timeout: 16000}); const ms = Date.now() - t; ok('gioco: «Sono qui» risponde subito', ms < 1500, `${ms} ms`); await g.screenshot({path: `${shots}18-gioco.png`});
  ok('gioco: tiro misurato', /1° Driver\s*1\d\d m/.test(await read()) && /dalla palla/.test(await read()), await read());
  await tap(/Cambia il bastone/); await tap(/^Legno 5/); ok('gioco: si corregge il bastone dell’ultimo colpo', /1° Legno 5/.test(await read()), await read());
  const m = await g.locator('.ph-field-map > .hole-map').boundingBox(); await g.touchscreen.tap(m.x + m.width / 2, m.y + m.height * 0.35); await wait(300); ok('gioco: toccando la mappa si misura da lì', /dal punto scelto/.test(await read()) && /La palla è qui/.test(await read()), await read()); await tap('Annulla'); ok('gioco: annullare il punto non aggiunge colpi', /1° Legno 5/.test(await read()));
  await wait(5000); await c.setGeolocation(at(holes[0].line.at(-1))); await wait(1000); await tap('Sono qui'); await g.getByText('Sei sul green').waitFor({timeout: 16000}); await tap(/Aggiungi un putt/); await tap(/Aggiungi un putt/); await tap(/Palla in buca/); await wait(300);
  ok('gioco: buca chiusa in par, tre punti con il colpo ricevuto', /4\s*par\s*4 colpi · 3 punti/i.test(await read()), await read()); await g.reload(); await wait(); ok('gioco: la partita resta dopo la chiusura', /4 colpi · 3 punti/.test(await read()));
  await tap(/Vai alla Blu 2/); await wait(); ok('gioco: la buca dopo parte dal suo video', /blu-2/.test(await src())); await tap('Salta'); await wait(); await tap('Buche', true); await wait();
  await tap(/^Buca 5,/); await wait(); ok('gioco: scelta dal menu, la buca parte dal suo video', /blu-5/.test(await src())); await g.waitForFunction(() => document.querySelector('video')?.currentTime > 0.3); await g.evaluate(() => { const v = document.querySelector('video'); window.far = 0; v.addEventListener('timeupdate', () => { window.far = v.currentTime; }); v.dispatchEvent(new Event('waiting')); });
  await g.getByRole('button', {name: 'Sono qui'}).waitFor({timeout: 25000}); ok('gioco: il video della buca si vede fino in fondo', await g.evaluate(() => window.far > 12), String(await g.evaluate(() => window.far))); ok('gioco: finito il video si gioca da soli', /Blu 5/.test(await read()));
  await tap('Buche', true); await wait(); await tap(/^Buca 1,/); await wait(); const again = /blu-1/.test(await src()); await tap('Salta'); await wait(); ok('gioco: una buca già giocata mostra il video e poi i suoi colpi', again && /4 colpi/.test(await read()));
  await tap('Buche', true); await wait(); await tap(/Chiudi partita/); await tap(/Cancello/); await tap(/^Buca 6,/); await wait(); await tap('Chiudi'); await wait(); await tap('Buche', true); await wait(); await tap(/Inizia la partita/); await wait(); ok('gioco: comincia dalla buca 1 anche dopo averne guardata un’altra', /blu-1/.test(await src())); await tap('Salta'); await wait();
  await c.setGeolocation(at(holes.find(h => h.nine === 'bianco' && h.n === 5).line[0])); await wait(1000); await tap('Sono qui'); await g.getByText(/Sei lontano da questa buca/).waitFor({timeout: 9000}).catch(() => {}); ok('gioco: da un’altra buca avvisa e non segna colpi', /Sei lontano da questa buca/.test(await read()) && !/1° /.test(await read()), await read());
  await c.route('**/voli/*.mp4', r => r.abort()); await tap('Buche', true); await wait(); await tap(/^Buca 7,/); ok('gioco: senza rete si gioca lo stesso', await g.getByRole('button', {name: 'Sono qui'}).waitFor({timeout: 12000}).then(() => true, () => false));
  for (const [width, height] of [[382, 618], [618, 382], [951, 620], [620, 951]]) { await g.setViewportSize({width, height}); await wait(400); const out = await g.evaluate(() => [...document.querySelectorAll('.ph-panel button, .ph-top button, .ph-dist b')].map(e => e.getBoundingClientRect()).filter(r => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).length); ok(`gioco ${width}×${height}: tutto dentro lo schermo`, out === 0, `${out} fuori`); await g.screenshot({path: `${shots}19-gioco-${width}.png`}); }
  ok('gioco: nessun errore', !errors.length, errors.join(' | '));
};
const round = async () => {
  // La partita sugli occhiali, solo da tastiera
  const c = await browser.newContext({viewport: {width: 600, height: 600}, permissions: ['geolocation'], geolocation: at(holes[0].line[0])}), o = await c.newPage(), wait = (ms = 700) => o.waitForTimeout(ms), read = async () => (await o.innerText('body')).replace(/\s+/g, ' ');
  await o.addInitScript(() => { localStorage.setItem('golf-medici.video.v1', new Date().toDateString()); localStorage.setItem('golf-medici.impostazioni.v1', JSON.stringify({gps: true, hcp: 18})); });
  const press = async name => { for (const key of ['', ...Array(6).fill('ArrowLeft'), ...Array(6).fill('ArrowRight')]) { if (key) { await o.keyboard.press(key); await wait(90); } if (((await o.evaluate(() => document.activeElement?.innerText)) ?? '').trim() === name) { await o.keyboard.press('Enter'); await wait(500); return; } } ok(`occhiali: raggiunge ${name}`, false); };
  await o.goto(url); await wait(1500); await press('Sono qui'); ok('occhiali: sul tee nessun colpo', !/2° colpo/.test(await read()), await read()); await wait(5200);
  await c.setGeolocation(at(mix(holes[0].line[0], holes[0].line[1], 0.6))); await wait(1200); ok('occhiali: inizio, fondo, bastone e difficoltà', /\d+ m inizio \d+ · fondo \d+/.test(await read()) && /(Facile|Media|Difficile) · /.test(await read()), await read());
  await press('Sono qui'); ok('occhiali: tiro misurato', /Driver 1\d\d m · ora il 2° colpo/.test(await read()), await read()); await wait(5200); await c.setGeolocation(at(holes[0].line.at(-1))); await wait(1200); await press('Sono qui'); await press('Putt +1'); await press('Putt +1'); await press('In buca');
  ok('occhiali: buca chiusa con i punti', /4 colpi · par · 3 pt/.test(await read()), await read()); await o.screenshot({path: `${shots}20-occhiali-gioco.png`});
};
const slowNet = async () => {
const slow = await (await browser.newContext({viewport: {width: 390, height: 763}, hasTouch: true, isMobile: true})).newPage(); await slow.route('**/voli/*.mp4', async q => { await new Promise(z => setTimeout(z, 9500)); await q.continue(); }); await slow.addInitScript(() => sessionStorage.setItem('golf-medici.video.v1', '1')); await slow.goto(url + 'volo'); await slow.waitForTimeout(9000); ok('telefono: con la rete lenta il video aspetta', /volo/.test(slow.url()) && /Carico il video/.test(await slow.innerText('body')), slow.url());
};
await Promise.all([glasses, denial, phones, game, round, slowNet].map(f => f().catch(e => ok(f.name, false, e.message.slice(0, 600)))));
await browser.close(); await server.close(); process.exit();
