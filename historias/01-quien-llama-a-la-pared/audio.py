"""Diseño sonoro de «¿Quién llama a la pared?». Uso: python3 historias/01-quien-llama-a-la-pared/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=7)
DUR = CONF['duracion']
NV = CONF.get('vision_nocturna')


# subida de ruido propia de esta historia (más seca que la de la librería)
def riser(length=1.2):
    tt = tl(length)
    return filt(noise(length), lo=300, hi=6000) * (tt / length) ** 3 * 0.5


V = load_voice()

# ---------------- ambiente ----------------
amb = np.zeros(N)
# dron grave con batido lento
dr = (np.sin(2 * np.pi * 43.65 * t) + 0.7 * np.sin(2 * np.pi * 44.15 * t) + 0.35 * np.sin(2 * np.pi * 65.4 * t + 1.0)
      + 0.15 * np.sin(2 * np.pi * 87.3 * t * (1 + 0.002 * np.sin(2 * np.pi * 0.07 * t))))
drone_env = env([(0, 0), (2.5, 1), (57.4, 1), (58.2, 0.35), (69.6, 0.35), (70.3, 1.25), (76.6, 1.25), (77, 1), (84.8, 1.3),
                 (88.45, 1.5), (88.5, 0), (DUR, 0)])
amb += dr * drone_env * 0.05
# tono de habitación / viento (ruido marrón filtrado)
brown = room_tone()
amb += brown * env([(0, 0), (2, 1), (88.45, 1), (88.5, 0), (DUR, 0)]) * 0.05
# disonancia aguda tenue en la segunda mitad
hi = np.sin(2 * np.pi * 932 * t) * 0.5 + np.sin(2 * np.pi * 987 * t) * 0.5
amb += hi * env([(0, 0), (60, 0), (67, 0.4), (70, 0.2), (72, 0.6), (75.2, 1), (75.3, 0), (81, 0), (87, 0.7), (88.45, 1), (88.5, 0), (DUR, 0)]) * 0.008
# lluvia en el plano exterior
rain = filt(rng.standard_normal(N), lo=700, hi=7000)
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
gl = filt(rng.standard_normal(N), lo=1500, hi=9000)
gate = (np.sin(2 * np.pi * 13 * t) > 0.3) * (np.sin(2 * np.pi * 3.1 * t + 1) > -0.2)
fx += gl * gate * env([(0, 0), (67.0, 0), (67.2, 0.5), (68.3, 0.5), (68.4, 0.9), (69.6, 0.9), (70.1, 0), (DUR, 0)]) * 0.03

# siseo de cámara durante la grabación en visión nocturna
if NV:  # NV = tramo en visión nocturna (historia.json)
    hiss = filt(rng.standard_normal(N), lo=3000, hi=12000)
    hiss /= np.abs(hiss).max()
    fx += hiss * env([(0, 0), (NV[0] - 0.01, 0), (NV[0], 1), (NV[1], 1), (NV[1] + 0.01, 0), (DUR, 0)]) * 0.025

fx = reverb(fx, 1.8, 0.4)
amb = reverb(amb, 1.2, 0.2)



def gancho(sec):
    """Gancho: golpe fuerte inmediato + impacto grave + nota disonante."""
    th = np.arange(int(sec * SR)) / SR
    h = np.zeros(len(th))
    place(h, knock(1.6), 0.12)
    place(h, boom(sec, 55), 0.12, 0.7)
    h += (np.sin(2 * np.pi * 466 * th) + np.sin(2 * np.pi * 494 * th) + 0.5 * np.sin(2 * np.pi * 988 * th)) * np.exp(-np.maximum(th - 0.12, 0) * 2.5) * (th > 0.12) * 0.06
    return reverb(h, 1.2, 0.35)


# Niveles del estándar del canal (voz clara por encima de golpes y ambiente)
finish(V, amb, fx, hook=gancho)
