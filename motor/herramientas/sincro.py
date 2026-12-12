"""Comprueba (y opcionalmente corrige) la sincronía de los subtítulos con la voz. Sin internet ni modelos.

Uso:
    python3 motor/herramientas/sincro.py <slug>            # informe: ¿van los subtítulos por delante/detrás?
    python3 motor/herramientas/sincro.py <slug> --fix      # escribe out/timeline.sincro.js con tiempos corregidos

Cómo funciona: detecta en el audio los núcleos de sílaba (picos de energía en la banda de la voz, uno por
vocal pronunciada) y cuenta las sílabas del texto de cada subtítulo. Si al empezar un subtítulo el texto ya
va por la sílaba 300 pero la voz solo ha dicho 250, el subtítulo va POR DELANTE. El desfase se mide en
segundos (positivo = el subtítulo sale antes que la voz).

Con --fix, cada subtítulo se recoloca donde la voz dice su primera y última sílaba, y además se pega a los
silencios reales cercanos (un subtítulo nunca empieza en mitad de un silencio ni acaba antes de que termine
la frase). Revisa siempre el resultado en el informe que imprime.

Regla del canal: ningún subtítulo con |desfase| > 0.35 s. build.sh ejecuta este comprobador y avisa.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SR = 16000
HOP = 0.01
LIMIT = 0.35


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def load_subs(hdir):
    """Lee SUBS de timeline.js con node (es un módulo ES)."""
    js = os.path.abspath(os.path.join(hdir, 'timeline.js'))
    code = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.SUBS)))"
    out = subprocess.run(['node', '-e', code, 'file://' + js], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


# ---------------- sílabas del texto (español, aproximado) ----------------
STRONG = set('aeoáéíóú')   # í/ú acentuadas rompen el diptongo


def syllables(word):
    w = re.sub(r'[^a-záéíóúüñ]', '', word.lower())
    if not w:
        return 0
    groups = re.findall(r'[aeiouáéíóúü]+', w)
    n = 0
    for g in groups:
        k = 1
        for a, b in zip(g, g[1:]):
            if a in STRONG and b in STRONG:   # hiato: dos vocales fuertes
                k += 1
        n += k
    return max(n, 1)


def text_syl(text):
    return sum(syllables(w) for w in text.split())


# ---------------- núcleos de sílaba en el audio ----------------
def nuclei(x):
    from numpy.fft import rfft, irfft, rfftfreq
    X = rfft(x); f = rfftfreq(len(x), 1 / SR)
    X[(f < 250) | (f > 2500)] = 0
    xb = irfft(X, len(x))
    hop = int(HOP * SR); win = int(0.04 * SR)
    n = (len(xb) - win) // hop
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    e = np.sqrt(np.mean((xb[idx] * np.hanning(win)) ** 2, 1)) + 1e-9
    db = 20 * np.log10(e)
    db = np.convolve(db, np.ones(3) / 3, mode='same')
    floor = np.percentile(db, 20)
    speech = db > floor + 12              # hay voz
    peaks = []
    last = -1
    for i in range(2, n - 2):
        if not speech[i] or db[i] < db[i - 1] or db[i] < db[i + 1]:
            continue
        # prominencia: bajada de >=2 dB a ambos lados en ±80 ms
        lo = db[max(0, i - 8):i].min(); hi = db[i + 1:i + 9].min()
        if db[i] - lo < 2 or db[i] - hi < 2:
            continue
        if last >= 0 and i - last < 7:     # mínimo 70 ms entre sílabas
            if db[i] > db[last]:
                peaks[-1] = i; last = i
            continue
        peaks.append(i); last = i
    # fuera respiraciones y chasquidos: picos aislados (pausa a ambos lados) y >10 dB más flojos que la voz
    peaks = np.array(peaks)
    if len(peaks) > 2:
        v = db[peaks]; med = np.median(v)
        gp = np.diff(peaks, prepend=-999); gn = np.diff(peaks, append=10 ** 9)
        peaks = peaks[~((gp > 35) & (gn > 35) & (v < med - 10))]
    return peaks * HOP + 0.02, speech, db


def pauses(speech, minlen=0.18):
    out = []
    i = 0; n = len(speech)
    while i < n:
        if not speech[i]:
            j = i
            while j < n and not speech[j]:
                j += 1
            if (j - i) * HOP >= minlen:
                out.append((i * HOP, j * HOP))
            i = j
        else:
            i += 1
    return out


def boundary_type(text):
    t = text.rstrip()
    if re.search(r'[.?!:…]["»”]?$', t):
        return 1.0
    if re.search(r'[,;]["»”]?$', t):
        return 0.7
    return 0.25


def realign(subs, pk, scale):
    """Programación dinámica: reparte los subtítulos entre los núcleos de sílaba de la voz, cortando en las
    pausas reales y buscando que cada subtítulo tenga tantas sílabas como la voz en su tramo."""
    M, K = len(pk), len(subs)
    gaps = np.concatenate([[1.0], np.diff(pk), [1.0]])          # gaps[b]: hueco antes del núcleo b
    pause = np.clip(gaps - 0.22, 0, 1.5)                         # fuerza de pausa en cada corte posible
    cpause = np.concatenate([[0], np.cumsum(pause)])
    exp = [max(1.0, text_syl(s[2]) * scale) for s in subs]
    btype = [boundary_type(s[2]) for s in subs]
    has_comma = [bool(re.search(r'[,;:]\s', s[2])) for s in subs]
    INF = 1e18
    dp = np.full((K + 1, M + 1), INF); bk = np.zeros((K + 1, M + 1), int)
    dp[0][0] = 0
    for i in range(1, K + 1):
        e = exp[i - 1]
        lo_n, hi_n = max(1, int(e / 2.2)), int(e * 2.2) + 6
        prev = dp[i - 1]
        for b in range(i, M + 1):
            # coste del corte en b (fin del subtítulo i)
            if b == M:
                bc = 0.0
            else:
                ps = pause[b]
                bc = -6.0 * ps * btype[i - 1] + (1.5 if btype[i - 1] >= 1.0 and ps < 0.05 else 0.0)
            best, bi = INF, 0
            for n in range(lo_n, min(hi_n, b) + 1):
                b0 = b - n
                if prev[b0] >= INF:
                    continue
                inner = cpause[b] - cpause[b0 + 1] if b > b0 + 1 else 0.0   # pausas dentro del subtítulo
                c = prev[b0] + (n - e) ** 2 / (e + 4) + inner * (2.5 if has_comma[i - 1] else 5.0)
                if c < best:
                    best, bi = c, b0
            dp[i][b] = best + bc; bk[i][b] = bi
    cuts, b = [M], M
    for i in range(K, 0, -1):
        b = bk[i][b]; cuts.append(b)
    cuts = cuts[::-1]
    out = []
    for i in range(K):
        b0, b1 = cuts[i], cuts[i + 1]
        a = pk[b0] - 0.12
        z = pk[b1 - 1] + 0.2
        out.append([a, z, b1 - b0, exp[i]])
    for i in range(K - 1):          # sin solapes; si el hueco es corto, el subtítulo aguanta hasta el siguiente
        nxt = out[i + 1][0]
        if out[i][1] > nxt - 0.02 or nxt - out[i][1] < 0.3:
            out[i][1] = nxt - 0.02
    return out


def main():
    slug = sys.argv[1].rstrip('/').split('/')[-1]
    hdir = os.path.join(ROOT, 'historias', slug)
    audio = next((os.path.join(hdir, f) for f in sorted(os.listdir(hdir))
                  if f.startswith('audio.') and not f.endswith('.py')), None)
    if not audio:
        sys.exit('no hay audio.* en ' + hdir)
    subs = load_subs(hdir)
    x = decode(audio)
    pk, speech, db = nuclei(x)
    pk = pk[(pk >= subs[0][0] - 0.6) & (pk <= subs[-1][1] + 0.8)]
    tot = sum(text_syl(s[2]) for s in subs)
    scale = len(pk) / max(tot, 1)
    print(f'{slug}: {len(subs)} subtítulos · {tot} sílabas en el texto · {len(pk)} sílabas detectadas en la voz '
          f'(escala {scale:.2f})')
    if not 0.7 < scale < 1.4:
        print('  AVISO: la voz y el texto no cuadran en cantidad (¿frases que no se dicen, o el audio es otro?).')
    al = realign(subs, pk, scale)
    # prueba local: el subtítulo empieza justo después de una pausa real (o del primer sonido) y tiene
    # tantas sílabas como la voz en su tramo -> está bien aunque el reparto global diga otra cosa
    def local_ok(i, s):
        a0 = s[0]
        nxt = pk[pk >= a0 - 0.05]
        if not len(nxt) or nxt[0] - a0 > 0.35:
            return False
        j = int(np.searchsorted(pk, nxt[0]))
        anchored = j == 0 or pk[j] - pk[j - 1] > 0.38
        end = subs[i + 1][0] if i + 1 < len(subs) else s[1] + 0.3
        n = int(((pk >= a0 - 0.05) & (pk < end - 0.05)).sum())
        e = max(1.0, text_syl(s[2]) * scale)
        return anchored and 0.6 <= n / e <= 1.6
    print(f'{"#":>3} {"actual":>7} {"voz":>7} {"desfase":>8} {"síl":>7}  texto')
    bad, worst = 0, 0.0
    for i, (s, (a, z, n, e)) in enumerate(zip(subs, al)):
        d = a - s[0]           # positivo: la voz empieza después que el subtítulo -> subtítulo POR DELANTE
        flag = ''
        short = e <= 3.5        # «dijo:», «Hijo,»: muy pocas sílabas, el detector no basta
        if abs(d) > LIMIT and local_ok(i, s):
            flag = '  (ok: empieza tras una pausa y sus sílabas cuadran)'
        elif abs(d) > LIMIT:
            flag = '  <-- POR DELANTE' if d > 0 else '  <-- POR DETRÁS'
            if short:
                flag += ' (frase muy corta: revisar a mano, no cuenta)'
            else:
                bad += 1
                worst = max(worst, abs(d))
        if not 0.5 < n / e < 2.0 and not short:
            flag += '  (dudoso)'
        print(f'{i:>3} {s[0]:7.2f} {a:7.2f} {d:+8.2f} {n:3d}/{e:<3.0f}  {s[2][:46]}{flag}')
    print(f'peor desfase {worst:.2f} s · {bad} de {len(subs)} subtítulos fuera de ±{LIMIT} s')
    if bad:
        print(f'  -> arreglo: python3 motor/herramientas/sincro.py {slug} --fix  (y revisa los «dudoso»)')

    if '--fix' in sys.argv:
        out = os.path.join(hdir, 'out', 'timeline.sincro.js')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', encoding='utf-8') as f:
            f.write('// SUBS recolocados por motor/herramientas/sincro.py: revisa y copia a timeline.js\n')
            f.write('export const SUBS = [\n')
            for s, (a, z, n, e) in zip(subs, al):
                extra = (", '%s'" % s[3]) if len(s) > 3 and s[3] else ''
                f.write('  [%.2f, %.2f, %s%s],\n' % (max(a, 0), z, json.dumps(s[2], ensure_ascii=False), extra))
            f.write('];\n')
        print('->', os.path.relpath(out, ROOT))
    # tiempos de cada palabra, medidos en la voz (los usa main.js para los subtítulos por grupos)
    pal = word_times(subs, pk)
    with open(os.path.join(hdir, 'palabras.json'), 'w', encoding='utf-8') as f:
        json.dump({'subs': pal}, f, separators=(',', ':'))
    sys.exit(1 if bad and '--strict' in sys.argv else 0)


def word_times(subs, pk):
    """Para cada subtítulo, el instante en que empieza cada palabra: la sílaba k del texto cae en el núcleo
    proporcional de la voz dentro del tramo del subtítulo (así se respetan las pausas internas)."""
    out = []
    for i, s in enumerate(subs):
        a, b = s[0], s[1]
        end = min(subs[i + 1][0], b + 0.4) if i + 1 < len(subs) else b + 0.4
        P = pk[(pk >= a - 0.05) & (pk < end)]
        words = s[2].split(' ')
        ws = [syllables(w) for w in words]
        e = sum(ws)
        times, c = [], 0
        for k, w in enumerate(words):
            if k == 0:
                tk = a
            elif len(P) and e:
                j = min(len(P) - 1, int(c * len(P) / e + 0.5))
                tk = max(P[j] - 0.1, times[-1] + 0.08)
            else:
                tk = a + (b - a) * c / max(e, 1)
            times.append(round(float(min(tk, max(a, b - 0.05))), 3))
            c += ws[k]
        out.append(times)
    return out


if __name__ == '__main__':
    main()
