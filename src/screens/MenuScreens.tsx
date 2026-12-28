import {Button, ButtonRail, InputTextView, ListItem, Page, TextStyle, TextView, Toast, VerticalList} from '@wearables-ui-toolkit/mrbd';
import {useNavigate, useParams} from 'react-router-dom';
import {MAX_METRES, MIN_METRES, parseMetres, setMetres} from '../bag/bag';
import {MAX_HCP, ORDERS, showHcp, TEE_NAME} from '../settings';
import {NINE_NAME} from '../course/course';
import {useApp} from '../state';
import {isPhone} from './device';

export function MenuScreen() {
  const {settings, previous, goTo} = useApp();
  const navigate = useNavigate();
  return (
    <Page headerText={isPhone() ? 'Impostazioni' : 'Menu'} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="Menu">
        {!isPhone() && <ListItem title="Gioca la buca perfetta" subtitle="Colpo per colpo, fino in buca" onClick={() => navigate('/perfetta')} />}
        {!isPhone() && <ListItem title="Presentazione della buca" subtitle="Dal tee al green, con le distanze" onClick={() => navigate('/volo')} />}
        {!isPhone() && previous && <ListItem title="Buca precedente" subtitle={`${NINE_NAME[previous.nine]} ${previous.n}`} onClick={() => { goTo(previous); navigate(-1); }} />}
        <ListItem title="Il tuo HCP" subtitle={settings.hcp === null ? 'Da inserire' : showHcp(settings.hcp)} onClick={() => navigate('/profilo')} />
        <ListItem title="Sacca" subtitle="Distanze dei bastoni" onClick={() => navigate(isPhone() ? '/mia-sacca' : '/sacca')} />
        <ListItem title="Tee di partenza" subtitle={TEE_NAME[settings.tee]} onClick={() => navigate('/tee')} />
        <ListItem title="Ordine di gioco" subtitle={ORDERS.find(o => o[0] === settings.order)![1]} onClick={() => navigate('/ordine')} />
        <ListItem title="Video" subtitle="Presentazione del campo" onClick={() => navigate('/video')} />
        <ListItem title="Dati campo" subtitle="Fonti e licenza" onClick={() => navigate('/dati')} />
      </VerticalList>
    </Page>
  );
}
/** HCP sugli occhiali: con i pulsanti o a voce. */
export function HcpScreen() {
  const {settings, update} = useApp();
  const set = (v: number) => update({hcp: Math.min(MAX_HCP, Math.max(0, Math.round(v * 10) / 10)), asked: true});
  const step = (by: number) => set((settings.hcp ?? 18) + by);
  return (
    <Page headerText="Il tuo HCP">
      <div className="action-page-shell">
        <div className="club"><TextView as="p" role="status" textStyle={TextStyle.NUMERAL1}>{settings.hcp === null ? '–' : showHcp(settings.hcp)}</TextView><TextView as="p" textStyle={TextStyle.BODY2}>Serve per i colpi che ricevi e i punti</TextView></div>
        <div className="action-dock"><ButtonRail>
          <Button title="+1" ariaLabel="Aggiungi 1" onClick={() => step(1)} /><Button title="−1" ariaLabel="Togli 1" onClick={() => step(-1)} />
          <Button title="+0,1" ariaLabel="Aggiungi un decimo" onClick={() => step(0.1)} /><Button title="−0,1" ariaLabel="Togli un decimo" onClick={() => step(-0.1)} />
        </ButtonRail></div>
      </div>
    </Page>
  );
}
export function BagScreen() {
  const {bag} = useApp();
  const navigate = useNavigate();
  return (
    <Page headerText="Sacca" enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="Bastoni">
        {bag.map(c => (
          <ListItem key={c.id} title={c.name} subtitle={c.metres === null ? 'Non in sacca' : `${c.metres} m`} onClick={() => navigate(`/sacca/${c.id}`)} />
        ))}
      </VerticalList>
    </Page>
  );
}
export function ClubScreen() {
  const {bag, setBag} = useApp();
  const {id} = useParams();
  const club = bag.find(c => c.id === id) ?? bag[0];
  const set = (m: number | null) => setBag(setMetres(bag, club.id, m));
  const step = (by: number) => set((club.metres ?? club.last) + by);
  const typed = (text: string) => {
    const m = parseMetres(text);
    if (m === null) Toast.show(`Scrivi un numero da ${MIN_METRES} a ${MAX_METRES}`);
    else set(m);
  };
  return (
    <Page headerText={club.name}>
      <div className="action-page-shell">
        <div className="club">
          <TextView as="p" role="status" textStyle={TextStyle.NUMERAL1}>{club.metres === null ? 'Non in sacca' : `${club.metres} m`}</TextView>
          <InputTextView hint="Scrivi o detta i metri" actionLabel="Salva metri" onSend={typed} />
        </div>
        <div className="action-dock">
          <ButtonRail>
            <Button title="+1" ariaLabel="Aggiungi 1 metro" onClick={() => step(1)} />
            <Button title="−1" ariaLabel="Togli 1 metro" onClick={() => step(-1)} />
            <Button title="+5" ariaLabel="Aggiungi 5 metri" onClick={() => step(5)} />
            <Button title="−5" ariaLabel="Togli 5 metri" onClick={() => step(-5)} />
            <Button title={club.metres === null ? 'Rimetti in sacca' : 'Togli dalla sacca'} onClick={() => set(club.metres === null ? club.last : null)} />
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}
