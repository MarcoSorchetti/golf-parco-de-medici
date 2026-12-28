import {App} from '@wearables-ui-toolkit/mrbd';
import {ReactRouterNavigationProvider, ReactRouterPageTransition} from '@wearables-ui-toolkit/mrbd/react-router';
import {useCallback, useState, type ReactNode} from 'react';
import {BrowserRouter, Route, Routes, useNavigate} from 'react-router-dom';
import {HoleScreen} from './screens/HoleScreen';
import {FlightScreen} from './screens/FlightScreen';
import {MapScreen} from './screens/MapScreen';
import {OrderScreen, TeeScreen} from './screens/ChoiceScreens';
import {DataScreen} from './screens/DataScreen';
import {BagScreen, ClubScreen, HcpScreen, MenuScreen} from './screens/MenuScreens';
import {IntroVideo, videoDue} from './screens/IntroVideo';
import {GameScreen} from './screens/GameScreen';
import {StateProvider} from './state';
import {isPhone} from './screens/device';
import {BackLink, PhoneHole, PhoneHome} from './screens/PhoneScreens';
import {PhoneBag, ProfileScreen} from './screens/ProfileScreen';

function Opening({children}: {children: ReactNode}) {
  const [playing, setPlaying] = useState(videoDue);
  const done = useCallback(() => setPlaying(false), []);
  return playing ? <IntroVideo onDone={done} /> : children;
}
/** Sul telefono le pagine di servizio hanno sempre un ritorno visibile. */
const UP: [RegExp, string, string][] = [[/^\/menu/, '/', 'Buche'], [/^\/sacca\/./, '/sacca', 'Sacca'], [/^\/(tee|ordine|sacca|dati)/, '/menu', 'Impostazioni']];
function PhoneBack({path}: {path: string}) {
  const up = isPhone() && UP.find(u => u[0].test(path));
  return up ? <div className="ph-up"><BackLink to={up[1]} label={up[2]} /></div> : null;
}
function VideoScreen() {
  const navigate = useNavigate();
  const done = useCallback(() => navigate(-1), [navigate]);
  return <IntroVideo onDone={done} />;
}

export default function Root() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ReactRouterNavigationProvider>
        <App>
          <StateProvider>
            <Opening><ReactRouterPageTransition>
              {({location}) => (<>
                <Routes location={location}>
                  <Route path="/mappa" element={<MapScreen />} />
                  <Route path="/volo" element={<FlightScreen key="volo" />} />
                  <Route path="/perfetta" element={<FlightScreen key="perfetta" perfect />} />
                  <Route path="/menu" element={<MenuScreen />} />
                  <Route path="/tee" element={<TeeScreen />} />
                  <Route path="/ordine" element={<OrderScreen />} />
                  <Route path="/sacca" element={<BagScreen />} />
                  <Route path="/sacca/:id" element={<ClubScreen />} />
                  <Route path="/dati" element={<DataScreen />} />
                  <Route path="/video" element={<VideoScreen />} />
                  <Route path="/scheda" element={<PhoneHole />} />
                  <Route path="/profilo" element={isPhone() ? <ProfileScreen /> : <HcpScreen />} />
                  <Route path="/mia-sacca" element={<PhoneBag />} />
                  <Route path="/gioco" element={<GameScreen />} />
                  <Route path="/buca" element={<HoleScreen />} />
                  <Route path="*" element={isPhone() ? <PhoneHome /> : <HoleScreen />} />
                </Routes>
                <PhoneBack path={location.pathname} />
              </>)}
            </ReactRouterPageTransition></Opening>
          </StateProvider>
        </App>
      </ReactRouterNavigationProvider>
    </BrowserRouter>
  );
}
