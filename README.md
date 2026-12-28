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
- Dopo una modifica ai dati, `node scripts/build-course.mjs` rigenera `src/course/course.json`, poi vanno rifatti voli e viste dall'alto.

## Grafica 3D

- `scripts/3d/scene.js` costruisce ogni buca con i contorni OpenStreetMap e gli alberi di `../golf-dati/alberi.json` (Global Canopy Height, Meta e World Resources Institute, CC BY 4.0). `node scripts/fetch-trees.mjs` li riscarica.
- `node scripts/build-flights.mjs blu 1 2 3` crea voli (`public/voli/`) e viste dall'alto (`src/maps/`); con `--mappe` solo le viste. Serve ffmpeg.
- Due video per buca: la presentazione (`blu-1.mp4`, 13 s, comincia dalla palla sul tee, pagina `/volo`) e la buca perfetta giocata colpo per colpo (`blu-1-perfetta.mp4`, pagina `/perfetta`, dal menu).
- Cielo fotografato e alberi scansionati vengono da Poly Haven (CC0): `kloofendal_48d_partly_cloudy_puresky` (hdr 4k), `island_tree_01` e `island_tree_02` (gltf 1k), da mettere in `../modelli-3d/`. `node scripts/build-trees.mjs` alleggerisce gli alberi in `scripts/3d/alberi/`. Pini e cipressi sono disegnati.
- Le rovine romane della Blu 9 vengono da `../golf-dati/osm-rovine.json`: perimetro rilevato, muri interni illustrativi. La zona di droppaggio non c'è ancora: manca la posizione.
- `scripts/green-rialzati.json`: dislivello dei green riferito da chi gioca, stima a occhio. Non entra nel calcolo del bastone.
- I voli `-hd` (telefono) hanno cielo, foschia e alberi di sfondo che non sono quelli del posto (`?sky=1`); quelli per gli occhiali hanno il fondo nero, cioè trasparente. Il dislivello del green è disegnato più alto per farlo leggere: 1,6 volte, o 1,3 se supera un metro.
- Si muovono: vento, nuvole, acqua, bandiera, fagiani (in fondo al tee della Blu 2, segnalati da chi gioca; altrove inventati), rastrello nel bunker del green. La buca perfetta: `src/course/play.ts` sceglie i colpi (sacca iniziale, tee gialli), poi uno o due putt, diversi per ogni buca (pendenze dei green inventate). I tempi dei colpi stanno in `public/voli/*.json`. La palla è ridisegnata guardando foto di palline Titleist: nome e numero ne imitano l'aspetto; il marchio è di Acushnet, che non c'entra con questa app.
- Sono illustrativi: le altre pendenze, tipo di alberi, canne, luce. Nei voli mancano gli alberi che coprirebbero la ripresa; nelle viste dall'alto ci sono.
- Le scritte sul volo non fanno parte del video: `src/screens/FlightScreen.tsx` le calcola con il tee e la sacca del giocatore.

## Telefono e video

- Lo stesso indirizzo funziona su occhiali e telefono. Le regole per il telefono sono in `src/phone.css`. Le impostazioni non passano da un dispositivo all'altro.
- Il video parte alla prima apertura della giornata e si rivede dal menu. `node scripts/build-intro.mjs` lo rigenera dalla mappa (serve ffmpeg). Senza rete viene saltato.

## Limiti noti

- Le distanze sono in linea d'aria e risentono della precisione del GPS (±8 m nella prova sugli occhiali).
- Il controllo di struttura di Meta segnala quattro testi più grandi del consueto: distanza, bastone, "Sei sul green" e metri del bastone. Sono voluti, per leggerli in campo. Le prove nel browser di Meta sono state fatte su una copia con quei testi ridotti, senza `src/phone.css` e senza la schermata del volo, che ha più informazioni e misure proprie di quanto Meta consigli.
- La posizione viene letta solo sul dispositivo e non viene inviata a nessun server dell'app.
- Partita: `src/game/useRound.ts` è la stessa per telefono (`GameScreen.tsx`) e occhiali (`HoleScreen.tsx`); i dati restano su ciascun dispositivo. «Sono qui» risponde subito se il GPS è già buono e poi affina per 5 secondi. La difficoltà del colpo è una stima di `src/game/caddie.ts` (acqua, bunker, lunghezza, green). Gli hcp delle buche non sono stati confrontati con lo score ufficiale; i colpi ricevuti usano l'hcp del giocatore così com'è, non quello di gioco.
- Aperture: `python3 scripts/build-intro-hd.py` (telefono, dai voli) e `node scripts/build-intro.mjs` (occhiali).
- Versione: `src/versione.json`, da cambiare a ogni pubblicazione. Correzione: +0.01 (1.09 → 1.10). Novità: decina successiva (1.10 → 1.20). Cambiamento grande: numero intero successivo (2.00).
