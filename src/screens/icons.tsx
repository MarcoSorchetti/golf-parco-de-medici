const PATHS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', down: 'M6 9.5l6 6 6-6',
  play: 'M8 5.5v13l10.5-6.5z', undo: 'M9 7L4.5 11.5 9 16M5 11.5h9a5 5 0 010 10h-2.5',
  target: 'M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M12 6.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11z', flag: 'M7 21.5V3l10.5 4L7 11M3.5 21.5h7',
  drop: 'M12 3.5s6 6.4 6 10.6a6 6 0 01-12 0C6 9.9 12 3.5 12 3.5z', settings: 'M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9M15 5.2v4.6M9 14.2v4.6',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  share: 'M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2', edit: 'M4 20h4L19 9l-4-4L4 16z', map: 'M9 4L3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5zM9 4v13M15 6.5v13',
};
export type IconName = keyof typeof PATHS;
/** Icone a tratto, tutte dello stesso spessore. */
export function Icon({name, size = 22, solid = false}: {name: IconName; size?: number; solid?: boolean}) {
  return <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={PATHS[name]} fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
