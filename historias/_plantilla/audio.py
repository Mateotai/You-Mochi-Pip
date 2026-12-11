"""Diseño sonoro de la plantilla. Copia este archivo y cambia los tiempos.
Uso: python3 historias/<slug>/audio.py   -> historias/<slug>/out/mix.wav (con el gancho delante)"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__)
DUR = CONF['duracion']
NV = CONF.get('vision_nocturna')
V = load_voice()
KNOCKS, SCARE = [7.0, 8.0], 17.4          # mismos números que timeline.js (T)

# ---------------- ambiente (cama de tensión que nunca para) ----------------
amb = np.zeros(N)
amb += drone(N) * env([(0, 0), (2, 1), (SCARE - 1.5, 1.3), (SCARE - 0.6, 0), (SCARE, 1.6), (DUR - 0.5, 1.6), (DUR, 0)])
amb += room_tone() * 0.05 * env([(0, 0), (1, 1), (DUR, 1)])
amb = reverb(amb, 1.0, 0.15)

# ---------------- efectos ----------------
fx = np.zeros(N)
for k in KNOCKS:                                   # los TOC narrados
    place(fx, knock(1.2), k)
place(fx, whoosh(0.7), 5.9 - 0.35, 0.6)            # salto de la figura más cerca
place(fx, heartbeat(), 14.6, 0.5)                  # latido en el silencio previo
place(fx, riser(1.2), SCARE - 1.2, 0.5)            # subida...
place(fx, screech(1.2), SCARE, 0.7)                # ...y susto final
place(fx, boom(2.5), SCARE, 0.8)
if NV:                                             # siseo de cámara en visión nocturna
    hiss = filt(noise(DUR), lo=3000, hi=12000)
    fx += hiss / np.abs(hiss).max() * env([(0, 0), (NV[0], 0), (NV[0] + 0.02, 1), (NV[1], 1), (NV[1] + 0.02, 0), (DUR, 0)]) * 0.02
fx = reverb(fx, 1.6, 0.35)


def gancho(sec):
    """Golpe + impacto + nota disonante bajo el primer fotograma."""
    h = np.zeros(int(sec * SR))
    place(h, knock(1.6), 0.12)
    place(h, boom(sec, 55), 0.12, 0.7)
    place(h, sting(sec), 0.12, 0.5)
    return reverb(h, 1.2, 0.35)


finish(V, amb, fx, hook=gancho)
