"""Genera instancias.js y referencias_python.json para las simulaciones.
Replica las instancias de los capítulos 1 a 6 (np.random.seed(42)) y los talleres del capítulo 8."""
import json, itertools, math, sys, random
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

# ----------------------------------------------------------------------
# Talleres del capítulo 8
# ----------------------------------------------------------------------
TALLER_3x3 = [[(0, 3), (1, 2), (2, 2)], [(0, 2), (2, 1), (1, 4)], [(1, 4), (0, 3), (2, 3)]]
random.seed(42); np.random.seed(42)
TALLER_6x6 = []
for j in range(6):
    maquinas = list(range(6)); random.shuffle(maquinas)
    TALLER_6x6.append([(m, random.randint(1, 10)) for m in maquinas])
np.random.seed(42); random.seed(42)
FLUJO_20x5 = np.random.randint(1, 100, size=(20, 5)).tolist()


def optimo_taller(trabajos):
    """Óptimo del taller de trabajos por ramificación y acotamiento sobre los programas
    activos de Giffler y Thompson, con la cota de la carga restante de máquinas y trabajos."""
    n = len(trabajos)
    M = 1 + max(m for t in trabajos for m, _ in t)
    mejor = [sum(p for t in trabajos for _, p in t)]

    def cota(sig, fin_trab, libre_maq):
        c = 0
        for j in range(n):
            c = max(c, fin_trab[j] + sum(p for _, p in trabajos[j][sig[j]:]))
        resto = [0] * M
        for j in range(n):
            for m, p in trabajos[j][sig[j]:]:
                resto[m] += p
        for m in range(M):
            if resto[m]:
                ini = min(fin_trab[j] for j in range(n) if any(mm == m for mm, _ in trabajos[j][sig[j]:]))
                c = max(c, max(libre_maq[m], ini) + resto[m])
        return max(c, max(libre_maq))

    def rama(sig, fin_trab, libre_maq):
        if all(sig[j] == len(trabajos[j]) for j in range(n)):
            mejor[0] = min(mejor[0], max(libre_maq))
            return
        if cota(sig, fin_trab, libre_maq) >= mejor[0]:
            return
        disp = [(max(fin_trab[j], libre_maq[trabajos[j][sig[j]][0]]), j) for j in range(n) if sig[j] < len(trabajos[j])]
        # Giffler y Thompson: operación de menor terminación y su conflicto en la misma máquina
        fin_min, j_star = min((ini + trabajos[j][sig[j]][1], j) for ini, j in disp)
        m_star = trabajos[j_star][sig[j_star]][0]
        conflicto = [(ini, j) for ini, j in disp if trabajos[j][sig[j]][0] == m_star and ini < fin_min]
        for ini, j in sorted(conflicto):
            m, p = trabajos[j][sig[j]]
            s2, f2, l2 = sig[:], fin_trab[:], libre_maq[:]
            s2[j] += 1; f2[j] = ini + p; l2[m] = ini + p
            rama(s2, f2, l2)

    rama([0] * n, [0] * n, [0] * M)
    return mejor[0]


OPT_3x3, OPT_6x6 = optimo_taller(TALLER_3x3), optimo_taller(TALLER_6x6)

# ----------------------------------------------------------------------
# Mochila del capítulo 10 (generar_problema_mochila con la semilla 123456789)
# ----------------------------------------------------------------------
np.random.seed(123456789)
PESOS_50 = np.random.randint(1, 40, size=50).tolist()
VALORES_50 = np.random.randint(10, 100, size=50).tolist()
CAP_50 = int(sum(PESOS_50) * 0.4)
CAP_10 = int(sum(PESOS_50[:10]) * 0.4)


def optimo_mochila(pesos, valores, capacidad):
    mejor = [0] * (capacidad + 1)
    for w, v in zip(pesos, valores):
        for c in range(capacidad, w - 1, -1):
            mejor[c] = max(mejor[c], mejor[c - w] + v)
    return mejor[capacidad]


# ----------------------------------------------------------------------
# Portafolio del capítulo 14 (np.random.seed(42), cinco activos) y su frente de Pareto exacto
# ----------------------------------------------------------------------
np.random.seed(42)
MU = np.random.uniform(0.05, 0.25, 5)
A_cov = np.random.rand(5, 5) * 0.05
SIGMA = A_cov @ A_cov.T
np.fill_diagonal(SIGMA, np.diag(SIGMA) + 0.001)


def frente_markowitz(mu, sigma, puntos=150):
    """Frente exacto de mín. varianza con pesos no negativos que suman 1. Para cada rendimiento r,
    resuelve el problema con igualdades en cada soporte posible y se queda con la menor varianza
    entre las soluciones con pesos no negativos; el óptimo del problema con desigualdades es una de ellas."""
    n = len(mu)
    soportes = [[i for i in range(n) if m >> i & 1] for m in range(1, 2 ** n)]
    def min_var(r=None):
        mejor = (np.inf, None)
        for S in soportes:
            s, m = sigma[np.ix_(S, S)], mu[S]
            if r is None:
                inv1 = np.linalg.solve(s, np.ones(len(S)))
                w = inv1 / inv1.sum()
            elif len(S) == 1:
                if abs(m[0] - r) > 1e-12: continue
                w = np.ones(1)
            else:
                A = np.vstack([m, np.ones(len(S))])
                if np.linalg.matrix_rank(A) < 2: continue
                si_At = np.linalg.solve(s, A.T)
                w = si_At @ np.linalg.solve(A @ si_At, np.array([r, 1.0]))
            if (w < -1e-12).any(): continue
            x = np.zeros(n); x[S] = np.maximum(w, 0)
            v = x @ sigma @ x
            if v < mejor[0]: mejor = (v, x)
        return mejor
    v0, w0 = min_var()
    r0, rmax = float(mu @ w0), float(mu.max())
    frente = [(r0, float(v0))]
    for r in np.linspace(r0, rmax, puntos)[1:]:
        v, w = min_var(r)
        frente.append((float(r), float(v)))
    return frente

FRENTE = frente_markowitz(MU, SIGMA)
print('portafolio: rendimientos', np.round(MU, 4), '| frente de', round(FRENTE[0][0], 4), 'a', round(FRENTE[-1][0], 4))

# ----------------------------------------------------------------------
# Ruteo de vehículos del capítulo 11 (np.random.seed(42), 20 clientes, depósito en (50, 50))
# ----------------------------------------------------------------------
np.random.seed(42)
CLIENTES_VRP = [[int(np.random.randint(0, 100)), int(np.random.randint(0, 100)), int(np.random.randint(1, 10))] for _ in range(20)]


def optimo_vrp(clientes, deposito, capacidad, vehiculos):
    """Óptimo de un VRP pequeño: Held-Karp para la ruta más corta de cada subconjunto de clientes
    y programación dinámica sobre particiones en a lo sumo `vehiculos` subconjuntos que caben."""
    n = len(clientes)
    pts = [deposito] + [c[:2] for c in clientes]
    d = [[math.dist(a, b) for b in pts] for a in pts]
    INF = float('inf')
    # g[S][j]: camino más corto que sale del depósito, visita S y termina en j (j en S)
    g = [[INF] * n for _ in range(1 << n)]
    for j in range(n): g[1 << j][j] = d[0][j + 1]
    for S in range(1, 1 << n):
        for j in range(n):
            if not S >> j & 1 or g[S][j] == INF: continue
            for k in range(n):
                if S >> k & 1: continue
                T = S | 1 << k
                v = g[S][j] + d[j + 1][k + 1]
                if v < g[T][k]: g[T][k] = v
    ruta = [0.0] + [min(g[S][j] + d[j + 1][0] for j in range(n) if S >> j & 1) for S in range(1, 1 << n)]
    carga = [sum(clientes[j][2] for j in range(n) if S >> j & 1) for S in range(1 << n)]
    # h[m][S]: mejor costo de cubrir S con m rutas que caben
    h = [[INF] * (1 << n) for _ in range(vehiculos + 1)]
    h[0][0] = 0.0
    for m in range(1, vehiculos + 1):
        for S in range(1 << n):
            sub = S
            while sub:
                if carga[sub] <= capacidad and h[m - 1][S ^ sub] + ruta[sub] < h[m][S]:
                    h[m][S] = h[m - 1][S ^ sub] + ruta[sub]
                sub = (sub - 1) & S
            h[m][S] = min(h[m][S], h[m - 1][S])
    return h[vehiculos][(1 << n) - 1]


OPT_VRP_8 = optimo_vrp(CLIENTES_VRP[:8], (50, 50), 30, 3)
print('VRP: demanda total 20 clientes', sum(c[2] for c in CLIENTES_VRP), '| 8 clientes', sum(c[2] for c in CLIENTES_VRP[:8]), 'óptimo con 3 vehículos', round(OPT_VRP_8, 2))

OPT_MOCHILA_50 = optimo_mochila(PESOS_50, VALORES_50, CAP_50)
OPT_MOCHILA_10 = optimo_mochila(PESOS_50[:10], VALORES_50[:10], CAP_10)
print('mochila 50: capacidad', CAP_50, 'óptimo', OPT_MOCHILA_50, '| 10 objetos: capacidad', CAP_10, 'óptimo', OPT_MOCHILA_10)
print('taller 3x3 óptimo', OPT_3x3, '| taller 6x6 óptimo', OPT_6x6)

with open(sys.argv[1], 'w', encoding='utf-8') as f:
    f.write('// Generado por generar_instancias.py a partir de np.random.seed(42), como en los capítulos 1 a 6.\n')
    f.write('// No se edita a mano.\n')
    f.write('export const CIUDADES_50 = ' + json.dumps([[round(float(x), 6), round(float(y), 6)] for x, y in ciudades]) + ';\n')
    f.write(f'export const OPTIMO_10 = {round(mejor, 6)};\n')
    f.write(f'export const RUTA_OPTIMA_10 = {json.dumps(ruta_opt)};\n')
    f.write('// Talleres del capítulo 8: el de 3 x 3 escrito a mano, el de 6 x 6 con random.seed(42) y el\n')
    f.write('// taller de flujo de 20 x 5 con np.random.seed(42). Cada trabajo es una lista de [máquina, tiempo].\n')
    f.write('export const TALLER_3x3 = ' + json.dumps(TALLER_3x3) + ';\n')
    f.write('export const TALLER_6x6 = ' + json.dumps(TALLER_6x6) + ';\n')
    f.write(f'export const OPTIMO_TALLER_3x3 = {OPT_3x3};\n')
    f.write(f'export const OPTIMO_TALLER_6x6 = {OPT_6x6};\n')
    f.write('export const FLUJO_20x5 = ' + json.dumps(FLUJO_20x5) + ';  // tiempos[trabajo][máquina]\n')
    f.write('// Mochila del capítulo 10 (np.random.seed(123456789)); la de 10 objetos son los 10 primeros,\n')
    f.write('// con capacidad igual al 40 % de la suma de sus pesos, como la de 50.\n')
    f.write('export const MOCHILA_50 = ' + json.dumps({'pesos': PESOS_50, 'valores': VALORES_50, 'capacidad': CAP_50, 'optimo': OPT_MOCHILA_50}) + ';\n')
    f.write('// Portafolio del capítulo 14 (np.random.seed(42)) y su frente de Pareto exacto, [rendimiento, varianza].\n')
    f.write('export const PORTAFOLIO = ' + json.dumps({'mu': MU.tolist(), 'sigma': SIGMA.tolist(), 'frente': FRENTE}) + ';\n')
    f.write('// Ruteo de vehículos del capítulo 11 (np.random.seed(42)): [x, y, demanda] de cada cliente; depósito (50, 50),\n')
    f.write('// capacidad 30 y cinco vehículos. La instancia pequeña son los 8 primeros clientes con tres vehículos.\n')
    f.write('export const VRP = ' + json.dumps({'clientes': CLIENTES_VRP, 'deposito': [50, 50], 'capacidad': 30, 'vehiculos': 5, 'optimo8': round(OPT_VRP_8, 6)}) + ';\n')
    f.write('export const MOCHILA_10 = ' + json.dumps({'pesos': PESOS_50[:10], 'valores': VALORES_50[:10], 'capacidad': CAP_10, 'optimo': OPT_MOCHILA_10}) + ';\n')
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    json.dump({'optimo_10': mejor, 'ruta_optima_10': ruta_opt, 'pruebas': pruebas}, f)
