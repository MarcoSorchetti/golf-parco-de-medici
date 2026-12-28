import {Button, ButtonRail, Page, TextColor, TextStyle, TextView} from '@wearables-ui-toolkit/mrbd';
import {useNavigate} from 'react-router-dom';
import type {Advice} from '../bag/advice';
import {NINE_NAME, strokeIndex, type Hole} from '../course/course';
import {against, result} from '../game/game';
import {useRound} from '../game/useRound';
import {useApp} from '../state';
import {isPhone as roomy} from './device';
import {GreenMap, HoleMap} from './HoleMap';
import type {Hazard} from '../course/hazards';
import {useShot, type Shot} from './useShot';

export const holeName = (h: Hole) => `${NINE_NAME[h.nine]} ${h.n}`;

function AdviceView({advice, brief}: {advice: Advice; brief: boolean}) {
  if (advice.kind === 'empty') return <TextView as="p" textStyle={TextStyle.BODY2}>Imposta la sacca</TextView>;
  const {main} = advice;
  const note = advice.kind === 'long' ? `restano ${advice.left} m`
    : advice.kind === 'partial' ? 'colpo parziale'
    : advice.alt ? `oppure ${advice.alt.name} · ${advice.alt.metres} m` : null;
  return (
    <div className="advice">
      <TextView as="p" textStyle={TextStyle.HEADING2}>{`${main.name} · ${main.metres} m`}</TextView>
      {note && !brief && <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>{note}</TextView>}
    </div>
  );
}
function Dangers({list}: {list: Hazard[]}) {
  return (
    <div className="dangers">
      {list.map((h, i) => (
        <TextView key={i} as="p" className={h.reach === 'in' ? 'danger-in' : ''} textStyle={TextStyle.BODY2} textColor={h.reach === 'in' ? TextColor.PRIMARY : TextColor.SECONDARY}>
          {`${h.kind} ${h.side === 'centro' ? 'davanti' : h.side} ${h.near}–${h.far}`}
        </TextView>
      ))}
    </div>
  );
}
function Distance({shot}: {shot: Shot}) {
  const d = shot.distances;
  if (!d) return null;
  if (d.onGreen && shot.trusted) return <TextView as="p" textStyle={TextStyle.HEADING1}>Sei sul green</TextView>;
  const color = shot.trusted ? TextColor.PRIMARY : TextColor.SECONDARY;
  return (
    <div className={shot.trusted ? 'distance' : 'distance distance-doubtful'}>
      <TextView as="p" className="distance-value" textStyle={TextStyle.NUMERAL1} textColor={color}>{`${Math.round(d.centre)} m`}</TextView>
      {!d.onGreen && !shot.dangers.length && <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>{`inizio ${Math.round(d.front)} · fondo ${Math.round(d.back)}`}</TextView>}
    </div>
  );
}

/** Sugli occhiali: a che punto è la buca, in una riga. */
function roundLine(r: ReturnType<typeof useRound>, par: number): string {
  if (r.problem) return r.problem;
  if (r.gauge.measuring) return 'Cerco la posizione…';
  if (r.step === 'done') return `${r.n} colpi · ${result(r.n, par)}${r.earned === null ? '' : ` · ${r.earned} pt`} · totale ${against(r.sum.strokes, r.sum.par)}`;
  if (r.step === 'green') return `Sul green · ${r.p.putts} putt`;
  return r.last?.metres !== undefined ? `${r.last.club} ${r.last.metres} m · ora il ${r.p.shots.length + 1}° colpo` : '';
}
export function HoleScreen() {
  const {hole, previous, next, goTo, settings, gps} = useApp();
  const shot = useShot();
  const navigate = useNavigate();
  const r = useRound(), line = roomy() ? '' : roundLine(r, hole.par), playable = !roomy() && gps.state === 'ok';
  const facts = [`Par ${hole.par}`, `${hole.lengths[settings.tee]} m`, `Hcp ${strokeIndex(hole, settings.order)}`];
  const idle = gps.state === 'denied' || gps.state === 'error';
  const [first, act] = gps.state === 'off' ? ['Attiva GPS', gps.start]
    : idle ? ['Riprova', gps.start]
    : shot.advice?.kind === 'empty' ? ['Sacca', () => navigate('/sacca')]
    : ['Vedi buca', () => navigate(shot.playing || roomy() ? '/mappa' : '/volo')];
  const view = shot.close ? 'near' : shot.playing && !roomy() ? 'play' : 'intro';
  return (
    <Page headerText={holeName(hole)} headerMetadata={view === 'intro' ? facts.join(' · ') : facts[0]}>
      <div className="action-page-shell">
        <div className={view} data-view={view}>
          {view === 'intro' && <HoleMap hole={hole} me={shot.me} trusted={shot.trusted} marks={roomy()} />}
          {shot.close && <GreenMap hole={hole} me={shot.me} trusted={shot.trusted} />}
          <div className="facts">
            <Distance shot={shot} />
            {shot.advice && <AdviceView advice={shot.advice} brief={shot.dangers.length > 0} />}
            {shot.dangers.length > 0 && <Dangers list={shot.dangers} />}
            {shot.advice && !shot.dangers.length && <TextView as="p" className={r.advice.level === 'difficile' ? 'danger-in' : ''} textStyle={TextStyle.BODY2}>{`${r.advice.level[0].toUpperCase()}${r.advice.level.slice(1)} · ${r.advice.why}`}</TextView>}
            <TextView as="p" role="status" textStyle={TextStyle.META1} textColor={shot.trusted && !line ? TextColor.SECONDARY : TextColor.PRIMARY}>{line || shot.status}</TextView>
          </div>
        </div>
        <div className="action-dock">
          <ButtonRail>
            {playable && r.step === 'done' ? <Button title="Annulla" onClick={r.back} />
              : playable && r.step === 'green' ? <><Button title="Putt +1" onClick={() => r.set({...r.p, putts: r.p.putts + 1})} /><Button title="In buca" onClick={() => r.set({...r.p, done: true})} /></>
              : playable ? <Button title="Sono qui" disabled={r.gauge.measuring} onClick={r.here} /> : null}
            {!(playable && r.step === 'green') && <Button title={playable && first === 'Vedi buca' ? 'Mappa' : first} ariaLabel={first} onClick={act} />}
            <Button title="Dopo" disabled={!next} onClick={() => next && goTo(next)} />
            {!playable && <Button title="Prima" disabled={!previous} onClick={() => previous && goTo(previous)} />}
            {roomy() ? <Button title="Video" ariaLabel="Torna ai video della buca" onClick={() => navigate('/scheda', {replace: true})} /> : <Button title="Menu" onClick={() => navigate('/menu')} />}
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}
