"""Referencias para pso.js con la clase Particula_VRP del capítulo 11: decodificación, costo,
velocidad (con los números aleatorios fijados) y posición.
Uso: python referencias_pso.py <cuaderno cap. 11> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

nb = json.load(open(sys.argv[1], encoding='utf-8'))
codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
piezas = [n for n in ast.parse(codigo).body if isinstance(n, (ast.ClassDef, ast.FunctionDef)) and n.name in ('Particula_VRP', 'calcular_distancia')]
assert len(piezas) == 2
amb = {'np': np, 'random': random, 'math': math}
exec(compile(ast.Module(body=piezas, type_ignores=[]), 'cap11', 'exec'), amb)
P = amb['Particula_VRP']

np.random.seed(42)
clientes = [(int(np.random.randint(0, 100)), int(np.random.randint(0, 100)), int(np.random.randint(1, 10))) for _ in range(20)]
deposito, cap = (50, 50), 30
rng = np.random.default_rng(13)
salida = {'clientes': clientes, 'decodificacion': [], 'velocidad': []}
for caso in range(40):
    n, K = (20, 5) if caso % 2 else (8, 3)
    if caso % 5 == 4:
        K = 2  # pocos vehículos: aparecen excesos de carga y la penalización
    part = P(n, K)
    part.posicion = rng.random(n)
    costo = part.calcular_fitness(clientes[:n], deposito, cap)
    salida['decodificacion'].append({'n': n, 'K': K, 'llaves': part.posicion.tolist(), 'rutas': part.rutas, 'costo': costo})
orig = np.random.random
for caso in range(30):
    n = 8
    part = P(n, 3)
    part.posicion, part.velocidad, part.mejor_posicion = rng.random(n), rng.uniform(-0.1, 0.1, n), rng.random(n)
    g = rng.random(n)
    r1, r2 = rng.random(n), rng.random(n)
    w, c1, c2 = float(rng.choice([0, 0.5, 0.9])), float(rng.choice([0, 1.5, 2.5])), float(rng.choice([0, 1.5, 2.5]))
    x0, v0 = part.posicion.copy(), part.velocidad.copy()
    numeros = [r1, r2]
    np.random.random = lambda size=None: numeros.pop(0)
    part.actualizar_velocidad(g, w, c1, c2)
    np.random.random = orig
    part.actualizar_posicion()
    salida['velocidad'].append({'x': x0.tolist(), 'v': v0.tolist(), 'p': part.mejor_posicion.tolist(), 'g': g.tolist(), 'r1': r1.tolist(), 'r2': r2.tolist(),
                                'w': w, 'c1': c1, 'c2': c2, 'v_nueva': part.velocidad.tolist(), 'x_nueva': part.posicion.tolist()})
json.dump(salida, open(sys.argv[2], 'w', encoding='utf-8'))
print(len(salida['decodificacion']), 'decodificaciones,', len(salida['velocidad']), 'velocidades')
