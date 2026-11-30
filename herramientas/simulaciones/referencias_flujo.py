"""Referencias para flujo.js: tiempos de terminación con LNS_Flowshop.calcular_makespan del
capítulo 8, y cruces y mutaciones con las funciones del capítulo 9, con los sorteos fijados.
Uso: python referencias_flujo.py <cuaderno cap. 8> <cuaderno cap. 9> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

def tomar(cuaderno, nombres):
    nb = json.load(open(cuaderno, encoding='utf-8'))
    codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
    piezas = [n for n in ast.parse(codigo).body if isinstance(n, (ast.ClassDef, ast.FunctionDef)) and n.name in nombres]
    assert len(piezas) == len(nombres), [n.name for n in piezas]
    amb = {'math': math, 'random': random, 'np': np}
    exec(compile(ast.Module(body=piezas, type_ignores=[]), cuaderno, 'exec'), amb)
    return amb

c8 = tomar(sys.argv[1], ['LNS_Flowshop'])
c9 = tomar(sys.argv[2], ['cruce_ox', 'cruce_pmx', 'mutacion_intercambio', 'mutacion_insercion', 'mutacion_inversion'])
np.random.seed(42); random.seed(42)
tiempos = np.random.randint(1, 100, size=(20, 5))
lns = c8['LNS_Flowshop'](tiempos_procesamiento=tiempos, num_trabajos=20, num_maquinas=5)

rng = random.Random(3)
salida = {'makespan': [], 'cruces': [], 'mutaciones': []}
for _ in range(20):
    sec = rng.sample(range(20), 20)
    salida['makespan'].append({'sec': sec, 'cmax': float(lns.calcular_makespan(sec))})


class Fijo:
    """Reemplaza random.sample y random.randrange por valores dados, en orden."""
    def __init__(self, muestras=(), rangos=()):
        self.muestras, self.rangos = list(muestras), list(rangos)
    def sample(self, poblacion, k):
        return self.muestras.pop(0)
    def randrange(self, n):
        return self.rangos.pop(0)


original_sample, original_randrange = random.sample, random.randrange
for _ in range(60):
    n = rng.choice([6, 10, 20])
    a, b = rng.sample(range(n), n), rng.sample(range(n), n)
    i, j = sorted(rng.sample(range(n), 2))
    for nombre in ('ox', 'pmx'):
        f = Fijo(muestras=[[j, i]])  # la función ordena los dos índices
        random.sample = f.sample
        h1, h2 = c9['cruce_' + nombre](a, b)
        random.sample = original_sample
        salida['cruces'].append({'cruce': nombre, 'p1': a, 'p2': b, 'i': i, 'j': j, 'h1': [int(x) for x in h1], 'h2': [int(x) for x in h2]})
    p, q = rng.sample(range(n), 2)
    random.sample = Fijo(muestras=[[p, q]]).sample
    salida['mutaciones'].append({'mutacion': 'intercambio', 's': a, 'pos': [p, q], 'r': c9['mutacion_intercambio'](a)})
    random.sample = Fijo(muestras=[[q, p]]).sample
    salida['mutaciones'].append({'mutacion': 'inversion', 's': a, 'pos': sorted([p, q]), 'r': c9['mutacion_inversion'](a)})
    random.sample = original_sample
    r1, r2 = rng.randrange(n), rng.randrange(n)
    random.randrange = Fijo(rangos=[r1, r2]).randrange
    salida['mutaciones'].append({'mutacion': 'insercion', 's': a, 'pos': [r1, r2], 'r': c9['mutacion_insercion'](a)})
    random.randrange = original_randrange
json.dump(salida, open(sys.argv[3], 'w', encoding='utf-8'))
print(len(salida['makespan']), 'secuencias,', len(salida['cruces']), 'cruces,', len(salida['mutaciones']), 'mutaciones')
