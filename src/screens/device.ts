declare const __VERSION__: string;
/** Versione pubblicata, scritta da vite.config.ts. */
export const VERSION = __VERSION__;
/** Gli occhiali sono 600 × 600: ogni altro schermo è un telefono o un computer, si usa con le dita e ha più spazio. */
/** Aperta dall'icona nella schermata Home: a tutto schermo, senza browser. */
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as {standalone?: boolean}).standalone === true;
export const isPhone = () => window.innerWidth !== 600 || window.innerHeight !== 600;
