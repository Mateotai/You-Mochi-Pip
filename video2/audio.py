"""Mezcla de audio de "La esquina que no terminaba": narración original + diseño sonoro sintetizado.

Uso: python3 audio.py [gancho_seg]  -> out/mix.wav
"""
import subprocess
import sys
import wave
import numpy as np

HOOK = float(sys.argv[1]) if len(sys.argv) > 1 else 0.0
SR = 48000
DUR = 82.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
t = np.arange(N) / SR

# Mismos datos que src/timeline.js
WALK = {
    'office': (9.4, 16.3, 1.9), 'carpet': (20.6, 22.5, 1.8), 'hours': (30.2, 35.2, 1.8),
    'steps': (40.0, 46.3, 1.7), 'run': (48.5, 51.5, 3.2), 'door': (51.5, 55.6, 1.3),
}
CORNER, LIGHTS_ON, STOP1, SIGN, OPEN, HIM, EYES, VOICE_AT, SLAM = 16.40, 28.64, 47.39, 56.57, 59.0, 67.31, 70.55, 74.19, 79.55


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def env(points, tt=None):
    xs, ys = zip(*points)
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


# ---------------- narración ----------------
voice = decode('assets/historia.opus')
voice = voice / (np.abs(voice).max() + 1e-9) * 0.9
V = np.zeros(N)
V[:len(voice)] = voice[:N]
# "con su propia voz": la cita final se dobla con su propia voz más grave
i0, i1 = int((VOICE_AT - 0.1) * SR), int(79.6 * SR)
q = V[i0:i1]
dbl = pitch_shift(q, 0.82)
dbl = np.concatenate([np.zeros(int(0.025 * SR)), dbl])[:len(q)]
low = pitch_shift(q, 0.6) * 0.5
wet = reverb(np.pad(dbl * 0.7 + low, (0, int(2 * SR))), 2.2, 0.5, decay=3.0)
place(V, wet, VOICE_AT - 0.1, 0.75)

# ---------------- ambiente ----------------
amb = np.zeros(N)
# zumbido fluorescente (red eléctrica + armónicos sucios + pitido agudo)
buzz = sum(np.sin(2 * np.pi * 120 * k * t + k * 1.7) / k ** 0.8 for k in range(1, 14)) + 0.6 * np.sin(2 * np.pi * 60 * t)
buzz = np.tanh(buzz * 1.6)
buzz = filt(buzz, lo=70, hi=3500)
buzz /= np.abs(buzz).max()
buzz += np.sin(2 * np.pi * 7820 * t) * 0.025
crack = (rng.random(N) < 0.0009) * rng.standard_normal(N)
crack = filt(crack, lo=1500, hi=8000) * 6
buzz += crack * (0.5 + 0.5 * np.sin(2 * np.pi * 0.3 * t))
blk = 0.0  # nivel 0 en los silencios
buzz_env = env([
    (0, 0.75), (6.55, 0.75), (6.6, 0),
    (14.4, 0.0), (16.35, 0.3), (CORNER, 1.25), (18.0, 0.85), (22.5, 0.85), (22.55, 1.05), (28.1, 1.05), (28.15, blk),
    (LIGHTS_ON, blk), (29.55, 0.5), (29.6, 1.3), (30.4, 0.85), (38.0, 0.85), (39.95, 1.5), (40.0, 0.7),
    (46.3, 0.7), (STOP1 - 0.02, 0.65), (STOP1, blk), (48.45, blk), (48.5, 1.0), (51.5, 1.0), (51.55, 0.55),
    (60.2, 0.55), (60.27, 0), (SLAM + 0.3, 0), (SLAM + 0.32, 1.1), (80.85, 1.1), (80.86, 0), (81.2, 0), (81.5, 0.12), (82, 0)])
# parpadeo audible en los momentos de luz inestable
flk = np.ones(N)
for a, b, sp in [(38.0, 40.0, 9.0), (42.5, 43.7, 7.0), (48.5, 51.5, 11.0), (55.9, 57.9, 8.0), (SLAM + 0.3, 80.25, 10.0)]:
    m = (t >= a) & (t < b)
    flk[m] = 0.35 + 0.65 * (np.sin(2 * np.pi * sp * t[m] + 3 * np.sin(2 * np.pi * 1.3 * t[m])) > -0.3)
amb += buzz * buzz_env * flk * 0.085
# oficina: aire acondicionado, ventiladores y luces frías
hv = np.cumsum(rng.standard_normal(N)); hv -= np.convolve(hv, np.ones(4800) / 4800, mode='same')
hv = filt(hv, lo=30, hi=250); hv /= np.abs(hv).max()
office_env = env([(0, 0), (6.6, 0), (6.65, 1), (16.35, 1), (16.4, 0), (DUR, 0)])
amb += hv * office_env * 0.09
amb += filt(np.sin(2 * np.pi * 120 * t) + 0.4 * np.sin(2 * np.pi * 240 * t), hi=400) * office_env * 0.012
fan = filt(rng.standard_normal(N), lo=250, hi=1100) * (1 + 0.2 * np.sin(2 * np.pi * 0.4 * t))
amb += fan / np.abs(fan).max() * env([(0, 0), (6.6, 0), (6.65, 1), (9.4, 1), (9.7, 0), (DUR, 0)]) * 0.03
# dron grave de tensión (sube en los momentos clave)
dr = (np.sin(2 * np.pi * 41.2 * t) + 0.7 * np.sin(2 * np.pi * 41.7 * t) + 0.35 * np.sin(2 * np.pi * 61.7 * t + 1.0)
      + 0.2 * np.sin(2 * np.pi * 82.4 * t * (1 + 0.002 * np.sin(2 * np.pi * 0.07 * t))))
drone_env = env([(0, 0.4), (1.0, 0.8), (14.0, 0.8), (16.4, 1.4), (20, 0.9), (40, 0.9), (44, 1.2), (47.3, 1.4), (STOP1, 0.25),
                 (48.45, 0.25), (48.5, 1.5), (51.5, 1.2), (60.2, 1.0), (60.3, 0.7), (66.5, 0.9), (HIM, 1.5), (70, 1.1),
                 (EYES, 1.6), (79.4, 1.7), (80.85, 1.8), (80.86, 0), (DUR, 0)])
amb += dr * drone_env * 0.05
# dormitorio: viento lejano y respiración del que duerme
wind = filt(rng.standard_normal(N), lo=150, hi=900) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t) ** 2)
wind /= np.abs(wind).max()
room_env = env([(0, 0), (60.2, 0), (60.4, 1), (SLAM, 1), (SLAM + 0.02, 0), (DUR, 0)])
amb += wind * room_env * 0.035
breath = filt(rng.standard_normal(N), lo=300, hi=2200) * np.maximum(0, np.sin(2 * np.pi * 0.22 * (t - 60.3))) ** 3
amb += breath * env([(0, 0), (60.3, 0), (61.5, 1), (70.4, 1), (70.6, 0), (DUR, 0)]) * 0.05
# pitido de oídos en el silencio
amb += np.sin(2 * np.pi * 4186 * t) * env([(0, 0), (STOP1, 0), (STOP1 + 0.2, 1), (48.4, 1), (48.5, 0), (DUR, 0)]) * 0.012

# ---------------- efectos ----------------
fx = np.zeros(N)
place(fx, boom(3.0, 48), 0.05, 0.45)                 # golpe grave bajo el título
place(fx, whoosh(0.5), 2.75, 0.6)
place(fx, whoosh(0.5), 6.35, 0.5); place(fx, whoosh(0.5), 9.15, 0.5)
# tecleo en la oficina
k = 6.9
while k < 9.2:
    place(fx, filt(noise(0.03), lo=2500, hi=8000) * np.exp(-tl(0.03) * 260), k, 0.25)
    k += 0.07 + rng.random() * 0.16
# pasos
for s in steps_of(WALK['office']):
    place(fx, step('hard', 0.55), s)
for name in ('carpet', 'hours', 'door'):
    for s in steps_of(WALK[name]):
        place(fx, step('carpet', 0.6), s)
my_steps = steps_of(WALK['steps'])
for s in my_steps:
    place(fx, step('carpet', 0.6), s)
other = [s + 0.07 for s in my_steps] + [my_steps[-1] + 0.07 + 1 / WALK['steps'][2]]
oth = np.zeros(N)
for i, s in enumerate(other):
    if s >= 40.4:
        place(oth, step('heavy', 0.75 + 0.15 * min(1, i / 6)), s)
for i, s in enumerate(steps_of(WALK['run'])):
    place(fx, step('run', 0.8), s)
for i, s in enumerate(steps_of((WALK['run'][0], WALK['run'][1], WALK['run'][2] * 1.08), 0.04)):
    place(oth, step('heavy', 0.7 + 0.6 * i / 10), s)
fx += reverb(oth, 1.4, 0.45, decay=3.5, seed=8)
# latidos
for a, b, bpm0, bpm1, g in [(14.4, 16.4, 80, 120, 0.7), (57.9, 60.27, 120, 140, 0.8), (63.85, 67.3, 70, 95, 0.6)]:
    x = a
    while x < b:
        place(fx, heartbeat(), x, g)
        bpm = bpm0 + (bpm1 - bpm0) * (x - a) / (b - a)
        x += 60 / bpm
# la esquina: subida + impacto + caída de tono (vértigo)
place(fx, riser(2.4), CORNER - 2.4, 0.5)
place(fx, boom(3.5, 60), CORNER, 0.95)
place(fx, slam() * 0.5, CORNER, 0.6)
vt = tl(1.8)
place(fx, np.sin(2 * np.pi * np.cumsum(420 * np.exp(-vt * 1.2) + 90) / SR) * np.exp(-vt * 1.2) * 0.12, CORNER)
place(fx, whoosh(0.5), 18.55, 0.4); place(fx, whoosh(0.5), 20.35, 0.4); place(fx, whoosh(0.5), 22.25, 0.4); place(fx, whoosh(0.5), 25.15, 0.35)
# apagón y luces que se encienden hacia él
place(fx, clunk(1.3), 28.15)
for i in range(12):
    tk = LIGHTS_ON + 0.95 * (i / 11) ** 1.3
    place(fx, clunk(0.45 + 0.6 * i / 11), tk)
place(fx, boom(2.0, 70), LIGHTS_ON + 0.95, 0.6)
place(fx, zap(0.4), LIGHTS_ON + 0.95, 1.0)
# montaje de habitaciones
for c in (32.2, 33.8, 35.2, 36.45, 38.0):
    place(fx, whoosh(0.45), c - 0.25, 0.4)
place(fx, boom(1.5, 45), 35.46, 0.3); place(fx, boom(1.5, 45), 36.58, 0.3)
# "no eran suyos"
place(fx, sting(2.6), 42.64, 0.55)
place(fx, boom(2.0, 40), 42.64, 0.5)
# se para... y el otro también
place(fx, boom(2.5, 38), STOP1, 0.45)
# carrera
pulse_t = tl(3.0)
bass = np.sin(2 * np.pi * 55 * pulse_t) * (np.sin(2 * np.pi * 3.2 * pulse_t) > 0.4) * np.minimum(1, pulse_t / 0.3)
place(fx, filt(bass, hi=200) * 0.25, 48.5)
place(fx, riser(2.9, 150, 900), 48.6, 0.35)
place(fx, screech(0.55), 50.14, 0.55)
gl = filt(rng.standard_normal(N), lo=1200, hi=9000) * (np.sin(2 * np.pi * 17 * t) > 0.2)
fx += gl * env([(0, 0), (49.85, 0), (49.9, 0.6), (50.1, 0.2), (50.14, 1), (50.62, 1), (50.65, 0.1), (51.15, 0.1), (51.2, 0.9), (51.5, 1), (51.52, 0), (DUR, 0)]) * 0.07
# la puerta
place(fx, sting(4.0, (220, 330, 440, 659), trem=3) * 0.5, 54.18, 0.5)
for z in np.arange(55.95, 57.9, 0.23):
    if rng.random() < 0.7:
        place(fx, zap(0.18), z, 0.6)
place(fx, zap(0.4), SIGN, 1.0)
place(fx, rattle(0.9, 13), 57.98, 0.8)
place(fx, clunk(0.6), 58.92)
place(fx, creak(1.35), OPEN, 0.55)
place(fx, whoosh(0.7), 59.9, 0.5)
# era él / los ojos / el cuello
place(fx, riser(0.6, 300, 900), HIM - 0.6, 0.35)
place(fx, boom(3.0, 50), HIM, 1.0)
place(fx, sting(3.0, (311, 330, 659, 698)), HIM, 0.4)
place(fx, sting(3.0, (932, 988, 1046, 1976), trem=11), EYES, 0.45)
place(fx, boom(2.5, 42), EYES, 0.6)
for c in (71.5, 71.85, 72.3, 72.9):
    place(fx, filt(noise(0.05), lo=800, hi=5000) * np.exp(-tl(0.05) * 90), c, 0.5)
place(fx, whoosh(0.5), 75.9, 0.3); place(fx, whoosh(0.5), 78.0, 0.35)
# final: portazo, la habitación se vuelve amarilla, susto
place(fx, riser(1.2, 200, 1200), SLAM - 1.1, 0.4)
place(fx, slam(), SLAM + 0.1, 1.3)
place(fx, boom(3.0, 55), SLAM + 0.1, 0.9)
for i, c in enumerate((SLAM + 0.3, SLAM + 0.42, SLAM + 0.5, SLAM + 0.62)):
    place(fx, clunk(0.7), c)
place(fx, screech(0.6), 80.28, 1.25)
place(fx, boom(1.0, 70), 80.28, 0.8)
fx[int(80.86 * SR):] *= 0.0
place(fx, boom(1.2, 35) * 0.3, 80.86, 0.6)

fx = reverb(fx, 1.6, 0.3)
amb = reverb(amb, 1.0, 0.15)

# Voz delante: ambiente y efectos más bajos y apartándose cuando hablas (como en el vídeo de los golpes)
AMB_G, FX_G = 0.3, 0.36
def movavg(x, n):
    c = np.cumsum(np.concatenate([np.zeros(n // 2 + 1), x, np.zeros(n // 2)]))
    return (c[n:] - c[:-n])[:len(x)] / n


venv = movavg(np.abs(V), 4800)
act = np.clip(venv / (np.percentile(venv, 99) * 0.25), 0, 1)
act = movavg(movavg(act, int(0.15 * SR)), int(0.15 * SR))  # ataque/caída suaves
mix = V + amb * AMB_G * (1 - 0.6 * act) + fx * FX_G * (1 - 0.45 * act)
np.save('out/stems_check.npy', np.array([np.sqrt(np.mean(V[act > 0.5] ** 2)), np.sqrt(np.mean(((amb * AMB_G * (1 - 0.6 * act) + fx * FX_G * (1 - 0.45 * act)))[act > 0.5] ** 2))]))
L = mix + amb * 0.02 * np.sin(2 * np.pi * 0.05 * t)
R = mix - amb * 0.02 * np.sin(2 * np.pi * 0.05 * t)
st = np.stack([L, R], 1)
st = np.tanh(st / (np.percentile(np.abs(st), 99.95) + 1e-9) * 0.9) * 0.95

if HOOK > 0:
    nh = int(HOOK * SR)
    th = np.arange(nh) / SR
    h = np.zeros(nh)
    hb = sum(np.sin(2 * np.pi * 120 * k * th + k) / k ** 0.8 for k in range(1, 14))
    h += filt(np.tanh(hb * 1.6), lo=70, hi=6000) * 0.12
    place(h, clunk(1.2), 0.0)
    place(h, boom(HOOK + 0.5, 60), 0.12, 0.9)
    place(h, screech(0.5), 0.12, 0.5)
    place(h, sting(HOOK, (466, 494, 523, 988)), 0.12, 0.35)
    for c in (0.55, 0.7, 0.95):
        place(h, zap(0.2), c, 0.6)
    h = reverb(h, 1.2, 0.3)
    h *= np.clip((HOOK - th) / 0.12, 0, 1)
    h = np.tanh(h / (np.abs(h).max() + 1e-9) * 1.3) * 0.95
    st = np.concatenate([np.stack([h, h], 1), st])
pcm = (st * 32767).astype(np.int16)
with wave.open('out/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', pcm.shape)
