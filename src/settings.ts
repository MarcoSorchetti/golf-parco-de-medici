import {HOLES, type Nine, type Order, type Tee} from './course/course';

export type Settings = {tee: Tee; order: Order; nine: Nine; n: number; gps: boolean; /** Profilo, solo su questo dispositivo. */ name: string; hcp: number | null; /** Il profilo è già stato chiesto. */ asked: boolean};
export const MAX_HCP = 54;
/** Legge un hcp scritto a mano, con la virgola o il punto. */
export function parseHcp(text: string): number | null {
  const v = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(v) && v >= 0 && v <= MAX_HCP ? Math.round(v * 10) / 10 : null;
}
export const showHcp = (v: number) => String(v).replace('.', ',');
export const TEES: Tee[] = ['bianchi', 'gialli', 'neri', 'rossi'];
export const ORDERS: [Order, string][] = [['blu-bianco', 'Blu poi Bianco'], ['bianco-blu', 'Bianco poi Blu']];
export const TEE_NAME: Record<Tee, string> = {bianchi: 'Bianchi', gialli: 'Gialli', neri: 'Neri', rossi: 'Rossi'};
const KEY = 'golf-medici.impostazioni.v1';
const DEFAULTS: Settings = {tee: 'gialli', order: 'blu-bianco', nine: 'blu', n: 1, gps: false, name: '', hcp: null, asked: false};

export function loadSettings(s: Storage): Settings {
  try {
    const v = {...DEFAULTS, ...JSON.parse(s.getItem(KEY) ?? '{}')} as Settings;
    const ok = TEES.includes(v.tee) && ['blu-bianco', 'bianco-blu'].includes(v.order) && typeof v.gps === 'boolean' && typeof v.name === 'string' && (v.hcp === null || (typeof v.hcp === 'number' && v.hcp >= 0 && v.hcp <= MAX_HCP)) && HOLES.some(h => h.nine === v.nine && h.n === v.n);
    return ok ? v : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}
export function saveSettings(s: Storage, v: Settings): void {
  try { s.setItem(KEY, JSON.stringify(v)); } catch { /* resta valido fino alla chiusura */ }
}
