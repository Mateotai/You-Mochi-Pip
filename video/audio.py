"""Mezcla de audio: la narración original + ambiente sintetizado (sin muestras externas).

Uso: python3 audio.py  -> out/mix.wav
"""
import subprocess
import sys
import wave
import numpy as np

# python3 audio.py [gancho_seg] [nv_inicio:nv_fin]
HOOK = float(sys.argv[1]) if len(sys.argv) > 1 else 0.0
NV = tuple(map(float, sys.argv[2].split(':'))) if len(sys.argv) > 2 else None

SR = 48000
DUR = 89.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
t = np.arange(N) / SR


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def env(points):
    """Envolvente lineal por puntos [(seg, valor), ...]."""
    xs, ys = zip(*points)
    return np.interp(t, xs, ys)


def fft_filter(x, lo=None, hi=None):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 4)
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(X * g, n=len(x))


def reverb(x, secs=1.6, wet=0.35):
    n = int(SR * secs)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 4.5)
    ir = fft_filter(ir, lo=120, hi=5000)
    ir /= np.sqrt((ir ** 2).sum())
    L = len(x) + n
    nfft = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:len(x)]
    return x * (1 - wet) + y * wet * 3


def place(buf, sig, at, gain=1.0):
    i = int(at * SR)
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[:j - i] * gain


def knock(strength=1.0, wood=True):
    """Golpe seco y grave contra una pared: cuerpo grave + impacto + vibración de la pared."""
    n = int(SR * 0.9)
    tt = np.arange(n) / SR
    f = 62 + 40 * np.exp(-tt * 30)  # caída de tono: pegada
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 1.2
    mid = (np.sin(2 * np.pi * 150 * tt) * 0.7 + np.sin(2 * np.pi * 235 * tt) * 0.35) * np.exp(-tt * 22)
    thud = fft_filter(rng.standard_normal(n), hi=350) * np.exp(-tt * 25) * 1.4
    click = fft_filter(rng.standard_normal(n), lo=600, hi=3500) * np.exp(-tt * 120) * (0.9 if wood else 0.45)
    rattle = fft_filter(rng.standard_normal(n), lo=1800, hi=6000) * np.exp(-tt * 14) * (np.sin(2 * np.pi * 31 * tt) > 0) * 0.08
    sig = body + mid + thud + click + rattle
    return np.tanh(sig * 1.3) * strength


def tick():
    n = int(SR * 0.04)
    tt = np.arange(n) / SR
    return fft_filter(rng.standard_normal(n), lo=2000, hi=9000) * np.exp(-tt * 300) * 0.5


def boom(length=2.5):
    n = int(SR * length)
    tt = np.arange(n) / SR
    f = 55 * np.exp(-tt * 0.8) + 28
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 1.6) + fft_filter(rng.standard_normal(n), hi=300) * np.exp(-tt * 3) * 0.6


def riser(length=1.2):
    n = int(SR * length)
    tt = np.arange(n) / SR
    noise = fft_filter(rng.standard_normal(n), lo=300, hi=6000)
    return noise * (tt / length) ** 3 * 0.5


# ---------------- narración ----------------
voice = decode('assets/historia.opus')
voice = voice / (np.abs(voice).max() + 1e-9) * 0.9
V = np.zeros(N)
V[:len(voice)] = voice[:N]

# ---------------- ambiente ----------------
amb = np.zeros(N)
# dron grave con batido lento
dr = (np.sin(2 * np.pi * 43.65 * t) + 0.7 * np.sin(2 * np.pi * 44.15 * t) + 0.35 * np.sin(2 * np.pi * 65.4 * t + 1.0)
      + 0.15 * np.sin(2 * np.pi * 87.3 * t * (1 + 0.002 * np.sin(2 * np.pi * 0.07 * t))))
drone_env = env([(0, 0), (2.5, 1), (57.4, 1), (58.2, 0.35), (69.6, 0.35), (70.3, 1.25), (76.6, 1.25), (77, 1), (84.8, 1.3),
                 (88.45, 1.5), (88.5, 0), (DUR, 0)])
amb += dr * drone_env * 0.05
# tono de habitación / viento (ruido marrón filtrado)
brown = np.cumsum(rng.standard_normal(N)); brown -= np.convolve(brown, np.ones(4800) / 4800, mode='same')
brown = fft_filter(brown, lo=40, hi=400); brown /= np.abs(brown).max()
amb += brown * env([(0, 0), (2, 1), (88.45, 1), (88.5, 0), (DUR, 0)]) * 0.05
# disonancia aguda tenue en la segunda mitad
hi = np.sin(2 * np.pi * 932 * t) * 0.5 + np.sin(2 * np.pi * 987 * t) * 0.5
amb += hi * env([(0, 0), (60, 0), (67, 0.4), (70, 0.2), (72, 0.6), (75.2, 1), (75.3, 0), (81, 0), (87, 0.7), (88.45, 1), (88.5, 0), (DUR, 0)]) * 0.008
# lluvia en el plano exterior
rain = fft_filter(rng.standard_normal(N), lo=700, hi=7000)
rain /= np.abs(rain).max()
amb += rain * env([(0, 0), (4.2, 0), (4.8, 1), (12.6, 1), (13.2, 0), (DUR, 0)]) * 0.07

# ---------------- efectos ----------------
fx = np.zeros(N)
# refuerzo grave bajo los "toc" narrados
for k in [26.17, 27.74, 29.20, 54.29, 55.54, 56.87]:
    place(fx, knock(1.0, wood=False), k - 0.01)
# los tres golpes finales, desde el armario
for k, s in zip([85.45, 86.05, 86.65], [1.2, 1.35, 1.5]):
    place(fx, knock(s), k)
# tic-tac del reloj en los primeros planos
for t0, t1, hit in [(18.75, 21.0, 19.95), (50.2, 52.3, 50.9), (79.2, 81.3, 80.0)]:
    k = np.ceil(t0 - hit)
    while hit + k < t1:
        place(fx, tick(), hit + k, 0.25 if hit + k != hit else 0.45)
        k += 1
# revelación: "era la suya"
place(fx, riser(1.1), 74.15, 0.35)
place(fx, boom(2.6), 75.26, 0.55)
# corte final
place(fx, riser(1.2), 87.3, 0.4)
place(fx, boom(3.0), 88.5, 0.6)
# glitch de la grabación
gl = fft_filter(rng.standard_normal(N), lo=1500, hi=9000)
gate = (np.sin(2 * np.pi * 13 * t) > 0.3) * (np.sin(2 * np.pi * 3.1 * t + 1) > -0.2)
fx += gl * gate * env([(0, 0), (67.0, 0), (67.2, 0.5), (68.3, 0.5), (68.4, 0.9), (69.6, 0.9), (70.1, 0), (DUR, 0)]) * 0.03

# siseo de cámara durante la grabación en visión nocturna
if NV:
    hiss = fft_filter(rng.standard_normal(N), lo=3000, hi=12000)
    hiss /= np.abs(hiss).max()
    fx += hiss * env([(0, 0), (NV[0] - 0.01, 0), (NV[0], 1), (NV[1], 1), (NV[1] + 0.01, 0), (DUR, 0)]) * 0.025

fx = reverb(fx, 1.8, 0.4)
amb = reverb(amb, 1.2, 0.2)

# ducking suave del ambiente bajo la voz
venv = np.convolve(np.abs(V), np.ones(4800) / 4800, mode='same')
duck = 1 - 0.35 * np.clip(venv / (venv.max() * 0.3), 0, 1)
mix = V + amb * duck + fx
# estéreo leve: ambiente decorrelacionado
L = mix + amb * 0.02 * np.sin(2 * np.pi * 0.05 * t)
R = mix - amb * 0.02 * np.sin(2 * np.pi * 0.05 * t)
st = np.stack([L, R], 1)
st = np.tanh(st / (np.percentile(np.abs(st), 99.95) + 1e-9) * 0.9) * 0.95  # limitador suave
if HOOK > 0:
    # gancho: golpe fuerte inmediato + impacto grave + nota disonante
    nh = int(HOOK * SR)
    th = np.arange(nh) / SR
    h = np.zeros(nh)
    place(h, knock(1.6), 0.12)
    place(h, boom(HOOK), 0.12, 0.7)
    sting = (np.sin(2 * np.pi * 466 * th) + np.sin(2 * np.pi * 494 * th) + 0.5 * np.sin(2 * np.pi * 988 * th)) * np.exp(-np.maximum(th - 0.12, 0) * 2.5) * (th > 0.12)
    h += sting * 0.06
    h = reverb(h, 1.2, 0.35)
    h *= np.clip((HOOK - th) / 0.15, 0, 1)
    h = np.tanh(h / (np.abs(h).max() + 1e-9) * 1.2) * 0.95
    st = np.concatenate([np.stack([h, h], 1), st])
pcm = (st * 32767).astype(np.int16)
with wave.open('out/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', pcm.shape)
