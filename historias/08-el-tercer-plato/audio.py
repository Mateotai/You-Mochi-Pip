"""Diseño sonoro de «El tercer plato». Uso: python3 historias/08-el-tercer-plato/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=808)
DUR = CONF['duracion']

# Mismos tiempos que timeline.js (T)
ARRIVE, MINE, DOOR, CLOCKS, TOWER, LOG, STORM, WAVES, CALM = 3.40, 14.3, 19.9, 21.61, 26.31, 29.01, 32.7, 34.3, 36.46
PAGES, ARRIVAL, BEFORE, TES, CROWN, TWIST2, SAT, INK, HOT = 43.25, 45.91, 53.65, 61.29, 68.45, 75.3, 76.89, 79.35, 84.6
RUN, BOLTS, NEVER, MOTHER, AGAIN, HORN, MEMORY, MAN = 86.39, 87.7, 92.9, 94.27, 99.32, 102.8, 105.37, 113.25
PEN2, HAND, LAMP, LINE, CUANDO, GLOW, LLAME, ABRAS, OFF = 115.99, 117.73, 121.3, 122.93, 127.40, 127.95, 128.72, 130.59, 132.9
SIT, EYES, K1, K2, END = 136.98, 140.9, 142.05, 142.5, 142.95

# ---------------- narración ----------------
V = load_voice()
# «Nunca hay nadie»: me contesto con la voz de mi madre (voz doblada, más aguda y lejana)
i0, i1 = int((NEVER - 0.05) * SR), int(93.75 * SR)
q = V[i0:i1]
d = np.concatenate([np.zeros(int(0.04 * SR)), pitch_shift(q, 1.32)])[:len(q)]
place(V, reverb(np.pad(d, (0, int(2 * SR))), 2.2, 0.55, decay=2.5), NEVER - 0.05, 0.45)

# ---------------- tramos ----------------
seg = lambda a, b, f=0.25: env([(0, 0), (max(0, a - f), 0), (a, 1), (b, 1), (b + f, 0), (DUR, 0)])
OUTSIDE = [(0, 4.6), (15.6, 21.45), (30.9, 39.3), (48.0, 52.4), (101.65, 110.15), (131.65, 136.85)]
out_e = np.clip(sum(seg(a, b, 0.15) for a, b in OUTSIDE), 0, 1)
in_e = 1 - out_e
MEM = [(94.05, 99.0), (105.15, 108.65)]
mem_e = np.clip(sum(seg(a, b, 0.2) for a, b in MEM), 0, 1)

# ---------------- ambiente ----------------
amb = np.zeros(N)
# el mar: rompientes lentas (fuera claro, dentro amortiguado)
surf = filt(noise(DUR), lo=120, hi=2500); surf /= np.abs(surf).max()
swell = 0.45 + 0.55 * np.clip(np.sin(2 * np.pi * t / 7.3) + 0.4 * np.sin(2 * np.pi * t / 4.1 + 1), 0, None) ** 1.5
low = filt(noise(DUR), lo=40, hi=400); low /= np.abs(low).max()
calm = 1 - 0.75 * seg(35.95, 39.3)
amb += (surf * out_e * 0.16 + low * in_e * 0.08) * swell * calm * (1 - mem_e)
# viento
wind = filt(noise(DUR), lo=100, hi=900); wind /= np.abs(wind).max()
amb += wind * (0.6 + 0.4 * np.sin(2 * np.pi * 0.07 * t)) * (0.06 + 0.05 * out_e) * (1 - mem_e)
# habitación
amb += room_tone() * 0.05 * in_e
# tormentas: la que describía la bitácora y la que llega al final
rain = filt(noise(DUR), lo=1500, hi=9000); rain /= np.abs(rain).max()
rain_e = seg(30.9, 35.95, 0.2) + env([(0, 0), (133.85, 0), (136.5, 1), (DUR, 1)])
amb += rain * rain_e * (0.12 * out_e + 0.05 * in_e)
amb += filt(noise(DUR), lo=60, hi=500) / 3 * seg(30.9, 35.95, 0.2) * 0.25          # mar embravecido
# la lámpara encendida: zumbido grave de la lente
hum = (np.sin(2 * np.pi * 98 * t) + 0.4 * np.sin(2 * np.pi * 196.3 * t)) * (0.8 + 0.2 * np.sin(2 * np.pi * 2.3 * t))
amb += hum * env([(0, 0), (LAMP, 0), (LAMP + 0.3, 1), (OFF, 1), (OFF + 0.02, 0), (DUR, 0)]) * 0.03
# tensión
amb += drone(N, 36.7) * env([(0, 0.2), (ARRIVAL, 0.4), (SAT, 0.9), (AGAIN, 1.1), (MAN, 1.3), (CUANDO - 0.6, 1.3), (CUANDO - 0.3, 0),
                             (LLAME, 0), (LLAME + 0.3, 1.4), (END, 1.6), (END + 0.02, 0), (DUR, 0)]) * 0.05
# recuerdos: crujido de disco y caja de música desafinada
crack = filt((rng.random(N) < 0.0015) * rng.standard_normal(N), lo=1500, hi=7000) * 4
amb += crack * mem_e * 0.15


def bell(f, sec=1.4):
    tt = tl(sec)
    return (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt * 3.2)


music = np.zeros(N)
MEL = [784, 659, 698, 587, 659, 523, 587, 494]
for a, b in MEM:
    k, at = 0, a + 0.2
    while at < b - 0.3:
        place(music, bell(MEL[k % len(MEL)] * (1 - 0.012 * (k % 3))), at, 0.5)
        at += 0.55; k += 1
amb += music * 0.12
# silencio antes de «Cuando…»
amb *= env([(0, 0), (0.8, 1), (CUANDO - 0.7, 1), (CUANDO - 0.25, 0.08), (GLOW, 0.08), (LLAME, 0.7), (DUR, 1)])
amb = reverb(amb, 1.2, 0.2)

# ---------------- efectos ----------------
fx = np.zeros(N)
for at in [4.6, 15.6, 21.45, 26.3, 30.9, 35.95, 42.9, 48.0, 52.4, 63.8, 85.95, 99.0, 101.65, 110.15, 113.05, 119.55, 131.65, 136.85]:
    place(fx, whoosh(0.6), at - 0.3, 0.13)


def horn(sec=2.4, f0=112, f1=92):
    """Sirena de niebla de la barcaza: tono grave que cae."""
    tt = tl(sec)
    f = f0 + (f1 - f0) * np.clip(tt / sec, 0, 1) ** 0.6
    ph = np.cumsum(f) / SR
    s = ((ph % 1) - 0.5) + 0.6 * (((ph * 1.5) % 1) - 0.5)
    s = filt(s, hi=900)
    return s * np.minimum(1, tt / 0.15) * np.clip((sec - tt) / 0.6, 0, 1)


def thunder(sec=4.0):
    tt = tl(sec)
    crack_ = filt(noise(sec), lo=800, hi=6000) * np.exp(-tt * 18) * 0.8
    roll = filt(noise(sec), lo=30, hi=300) * np.exp(-tt * 0.9) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * tt))
    return crack_ + roll * 1.4


def paper(sec=0.35):
    tt = tl(sec)
    return filt(noise(sec), lo=1200, hi=7000) * np.sin(np.pi * tt / sec) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * tt))


def scratch(sec):
    """Plumín rascando el papel, a golpes de letra."""
    tt = tl(sec)
    m = np.clip(np.sin(2 * np.pi * 8.5 * tt + 2 * np.sin(2 * np.pi * 1.3 * tt)), 0, None) ** 0.5
    return filt(noise(sec), lo=2500, hi=9000) * m * 0.35


def ratchet(sec=0.6, rate=26):
    out = np.zeros(int(sec * SR)); k = 0.0
    while k < sec:
        place(out, tick() * (0.6 + 0.4 * rng.random()), k)
        k += 1 / rate
    return out


place(fx, horn(2.0), ARRIVE - 0.6, 0.03)                       # mi barcaza, al llegar (lejos)
place(fx, sting(2.4, (233, 247, 262, 494)), MINE, 0.08)        # la silla que siempre uso yo
place(fx, boom(1.8, 50), MINE, 0.35)
for s_ in steps_of((15.8, 19.3, 1.9)):                          # pasos en el muelle
    place(fx, step('hard', 0.5), s_, 0.3)
place(fx, creak(1.4), DOOR - 0.1, 0.35)                         # la puerta no estaba forzada
place(fx, boom(1.6, 48), CLOCKS, 0.3)                           # los relojes parados
place(fx, sting(2.0, (311, 330, 349, 659)), TOWER + 0.6, 0.05)
for at in [31.4, STORM, 33.6, WAVES + 0.2]:                     # la tormenta de la bitácora
    place(fx, thunder(3.5), at, 0.16)
spray = filt(noise(3.0), lo=200, hi=6000) * np.exp(-tl(3.0) * 1.1)
place(fx, spray, WAVES, 0.14)                                    # la ola por encima del fanal
place(fx, boom(2.4, 40), WAVES, 0.6)
for k in range(5):                                              # pasan las páginas
    place(fx, paper(0.35), PAGES + 0.1 + k * 0.38, 0.12)
place(fx, boom(2.2, 46), ARRIVAL, 0.6)                          # describían mi llegada
place(fx, sting(2.4, (311, 330, 349, 698)), ARRIVAL, 0.05)
place(fx, zap(0.3), BEFORE, 0.3)                                # cinco días antes
place(fx, boom(2.0, 44), BEFORE, 0.5)
place(fx, sting(2.6, (233, 247, 262, 523)), BEFORE, 0.07)
place(fx, sting(1.8, (466, 494, 523, 988), trem=4), TES + 1.0, 0.05)   # mi manera de cruzar las tes
place(fx, ratchet(0.6), CROWN, 0.35)                            # dos vueltas a la corona
place(fx, ratchet(0.6), CROWN + 0.75, 0.35)
echo_ = reverb(np.pad(ratchet(0.6), (0, int(1.5 * SR))), 2.0, 0.7)
place(fx, echo_, TWIST2, 0.2)                                   # «dio dos vueltas a su reloj» (el eco)
place(fx, echo_, TWIST2 + 0.75, 0.2)
place(fx, riser(1.6, 150, 900), SAT - 1.5, 0.12)                # y se sentó a escribir esto
place(fx, boom(2.6, 42), SAT, 0.8)
place(fx, sting(2.6, (311, 330, 349, 698)), SAT, 0.06)
place(fx, sting(2.0, (466, 494, 523, 988), trem=3), INK + 0.3, 0.04)
for k in range(5):                                              # la pluma, aún caliente
    place(fx, heartbeat(), HOT - 0.3 + k * 0.72, 0.45)
for s_ in steps_of((RUN - 0.3, BOLTS - 0.1, 3.6)):              # bajé corriendo
    place(fx, step('run', 0.6), s_, 0.4)
place(fx, rattle(0.6), BOLTS, 0.5)                              # los cerrojos
place(fx, clunk(0.8), BOLTS + 0.35, 0.4)
place(fx, creak(0.8), 89.1, 0.2)                                # las camas
place(fx, sting(2.2, (233, 247, 262, 494)), MOTHER - 0.2, 0.05)
place(fx, zap(0.25), 94.05, 0.2); place(fx, zap(0.25), 98.4, 0.2)
place(fx, boom(2.8, 40), AGAIN + 0.9, 0.85)                     # no era la primera vez
place(fx, sting(2.8, (311, 330, 349, 698)), AGAIN + 0.9, 0.06)
place(fx, reverb(np.pad(horn(2.6), (0, int(3 * SR))), 3.0, 0.5), HORN - 0.15, 0.06)   # la bocina del próximo relevo
place(fx, reverb(np.pad(horn(2.0, 108, 90), (0, int(2 * SR))), 3.0, 0.7), HORN + 2.4, 0.025)
place(fx, zap(0.25), 105.15, 0.2); place(fx, zap(0.25), 108.2, 0.2)
for s_ in steps_of((108.7, 110.1, 1.8)):                        # el que llega, en el muelle
    place(fx, step('hard', 0.4), s_, 0.25)
place(fx, creak(1.6), MAN - 0.1, 0.4)                           # un hombre que jura que acaba de llegar
place(fx, boom(2.2, 46), MAN + 0.9, 0.55)
place(fx, sting(2.4, (311, 330, 349, 659)), MAN + 0.9, 0.08)
place(fx, filt(noise(0.2), lo=1500, hi=5000) * np.exp(-tl(0.2) * 30), PEN2 + 0.3, 0.3)   # coge la pluma
place(fx, scratch(119.2 - HAND), HAND, 0.4)                     # escribe
place(fx, scratch(126.3 - LINE), LINE, 0.35)
place(fx, whoosh(0.9), LAMP - 0.4, 0.3)                         # enciende la lámpara
place(fx, clunk(0.9), LAMP, 0.45)
place(fx, riser(1.2, 120, 700), LAMP - 1.1, 0.08)
for k, at in enumerate([LLAME + 0.1, LLAME + 0.55]):            # pasos al otro lado de la puerta
    place(fx, step('heavy', 0.8), at, 0.55)
for k in range(5):
    place(fx, heartbeat(), LLAME + 0.4 + k * 0.62, 0.45 + 0.05 * k)
place(fx, slam(), ABRAS, 0.3)                                  # NO LE ABRAS
place(fx, boom(2.6, 42), ABRAS, 0.8)
place(fx, sting(2.6, (233, 247, 262, 494)), ABRAS, 0.1)
place(fx, clunk(1.0), OFF, 0.6)                                 # apagué el faro
for at in [135.3, 136.1, 137.6, 139.3, 140.8]:                  # la tormenta llega
    place(fx, thunder(4.0), at, 0.14)
place(fx, creak(0.9), SIT + 0.2, 0.25)                          # me siento
place(fx, riser(1.6, 120, 1000), K1 - 1.6, 0.1)
place(fx, knock(1.5), K1, 1.0)                                  # llaman a la puerta
place(fx, knock(1.5), K2, 1.0)
place(fx, thunder(4.0), K2 + 0.05, 0.3)
place(fx, boom(2.8, 40), END, 0.9)
place(fx, sting(2.6, (311, 330, 349, 698)), END, 0.08)
fx = reverb(fx, 1.4, 0.28)
fx *= env([(0, 1), (END + 0.02, 1), (END + 0.6, 0.6), (DUR, 0)])


def gancho(sec):
    """Gancho: trueno + golpe en la puerta + nota disonante."""
    h = np.zeros(int(sec * SR))
    place(h, thunder(sec), 0.1, 0.5)
    place(h, knock(1.6), 0.12)
    place(h, boom(sec, 50), 0.12, 0.7)
    place(h, sting(sec, (311, 330, 349, 698)), 0.12, 0.45)
    return reverb(h, 1.3, 0.35)


finish(V, amb, fx, hook=gancho)
