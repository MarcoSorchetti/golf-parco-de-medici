import {Button, Page} from '@wearables-ui-toolkit/mrbd';
import {useEffect, useRef, useState} from 'react';
import {isPhone, VERSION} from './device';

const KEY = 'golf-medici.video.v1';
const today = () => new Date().toDateString();
/** Occhiali: solo alla prima apertura della giornata. Telefono: ogni volta che si apre l'app, ma non se la pagina si ricarica da sola. */
export function videoDue(): boolean {
  try { return isPhone() ? !sessionStorage.getItem(KEY) : localStorage.getItem(KEY) !== today(); } catch { return false; }
}
type Props = {onDone(): void};
export function IntroVideo(props: Props) {
  const [phone] = useState(isPhone);
  useEffect(() => { try { if (phone) sessionStorage.setItem(KEY, '1'); else localStorage.setItem(KEY, today()); } catch { /* si rivedrà */ } }, [phone]);
  return phone ? <PhoneIntro {...props} /> : <GlassesIntro {...props} />;
}
function GlassesIntro({onDone}: Props) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    // Senza rete o senza supporto video si passa subito all'app; un limite vale anche se si blocca a metà.
    const limit = setTimeout(onDone, started ? 8000 : 4000);
    return () => clearTimeout(limit);
  }, [started, onDone]);
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <video className="intro-video" src={import.meta.env.BASE_URL + 'intro.mp4'} autoPlay muted playsInline
        aria-label="Presentazione del campo" onPlaying={() => setStarted(true)} onEnded={onDone} onError={onDone} />
      <div className="intro-skip"><Button title="Salta" onClick={onDone} /></div>
    </Page>
  );
}
/** Apertura del telefono: riprese del campo e nome del circolo. Se il telefono blocca l'avvio automatico resta la foto, con il pulsante per partire. */
function PhoneIntro({onDone}: Props) {
  const video = useRef<HTMLVideoElement>(null), [blocked, setBlocked] = useState(false);
  const play = () => {
    const v = video.current;
    if (!v) return;
    v.muted = true; v.setAttribute('muted', '');
    v.play().then(() => setBlocked(false), (e: Error) => { if (e.name === 'NotAllowedError') setBlocked(true); });
  };
  useEffect(play, []);
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <div className="ph-intro">
        <video ref={video} src={import.meta.env.BASE_URL + 'intro-hd.mp4'} poster={import.meta.env.BASE_URL + 'poster/circolo.webp'} autoPlay muted playsInline
          aria-label="Presentazione del circolo" onEnded={onDone} onError={() => setBlocked(false)} />
        <div className="ph-title"><h1>Parco de’ Medici</h1><p>Golf · Roma</p></div>
        <div className="ph-enter">
          {blocked && <button type="button" className="ph-main" onClick={play}>▶ Guarda il video</button>}
          <button type="button" className={blocked ? 'ph-main ph-plain' : 'ph-main'} onClick={onDone}>Entra</button>
          <small className="ph-version">Versione {VERSION}</small>
        </div>
      </div>
    </Page>
  );
}
