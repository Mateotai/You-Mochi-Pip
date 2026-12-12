"""Diseño sonoro de «Las cartas». Uso: python3 historias/05-las-cartas/audio.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'motor'))
from sfx import *  # noqa: F401,F403

CONF, N, t = setup(__file__, seed=23)
DUR = CONF['duracion']

# Mismos tiempos que timeline.js (T)
DEAD, WARM, MAIL, BOARD, KEY, RIVER, SPLASH = 3.92, 7.08, 16.92, 21.29, 24.08, 27.8, 29.6
ASK, SLAM, PASS, LOCK, HALF = 32.22, 38.45, 42.45, 45.28, 50.0
WEEK, BRING, SCHOOL, WINDOW, DOOR = 53.23, 61.48, 65.23, 68.17, 69.81
TOOTH, SLIDE, SAID, TOUCH, BLOOD, GRAB, LOCKED = 76.55, 84.44, 91.33, 100.2, 101.73, 104.09, 110.0
NOD, TURN, OPEN, OUT, DUST, SMILE = 114.03, 116.3, 117.0, 119.25, 122.21, 126.73
MOUTH, GAP, DROP, SON, WHO, LAST, END = 131.73, 133.82, 137.77, 144.49, 146.31, 148.95, 149.95
PAST = (101.7, 114.0)

# ---------------- narración ----------------
V = load_voice()


def doubled(a, b, f1=0.8, f2=0.55, g=0.55, wet_s=2.2):
    """La voz de la madre: la frase doblada más grave y con eco."""
    i0, i1 = int(a * SR), int(b * SR)
    q = V[i0:i1]
    d = np.concatenate([np.zeros(int(0.03 * SR)), pitch_shift(q, f1)])[:len(q)]
    low = pitch_shift(q, f2) * 0.5
    wet = reverb(np.pad(d * 0.7 + low, (0, int(2 * SR))), wet_s, 0.5, decay=3.0)
    place(V, wet, a, g)


doubled(SAID - 0.05, 92.8)                     # «Dijiste que ibas a volver por mí.»
doubled(SON - 0.05, 149.1, g=0.6)              # «Hijo, ¿quién es ese señor que te ha traído el diente?»

# ---------------- ambiente ----------------
amb = np.zeros(N)
seg = lambda a, b, f=0.25: env([(0, 0), (max(0, a - f), 0), (a, 1), (b, 1), (b + f, 0), (DUR, 0)])
INDOOR = np.clip(seg(0, RIVER) + seg(32.0, 65.0), 0, 1)
SCHOOLA = seg(65.0, DUR, 0.4)
# casa y pasillo: aire de habitación + zumbido de bombilla
amb += room_tone() * INDOOR * 0.07
amb += buzz_tone(N) * INDOOR * 0.025
# río: agua corriendo
water = filt(noise(DUR), lo=120, hi=1600); water /= np.abs(water).max()
amb += water * (0.7 + 0.3 * np.sin(2 * np.pi * 0.3 * t)) * seg(27.7, 32.0, 0.15) * 0.16
# escuela: viento fuera, sala vacía, dron que crece hacia el final
wind = filt(noise(DUR), lo=80, hi=900); wind /= np.abs(wind).max()
amb += wind * (0.6 + 0.4 * np.sin(2 * np.pi * 0.09 * t)) * SCHOOLA * 0.12
amb += room_tone() * SCHOOLA * 0.05
amb += drone(N, 36.7) * env([(0, 0.2), (DOOR, 0.4), (SLIDE, 0.9), (OPEN, 1.2), (DROP, 1.4), (DUR, 1.4)]) * 0.05
amb += drone(N, 41.2) * env([(0, 0), (61.0, 0), (BRING, 0.6), (65.0, 0.2), (DUR, 0.3)]) * 0.04
# recuerdo: caja de música desafinada
mb = np.zeros(N)
notes = [659, 587, 523, 587, 659, 659, 659, 0, 587, 587, 587, 0, 659, 784, 784, 0, 659, 587, 523, 587, 659, 659, 659, 659, 587, 587, 659, 587, 523]
for i, f in enumerate(notes):
    if f:
        tt = tl(1.2)
        nt = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt * 3.5)
        place(mb, pitch_shift(nt, 0.98) if i % 3 == 0 else nt, PAST[0] + 0.1 + i * 0.42, 0.5)
mb *= 1 + 0.02 * np.sin(2 * np.pi * 5.5 * t)
amb += reverb(mb, 2.0, 0.45) * seg(PAST[0], PAST[1], 0.2) * 0.012
# silencio antes del final: todo se apaga
amb *= env([(0, 1), (139.5, 1), (141.0, 0.15), (WHO, 0.15), (WHO + 0.5, 0.6), (END, 0.9), (END + 0.03, 0), (DUR, 0)])
amb *= env([(0, 0), (0.8, 1), (DUR, 1)])
amb = reverb(amb, 1.2, 0.2)

# ---------------- efectos ----------------
fx = np.zeros(N)


def paper(sec=0.5, g=1.0):
    """Papel: roce y crujido."""
    tt = tl(sec)
    s = filt(noise(sec), lo=1500, hi=9000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 7 * tt))) * np.sin(np.pi * tt / sec)
    return s * g * 0.18


def metal(f=1800, sec=0.8, g=1.0):
    """Golpe metálico de llave."""
    tt = tl(sec)
    s = sum(np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * (6 + 4 * k)) for k, r in enumerate((1, 1.51, 2.37, 3.2)))
    return s * g * 0.25


def scrape(sec=0.6):
    """Llave probando la cerradura: roce metálico."""
    tt = tl(sec)
    return filt(noise(sec), lo=2500, hi=7000) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * tt)) * np.sin(np.pi * tt / sec) * 0.35


for at in [3.85, 12.0, 16.8, 21.1, 27.7, 32.0, 53.0, 57.7, 65.0, 69.75, 76.45, 95.3, 114.0, 119.2]:   # cortes
    place(fx, whoosh(0.6), at - 0.3, 0.25)
place(fx, paper(0.8), 0.3, 0.5)                                   # la carta
place(fx, boom(1.8, 46), DEAD + 0.9, 0.45)                         # doce años muerta
place(fx, sting(2.2, (233, 247, 262, 494)), 4.8, 0.08)             # la madre en la esquina
rub = filt(noise(0.95), lo=200, hi=2500) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * tl(0.95)))
place(fx, rub * 0.35, 6.95, 0.25)                                   # el ladrillo raspa al salir
place(fx, step('hard', 0.6), 7.85, 0.6)                            # cae al suelo
for k in range(4):                                                  # el diente late, caliente
    place(fx, heartbeat(), 8.1 + k * 0.75, 0.35)
place(fx, paper(0.6), 10.4, 0.4)
place(fx, paper(0.7), 12.05, 0.4)
place(fx, metal(1500, 0.4, 0.6), 17.6, 0.5)                        # tapa del buzón
place(fx, paper(1.0), 18.3, 0.6)                                   # saca la carta
place(fx, creak(1.2), 22.2, 0.5)                                   # la tabla de la cocina
place(fx, metal(2100, 0.7), KEY + 0.25, 0.35)                      # la llave
place(fx, sting(2.0, (311, 330, 349, 698)), KEY + 0.25, 0.08)
place(fx, zap(0.3), RIVER - 0.1, 0.3)                              # salto al recuerdo
place(fx, whoosh(1.0), 28.6, 0.18)                                 # la llave vuela
sp = filt(noise(1.2), lo=300, hi=5000) * np.exp(-tl(1.2) * 5)
place(fx, sp * 0.6, SPLASH, 0.6)                                   # al agua
place(fx, boom(1.4, 70), SPLASH, 0.35)
place(fx, creak(0.8), 36.5, 0.4)                                   # su puerta
for s_ in steps_of((36.6, 37.9, 2.2)):
    place(fx, step('hard', 0.5), s_, 0.5)
place(fx, slam(), SLAM, 0.75)                                      # portazo
for s_ in steps_of((39.4, 43.6, 1.9)):                              # pasa por delante
    place(fx, step('hard', 0.45), s_, 0.45)
k = LOCK - 0.1                                                      # prueba la llave, sin girarla del todo
while k < 53.0:
    if not (HALF - 0.2 < k < HALF + 1.0):
        place(fx, scrape(0.35 + 0.2 * rng.random()), k, 0.5)
        if rng.random() < 0.5:
            place(fx, metal(2600, 0.25, 0.5), k + 0.2, 0.35)
    k += 0.55 + 0.4 * rng.random()
place(fx, clunk(0.6), HALF, 0.45)                                  # casi gira... y vuelve
place(fx, metal(1900, 0.5), HALF + 1.1, 0.35)
place(fx, paper(1.0), 54.6, 0.5)                                   # cartas por debajo de la puerta
place(fx, paper(0.6), 57.8, 0.35)
place(fx, boom(2.4, 44), BRING, 0.8)                               # «Traed lo que os llevasteis»
place(fx, sting(2.6, (233, 247, 262, 523)), BRING, 0.12)
place(fx, zap(0.4), BRING, 0.3)
place(fx, riser(2.0, 120, 700), 63.3, 0.15)
for s_ in steps_of((65.0, 68.0, 2.0)):                              # caminan hacia la escuela
    place(fx, step('carpet', 0.5), s_, 0.4)
    place(fx, step('carpet', 0.45), s_ + 0.23, 0.35)
place(fx, creak(0.9), WINDOW + 0.05, 0.4)                          # la ventana baja
place(fx, step('heavy', 0.6), 69.5, 0.5)
for s_ in steps_of((69.8, 72.4, 1.8)):                              # tablas del aula
    place(fx, step('hard', 0.4), s_, 0.4)
    place(fx, creak(0.3), s_ + 0.05, 0.12)
place(fx, riser(2.5, 100, 500), 73.0, 0.12)                        # la cerradura
place(fx, buzz_tone(int(5 * SR)) * env([(0, 0), (0.5, 1), (4.5, 1), (5, 0)], tl(5)), 82.3, 0.04)   # luz bajo la puerta
place(fx, creak(0.7), 83.6, 0.3)                                   # alguien detrás
place(fx, paper(2.2), SLIDE, 0.35)                                  # la hoja se desliza
place(fx, boom(1.6, 52), SLIDE, 0.3)
place(fx, sting(2.4, (311, 330, 349, 659)), SAID, 0.1)             # «Dijiste...»
place(fx, boom(2.0, 48), SAID, 0.4)
place(fx, riser(1.4, 200, 1400), TOUCH - 1.2, 0.18)                # toca la hoja
place(fx, boom(2.2, 40), TOUCH, 0.85)
place(fx, zap(0.4), TOUCH, 0.4)
for k2 in range(5):                                                 # sabor a sangre: latido
    place(fx, heartbeat(), BLOOD + k2 * 0.7, 0.45)
place(fx, whoosh(0.5), 105.2, 0.4)                                 # le quita la llave
for s_ in steps_of((107.2, 109.4, 2.0)):                            # la madre entra al cuarto
    place(fx, step('hard', 0.35), s_, 0.3)
place(fx, creak(0.9), 110.1, 0.45)
place(fx, slam(), 111.1, 0.6)                                      # la encierra
place(fx, metal(1700, 0.6), 111.5, 0.4)
glitch = filt(noise(1.2), lo=800, hi=6000) * (np.sin(2 * np.pi * 37 * tl(1.2)) > 0)
place(fx, glitch * env([(0, 0), (0.6, 0.6), (1.2, 0)], tl(1.2)), 112.8, 0.25)
place(fx, clunk(0.7), TURN, 0.5)                                   # gira la llave
place(fx, creak(2.0), OPEN, 0.4)                                   # la puerta se abre
for s_ in steps_of((119.3, 121.8, 1.5)):                            # salen del brazo
    place(fx, step('carpet', 0.4), s_, 0.35)
    place(fx, step('carpet', 0.3), s_ + 0.3, 0.25)
dust = filt(noise(3.0), lo=3000, hi=9000) * np.sin(np.pi * tl(3.0) / 3.0)
place(fx, dust * 0.2, DUST - 0.2, 0.4)                             # polvo
place(fx, sting(2.4, (523, 554, 587, 1046), trem=4), SMILE, 0.05)  # sonríe
place(fx, creak(0.6), MOUTH + 0.3, 0.2)                            # la mandíbula
place(fx, boom(2.0, 50), GAP, 0.7)                                 # el hueco
place(fx, sting(2.2, (311, 330, 349, 698)), GAP, 0.14)
place(fx, metal(2300, 1.2, 1.3), DROP + 0.42, 0.3)                 # la llave contra el suelo
place(fx, metal(2500, 0.5, 0.6), DROP + 0.55, 0.15)
place(fx, metal(2400, 0.3, 0.4), DROP + 0.66, 0.1)
hb, k2 = 140.0, 0
while hb < WHO:                                                     # silencio y latido
    place(fx, heartbeat(), hb, 0.3 + 0.04 * k2); hb += max(0.5, 0.9 - 0.05 * k2); k2 += 1
place(fx, riser(1.8, 150, 1200), LAST - 1.7, 0.08)
place(fx, screech(0.6), LAST, 0.8)                                 # se abalanza
place(fx, boom(2.6, 56), LAST, 0.9)
fx = reverb(fx, 1.4, 0.28)
fx *= env([(0, 1), (END + 0.02, 1), (END + 0.6, 0.5), (DUR, 0)])


def gancho(sec):
    """Gancho: papel que se desliza + impacto grave + nota disonante."""
    h = np.zeros(int(sec * SR))
    place(h, paper(0.5), 0.0, 0.6)
    place(h, boom(sec, 48), 0.12, 0.8)
    place(h, knock(1.2, wood=False), 0.12, 0.5)
    place(h, sting(sec, (311, 330, 349, 698)), 0.12, 0.4)
    return reverb(h, 1.4, 0.35)


finish(V, amb, fx, hook=gancho)
