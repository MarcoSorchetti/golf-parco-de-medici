import {Button, ButtonRail, Page, TextColor, TextStyle, TextView} from '@wearables-ui-toolkit/mrbd';
import {useNavigate} from 'react-router-dom';
import type {Advice} from '../bag/advice';
import {NINE_NAME, strokeIndex, type Hole} from '../course/course';
import {useApp} from '../state';
import {GreenMap, HoleMap} from './HoleMap';
import {useShot, type Shot} from './useShot';

export const holeName = (h: Hole) => `${NINE_NAME[h.nine]} ${h.n}`;

function AdviceView({advice}: {advice: Advice}) {
  if (advice.kind === 'empty') return <TextView as="p" textStyle={TextStyle.BODY2}>Imposta la sacca</TextView>;
  const {main} = advice;
  const note = advice.kind === 'long' ? `restano ${advice.left} m`
    : advice.kind === 'partial' ? 'colpo parziale'
    : advice.alt ? `oppure ${advice.alt.name} · ${advice.alt.metres} m` : null;
  return (
    <div className="advice">
      <TextView as="p" textStyle={TextStyle.HEADING2}>{`${main.name} · ${main.metres} m`}</TextView>
      {note && <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>{note}</TextView>}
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
      {!d.onGreen && <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>{`inizio ${Math.round(d.front)} · fondo ${Math.round(d.back)}`}</TextView>}
    </div>
  );
}
export function HoleScreen() {
  const {hole, previous, next, goTo, settings, gps} = useApp();
  const shot = useShot();
  const navigate = useNavigate();
  const facts = [`Par ${hole.par}`, `${hole.lengths[settings.tee]} m`, `Indice ${strokeIndex(hole, settings.order)}`];
  const idle = gps.state === 'denied' || gps.state === 'error';
  const [first, act] = gps.state === 'off' ? ['Attiva GPS', gps.start]
    : idle ? ['Riprova', gps.start]
    : shot.advice?.kind === 'empty' ? ['Sacca', () => navigate('/sacca')]
    : ['Solo buca', () => navigate('/mappa')];
  const view = shot.close ? 'near' : shot.playing ? 'play' : 'intro';
  return (
    <Page headerText={holeName(hole)} headerMetadata={facts[0]}>
      <div className="action-page-shell">
        <div className={view} data-view={view}>
          {!shot.playing && <HoleMap hole={hole} me={shot.me} trusted={shot.trusted} />}
          {shot.close && <GreenMap hole={hole} me={shot.me} trusted={shot.trusted} />}
          <div className="facts">
            {!shot.playing && <TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>{facts.slice(1).join(' · ')}</TextView>}
            <Distance shot={shot} />
            {shot.advice && <AdviceView advice={shot.advice} />}
            <TextView as="p" role="status" textStyle={TextStyle.META1} textColor={shot.trusted ? TextColor.SECONDARY : TextColor.PRIMARY}>{shot.status}</TextView>
          </div>
        </div>
        <div className="action-dock">
          <ButtonRail>
            <Button title={first} onClick={act} />
            <Button title="Dopo" disabled={!next} onClick={() => next && goTo(next)} />
            <Button title="Prima" disabled={!previous} onClick={() => previous && goTo(previous)} />
            <Button title="Menu" onClick={() => navigate('/menu')} />
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}
