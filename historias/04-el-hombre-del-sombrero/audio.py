"""Diseño sonoro de «El hombre del sombrero». Uso: python3 historias/04-el-hombre-del-sombrero/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=17)
DUR = CONF['duracion']
NV = CONF.get('vision_nocturna')

# Mismos tiempos que timeline.js (T)
TALL, HAT, NOFACE, WAKE, THERE, LOOKING = 7.87, 8.66, 10.21, 14.9, 17.3, 21.62
NIGHTS = [23.2, 23.85, 24.45, 25.05]
PHONE, WARN, DARK, AGAIN, EMPTY, OVER = 25.65, 32.55, 35.42, 37.95, 40.84, 44.03
SPOKE, VOICE1, ASK, VOICE2, CLOSET = 50.47, 52.14, 61.07, 63.16, 66.9
BEHIND, CREAK, OPEN, OUT, LUNGE, END = 69.0, 70.8, 72.53, 74.3, 74.75, 75.35

# ---------------- narración ----------------
V = load_voice()


def doubled(a, b, f1=0.74, f2=0.5, g=0.7, wet_s=2.0):
    """Su voz: la frase doblada más grave y con eco."""
    i0, i1 = int(a * SR), int(b * SR)
    q = V[i0:i1]
    d = np.concatenate([np.zeros(int(0.03 * SR)), pitch_shift(q, f1)])[:len(q)]
    low = pitch_shift(q, f2) * 0.6
    wet = reverb(np.pad(d * 0.7 + low, (0, int(2 * SR))), wet_s, 0.5, decay=3.0)
    place(V, wet, a, g)


doubled(VOICE1 - 0.08, 55.5)      # «No tienes que tenerme miedo. No vengo a por ti.»
doubled(VOICE2 - 0.08, 68.4)      # «Vengo todas las noches... desde el armario.»

# ---------------- ambiente ----------------
amb = np.zeros(N)
DREAM = env([(0, 0), (0.5, 1), (12.3, 1), (12.6, 0), (DUR, 0)])
ROOM = 1 - DREAM
# sueño: viento grave + coro lejano
wind = filt(noise(DUR), lo=60, hi=700); wind /= np.abs(wind).max()
amb += wind * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t)) * DREAM * 0.12
choir = sum(np.sin(2 * np.pi * f * t * (1 + 0.004 * np.sin(2 * np.pi * 0.21 * t + f))) for f in (196, 208, 247, 262))
amb += choir / 4 * env([(0, 0), (1.5, 0.4), (NOFACE, 1), (12.3, 0.6), (12.6, 0), (DUR, 0)]) * 0.03
# dormitorio: aire de la habitación, viento fuera, reloj
amb += room_tone() * ROOM * 0.06
outside = filt(noise(DUR), lo=150, hi=1200); outside /= np.abs(outside).max()
amb += outside * (0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t + 1)) ** 2 * ROOM * 0.03
# parálisis del sueño: pitido agudo + presión grave mientras no puede moverse
para = env([(0, 0), (WAKE, 0), (WAKE + 0.4, 1), (PHONE - 0.3, 1), (PHONE, 0), (AGAIN, 0), (AGAIN + 1, 1), (BEHIND, 1.2), (BEHIND + 0.3, 0.5), (END, 0.8), (END + 0.02, 0), (DUR, 0)])
amb += (np.sin(2 * np.pi * 6200 * t) * 0.02 + np.sin(2 * np.pi * 6230 * t) * 0.02) * para
amb += drone(N, 36.7) * (0.4 + para) * ROOM * env([(0, 0), (EMPTY, 1), (EMPTY + 0.1, 0.3), (OVER, 0.3), (OVER + 0.05, 1.2), (DUR, 1.2)]) * 0.04
amb += drone(N, 41.2) * DREAM * 0.05
amb = reverb(amb, 1.2, 0.2)

# ---------------- efectos ----------------
fx = np.zeros(N)
for at in [3.6, 12.5, PHONE, AGAIN, 56.85]:                  # cortes
    place(fx, whoosh(0.6), at - 0.3, 0.45)
place(fx, boom(1.6, 48), TALL, 0.5)                          # alto
place(fx, whoosh(0.5), HAT - 0.2, 0.5)                        # con sombrero
place(fx, boom(2.4, 44), NOFACE, 0.8)                         # sin cara
place(fx, sting(2.0, (233, 247, 262, 494)), NOFACE, 0.15)
# reloj de la mesilla
k = 12.6
while k < DUR - 1.0:
    if not (23.2 <= k < 25.65):
        place(fx, tick(), k, 0.18)
    k += 1.0
place(fx, filt(noise(0.5), lo=300, hi=2500) * np.exp(-tl(0.5) * 5) * 0.8, WAKE - 0.05, 0.5)   # se despierta de golpe (inspiración)
place(fx, sting(2.2, (311, 330, 349, 698)), THERE, 0.15)     # ahí estaba
place(fx, boom(2.2, 50), THERE, 0.6)
place(fx, creak(0.9), LOOKING - 0.1, 0.35)                   # ladea la cabeza
for i, a in enumerate(NIGHTS):                                # cada noche más cerca
    place(fx, zap(0.25), a, 0.5)
    place(fx, boom(1.2, 60 - 4 * i), a, 0.25 + 0.1 * i)
for a, b in nv_ranges(NV):
    hiss = filt(noise(DUR), lo=3000, hi=12000)
    fx += hiss / np.abs(hiss).max() * env([(0, 0), (a, 0), (a + 0.02, 1), (b, 1), (b + 0.02, 0), (DUR, 0)]) * 0.02
for k2 in range(9):                                           # desliza el dedo por el móvil
    place(fx, filt(noise(0.06), lo=1500, hi=5000) * np.exp(-tl(0.06) * 60), 26.4 + k2 * 0.62, 0.12)
hb, k2 = WARN - 0.3, 0
while hb < DARK:                                              # latido mientras lee la advertencia
    place(fx, heartbeat(), hb, 0.4 + 0.03 * k2); hb += 0.8; k2 += 1
place(fx, clunk(0.5), DARK, 0.4)                              # apaga el móvil
place(fx, boom(2.0, 46), DARK, 0.55)
# su aliento, muy cerca
breath = filt(noise(DUR), lo=250, hi=2200); breath /= np.abs(breath).max()
bcycle = np.clip(np.sin(2 * np.pi * 0.42 * t), 0, 1) ** 2 + 0.6 * np.clip(-np.sin(2 * np.pi * 0.42 * t), 0, 1) ** 2
fx += breath * bcycle * env([(0, 0), (OVER, 0), (OVER + 0.6, 1), (49.0, 1), (49.8, 0.4), (68.5, 0.4), (68.8, 0), (DUR, 0)]) * 0.09
place(fx, sting(2.4), OVER, 0.15)                             # inclinado sobre ella
place(fx, boom(2.4, 52), OVER, 0.7)
place(fx, boom(2.6, 40), SPOKE, 0.6)                          # habló
place(fx, zap(0.35), SPOKE, 0.3)
place(fx, whoosh(0.5), CLOSET, 0.6)                           # barrido al armario
place(fx, boom(1.8, 50), CLOSET + 0.3, 0.4)
hb, k2 = BEHIND, 0
while hb < OPEN:                                              # silencio y latido
    place(fx, heartbeat(), hb, 0.45 + 0.04 * k2); hb += max(0.45, 0.85 - 0.06 * k2); k2 += 1
place(fx, creak(1.6), CREAK, 0.45)                            # la puerta del armario...
place(fx, creak(2.0), OPEN, 0.7)
place(fx, sting(1.6, (311, 330, 349, 659)), 73.4, 0.15)       # ojos dentro
place(fx, screech(0.6), LUNGE, 0.85)                          # se abalanza
place(fx, boom(2.6, 58), LUNGE, 0.9)
fx = reverb(fx, 1.5, 0.3)
fx *= env([(0, 1), (END + 0.02, 1), (END + 0.6, 0.5), (DUR, 0)])


def gancho(sec):
    """Gancho: aliento cerca + impacto grave + nota disonante."""
    th = np.arange(int(sec * SR)) / SR
    h = np.zeros(len(th))
    b = filt(rng.standard_normal(len(th)), lo=250, hi=2200)
    h += b / np.abs(b).max() * np.clip(np.sin(2 * np.pi * 0.9 * th), 0, 1) ** 2 * 0.25
    place(h, boom(sec, 50), 0.12, 0.8)
    place(h, knock(1.3, wood=False), 0.12, 0.6)
    place(h, sting(sec, (311, 330, 349, 698)), 0.12, 0.4)
    return reverb(h, 1.4, 0.35)


finish(V, amb, fx, hook=gancho, amb_g=0.36, fx_g=0.5)  # historia tranquila: efectos algo más presentes
