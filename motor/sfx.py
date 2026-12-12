"""LIBRERÍA DE SONIDO DEL CANAL: todo sintetizado (sin muestras externas).

Uso desde historias/<slug>/audio.py:
    import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'motor'))
    from sfx import *
    CONF, N, t = setup(__file__)          # lee historia.json; t = tiempo de la narración (s)
    V = load_voice()                      # audio.opus de la historia, normalizado
    amb, fx = np.zeros(N), np.zeros(N)
    ... place(fx, knock(1.2), 26.17) ...
    finish(V, amb, fx, hook=gancho_toc)   # ducking bajo la voz + gancho + limitador -> out/mix.wav

Catálogo (todas devuelven arrays mono a 48 kHz):
    knock(fuerza)       golpe seco en la pared («TOC»)          tick()            tic de reloj
    boom(seg, f0)       impacto grave con caída de tono          riser(seg)        subida de tensión antes del susto
    whoosh(seg)         barrido en los cortes                    sting(seg, notas) acorde disonante (revelación)
    screech(seg)        chirrido/grito para sustos finales       heartbeat()       latido (lub-dub)
    step(tipo)          paso: 'carpet' | 'hard' | 'heavy' | 'run'
    clunk()             relé de luz que se apaga/enciende         zap(seg)          chispazo eléctrico
    creak(seg)          puerta que cruje                         rattle(seg)       picaporte que tiembla
    slam()              portazo                                  buzz_tone(N)      zumbido de fluorescente (cama de fondo)
    drone(N)            dron grave de tensión                    pitch_shift(x, f) voz más grave sin cambiar la duración
Ayudas: env(puntos), filt(x, lo, hi), reverb(x), place(buf, sonido, segundo, ganancia), steps_of((t0, t1, pasos/s))
"""
import json
import os
import subprocess
import sys
import wave
import numpy as np

SR = 48000
rng = np.random.default_rng(11)
N = 0
t = np.zeros(0)
CONF = {}
HDIR = '.'


def setup(story_file, seed=11):
    """Prepara la duración y el tiempo a partir de historia.json de la historia."""
    global N, t, CONF, HDIR, rng
    HDIR = os.path.dirname(os.path.abspath(story_file))
    CONF = json.load(open(os.path.join(HDIR, 'historia.json')))
    N = int(SR * CONF['duracion'])
    t = np.arange(N) / SR
    rng = np.random.default_rng(seed)
    _load_warp()
    return CONF, N, t


WARP = None   # [[t_viejo, t_voz], ...] de timeline.js: mueve efectos y envolventes al reloj de la voz


def _load_warp():
    global WARP
    js = os.path.join(HDIR, 'timeline.js')
    if 'WARP' not in open(js, encoding='utf-8').read():
        WARP = None; return
    code = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.WARP || null)))"
    out = subprocess.run(['node', '-e', code, 'file://' + os.path.abspath(js)], capture_output=True, text=True, check=True).stdout
    w = json.loads(out)
    WARP = None if not w else (np.array([0] + [a for a, b in w] + [1e4]), np.array([0] + [b for a, b in w] + [1e4]))
    if WARP is not None:
        print('WARP activo: efectos y ambiente pasan del reloj viejo al de la voz (%d puntos)' % len(w))


def warp(x):
    """Tiempo del reloj viejo (como se escribió audio.py) -> reloj de la voz."""
    return x if WARP is None else float(np.interp(x, WARP[0], WARP[1]))


def nv_ranges(nv):
    """vision_nocturna de historia.json -> lista de tramos [(a, b), ...] (admite [a, b] o [[a, b], ...])."""
    if not nv:
        return []
    return [tuple(r) for r in nv] if isinstance(nv[0], (list, tuple)) else [tuple(nv)]


def load_voice():
    voice = decode(os.path.join(HDIR, 'audio.opus'))
    voice = voice / (np.abs(voice).max() + 1e-9) * 0.9
    V = np.zeros(N)
    V[:len(voice)] = voice[:N]
    return V

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def env(points, tt=None):
    """Envolvente lineal por puntos [(segundo, valor), ...] sobre el tiempo de la narración."""
    xs, ys = zip(*points)
    if tt is None and WARP is not None:
        xs = np.interp(xs, WARP[0], WARP[1])
    return np.interp(t if tt is None else tt, xs, ys)


def filt(x, lo=None, hi=None):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 4)
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(X * g, n=len(x))


def reverb(x, secs=1.6, wet=0.35, decay=4.5, seed=3):
    r = np.random.default_rng(seed)
    n = int(SR * secs)
    ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR * decay)
    ir = filt(ir, lo=150, hi=5000)
    ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n
    nfft = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:len(x)]
    return x * (1 - wet) + y * wet * 3


def place(buf, sig, at, gain=1.0):
    if WARP is not None and len(buf) == N:   # solo en pistas de la narración (no en el gancho)
        at = warp(at)
    i = int(at * SR)
    if i < 0:
        sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[:j - i] * gain


def tl(sec):
    return np.arange(int(SR * sec)) / SR


def noise(sec):
    return rng.standard_normal(int(SR * sec))


# ---------------- sonidos ----------------
def step(kind='carpet', g=1.0):
    tt = tl(0.35)
    thump = filt(noise(0.35), hi=220 if kind != 'heavy' else 150) * np.exp(-tt * 28) * 2.2
    body = np.sin(2 * np.pi * (70 if kind != 'heavy' else 52) * tt) * np.exp(-tt * 26) * 0.6
    scuff = filt(noise(0.35), lo=700, hi=3500) * np.exp(-tt * 38) * 0.22
    s = thump + body + scuff
    if kind == 'hard':
        s += filt(noise(0.35), lo=2000, hi=7000) * np.exp(-tt * 150) * 0.35
    if kind == 'run':
        s = s * 1.4 + filt(noise(0.35), lo=500, hi=2500) * np.exp(-tt * 20) * 0.25
    return np.tanh(s) * g


def clunk(g=1.0):
    tt = tl(0.6)
    s = filt(noise(0.6), lo=2000, hi=9000) * np.exp(-tt * 220) * 0.9
    s += np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 30) * 0.9
    s += (np.sin(2 * np.pi * 1230 * tt) + 0.6 * np.sin(2 * np.pi * 1870 * tt)) * np.exp(-tt * 18) * 0.08
    s += filt(noise(0.6), lo=80, hi=600) * np.exp(-tt * 12) * 0.5
    return s * g


def boom(sec=2.5, f0=55):
    tt = tl(sec)
    f = f0 * np.exp(-tt * 0.8) + 26
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.5) + filt(noise(sec), hi=260) * np.exp(-tt * 3) * 0.7


def riser(sec=2.0, f0=200, f1=1400):
    tt = tl(sec)
    k = tt / sec
    tone = np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** k) / SR) * 0.25
    return (filt(noise(sec), lo=400, hi=7000) * 0.6 + tone) * k ** 3


def whoosh(sec=0.6):
    tt = tl(sec)
    e = np.sin(np.pi * tt / sec) ** 2
    return filt(noise(sec), lo=300, hi=3000) * e * 0.5


def sting(sec=2.5, freqs=(466, 494, 523, 988), trem=7):
    tt = tl(sec)
    s = sum(np.sign(np.sin(2 * np.pi * f * tt * (1 + 0.003 * np.sin(2 * np.pi * 5 * tt)))) * 0.25 + np.sin(2 * np.pi * f * tt) for f in freqs)
    s = filt(s, hi=4000)
    return s * np.minimum(1, tt / 0.02) * np.exp(-tt * 1.4) * (0.75 + 0.25 * np.sin(2 * np.pi * trem * tt)) / len(freqs)


def screech(sec=0.6):
    tt = tl(sec)
    k = tt / sec
    n1 = filt(noise(sec), lo=900, hi=2500)
    n2 = filt(noise(sec), lo=2500, hi=6500)
    saws = sum(((f * tt * (1 + 0.6 * k)) % 1 - 0.5) for f in (740, 784, 831, 1108))
    s = n1 * (1 - k) + n2 * k + saws * 0.5
    return np.tanh(s * 2.5) * np.minimum(1, tt / 0.01) * np.exp(-tt * 1.2)


def heartbeat():
    tt = tl(0.7)
    beat = lambda d: np.sin(2 * np.pi * 48 * tt) * np.exp(-np.maximum(tt - d, 0) * 18) * (tt >= d)
    return filt(beat(0) + 0.7 * beat(0.27), hi=160) * 2.0


def creak(sec=1.2):
    tt = tl(sec)
    rate = 30 + 40 * np.sin(np.pi * tt / sec) + 8 * np.sin(2 * np.pi * 3 * tt)
    ph = np.cumsum(rate) / SR
    imp = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.6 + 0.4 * rng.random(len(tt)))
    s = sum(filt(imp, lo=f * 0.8, hi=f * 1.25) for f in (420, 950, 1700))
    return s * np.sin(np.pi * tt / sec) * 3.0


def rattle(sec=1.0, rate=14):
    out = np.zeros(int(SR * sec))
    tt = tl(0.08)
    k = 0.0
    while k < sec:
        f = 2200 + rng.random() * 1400
        place_arr = (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 1.47 * tt)) * np.exp(-tt * 70) * (0.4 + 0.6 * rng.random())
        i = int(k * SR); j = min(len(out), i + len(tt)); out[i:j] += place_arr[:j - i]
        k += (0.5 + rng.random()) / rate
    return out * 0.4


def slam():
    tt = tl(2.5)
    s = filt(noise(2.5), hi=1800) * np.exp(-tt * 14) * 1.4
    s += np.sin(2 * np.pi * np.cumsum(60 + 50 * np.exp(-tt * 25)) / SR) * np.exp(-tt * 5) * 1.6
    s += filt(noise(2.5), lo=1500, hi=5000) * np.exp(-tt * 9) * (np.sin(2 * np.pi * 23 * tt) > 0) * 0.15
    return np.tanh(s * 1.4)


def zap(sec=0.25):
    tt = tl(sec)
    return np.tanh(np.sin(2 * np.pi * 120 * tt) * 6) * filt(noise(sec), lo=1500) * 0.3 * np.exp(-tt * 12)


def steps_of(seg, delay=0.0):
    t0, t1, rate = seg
    k, out = 0, []
    while t0 + (k + 0.5) / rate < t1:
        out.append(t0 + (k + 0.5) / rate + delay)
        k += 1
    return out


def pitch_shift(x, factor, grain=2048, hop=512):
    """Cambio de tono sin cambiar la duración (superposición de granos)."""
    win = np.hanning(grain)
    y = np.zeros(len(x) + grain)
    idx = np.arange(grain) * factor
    for o in range(0, len(x) - int(grain * factor) - 1, hop):
        seg = np.interp(o + idx, np.arange(len(x)), x)
        y[o:o + grain] += seg * win
    return y[:len(x)] / (win.sum() / hop)


def movavg(x, n):
    c = np.cumsum(np.concatenate([np.zeros(n // 2 + 1), x, np.zeros(n // 2)]))
    return (c[n:] - c[:-n])[:len(x)] / n


def knock(strength=1.0, wood=True):
    """Golpe seco y grave contra una pared: cuerpo grave + impacto + vibración de la pared."""
    n = int(SR * 0.9)
    tt = np.arange(n) / SR
    f = 62 + 40 * np.exp(-tt * 30)  # caída de tono: pegada
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 1.2
    mid = (np.sin(2 * np.pi * 150 * tt) * 0.7 + np.sin(2 * np.pi * 235 * tt) * 0.35) * np.exp(-tt * 22)
    thud = filt(rng.standard_normal(n), hi=350) * np.exp(-tt * 25) * 1.4
    click = filt(rng.standard_normal(n), lo=600, hi=3500) * np.exp(-tt * 120) * (0.9 if wood else 0.45)
    rattle = filt(rng.standard_normal(n), lo=1800, hi=6000) * np.exp(-tt * 14) * (np.sin(2 * np.pi * 31 * tt) > 0) * 0.08
    sig = body + mid + thud + click + rattle
    return np.tanh(sig * 1.3) * strength


def tick():
    n = int(SR * 0.04)
    tt = np.arange(n) / SR
    return filt(rng.standard_normal(n), lo=2000, hi=9000) * np.exp(-tt * 300) * 0.5




def buzz_tone(n=None):
    """Zumbido de fluorescente (red eléctrica + armónicos sucios + pitido agudo + chasquidos). Normalizado."""
    n = n or N
    tt = np.arange(n) / SR
    bz = sum(np.sin(2 * np.pi * 120 * k * tt + k * 1.7) / k ** 0.8 for k in range(1, 14)) + 0.6 * np.sin(2 * np.pi * 60 * tt)
    bz = filt(np.tanh(bz * 1.6), lo=70, hi=3500)
    bz /= np.abs(bz).max()
    bz += np.sin(2 * np.pi * 7820 * tt) * 0.025
    crack = filt((rng.random(n) < 0.0009) * rng.standard_normal(n), lo=1500, hi=8000) * 6
    return bz + crack * (0.5 + 0.5 * np.sin(2 * np.pi * 0.3 * tt))


def drone(n=None, f=41.2):
    """Dron grave con batido lento. Multiplícalo por una envolvente (≈0.05)."""
    n = n or N
    tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.7 * np.sin(2 * np.pi * (f + 0.5) * tt) + 0.35 * np.sin(2 * np.pi * f * 1.5 * tt + 1.0)
            + 0.2 * np.sin(2 * np.pi * f * 2 * tt * (1 + 0.002 * np.sin(2 * np.pi * 0.07 * tt))))


def room_tone(n=None):
    """Ruido marrón grave (habitación / viento). Normalizado."""
    n = n or N
    b = np.cumsum(rng.standard_normal(n)); b -= movavg(b, 4800)
    b = filt(b, lo=40, hi=400)
    return b / np.abs(b).max()


def finish(V, amb, fx, hook=None, amb_g=0.3, fx_g=0.36, amb_duck=0.6, fx_duck=0.45, out='out/mix.wav'):
    """Mezcla final: el ambiente y los efectos se apartan cuando habla el narrador, limitador suave,
    gancho delante (hook(seg) -> array mono) y escritura a WAV estéreo. Imprime la claridad de la voz.
    Estándar del canal: amb_g=0.3, fx_g=0.36 (la voz queda ~13 dB por encima en la banda de la voz)."""
    venv = movavg(np.abs(V), 4800)
    act = np.clip(venv / (np.percentile(venv, 99) * 0.25), 0, 1)
    act = movavg(movavg(act, int(0.15 * SR)), int(0.15 * SR))
    bg = amb * amb_g * (1 - amb_duck * act) + fx * fx_g * (1 - fx_duck * act)
    m = venv > np.percentile(venv, 99) * 0.25   # tramos con voz
    def bandv(x):
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < 300) | (f > 3500)] = 0
        return np.fft.irfft(X, len(x))
    if m.any():
        r = lambda x: np.sqrt(np.mean(x[m] ** 2)) + 1e-12
        print('claridad de la voz: %.1f dB sobre el fondo (objetivo ≥ 12)' % (20 * np.log10(r(bandv(V)) / r(bandv(bg)))))
    mix = V + bg
    tt = np.arange(len(mix)) / SR
    wide = amb * amb_g * 0.02 * np.sin(2 * np.pi * 0.05 * tt)
    st = np.stack([mix + wide, mix - wide], 1)
    st = np.tanh(st / (np.percentile(np.abs(st), 99.95) + 1e-9) * 0.9) * 0.95
    sec = CONF.get('gancho', {}).get('segundos', 0) if CONF.get('gancho') else 0
    if hook and sec > 0:
        h = hook(sec)
        th = np.arange(len(h)) / SR
        h *= np.clip((sec - th) / 0.12, 0, 1)
        h = np.tanh(h / (np.abs(h).max() + 1e-9) * 1.3) * 0.95
        st = np.concatenate([np.stack([h, h], 1), st])
    pcm = (st * 32767).astype(np.int16)
    path = os.path.join(HDIR, out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print('mezcla:', path, pcm.shape)
