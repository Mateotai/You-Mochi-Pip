"""Alinea la transcripción con el audio de la narración (sin internet, sin modelos).

Uso:
    python3 motor/herramientas/alinear.py <slug> [--db -30] [--min 0.12]

Lee:
    historias/<slug>/audio.opus   (la nota de voz; nunca se sube al repo)
    historias/<slug>/texto.txt    (la transcripción tal cual; las líneas "Título: ..." se ignoran
                                   porque el título NO se dice en el audio)
Escribe:
    historias/<slug>/out/subs.auto.js  -> borrador de SUBS para copiar a timeline.js
    historias/<slug>/envelope.json     -> volumen de la voz por fotograma (para bocas, luces, etc.)
    y actualiza "duracion" en historia.json si no estaba puesta.

Cómo funciona: ffmpeg silencedetect corta la voz en tramos; luego un algoritmo de programación
dinámica reparte las palabras del texto entre los tramos buscando una velocidad de habla
constante (sílabas/segundo) y cortando preferentemente en signos de puntuación.
Revisa la tabla: si un tramo sale a >11 o <3 sílabas/s, probablemente esté mal repartido.
"""
import json
import math
import os
import re
import subprocess
import sys

import numpy as np

SR = 16000
FPS = 30
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def arg(k, d):
    return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def silences(path, db, mind):
    err = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-af', f'silencedetect=n={db}dB:d={mind}', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    return st, en


def speech_chunks(path, dur, db, mind, x):
    st, en = silences(path, db, mind)
    # tramos de voz = huecos entre silencios
    edges = [0.0]
    for a, b in zip(st, en + [dur] * (len(st) - len(en))):
        edges += [a, b]
    edges.append(dur)
    ch = [(edges[i], edges[i + 1]) for i in range(0, len(edges) - 1, 2) if edges[i + 1] - edges[i] > 0.04]
    # quita chasquidos sueltos muy cortos y flojos
    out = []
    for a, b in ch:
        seg = x[int(a * SR):int(b * SR)]
        if b - a < 0.12 and (seg ** 2).mean() ** 0.5 < 0.02:
            continue
        out.append((a, b))
    # trocea tramos largos (>3.2 s) por su bajada de volumen más profunda
    res = []
    for a, b in out:
        stack = [(a, b)]
        while stack:
            a2, b2 = stack.pop(0)
            if b2 - a2 <= 3.2:
                res.append((a2, b2)); continue
            hop = int(0.02 * SR)
            seg = x[int(a2 * SR):int(b2 * SR)]
            e = np.array([np.sqrt((seg[i:i + hop] ** 2).mean()) for i in range(0, len(seg) - hop, hop)])
            e = np.convolve(e, np.ones(5) / 5, mode='same')
            lo, hi = int(0.8 / 0.02), len(e) - int(0.8 / 0.02)
            if hi <= lo:
                res.append((a2, b2)); continue
            k = lo + int(np.argmin(e[lo:hi]))
            cut = a2 + k * 0.02
            stack[:0] = [(a2, cut - 0.03), (cut + 0.03, b2)]
    return sorted(res)


def syl(w):
    w = re.sub(r'[^a-záéíóúüñ]', '', w.lower())
    if not w:
        return 0
    w = re.sub(r'([aeoáéó])[iu]', r'\1', w)
    return max(1, len(re.findall(r'[íú]|[aeoáéó]|[iuü]+(?=[aeoáéó])|[iu]', w)))


def align(words, chunks):
    S = [max(1, syl(w)) for w in words]
    punct = [1 if re.search(r'[.,:;?!…»"]$', w) else 0 for w in words]
    strong = [1 if re.search(r'([.:?!…]|\.\.\.)["»]?$', w) else 0 for w in words]
    N, C = len(words), len(chunks)
    pre = np.concatenate([[0], np.cumsum(S)])
    # una pausa larga detrás de un tramo casi siempre coincide con un signo de puntuación
    gap = [chunks[c + 1][0] - chunks[c][1] if c + 1 < len(chunks) else 9 for c in range(len(chunks))]
    if C > N:
        raise SystemExit(f'Hay más tramos de voz ({C}) que palabras ({N}): sube --min o baja --db.')

    def solve(r0):
        INF = 1e18
        dp = np.full((C + 1, N + 1), INF); bk = np.zeros((C + 1, N + 1), int)
        dp[0][0] = 0
        for c in range(1, C + 1):
            a, b = chunks[c - 1]; d = max(b - a, 0.05)
            for j in range(c, N + 1):
                best, bi = INF, 0
                for i in range(max(c - 1, j - 25), j):
                    if dp[c - 1][i] >= INF:
                        continue
                    r = (pre[j] - pre[i]) / d
                    cost = dp[c - 1][i] + math.log(r / r0) ** 2 + (0 if punct[j - 1] or j == N else 2.0 + 1.2 * min(gap[c - 1], 1.5)) - 0.3 * strong[j - 1]
                    if cost < best:
                        best, bi = cost, i
                dp[c][j] = best; bk[c][j] = bi
        res, j = [], N
        for c in range(C, 0, -1):
            i = bk[c][j]; res.append((chunks[c - 1], words[i:j], int(pre[j] - pre[i]))); j = i
        return dp[C][N], res[::-1]

    return min((solve(r0) + (r0,) for r0 in [4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8]), key=lambda z: z[0])


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    slug = sys.argv[1]
    H = os.path.join(ROOT, 'historias', slug)
    audio = next((os.path.join(H, f) for f in sorted(os.listdir(H)) if f.startswith('audio.')), None)
    if not audio:
        raise SystemExit(f'Falta el audio en {H}/audio.opus')
    lines = open(os.path.join(H, 'texto.txt'), encoding='utf-8').read().splitlines()
    lines = [l for l in lines if not re.match(r'\s*t[ií]tulo\s*\d*\s*:', l, re.I)]
    words = ' '.join(lines).split()

    x = decode(audio)
    dur = len(x) / SR
    chunks = speech_chunks(audio, dur, arg('--db', -30.0), arg('--min', 0.12), x)
    cost, res, r0 = align(words, chunks)

    print(f'audio {dur:.2f} s · {len(chunks)} tramos · {len(words)} palabras · ritmo base {r0} síl/s')
    js = ['// Borrador generado por motor/herramientas/alinear.py — revisar y copiar a timeline.js',
          '// [inicio, fin, texto, tipo]   tipos: (normal) | \'reveal\' | \'title\' | \'big\' | \'knock\'', 'export const SUBS = [']
    for (a, b), ws, s in res:
        r = s / max(b - a, 0.05)
        flag = '  <-- REVISAR' if r > 11 or r < 3 else ''
        txt = ' '.join(ws)
        print(f'{a:7.2f} {b:7.2f} {r:5.1f}  {txt}{flag}')
        js.append(f"  [{a:.2f}, {b:.2f}, {json.dumps(txt, ensure_ascii=False)}],")
    js.append('];')
    os.makedirs(os.path.join(H, 'out'), exist_ok=True)
    open(os.path.join(H, 'out', 'subs.auto.js'), 'w', encoding='utf-8').write('\n'.join(js) + '\n')

    conf_p = os.path.join(H, 'historia.json')
    conf = json.load(open(conf_p, encoding='utf-8')) if os.path.exists(conf_p) else {}
    if not conf.get('duracion'):
        conf['duracion'] = round(math.ceil(dur * 2) / 2 + 1.5, 1)  # margen para el golpe final
        json.dump(conf, open(conf_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('duracion puesta en historia.json:', conf['duracion'])
    D = conf['duracion']

    hop = SR // FPS
    nf = int(round(D * FPS))
    e = np.array([np.sqrt((x[i * hop:(i + 1) * hop] ** 2).mean()) if i * hop < len(x) else 0.0 for i in range(nf)])
    e = np.clip(e / (np.percentile(e[e > 0], 98) + 1e-9), 0, 1)
    json.dump([round(float(v), 3) for v in e], open(os.path.join(H, 'envelope.json'), 'w'))
    print('->', os.path.relpath(os.path.join(H, 'out', 'subs.auto.js'), ROOT), '· envelope.json', nf, 'fotogramas')


main()
