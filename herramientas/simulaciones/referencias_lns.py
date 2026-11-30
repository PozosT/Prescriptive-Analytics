"""Referencias para el LNS de flujo.js con LNS_Flowshop del capítulo 8: destrucción con las
posiciones fijadas, reparación voraz y una corrida completa con el orden de los sorteos fijado.
Uso: python referencias_lns.py <cuaderno cap. 8> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

nb = json.load(open(sys.argv[1], encoding='utf-8'))
codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
piezas = [n for n in ast.parse(codigo).body if isinstance(n, ast.ClassDef) and n.name == 'LNS_Flowshop']
assert len(piezas) == 1
amb = {'np': np, 'random': random, 'math': math}
exec(compile(ast.Module(body=piezas, type_ignores=[]), 'cap8', 'exec'), amb)
L = amb['LNS_Flowshop']

np.random.seed(42); random.seed(42)
tiempos = np.random.randint(1, 100, size=(20, 5))
rng = random.Random(9)
salida = {'casos': []}
orig = random.sample
for caso in range(40):
    n = rng.choice([6, 8, 20])
    lns = L(tiempos_procesamiento=tiempos[:n], num_trabajos=n, num_maquinas=5, destroy_size=rng.choice([0.05, 0.2, 0.3, 0.5]))
    sec = rng.sample(range(n), n)
    d = max(1, int(n * lns.destroy_size))
    posiciones = rng.sample(range(n), d)
    random.sample = lambda poblacion, k: list(posiciones)
    parcial, retirados = lns.destruir(sec)
    random.sample = orig
    reparada = lns.reparar_greedy(parcial, retirados)
    salida['casos'].append({'n': n, 'delta': lns.destroy_size, 'sec': sec, 'posiciones': posiciones, 'parcial': [int(x) for x in parcial],
                            'retirados': [int(x) for x in retirados], 'reparada': [int(x) for x in reparada], 'cmax': float(lns.calcular_makespan(reparada))})
json.dump(salida, open(sys.argv[2], 'w', encoding='utf-8'))
print(len(salida['casos']), 'casos')
