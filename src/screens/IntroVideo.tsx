import {Button, Page} from '@wearables-ui-toolkit/mrbd';
import {useEffect, useState} from 'react';

const KEY = 'golf-medici.video.v1';
const today = () => new Date().toDateString();
/** Il video parte da solo solo alla prima apertura della giornata. */
export function videoDue(): boolean {
  try { return localStorage.getItem(KEY) !== today(); } catch { return false; }
}
export function IntroVideo({onDone}: {onDone(): void}) {
  const [started, setStarted] = useState(false);
  useEffect(() => { try { localStorage.setItem(KEY, today()); } catch { /* si rivedrà */ } }, []);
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
