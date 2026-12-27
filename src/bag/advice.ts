import type {Club} from './bag';

export type Advice =
  | {kind: 'empty'}
  | {kind: 'full'; main: Club; alt: Club | null}
  | {kind: 'long'; main: Club; left: number}
  | {kind: 'partial'; main: Club};

export function advise(metres: number, bag: Club[], onTee: boolean): Advice {
  const clubs = bag
    .filter((c): c is Club & {metres: number} => c.metres !== null && (onTee || c.id !== 'driver'))
    .sort((a, b) => b.metres - a.metres);
  if (!clubs.length) return {kind: 'empty'};
  const longest = clubs[0], shortest = clubs[clubs.length - 1];
  if (metres > longest.metres + 10) return {kind: 'long', main: longest, left: Math.round(metres - longest.metres)};
  if (metres < shortest.metres - 10) return {kind: 'partial', main: shortest};
  // Ordinamento stabile: a parità di differenza resta davanti il bastone più lungo.
  const [main, alt = null] = [...clubs].sort((a, b) => Math.abs(a.metres - metres) - Math.abs(b.metres - metres));
  return {kind: 'full', main, alt};
}
