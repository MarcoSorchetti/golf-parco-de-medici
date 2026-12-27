import {HOLES, type Nine, type Order, type Tee} from './course/course';

export type Settings = {tee: Tee; order: Order; nine: Nine; n: number; gps: boolean};
export const TEES: Tee[] = ['bianchi', 'gialli', 'neri', 'rossi'];
export const ORDERS: [Order, string][] = [['blu-bianco', 'Blu poi Bianco'], ['bianco-blu', 'Bianco poi Blu']];
export const TEE_NAME: Record<Tee, string> = {bianchi: 'Bianchi', gialli: 'Gialli', neri: 'Neri', rossi: 'Rossi'};
const KEY = 'golf-medici.impostazioni.v1';
const DEFAULTS: Settings = {tee: 'gialli', order: 'blu-bianco', nine: 'blu', n: 1, gps: false};

export function loadSettings(s: Storage): Settings {
  try {
    const v = {...DEFAULTS, ...JSON.parse(s.getItem(KEY) ?? '{}')} as Settings;
    const ok = TEES.includes(v.tee) && ['blu-bianco', 'bianco-blu'].includes(v.order) && typeof v.gps === 'boolean' && HOLES.some(h => h.nine === v.nine && h.n === v.n);
    return ok ? v : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}
export function saveSettings(s: Storage, v: Settings): void {
  try { s.setItem(KEY, JSON.stringify(v)); } catch { /* resta valido fino alla chiusura */ }
}
