import {Page} from '@wearables-ui-toolkit/mrbd';
import {useState, type ReactNode} from 'react';
import {Navigate, useNavigate, type NavigateFunction} from 'react-router-dom';
import {HOLES, holesInOrder, NINE_NAME, strokeIndex, type Hole, type Nine} from '../course/course';
import {against, loadGame, playedOn, received, saveGame, strokes, total, type Game} from '../game/game';
import {showHcp, TEE_NAME} from '../settings';
import {useApp} from '../state';
import {isInstalled, VERSION} from './device';
import {holeName} from './HoleScreen';
import {Icon} from './icons';

const NINES: Nine[] = ['blu', 'bianco'];
export const poster = (h: Hole) => `${import.meta.env.BASE_URL}poster/${h.nine}-${h.n}.webp`;

export function Shell({children, className = ''}: {children: ReactNode; className?: string}) {
  return <Page showHeader={false} enableSystemBarInset={false}><div className={`ph ${className}`}>{children}</div></Page>;
}
export function BackLink({to, label}: {to: string; label: string}) {
  const navigate = useNavigate();
  return <button type="button" className="ph-back" onClick={() => navigate(to, {replace: true})}><Icon name="back" />{label}</button>;
}
const LATER = 'golf-medici.icona.v1';
/** Come si mette l'icona nella schermata Home. Sparisce quando l'app è aperta da lì. */
function Install() {
  const [open, setOpen] = useState(() => { try { return !isInstalled() && !sessionStorage.getItem(LATER); } catch { return !isInstalled(); } });
  if (!open) return null;
  return (
    <section className="ph-install" aria-label="Installa l’app">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="40" height="40" />
      <details>
        <summary>Aggiungi alla schermata Home</summary>
        <ol><li>Tocca <b>Condividi</b> <Icon name="share" size={17} /> nel browser</li><li>Scegli <b>Aggiungi alla schermata Home</b></li><li>Aprila dalla nuova icona</li></ol>
      </details>
      <button type="button" className="ph-round" aria-label="Dopo" onClick={() => { try { sessionStorage.setItem(LATER, '1'); } catch { /* tornerà */ } setOpen(false); }}><Icon name="close" size={18} /></button>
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
  if (!game) return <button type="button" className="ph-main ph-play" onClick={() => { saveGame(localStorage, {sim: false, holes: {}}); begin(order[0], null); }}><span>Inizia la partita<small>Dalla buca 1, tee {TEE_NAME[settings.tee].toLowerCase()}</small></span><Icon name="flag" size={26} /></button>;
  const at = order.find(h => { const p = playedOn(game, h); return p.shots.length > 0 && !p.done; }) ?? (playedOn(game, hole).done ? undefined : hole) ?? order.find((h, i) => !playedOn(game, h).done && i > 0 && playedOn(game, order[i - 1]).done) ?? order[0], sum = total(game, order);
  return (
    <div className="ph-play-row">
      <button type="button" className="ph-main ph-play" onClick={() => begin(at, game)}><span>Riprendi la partita<small>{holeName(at)}{sum.holes ? ` · ${against(sum.strokes, sum.par)} dopo ${sum.holes} ${sum.holes === 1 ? 'buca' : 'buche'}` : ''}{game.sim ? ' · prova' : ''}</small></span><Icon name="flag" size={26} /></button>
      <button type="button" className="ph-main ph-plain" onClick={() => { if (shots && !sure) { setSure(true); return; } saveGame(localStorage, null); setGame(null); setSure(false); }}>{sure ? 'Cancello?' : 'Chiudi partita'}</button>
    </div>
  );
}
/** Menu iniziale del telefono: la partita, poi le buche una sotto l'altra come sullo score. */
export function PhoneHome() {
  const {settings, update, goTo, gps} = useApp(), navigate = useNavigate(), [game, setGame] = useState(() => loadGame(localStorage));
  if (!settings.asked) return <Navigate to="/profilo" replace />;
  return (
    <Shell className="ph-home">
      <header className="ph-hero" style={{backgroundImage: `url(${import.meta.env.BASE_URL}poster/circolo.webp)`}}>
        <nav>
          <button type="button" className="ph-chip" onClick={() => navigate('/profilo')}><Icon name="person" size={18} />{settings.name || 'Profilo'}{settings.hcp !== null && <b>HCP {showHcp(settings.hcp)}</b>}</button>
          <button type="button" className="ph-round" aria-label="Impostazioni" onClick={() => navigate('/menu')}><Icon name="settings" /></button>
        </nav>
        <h1>Parco de’ Medici</h1>
        <small className="ph-version">Versione {VERSION}</small>
      </header>
      <Play game={game} setGame={setGame} />
      <div className="ph-tabs" role="group" aria-label="Percorso">
        {NINES.map(nine => <button key={nine} type="button" aria-pressed={settings.nine === nine} onClick={() => { if (settings.nine !== nine) update({nine, n: 1}); }}>{NINE_NAME[nine]}</button>)}
      </div>
      <div className="ph-rows">
        {HOLES.filter(h => h.nine === settings.nine).map(h => {
          const si = strokeIndex(h, settings.order), extra = settings.hcp === null ? 0 : received(settings.hcp, si), p = game && playedOn(game, h);
          return (
            <button key={h.n} type="button" className="ph-card" aria-label={`Buca ${h.n}, par ${h.par}, ${h.lengths[settings.tee]} metri, hcp ${si}`} onClick={() => { goTo(h); if (game && !game.sim) gps.start(); navigate('/volo', {state: {game: !!game}}); }}>
              <i style={{backgroundImage: `url(${poster(h)})`}} />
              <strong>{h.n}</strong>
              <span><b>Par {h.par}</b><small>{h.lengths[settings.tee]} m</small></span>
              <span className="ph-si"><b>Hcp {si}</b><small>{p?.done ? `${strokes(p)} colpi` : extra ? `ricevi ${extra === 1 ? 'un colpo' : `${extra} colpi`}` : ''}</small></span>
            </button>
          );
        })}
      </div>
      <Install />
    </Shell>
  );
}
/** Una buca sul telefono: i due video e le distanze in campo. */
export function PhoneHole() {
  const {hole, previous, next, goTo, settings} = useApp(), navigate = useNavigate();
  return (
    <Shell className="ph-sheeted">
      <div className="ph-poster" style={{backgroundImage: `url(${poster(hole)})`}}>
        <nav className="ph-nav">
          <button type="button" className="ph-round" aria-label="Buche" onClick={() => navigate('/', {replace: true})}><Icon name="back" /></button>
          <span>
            <button type="button" className="ph-round" disabled={!previous} aria-label="Buca precedente" onClick={() => previous && goTo(previous)}><Icon name="back" /></button>
            <button type="button" className="ph-round" disabled={!next} aria-label="Buca successiva" onClick={() => next && goTo(next)}><Icon name="next" /></button>
          </span>
        </nav>
        <h1>{holeName(hole)}</h1>
      </div>
      <div className="ph-body">
        <dl className="ph-stats"><div><dt>Par</dt><dd>{hole.par}</dd></div><div><dt>Metri</dt><dd>{hole.lengths[settings.tee]}</dd></div><div><dt>Hcp</dt><dd>{strokeIndex(hole, settings.order)}</dd></div></dl>
        <button type="button" className="ph-line" onClick={() => navigate('/volo')}><Icon name="play" solid /><span>Presentazione della buca<small>Dal tee al green, con le distanze</small></span><Icon name="next" size={18} /></button>
        <button type="button" className="ph-line" onClick={() => navigate('/perfetta')}><Icon name="flag" /><span>Gioca la buca perfetta<small>Colpo per colpo, fino in buca</small></span><Icon name="next" size={18} /></button>
        <button type="button" className="ph-line" onClick={() => navigate('/buca')}><Icon name="map" /><span>Mappa e distanze in campo<small>Dalla tua posizione</small></span><Icon name="next" size={18} /></button>
      </div>
    </Shell>
  );
}
