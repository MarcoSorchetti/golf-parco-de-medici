import {Page} from '@wearables-ui-toolkit/mrbd';
import {useCallback, useEffect, useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {useApp} from '../state';
import {GreenMap, HoleMap} from './HoleMap';
import {useShot} from './useShot';

/** Solo il disegno, a tutto schermo. Si torna alle informazioni con Invio, un tocco o Indietro. */
export function MapScreen() {
  const {hole} = useApp();
  const {me, trusted, close} = useShot();
  const navigate = useNavigate();
  const left = useRef(false);
  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    navigate(-1);
  }, [navigate]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.repeat) leave(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [leave]);
  const Drawing = close ? GreenMap : HoleMap;
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <div className="full" onClick={leave}><Drawing hole={hole} me={me} trusted={trusted} marks /></div>
    </Page>
  );
}
