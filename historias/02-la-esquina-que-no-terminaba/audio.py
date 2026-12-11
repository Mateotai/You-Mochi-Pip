"""Diseño sonoro de «La esquina que no terminaba». Uso: python3 historias/02-la-esquina-que-no-terminaba/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__)
DUR = CONF['duracion']

# Mismos datos que timeline.js
WALK = {
    'office': (9.4, 16.3, 1.9), 'carpet': (20.6, 22.5, 1.8), 'hours': (30.2, 35.2, 1.8),
    'steps': (40.0, 46.3, 1.7), 'run': (48.5, 51.5, 3.2), 'door': (51.5, 55.6, 1.3),
}
CORNER, LIGHTS_ON, STOP1, SIGN, OPEN, HIM, EYES, VOICE_AT, SLAM = 16.40, 28.64, 47.39, 56.57, 59.0, 67.31, 70.55, 74.19, 79.55

# ---------------- narración ----------------
V = load_voice()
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

def gancho(sec):
    """Gancho: zumbido + relé + impacto grave + chirrido + chispazos."""
    th = np.arange(int(sec * SR)) / SR
    h = np.zeros(len(th))
    hb = sum(np.sin(2 * np.pi * 120 * k * th + k) / k ** 0.8 for k in range(1, 14))
    h += filt(np.tanh(hb * 1.6), lo=70, hi=6000) * 0.12
    place(h, clunk(1.2), 0.0)
    place(h, boom(sec + 0.5, 60), 0.12, 0.9)
    place(h, screech(0.5), 0.12, 0.5)
    place(h, sting(sec, (466, 494, 523, 988)), 0.12, 0.35)
    for c in (0.55, 0.7, 0.95):
        place(h, zap(0.2), c, 0.6)
    return reverb(h, 1.2, 0.3)


finish(V, amb, fx, hook=gancho)
