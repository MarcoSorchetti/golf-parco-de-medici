export type Club = {id: string; name: string; metres: number | null; last: number}; // last: distanza da riprendere se torna in sacca
export const MIN_METRES = 10;
export const MAX_METRES = 350;
const KEY = 'golf-medici.sacca.v1';

export const DEFAULT_BAG: Club[] = [
  {id: 'driver', name: 'Driver', metres: 210, last: 210},
  {id: 'legno5', name: 'Legno 5', metres: 185, last: 185},
  {id: 'rescue', name: 'Rescue', metres: 170, last: 170},
  {id: 'ferro5', name: 'Ferro 5', metres: 160, last: 160},
  {id: 'ferro6', name: 'Ferro 6', metres: 150, last: 150},
  {id: 'ferro7', name: 'Ferro 7', metres: 140, last: 140},
  {id: 'ferro8', name: 'Ferro 8', metres: 130, last: 130},
  {id: 'ferro9', name: 'Ferro 9', metres: 120, last: 120},
  {id: 'pitch', name: 'Pitch', metres: 105, last: 105},
  {id: 'approach', name: 'Approach', metres: 95, last: 95},
  {id: 'sand50', name: 'Sand 50°', metres: 85, last: 85},
  {id: 'sand56', name: 'Sand 56°', metres: 70, last: 70},
];
const inRange = (m: unknown): m is number => typeof m === 'number' && Number.isInteger(m) && m >= MIN_METRES && m <= MAX_METRES;
const valid = (v: unknown): v is [number | null, number] =>
  Array.isArray(v) && v.length === 2 && (v[0] === null || inRange(v[0])) && inRange(v[1]);

/** Per ogni bastone si salvano metri e ultima distanza. Se qualcosa non torna, valgono i valori iniziali. */
export function loadBag(s: Pick<Storage, 'getItem'>): Club[] {
  try {
    const saved: unknown = JSON.parse(s.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return DEFAULT_BAG;
    const entries = Object.entries(saved);
    if (entries.some(([id, v]) => !valid(v) || !DEFAULT_BAG.some(c => c.id === id))) return DEFAULT_BAG;
    const values = new Map(entries as [string, [number | null, number]][]);
    return DEFAULT_BAG.map(c => {
      const v = values.get(c.id);
      return v ? {...c, metres: v[0], last: v[1]} : c;
    });
  } catch {
    return DEFAULT_BAG;
  }
}
export function saveBag(s: Pick<Storage, 'setItem'>, bag: Club[]): boolean {
  try {
    s.setItem(KEY, JSON.stringify(Object.fromEntries(bag.map(c => [c.id, [c.metres, c.last]]))));
    return true;
  } catch {
    return false;
  }
}
export function setMetres(bag: Club[], id: string, m: number | null): Club[] {
  const metres = m === null ? null : Math.max(MIN_METRES, Math.min(MAX_METRES, Math.round(m)));
  return bag.map(c => (c.id === id ? {...c, metres, last: metres ?? c.last} : c));
}
/** Legge un numero scritto o dettato, per esempio "145 metri". */
export function parseMetres(text: string): number | null {
  const found = text.match(/\d+/g);
  if (found?.length !== 1) return null;
  const m = Number(found[0]);
  return m >= MIN_METRES && m <= MAX_METRES ? m : null;
}
