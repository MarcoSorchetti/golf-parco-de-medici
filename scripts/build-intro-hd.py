#!/usr/bin/env python3
"""Video di apertura del telefono: spezzoni dei voli in dissolvenza. Scrive anche src/screens/intro-cuts.ts. Serve ffmpeg."""
import pathlib, subprocess
R = pathlib.Path(__file__).resolve().parent.parent
FADE = .4
# (volo, inizio, durata, buca da mostrare)
CLIPS = [('blu-9', 0, 2.6, None), ('blu-7', 5.6, 2.6, 'blu-7'), ('blu-9', 5.2, 2.4, 'blu-9'), ('bianco-6', 6, 2.6, 'bianco-6'), ('blu-4', 7.2, 2.4, 'blu-4'),
         ('bianco-7', 5.2, 2.4, 'bianco-7'), ('blu-6', 7, 2.4, 'blu-6'), ('bianco-4', 8, 2.4, 'bianco-4'), ('blu-5', 8, 2.4, 'blu-5'), ('bianco-9', 8.6, 3.4, 'bianco-9')]
cmd, graph, off, prev, cuts = ['ffmpeg', '-y', '-loglevel', 'error'], '', 0, 'c0', []
for i, (k, s, d, hole) in enumerate(CLIPS):
    cmd += ['-ss', str(s), '-t', str(d), '-i', str(R / f'public/voli/{k}-hd.mp4')]
    graph += f'[{i}]fps=30,scale=1080:1080,setpts=PTS-STARTPTS,format=yuv420p,settb=1/30[c{i}];'
    cuts.append((round(off + (FADE / 2 if i else 0), 2), hole)); off += d - FADE
off = 0
for i, (k, s, d, hole) in enumerate(CLIPS):
    if i: graph += f'[{prev}][c{i}]xfade=transition=fade:duration={FADE}:offset={off:.2f}[x{i}];'; prev = f'x{i}'
    off += d - FADE
subprocess.run(cmd + ['-filter_complex', graph[:-1], '-map', f'[{prev}]', '-an', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '29', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(R / 'public/intro-hd.mp4')], check=True)
rows = ', '.join('{at: %s%s}' % (a, f", hole: '{h}'" if h else '') for a, h in cuts)
(R / 'src/screens/intro-cuts.ts').write_text(f'// Creato da scripts/build-intro-hd.py: quale buca si vede da un certo secondo in poi.\nexport const CUTS: {{at: number; hole?: string}}[] = [{rows}];\n')
