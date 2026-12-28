import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Root from './App';
import {keepPictures} from './screens/pictures';
import './styles.css';
import './phone.css';

let started = false;
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root mount element');

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

// Versione nuova pronta poco dopo l'apertura: si ricarica subito, altrimenti varrà dalla prossima apertura.
if (navigator.serviceWorker?.controller) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (performance.now() < 15_000 && !/\/(volo|perfetta|gioco)$/.test(location.pathname)) location.reload(); // mai a metà di un video o del gioco
  }, {once: true});
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {
    // Senza Service Worker l'app funziona comunque con la rete.
  });
}

// Le mappe delle altre buche si scaricano dal primo comando in poi, per non rallentare l'avvio.
if (import.meta.env.PROD) {
  const keep = () => { void navigator.serviceWorker?.ready.then(keepPictures); };
  for (const name of ['keydown', 'pointerdown']) window.addEventListener(name, () => { if (!started) { started = true; keep(); } }, {once: true});
}
