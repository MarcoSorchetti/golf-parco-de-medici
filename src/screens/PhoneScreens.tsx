import {Page} from '@wearables-ui-toolkit/mrbd';
import type {ReactNode} from 'react';
import {useNavigate} from 'react-router-dom';
import {HOLES, NINE_NAME, strokeIndex, type Hole, type Nine} from '../course/course';
import {TEE_NAME} from '../settings';
import {useApp} from '../state';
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
/** Menu iniziale del telefono: si sceglie il percorso e poi la buca. */
export function PhoneHome() {
  const {settings, update, goTo} = useApp(), navigate = useNavigate();
  return (
    <Shell>
      <header className="ph-head">
        <h1>Parco de’ Medici</h1>
        <button type="button" className="ph-small" onClick={() => navigate('/menu')}>Impostazioni</button>
      </header>
      <div className="ph-tabs" role="group" aria-label="Percorso">
        {NINES.map(nine => <button key={nine} type="button" aria-pressed={settings.nine === nine} onClick={() => { if (settings.nine !== nine) update({nine, n: 1}); }}>{NINE_NAME[nine]}</button>)}
      </div>
      <p className="ph-note">Scegli la buca · tee {TEE_NAME[settings.tee].toLowerCase()}</p>
      <div className="ph-grid">
        {HOLES.filter(h => h.nine === settings.nine).map(h => (
          <button key={h.n} type="button" className="ph-card" aria-label={`Buca ${h.n}, par ${h.par}, ${h.lengths[settings.tee]} metri`} style={{backgroundImage: `linear-gradient(#0000 35%, #000c), url(${poster(h)})`}} onClick={() => { goTo(h); navigate('/scheda'); }}>
            <strong>{h.n}</strong><span>Par {h.par}</span><span>{h.lengths[settings.tee]} m</span>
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
          <p className="ph-note">Par {hole.par} · {hole.lengths[settings.tee]} m {TEE_NAME[settings.tee].toLowerCase()} · indice {strokeIndex(hole, settings.order)}</p>
          <button type="button" className="ph-main" onClick={() => navigate('/volo')}>Presentazione della buca</button>
          <button type="button" className="ph-main" onClick={() => navigate('/perfetta')}>Gioca la buca perfetta</button>
          <button type="button" className="ph-main ph-plain" onClick={() => navigate('/buca')}>Mappa e distanze in campo</button>
        </div>
      </div>
    </Shell>
  );
}
