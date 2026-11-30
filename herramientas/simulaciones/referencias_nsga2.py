"""Referencias para nsga2.js con el código de NSGA-II del capítulo 14: objetivos, frentes,
distancia de apiñamiento, torneo, cruce y mutación, con los sorteos fijados.
Uso: python referencias_nsga2.py <cuaderno cap. 14> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

nb = json.load(open(sys.argv[1], encoding='utf-8'))
nodos = []
for c in nb['cells']:
    if c['cell_type'] != 'code':
        continue
    arbol = ast.parse(''.join(c['source']))
    if any(isinstance(n, ast.FunctionDef) and n.name == 'nsga_ii' for n in arbol.body):
        break
    for n in arbol.body:
        if isinstance(n, (ast.ClassDef, ast.FunctionDef)):
            nodos.append(n)
        elif isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id in ('NUM_ASSETS', 'expected_returns', 'temp_cov', 'covariance_matrix') for t in n.targets):
            nodos.append(n)
        elif isinstance(n, ast.Expr) and isinstance(n.value, ast.Call) and ast.unparse(n.value.func) in ('np.random.seed', 'np.fill_diagonal'):
            nodos.append(n)
amb = {'np': np, 'random': random, 'math': math, 'time': __import__('time')}
exec(compile(ast.Module(body=nodos, type_ignores=[]), 'cap14', 'exec'), amb)
Ind = amb['Individual']

rng = np.random.default_rng(11)
salida = {'mu': amb['expected_returns'].tolist(), 'objetivos': [], 'frentes': [], 'cruces': [], 'mutaciones': [], 'torneos': []}
for _ in range(20):
    w = rng.random(5); w /= w.sum()
    i = Ind(w.copy()); i.evaluate()
    salida['objetivos'].append({'w': w.tolist(), 'f': [float(x) for x in i.objectives]})
for caso in range(30):
    n = int(rng.integers(3, 25))
    pts = rng.integers(0, 8, size=(n, 2)).astype(float) if caso % 2 else rng.random((n, 2))
    pob = []
    for p in pts:
        i = Ind(np.ones(5) / 5); i.objectives = [float(p[0]), float(p[1])]; pob.append(i)
    frentes = amb['fast_non_dominated_sort'](pob)
    apin = [None] * n
    for fr in frentes:
        amb['calculate_crowding_distance'](fr)
    for k, i in enumerate(pob):
        apin[k] = i.crowding_distance if math.isfinite(i.crowding_distance) else 'inf'
    salida['frentes'].append({'f': pts.tolist(), 'rango': [i.rank for i in pob], 'apin': apin, 'empates': bool(caso % 2)})


class Fijo:
    def __init__(self, valores): self.v = list(valores)
    def __call__(self, *a, **k): return self.v.pop(0)


orig_random, orig_gauss, orig_sample = random.random, random.gauss, random.sample
for _ in range(30):
    a, b = rng.random(5), rng.random(5); a /= a.sum(); b /= b.sum()
    u, alfa = float(rng.random()), float(rng.random())
    random.random = Fijo([u, alfa])
    h1, h2 = amb['crossover'](Ind(a.copy()), Ind(b.copy()), cr=0.9)
    random.random = orig_random
    salida['cruces'].append({'a': a.tolist(), 'b': b.tolist(), 'u': u, 'alfa': alfa, 'h1': h1.weights.tolist(), 'h2': h2.weights.tolist()})
for _ in range(30):
    w = rng.random(5); w /= w.sum()
    us = [float(x) for x in rng.random(5)]
    zs = [float(x) for x in rng.normal(0, 0.3, 5)]
    pm = 0.4
    random.random = Fijo(us)
    random.gauss = Fijo([z for z, u in zip(zs, us) if u < pm])
    ind = Ind(w.copy()); amb['mutate'](ind, mr=pm, mutation_strength=0.3)
    random.random, random.gauss = orig_random, orig_gauss
    salida['mutaciones'].append({'w': w.tolist(), 'ruidos': [z if u < pm else None for z, u in zip(zs, us)], 'r': ind.weights.tolist()})
for _ in range(30):
    pob = []
    for k in range(6):
        i = Ind(np.ones(5) / 5); i.rank = int(rng.integers(0, 3)); i.crowding_distance = float(rng.choice([rng.random(), math.inf])); pob.append(i)
    a, b = [int(x) for x in rng.choice(6, 2, replace=False)]
    random.sample = Fijo([[pob[a], pob[b]]])
    g = amb['tournament_selection'](pob)
    random.sample = orig_sample
    salida['torneos'].append({'rango': [i.rank for i in pob], 'apin': [i.crowding_distance if math.isfinite(i.crowding_distance) else 'inf' for i in pob], 'a': a, 'b': b, 'gana': pob.index(g)})
json.dump(salida, open(sys.argv[2], 'w', encoding='utf-8'))
print('casos:', {k: len(v) for k, v in salida.items() if isinstance(v, list)})
