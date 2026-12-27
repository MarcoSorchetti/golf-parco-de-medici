import type {Hole} from '../course/course';

type Box = [number, number, number, number];
export type Picture = {url: string; box: Box};
const urls = import.meta.glob<string>('../maps/*.webp', {eager: true, query: '?url', import: 'default'});
const boxes = import.meta.glob<{buca: number[]; green: number[]}>('../maps/*.json', {eager: true, import: 'default'});

/** Vista 3D dall'alto di una buca o del suo green, con il riquadro in metri. */
export function picture(hole: Hole, name: 'buca' | 'green'): Picture {
  const key = `../maps/${hole.nine}-${hole.n}`;
  return {url: urls[`${key}-${name}.webp`], box: boxes[`${key}.json`][name] as Box};
}
/** Scarica tutte le mappe con calma, così restano disponibili senza rete. */
export async function keepPictures(): Promise<void> {
  for (const url of Object.values(urls)) try { await fetch(url); } catch { return; }
}
