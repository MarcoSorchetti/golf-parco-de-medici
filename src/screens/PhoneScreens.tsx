import {Page} from '@wearables-ui-toolkit/mrbd';
import {useState, type ReactNode} from 'react';
import {useNavigate, type NavigateFunction} from 'react-router-dom';
import {HOLES, holesInOrder, NINE_NAME, strokeIndex, type Hole, type Nine} from '../course/course';
import {loadGame, playedOn, saveGame, strokes, total, type Game} from '../game/game';
import {TEE_NAME} from '../settings';
import {useApp} from '../state';
import {isInstalled, VERSION} from './device';
import {holeName} from './HoleScreen';

const NINES: Nine[] = ['blu', 'bianco'];
export const poster = (h: Hole) => `${import.meta.env.BASE_URL}poster/${h.nine}-${h.n}.webp`;

/** Torna al livello superiore: sull'iPhone, aperta dalla schermata Home, l'app non ha il tasto Indietro. */
export function BackLink({to, label}: {to: string; label: string}) {
  const navigate = useNavigate();
  return <button type="button" className="ph-back" onClick={() => navigate(to, {replace: true})}><span aria-hidden="true">‹</span> {label}</button>;
}
function Shell({children}: {children: ReactNode}) {
  return <Page showHeader={false} enableSystemBarInset={false}><div className="ph">{children}</div></Page>;
}
const LATER = 'golf-medici.installa.v1';
/** Finché si usa dal browser, spiega come metterla tra le app. L'iPhone non permette di farlo con un pulsante. */
function Install() {
  const [open, setOpen] = useState(() => { try { return !isInstalled() && !sessionStorage.getItem(LATER); } catch { return !isInstalled(); } });
  if (!open) return null;
  return (
    <section className="ph-install" aria-label="Installa l’app">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="44" height="44" />
      <details>
        <summary>Usala come una vera app</summary>
        <ol><li>Tocca <b>Condividi</b> <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> nel browser</li><li>Scegli <b>Aggiungi alla schermata Home</b></li><li>Aprila dalla nuova icona</li></ol>
      </details>
      <button type="button" className="ph-small" onClick={() => { try { sessionStorage.setItem(LATER, '1'); } catch { /* tornerà */ } setOpen(false); }}>Dopo</button>
    </section>
  );
}
/** Entra nel gioco su una buca: se non è ancora cominciata, prima si vede il suo video. */
function enterHole(navigate: NavigateFunction, game: Game | null, h: Hole) {
  if (game && strokes(playedOn(game, h)) > 0) navigate('/gioco'); else navigate('/volo', {state: {game: true}});
}
/** Inizio o ripresa della partita. Una partita aperta si chiude solo dopo conferma. */
function Play({game, setGame}: {game: Game | null; setGame: (g: Game | null) => void}) {
  const {settings, hole, goTo, gps} = useApp(), navigate = useNavigate(), [sure, setSure] = useState(false);
  const order = holesInOrder(settings.order), shots = !!game && Object.values(game.holes).some(p => p.shots.length > 0);
  const begin = (h: Hole, g: Game | null) => { goTo(h); if (!g?.sim) gps.start(); enterHole(navigate, g, h); };
  if (!game) return <button type="button" className="ph-main ph-play" onClick={() => { saveGame(localStorage, {sim: false, holes: {}}); begin(order[0], null); }}>Inizia il gioco<small>Dalla buca 1: tiri, cammini, misuri</small></button>;
  const at = order.find(h => { const p = playedOn(game, h); return p.shots.length > 0 && !p.done; }) ?? (playedOn(game, hole).done ? undefined : hole) ?? order.find((h, i) => !playedOn(game, h).done && i > 0 && playedOn(game, order[i - 1]).done) ?? order[0], sum = total(game, order);
  return (
    <div className="ph-play-row">
      <button type="button" className="ph-main ph-play" onClick={() => begin(at, game)}>Riprendi il gioco<small>{holeName(at)}{sum.holes ? ` · ${sum.strokes} colpi in ${sum.holes} ${sum.holes === 1 ? 'buca' : 'buche'}` : ''}{game.sim ? ' · prova' : ''}</small></button>
      <button type="button" className="ph-main ph-plain" onClick={() => { if (shots && !sure) { setSure(true); return; } saveGame(localStorage, null); setGame(null); setSure(false); }}>{sure ? 'Cancello?' : 'Chiudi partita'}</button>
    </div>
  );
}
/** Menu iniziale del telefono: si sceglie il percorso e poi la buca. */
export function PhoneHome() {
  const {settings, update, goTo, gps} = useApp(), navigate = useNavigate(), [game, setGame] = useState(() => loadGame(localStorage));
  return (
    <Shell>
      <header className="ph-head">
        <div><h1>Parco de’ Medici</h1><small className="ph-version">Versione {VERSION}</small></div>
        <button type="button" className="ph-small" onClick={() => navigate('/menu')}>Impostazioni</button>
      </header>
      <Play game={game} setGame={setGame} />
      <Install />
      <div className="ph-tabs" role="group" aria-label="Percorso">
        {NINES.map(nine => <button key={nine} type="button" aria-pressed={settings.nine === nine} onClick={() => { if (settings.nine !== nine) update({nine, n: 1}); }}>{NINE_NAME[nine]}</button>)}
      </div>
      <p className="ph-note">{game ? 'Scegli la buca da giocare' : 'Scegli la buca'} · tee {TEE_NAME[settings.tee].toLowerCase()}</p>
      <div className="ph-grid">
        {HOLES.filter(h => h.nine === settings.nine).map(h => (
          <button key={h.n} type="button" className="ph-card" aria-label={`Buca ${h.n}, par ${h.par}, ${h.lengths[settings.tee]} metri, hcp ${strokeIndex(h, settings.order)}`} style={{backgroundImage: `linear-gradient(#0000 35%, #000c), url(${poster(h)})`}} onClick={() => { goTo(h); if (game && !game.sim) gps.start(); navigate('/volo', {state: {game: !!game}}); }}>
            <strong>{h.n}</strong><span>Par {h.par} · {h.lengths[settings.tee]} m</span><span>Hcp {strokeIndex(h, settings.order)}</span>
          </button>
        ))}
      </div>
    </Shell>
  );
}
/** Una buca sul telefono: i due video e le distanze in campo. */
export function PhoneHole() {
  const {hole, previous, next, goTo, settings} = useApp(), navigate = useNavigate();
  return (
    <Shell>
      <nav className="ph-nav">
        <BackLink to="/" label="Buche" />
        <span>
          <button type="button" className="ph-small" disabled={!previous} aria-label="Buca precedente" onClick={() => previous && goTo(previous)}>‹</button>
          <button type="button" className="ph-small" disabled={!next} aria-label="Buca successiva" onClick={() => next && goTo(next)}>›</button>
        </span>
      </nav>
      <div className="ph-hole">
        <button type="button" className="ph-poster" aria-label="Guarda la presentazione" style={{backgroundImage: `url(${poster(hole)})`}} onClick={() => navigate('/volo')}><span aria-hidden="true">▶</span></button>
        <div className="ph-body">
          <h1>{holeName(hole)}</h1>
          <p className="ph-note">Par {hole.par} · {hole.lengths[settings.tee]} m {TEE_NAME[settings.tee].toLowerCase()} · <b>hcp {strokeIndex(hole, settings.order)}</b></p>
          <button type="button" className="ph-main" onClick={() => navigate('/volo')}>Presentazione della buca</button>
          <button type="button" className="ph-main" onClick={() => navigate('/perfetta')}>Gioca la buca perfetta</button>
          <button type="button" className="ph-main ph-plain" onClick={() => navigate('/buca')}>Mappa e distanze in campo</button>
        </div>
      </div>
    </Shell>
  );
}
