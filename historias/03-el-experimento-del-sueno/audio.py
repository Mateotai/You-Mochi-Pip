"""Diseño sonoro de «El experimento del sueño». Uso: python3 historias/03-el-experimento-del-sueno/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=13)
DUR = CONF['duracion']
NV = CONF.get('vision_nocturna')

# Mismos tiempos que timeline.js (T)
SLAM, LAUGH, HORRIBLE, WHISPER, OPEN, KNEEL = 11.1, 23.06, 26.73, 33.58, 38.4, 42.8
DREAM, WAITING, LOOK, ZOOM, QUOTE, ALL_LOOK, NV_END = 50.95, 53.4, 55.9, 57.9, 60.55, 64.75, 68.55
LAMP_OFF, PILLOW, VOICE_AT, SCARE, LUNGE, END = 71.4, 73.95, 78.40, 79.35, 79.95, 80.45


def seg_env(ranges, fade=0.05, level=1.0):
    pts = [(0, 0)]
    for a, b in ranges:
        pts += [(a, 0), (a + fade, level), (b - fade, level), (b, 0)]
    return env(pts + [(DUR, 0)])


# ---------------- narración ----------------
V = load_voice()


def doubled(a, b, f1=0.78, f2=0.55, g=0.7, wet_s=1.8):
    """Dobla un tramo de la voz más grave (la voz de «ellos»)."""
    i0, i1 = int(a * SR), int(b * SR)
    q = V[i0:i1]
    d = pitch_shift(q, f1)
    d = np.concatenate([np.zeros(int(0.03 * SR)), d])[:len(q)]
    low = pitch_shift(q, f2) * 0.55
    wet = reverb(np.pad(d * 0.7 + low, (0, int(2 * SR))), wet_s, 0.5, decay=3.0)
    place(V, wet, a, g)


doubled(QUOTE - 0.08, 68.2)                     # «Cuando duermes, nosotros también podemos verte...»
doubled(VOICE_AT - 0.08, 79.4, 0.7, 0.5, 0.85, 2.4)   # «Ya estás soñando.» desde la almohada

# ---------------- ambiente ----------------
amb = np.zeros(N)
LAB = [(0, 3.4), (7.9, DREAM), (55.62, NV_END)]
BED = [(3.4, 7.9), (68.62, END)]
buzz = buzz_tone()
flk = np.ones(N)
for a, b, sp in [(5.4, 6.4, 9.0), (26.6, 29.3, 7.0), (31.0, 35.5, 6.0), (35.55, 41.6, 8.0)]:
    m = (t >= a) & (t < b)
    flk[m] = 0.35 + 0.65 * (np.sin(2 * np.pi * sp * t[m] + 3 * np.sin(2 * np.pi * 1.3 * t[m])) > -0.3)
buzz_lvl = env([(0, 0.8), (7.9, 0.8), (SLAM, 1.0), (24, 1.0), (26.6, 0.6), (WHISPER - 0.3, 0.6), (WHISPER + 0.6, 0.2),
                (35.5, 0.3), (OPEN, 0.3), (OPEN + 0.4, 0.8), (DREAM, 0.8), (55.6, 0.25), (DUR, 0.25)])
amb += buzz * seg_env(LAB) * buzz_lvl * flk * 0.045
# aire de sala / habitación
amb += room_tone() * (seg_env(LAB) * 0.05 + seg_env(BED) * 0.07)
# dron de tensión: crece por tramos y se corta antes de los sustos
amb += drone(N, 38.9) * env([(0, 0), (1.5, 0.6), (11, 0.8), (24, 0.9), (29, 1.1), (35.5, 0.9), (41.6, 1.2), (DREAM, 1.4),
                             (55.6, 1.0), (NV_END, 1.5), (NV_END + 0.05, 0), (69.5, 0.5), (76.4, 1.3), (76.8, 0),
                             (VOICE_AT, 0), (SCARE, 0), (SCARE + 0.02, 1.8), (END, 1.8), (END + 0.05, 0), (DUR, 0)]) * 0.05
# el vacío de los sueños: viento grave y coro disonante
void = filt(noise(DUR), lo=60, hi=500); void /= np.abs(void).max()
amb += void * seg_env([(DREAM, 55.62)], 0.3) * 0.12
choir = sum(np.sin(2 * np.pi * f * t * (1 + 0.004 * np.sin(2 * np.pi * 0.3 * t + f))) for f in (220, 233, 277, 311, 330))
amb += choir / 5 * env([(0, 0), (WAITING - 0.05, 0), (WAITING, 0.9), (55.5, 0.6), (55.62, 0), (DUR, 0)]) * 0.05
amb = reverb(amb, 1.2, 0.2)

# ---------------- efectos ----------------
fx = np.zeros(N)
for at in [3.4, 29.25, 35.55, DREAM, 68.62]:            # cortes de escena
    place(fx, whoosh(0.6), at - 0.3, 0.5)
place(fx, clunk(), 6.3, 0.5)                              # la lámpara muere: «te va a costar dormir»
for s in steps_of((7.9, 9.8, 1.9)):                       # entra el último
    place(fx, step('hard'), s, 0.55)
place(fx, creak(0.9), 10.4, 0.5)                          # la puerta se cierra...
place(fx, slam(), SLAM, 1.0)                              # ...portazo
place(fx, boom(1.8, 50), SLAM, 0.5)
for k in range(4):                                        # pitido de la cámara de vigilancia
    place(fx, np.sin(2 * np.pi * 2900 * tl(0.07)) * np.exp(-tl(0.07) * 30) * 0.05, 14.2 + k * 0.5)
place(fx, sting(2.6), HORRIBLE, 0.15)                      # «cosas horribles»
place(fx, boom(2.2, 48), HORRIBLE, 0.45)
# susurro: ráfagas de ruido con forma de sílaba
wh = filt(noise(DUR), lo=2500, hi=9000)
syl_env = np.clip(np.sin(2 * np.pi * 5.3 * t + 2 * np.sin(2 * np.pi * 0.7 * t)), 0, 1) ** 2
fx += wh / np.abs(wh).max() * syl_env * env([(0, 0), (WHISPER, 0), (WHISPER + 0.3, 1), (35.4, 1), (35.55, 0), (DUR, 0)]) * 0.12
# día catorce: cerrojo, picaporte y la puerta que se abre
place(fx, rattle(0.7), OPEN - 0.9, 0.6)
place(fx, clunk(), OPEN - 0.15, 0.8)
place(fx, creak(1.6), OPEN, 0.7)
place(fx, riser(1.2, 150, 900), OPEN - 0.2, 0.25)
# de rodillas: golpes de rodillas contra el suelo + latido
for i in range(5):
    place(fx, step('heavy'), KNEEL + 0.45 + i * 0.12, 0.45)
for k in range(8):
    place(fx, heartbeat(), 44.9 + k * 0.78, 0.45)
# el vacío: subida y golpe cuando se encienden los ojos
place(fx, riser(1.6, 120, 1100), WAITING - 1.6, 0.5)
place(fx, boom(2.6, 46), WAITING, 0.8)
place(fx, sting(2.0, (311, 330, 349, 659)), WAITING, 0.15)
# la cámara: chasquido de cuello al girar, zoom digital y glitches
place(fx, clunk(0.6), 55.62, 0.4)
for k, at in enumerate([LOOK + 0.2, LOOK + 0.55, LOOK + 0.95, LOOK + 1.3]):
    place(fx, filt(noise(0.05), lo=1500, hi=6000) * np.exp(-tl(0.05) * 90), at, 0.5 + 0.1 * k)
place(fx, creak(1.4), LOOK, 0.45)
place(fx, zap(0.3), ZOOM, 0.5)
place(fx, whoosh(0.35), ZOOM - 0.1, 0.4)
for at, g in [(QUOTE, 0.35), (ALL_LOOK, 0.7), (67.0, 0.45), (NV_END - 0.4, 0.6)]:
    place(fx, zap(0.4), at, g)
place(fx, boom(2.0, 52), ALL_LOOK, 0.6)
gl = filt(noise(DUR), lo=1500, hi=9000)
gate = (np.sin(2 * np.pi * 13 * t) > 0.3) * (np.sin(2 * np.pi * 3.1 * t + 1) > -0.2)
fx += gl * gate * env([(0, 0), (ALL_LOOK, 0), (ALL_LOOK + 0.05, 0.4), (65.3, 0), (68.1, 0), (68.15, 0.6), (NV_END, 0.6), (NV_END + 0.01, 0), (DUR, 0)]) * 0.04
for a, b in nv_ranges(NV):                                 # siseo de cámara en visión nocturna
    hiss = filt(noise(DUR), lo=3000, hi=12000)
    fx += hiss / np.abs(hiss).max() * env([(0, 0), (a, 0), (a + 0.02, 1), (b, 1), (b + 0.02, 0), (DUR, 0)]) * 0.02
# el dormitorio: lámpara, almohada que respira, latido que acelera
place(fx, clunk(), LAMP_OFF, 0.6)
breath = filt(noise(DUR), lo=200, hi=1500)
fx += breath / np.abs(breath).max() * (0.5 + 0.5 * np.sin(2 * np.pi * 0.38 * t)) ** 3 * env([(0, 0), (PILLOW - 0.4, 0), (PILLOW + 0.5, 1), (76.5, 1), (76.7, 0), (DUR, 0)]) * 0.06
hb, k = PILLOW, 0
while hb < 76.5:
    place(fx, heartbeat(), hb, 0.5 + 0.03 * k)
    hb += max(0.42, 0.85 - 0.05 * k); k += 1
# susto final
place(fx, boom(2.8, 55), SCARE, 0.9)
place(fx, sting(1.8), SCARE, 0.45)
place(fx, screech(0.55), LUNGE, 0.85)
place(fx, boom(2.0, 60), LUNGE, 0.7)
fx = reverb(fx, 1.6, 0.35)
fx *= env([(0, 1), (END + 0.02, 1), (END + 0.6, 0.5), (DUR, 0)])     # negro: queda la cola del golpe


def gancho(sec):
    """Gancho: golpe en el cristal + impacto grave + coro disonante + susurro."""
    th = np.arange(int(sec * SR)) / SR
    h = np.zeros(len(th))
    place(h, knock(1.6, wood=False), 0.12)
    place(h, boom(sec, 55), 0.12, 0.7)
    place(h, sting(sec, (311, 330, 349, 659)), 0.12, 0.5)
    w = filt(rng.standard_normal(len(th)), lo=2500, hi=9000)
    h += w / np.abs(w).max() * np.clip(np.sin(2 * np.pi * 5 * th), 0, 1) ** 2 * (th > 0.3) * 0.12
    return reverb(h, 1.4, 0.35)


finish(V, amb, fx, hook=gancho)
