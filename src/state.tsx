import {createContext, useContext, useRef, useState, type ReactNode} from 'react';
import {Toast} from '@wearables-ui-toolkit/mrbd';
import {loadBag, saveBag, type Club} from './bag/bag';
import {holesInOrder, type Hole} from './course/course';
import {useGps, type Gps} from './gps/useGps';
import {loadSettings, saveSettings, type Settings} from './settings';

type State = {
  bag: Club[];
  setBag(bag: Club[]): void;
  settings: Settings;
  update(change: Partial<Settings>): void;
  gps: Gps;
  hole: Hole;
  previous: Hole | null;
  next: Hole | null;
  goTo(hole: Hole): void;
};
const Context = createContext<State | null>(null);

export function StateProvider({children}: {children: ReactNode}) {
  const [bag, keepBag] = useState(() => loadBag(localStorage));
  const [settings, keepSettings] = useState(() => loadSettings(localStorage));
  const latest = useRef(settings); // due modifiche nello stesso istante non si cancellano a vicenda
  const tracker = useGps(settings.gps);
  const update = (change: Partial<Settings>) => {
    const value = {...latest.current, ...change};
    latest.current = value;
    keepSettings(value);
    saveSettings(localStorage, value);
  };
  const setBag = (value: Club[]) => {
    keepBag(value);
    if (!saveBag(localStorage, value)) Toast.show('Modifica non salvata');
  };
  const holes = holesInOrder(settings.order);
  const i = holes.findIndex(h => h.nine === settings.nine && h.n === settings.n);
  const gps = {...tracker, start: () => { update({gps: true}); tracker.start(); }};
  return (
    <Context.Provider value={{
      bag, setBag, settings, update, gps,
      hole: holes[i], previous: holes[i - 1] ?? null, next: holes[i + 1] ?? null,
      goTo: h => update({nine: h.nine, n: h.n}),
    }}>{children}</Context.Provider>
  );
}
export function useApp(): State {
  const value = useContext(Context);
  if (!value) throw new Error('StateProvider mancante');
  return value;
}
