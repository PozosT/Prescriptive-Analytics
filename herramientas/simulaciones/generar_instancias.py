"""Genera instancias.js y referencias_python.json para las simulaciones.
Replica las instancias de los capítulos 1 a 6 (np.random.seed(42))."""
import json, itertools, sys, random
import numpy as np

np.random.seed(42)
pesos = np.random.randint(1, 31, size=20)
valores = np.random.randint(1, 51, size=20)
ciudades = np.random.uniform(0, 100, size=(50, 2))
D = np.sqrt(((ciudades[:, None, :] - ciudades[None, :, :]) ** 2).sum(axis=2))

def costo(r, d):
    n = len(r)
    return float(sum(d[r[k], r[(k + 1) % n]] for k in range(n)))

# Óptimo de las 10 primeras ciudades por enumeración (la ciudad 0 fija)
d10 = D[:10, :10]
mejor, ruta_opt = float('inf'), None
for p in itertools.permutations(range(1, 10)):
    if p[0] > p[-1]:
        continue  # cada recorrido aparece en los dos sentidos
    r = (0,) + p
    c = costo(r, d10)
    if c < mejor:
        mejor, ruta_opt = c, list(r)
print('óptimo 10 ciudades:', round(mejor, 2), ruta_opt)

# Vectores de prueba: costos y deltas 2-opt en rutas aleatorias
rng = random.Random(7)
pruebas = []
for n, d in ((10, d10), (50, D)):
    for _ in range(5):
        r = list(range(n)); rng.shuffle(r)
        movs = []
        for _ in range(10):
            while True:
                i, j = sorted(rng.sample(range(n), 2))
                if j >= i + 2 and not (i == 0 and j == n - 1):
                    break
            a, b, c, e = r[i], r[i + 1], r[j], r[(j + 1) % n]
            delta = d[a, c] + d[b, e] - d[a, b] - d[c, e]
            nueva = r[:i + 1] + r[i + 1:j + 1][::-1] + r[j + 1:]
            movs.append({'i': i, 'j': j, 'delta': float(delta), 'costo_nuevo': costo(nueva, d)})
        pruebas.append({'n': n, 'ruta': r, 'costo': costo(r, d), 'movimientos': movs})

with open(sys.argv[1], 'w', encoding='utf-8') as f:
    f.write('// Generado por generar_instancias.py a partir de np.random.seed(42), como en los capítulos 1 a 6.\n')
    f.write('// No se edita a mano.\n')
    f.write('export const CIUDADES_50 = ' + json.dumps([[round(float(x), 6), round(float(y), 6)] for x, y in ciudades]) + ';\n')
    f.write(f'export const OPTIMO_10 = {round(mejor, 6)};\n')
    f.write(f'export const RUTA_OPTIMA_10 = {json.dumps(ruta_opt)};\n')
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    json.dump({'optimo_10': mejor, 'ruta_optima_10': ruta_opt, 'pruebas': pruebas}, f)
