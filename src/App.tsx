import {App} from '@wearables-ui-toolkit/mrbd';
import {ReactRouterNavigationProvider, ReactRouterPageTransition} from '@wearables-ui-toolkit/mrbd/react-router';
import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {HoleScreen} from './screens/HoleScreen';
import {MapScreen} from './screens/MapScreen';
import {OrderScreen, TeeScreen} from './screens/ChoiceScreens';
import {DataScreen} from './screens/DataScreen';
import {BagScreen, ClubScreen, MenuScreen} from './screens/MenuScreens';
import {StateProvider} from './state';

export default function Root() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ReactRouterNavigationProvider>
        <App>
          <StateProvider>
            <ReactRouterPageTransition>
              {({location}) => (
                <Routes location={location}>
                  <Route path="/mappa" element={<MapScreen />} />
                  <Route path="/menu" element={<MenuScreen />} />
                  <Route path="/tee" element={<TeeScreen />} />
                  <Route path="/ordine" element={<OrderScreen />} />
                  <Route path="/sacca" element={<BagScreen />} />
                  <Route path="/sacca/:id" element={<ClubScreen />} />
                  <Route path="/dati" element={<DataScreen />} />
                  <Route path="*" element={<HoleScreen />} />
                </Routes>
              )}
            </ReactRouterPageTransition>
          </StateProvider>
        </App>
      </ReactRouterNavigationProvider>
    </BrowserRouter>
  );
}
