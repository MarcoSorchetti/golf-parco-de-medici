import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {DEFAULT_BAG, MAX_METRES, MIN_METRES, setMetres} from '../bag/bag';
import {MAX_HCP, parseHcp, showHcp, TEE_NAME, TEES} from '../settings';
import {useApp} from '../state';
import {Icon} from './icons';
import {Shell} from './PhoneScreens';

/** Il profilo del giocatore: resta sul telefono, non serve un account. */
export function ProfileScreen() {
  const {settings, update} = useApp(), navigate = useNavigate(), fresh = !settings.asked;
  const [name, setName] = useState(settings.name), [hcp, setHcp] = useState(settings.hcp === null ? '' : showHcp(settings.hcp)), [wrong, setWrong] = useState(false);
  const save = (to: string) => {
    const v = parseHcp(hcp);
    if (hcp.trim() && v === null) { setWrong(true); return; }
    update({name: name.trim().slice(0, 24), hcp: v, asked: true}); navigate(to, {replace: true});
  };
  const step = (by: number) => { setWrong(false); setHcp(showHcp(Math.min(MAX_HCP, Math.max(0, Math.round(((parseHcp(hcp) ?? 18) + by) * 10) / 10)))); };
  return (
    <Shell className="ph-form">
      <nav className="ph-nav">{fresh ? <span /> : <button type="button" className="ph-round" aria-label="Buche" onClick={() => navigate('/', {replace: true})}><Icon name="back" /></button>}{fresh && <button type="button" className="ph-text" onClick={() => { update({asked: true}); navigate('/', {replace: true}); }}>Più tardi</button>}</nav>
      <h1>{fresh ? 'Benvenuto in campo' : 'Il tuo profilo'}</h1>
      <p className="ph-note">Con il tuo hcp l’app calcola i colpi che ricevi su ogni buca e i punti. I dati restano su questo telefono.</p>
      <label className="ph-field"><span>Nome</span><input value={name} maxLength={24} autoComplete="given-name" enterKeyHint="next" placeholder="Come ti chiami" onChange={e => setName(e.target.value)} /></label>
      <div className="ph-field"><label htmlFor="hcp">Il tuo HCP</label>
        <div className="ph-stepper"><button type="button" aria-label="Togli uno" onClick={() => step(-1)}><Icon name="minus" /></button><input id="hcp" inputMode="decimal" value={hcp} placeholder="18,0" aria-invalid={wrong} onChange={e => { setWrong(false); setHcp(e.target.value); }} /><button type="button" aria-label="Aggiungi uno" onClick={() => step(1)}><Icon name="plus" /></button></div>
        {wrong && <em role="alert">Scrivi un numero da 0 a {MAX_HCP}, per esempio 18,4</em>}
      </div>
      <div className="ph-field"><span>Tee di partenza</span><div className="ph-tabs ph-four" role="group" aria-label="Tee di partenza">{TEES.map(t => <button type="button" key={t} aria-pressed={settings.tee === t} onClick={() => update({tee: t})}>{TEE_NAME[t]}</button>)}</div></div>
      <button type="button" className="ph-line" onClick={() => save('/mia-sacca')}><Icon name="edit" /><span>La tua sacca<small>Parti dalla sacca di base e cambia i metri</small></span><Icon name="next" size={18} /></button>
      <div className="ph-dock"><button type="button" className="ph-main" onClick={() => save('/')}>Salva</button></div>
    </Shell>
  );
}
/** Tutti i bastoni in una pagina: si toglie, si rimette e si cambiano i metri. */
export function PhoneBag() {
  const {bag, setBag} = useApp(), navigate = useNavigate(), [sure, setSure] = useState(false);
  return (
    <Shell className="ph-form">
      <nav className="ph-nav"><button type="button" className="ph-round" aria-label="Profilo" onClick={() => navigate('/profilo', {replace: true})}><Icon name="back" /></button><button type="button" className="ph-text" onClick={() => { if (!sure) { setSure(true); return; } setBag(DEFAULT_BAG); setSure(false); }}>{sure ? 'Sicuro? Rimetti la base' : 'Sacca di base'}</button></nav>
      <h1>La tua sacca</h1>
      <p className="ph-note">Quanti metri fai con ogni bastone, in volo. Tocca il nome per toglierlo o rimetterlo.</p>
      <ul className="ph-bag">{bag.map(c => (
        <li key={c.id} className={c.metres === null ? 'ph-off' : ''}>
          <button type="button" className="ph-text" aria-pressed={c.metres !== null} onClick={() => setBag(setMetres(bag, c.id, c.metres === null ? c.last : null))}>{c.name}</button>
          {c.metres === null ? <small>non in sacca</small> : <div className="ph-stepper">
            <button type="button" aria-label={`${c.name}: togli 5 metri`} disabled={c.metres - 5 < MIN_METRES} onClick={() => setBag(setMetres(bag, c.id, c.metres! - 5))}><Icon name="minus" size={18} /></button>
            <input key={c.metres} inputMode="numeric" aria-label={`Metri ${c.name}`} defaultValue={c.metres} onBlur={e => { const v = Math.round(Number(e.target.value)); if (v >= MIN_METRES && v <= MAX_METRES) setBag(setMetres(bag, c.id, v)); else e.target.value = String(c.metres); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <button type="button" aria-label={`${c.name}: aggiungi 5 metri`} disabled={c.metres + 5 > MAX_METRES} onClick={() => setBag(setMetres(bag, c.id, c.metres! + 5))}><Icon name="plus" size={18} /></button>
          </div>}
        </li>))}</ul>
      <div className="ph-dock"><button type="button" className="ph-main" onClick={() => navigate('/', {replace: true})}>Fatto</button></div>
    </Shell>
  );
}
