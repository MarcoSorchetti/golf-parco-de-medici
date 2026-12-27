# Golf Parco de' Medici

App per Meta Ray-Ban Display: disegno e dati della buca, distanza dal green, bastone consigliato.

## Comandi

Da questa cartella:

- `npm install`: prepara il progetto
- `npm run dev`: apre l'app sul computer
- `npx vitest run`: prove dei calcoli
- `npm run build`, poi `npm run e2e`: prova completa con posizioni simulate
- `BASE_PATH=/golf/ npm run build`: versione per un indirizzo con sottocartella

## Dati

- Forme del campo: © OpenStreetMap contributors, licenza ODbL. Copia in `../golf-dati/`.
- Par, lunghezze e indici: `scripts/scorecard.json`, da Hole19 e GolfPass. Non è la carta ufficiale del circolo.
- Dopo una modifica ai dati, `node scripts/build-course.mjs` rigenera `src/course/course.json`.

## Telefono e video

- Lo stesso indirizzo funziona su occhiali e telefono. Le regole per il telefono sono in `src/phone.css`. Le impostazioni non passano da un dispositivo all'altro.
- Il video parte alla prima apertura della giornata e si rivede dal menu. `node scripts/build-intro.mjs` lo rigenera dalla mappa (serve ffmpeg). Senza rete viene saltato.

## Limiti noti

- Le distanze sono in linea d'aria e risentono della precisione del GPS (±8 m nella prova sugli occhiali).
- Il controllo di struttura di Meta segnala quattro testi più grandi del consueto: distanza, bastone, "Sei sul green" e metri del bastone. Sono voluti, per leggerli in campo. Le prove nel browser di Meta sono state fatte su una copia con quei testi ridotti e senza `src/phone.css`.
- La posizione viene letta solo sul dispositivo e non viene inviata a nessun server dell'app.
