import {Button, ButtonRail, Page} from '@wearables-ui-toolkit/mrbd';
import {useApp} from '../state';
import {HoleMap} from './HoleMap';
import {holeName} from './HoleScreen';
import {useShot} from './useShot';

export function MapScreen() {
  const {hole, previous, next, goTo} = useApp();
  const {me, distances, trusted, status} = useShot();
  const metadata = trusted && distances ? `${Math.round(distances.centre)} m` : status;
  return (
    <Page headerText={holeName(hole)} headerMetadata={metadata}>
      <div className="action-page-shell">
        <HoleMap hole={hole} me={me} trusted={trusted} aspect={1.4} />
        <div className="action-dock">
          <ButtonRail>
            <Button title="Dopo" disabled={!next} onClick={() => next && goTo(next)} />
            <Button title="Prima" disabled={!previous} onClick={() => previous && goTo(previous)} />
          </ButtonRail>
        </div>
      </div>
    </Page>
  );
}
