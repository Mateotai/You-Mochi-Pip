"""Diseño sonoro de «La luz del campo». Uso: python3 historias/06-la-luz-del-campo/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=29)
DUR = CONF['duracion']

# Mismos tiempos que timeline.js (T)
SLEEP, DARK, CUP, WAKE, BACK, WARN, CLOTH, LAMP_OFF = 6.9, 7.6, 11.3, 13.77, 14.6, 30.11, 37.9, 47.6
FOUR, DRAG, LIGHT, MAN, SHAKE, VOICE, SAY = 52.63, 54.2, 64.61, 75.16, 78.5, 85.86, 88.53
FLOOR, UNDER, SON, GRAB, EYES, FENCE, NAME, ASK, YES, LIDS = 94.6, 97.6, 103.87, 106.44, 109.33, 113.69, 116.77, 122.70, 124.91, 127.6
ALL, OUT, ONE, PALM, INSIDE, END = 130.29, 134.9, 137.86, 140.17, 142.17, 143.55

# ---------------- narración ----------------
V = load_voice()


def doubled(a, b, f1, f2, g=0.5, wet_s=1.8):
    i0, i1 = int(a * SR), int(b * SR)
    q = V[i0:i1]
    d = np.concatenate([np.zeros(int(0.03 * SR)), pitch_shift(q, f1)])[:len(q)]
    low = pitch_shift(q, f2) * 0.4
    wet = reverb(np.pad(d * 0.7 + low, (0, int(2 * SR))), wet_s, 0.5, decay=3.0)
    place(V, wet, a, g)


doubled(ASK - 0.05, 123.6, 1.35, 0.7, g=0.5)              # «¿Ya puedo salir?» (el niño… o lo que hay en él)
doubled(SAY - 0.05, 90.8, 0.9, 0.9, g=0.25, wet_s=2.6)    # la voz del abuelo desde el patio, lejana

# ---------------- ambiente ----------------
amb = np.zeros(N)
seg = lambda a, b, f=0.25: env([(0, 0), (max(0, a - f), 0), (a, 1), (b, 1), (b + f, 0), (DUR, 0)])
# grillos (se callan cuando se apagan las luces)
cr = np.zeros(N)
for f0, rate, ph in [(4300, 2.7, 0), (4700, 3.1, 1.3), (5200, 2.3, 2.1)]:
    chirp = (np.sin(2 * np.pi * rate * t + ph) > 0.6).astype(float)
    chirp *= (np.sin(2 * np.pi * 28 * t) > 0)
    cr += np.sin(2 * np.pi * f0 * t) * movavg(chirp, 96)
CRICKETS = env([(0, 0), (0.6, 1), (DARK, 1), (DARK + 0.02, 0), (BACK, 0), (BACK + 1.0, 1), (48.9, 1), (52.4, 0.35),
                (61.0, 0.25), (62.0, 0), (82.6, 0), (83.5, 0.4), (OUT, 0.5), (OUT + 0.02, 0), (DUR, 0)])
amb += cr * CRICKETS * 0.02
wind = filt(noise(DUR), lo=80, hi=700); wind /= np.abs(wind).max()
amb += wind * (0.6 + 0.4 * np.sin(2 * np.pi * 0.08 * t)) * env([(0, 1), (OUT, 1), (OUT + 0.02, 0), (DUR, 0)]) * 0.07
# cocina: aire de habitación y el candil
amb += room_tone() * 0.05
flame = filt(noise(DUR), lo=200, hi=1500); flame /= np.abs(flame).max()
amb += flame * (seg(4.0, 7.35) + seg(10.6, LAMP_OFF)) * 0.025
# la luz: zumbido grave que tiembla
hum = (np.sin(2 * np.pi * 110 * t) + 0.5 * np.sin(2 * np.pi * 165.4 * t) + 0.3 * np.sin(2 * np.pi * 220.7 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.1 * t))
amb += hum * env([(0, 0), (61.5, 0), (LIGHT, 1), (82.6, 1), (82.7, 0), (92.4, 0), (92.5, 1), (106.3, 1), (106.4, 0),
                  (ONE, 0), (ONE + 0.5, 0.5), (INSIDE, 1.2), (END, 1.2), (END + 0.02, 0), (DUR, 0)]) * 0.035
amb += drone(N, 38.9) * env([(0, 0.2), (52.4, 0.3), (LIGHT, 0.8), (MAN, 1.2), (SON, 1.4), (OUT, 1.4), (OUT + 0.02, 0.2), (END, 0.6), (END + 0.02, 0), (DUR, 0)]) * 0.05
amb *= env([(0, 0), (0.6, 1), (DUR, 1)])
amb = reverb(amb, 1.2, 0.2)

# ---------------- efectos ----------------
fx = np.zeros(N)
for at in [4.0, 7.35, 10.6, 16.35, 21.7, 27.2, 35.85, 48.95, 52.5, 61.45, 82.6, 92.4, 106.35, 109.2, 130.2]:   # cortes
    place(fx, whoosh(0.6), at - 0.3, 0.15)
place(fx, boom(2.2, 44), DARK, 0.7)                          # el valle a oscuras
place(fx, clunk(0.6), DARK, 0.3)
sc = filt(noise(0.5), lo=600, hi=3000) * np.sin(np.pi * tl(0.5) / 0.5)
place(fx, sc * 0.2, CUP, 0.4)                                 # aparta la taza
place(fx, filt(noise(0.4), lo=300, hi=2500) * np.exp(-tl(0.4) * 6) * 0.5, WAKE - 0.05, 0.3)   # despierta
place(fx, riser(0.8, 200, 900), BACK - 0.6, 0.12)            # la luz vuelve
place(fx, sting(2.2, (311, 330, 349, 698)), WARN, 0.07)       # «no la mires de frente»
place(fx, boom(1.6, 50), WARN, 0.3)
sw = filt(noise(1.2), lo=400, hi=4000) * np.sin(np.pi * tl(1.2) / 1.2)
place(fx, sw * 0.25, CLOTH, 0.4)                              # el mantel
place(fx, filt(noise(0.3), lo=300, hi=2000) * np.exp(-tl(0.3) * 12), LAMP_OFF - 0.05, 0.2)   # sopla el candil
place(fx, clunk(0.4), 50.65, 0.08)                             # luz de su cuarto
drag = filt(noise(1.1), lo=150, hi=1800) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * tl(1.1))) * np.sin(np.pi * tl(1.1) / 1.1)
place(fx, drag * 0.6, DRAG, 0.15)                             # la silla se arrastra
place(fx, creak(0.9), DRAG + 0.2, 0.12)
place(fx, creak(1.4), 57.6, 0.3)                              # la puerta entreabierta
place(fx, sting(2.6, (233, 247, 262, 494)), LIGHT, 0.1)       # una luz a la altura de su cara
place(fx, boom(2.2, 46), LIGHT, 0.5)
for k in range(5):
    place(fx, heartbeat(), 65.4 + k * 0.8, 0.35)
place(fx, boom(2.4, 42), MAN, 0.75)                           # la sombra de un hombre
place(fx, sting(2.4, (311, 330, 349, 659)), MAN, 0.1)
for k in range(9):                                             # solloza
    at = SHAKE - 0.6 + k * 0.48 + 0.1 * rng.random()
    b = filt(noise(0.35), lo=300, hi=1600) * np.sin(np.pi * tl(0.35) / 0.35) ** 2
    place(fx, b * (0.5 + 0.5 * rng.random()), at, 0.12)
place(fx, sting(2.0, (233, 247, 262, 523)), VOICE, 0.07)      # su voz venía del patio
place(fx, boom(1.8, 50), VOICE, 0.4)
place(fx, whoosh(0.8), 92.6, 0.12)                             # la luz se mueve


def bell(f, sec=1.6):
    tt = tl(sec)
    return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt * 3)


place(fx, bell(880), FLOOR, 0.12)                             # otra en el suelo
place(fx, bell(990), UNDER, 0.12)                             # otra debajo de la mesa
for i in range(6):
    place(fx, bell(1046 + i * 70, 1.0), 100.6 + i * 0.55, 0.025)
place(fx, boom(2.4, 44), SON, 0.35)                            # donde dormía mi hijo
place(fx, sting(2.4, (311, 330, 349, 698)), SON, 0.05)
place(fx, creak(0.8), GRAB, 0.3)                              # la cama
for s_ in steps_of((109.3, 120.4, 1.7)):                       # pasos en la hierba
    place(fx, step('carpet', 0.45), s_, 0.35)
place(fx, sting(2.2, (311, 330, 349, 698)), ASK, 0.08)        # «¿Ya puedo salir?»
place(fx, riser(2.2, 120, 900), YES + 0.3, 0.1)
hb, k2 = LIDS - 0.4, 0
while hb < ALL:
    place(fx, heartbeat(), hb, 0.4 + 0.04 * k2); hb += 0.7; k2 += 1
place(fx, boom(3.0, 38), OUT, 0.95)                           # todas las luces se apagan
place(fx, clunk(1.0), OUT, 0.5)
place(fx, sting(2.6, (466, 494, 523, 988), trem=3), ONE, 0.06)   # todas menos una
place(fx, riser(1.8, 150, 1200), INSIDE - 1.6, 0.08)
place(fx, screech(0.6), INSIDE + 0.15, 0.7)                   # desde dentro
place(fx, boom(2.6, 56), INSIDE, 0.9)
fx = reverb(fx, 1.4, 0.28)
fx *= env([(0, 1), (END + 0.02, 1), (END + 0.6, 0.5), (DUR, 0)])


def gancho(sec):
    """Gancho: zumbido de la luz + impacto grave + nota disonante."""
    th = np.arange(int(sec * SR)) / SR
    h = (np.sin(2 * np.pi * 110 * th) + 0.5 * np.sin(2 * np.pi * 165.4 * th)) * 0.15
    place(h, boom(sec, 48), 0.12, 0.8)
    place(h, knock(1.2, wood=False), 0.12, 0.5)
    place(h, sting(sec, (311, 330, 349, 698)), 0.12, 0.4)
    return reverb(h, 1.4, 0.35)


finish(V, amb, fx, hook=gancho)
