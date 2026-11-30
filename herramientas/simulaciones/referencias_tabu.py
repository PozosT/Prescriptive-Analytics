"""Corre la función busqueda_tabu del capítulo 5, tomada del cuaderno publicado, con el
orden de los vecinos fijo (sin barajar), y guarda las trayectorias para comparar con tabu.js.
Uso: python referencias_tabu.py <cuaderno del capítulo 5> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

nb = json.load(open(sys.argv[1], encoding='utf-8'))
codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
arbol = ast.parse(codigo)
piezas = [n for n in arbol.body if isinstance(n, (ast.ClassDef, ast.FunctionDef)) and n.name in ('Viajero', 'Presupuesto', 'busqueda_tabu')]
assert len(piezas) == 3, [n.name for n in piezas]
ambiente = {'math': math, 'random': random, 'np': np}
exec(compile(ast.Module(body=piezas, type_ignores=[]), 'capitulo5', 'exec'), ambiente)
Viajero, Presupuesto, busqueda_tabu = ambiente['Viajero'], ambiente['Presupuesto'], ambiente['busqueda_tabu']
random.shuffle = lambda lista: None   # orden fijo de los vecinos

np.random.seed(42)
np.random.randint(1, 31, size=20); np.random.randint(1, 51, size=20)
ciudades = np.random.uniform(0, 100, size=(50, 2))
D = np.sqrt(((ciudades[:, None, :] - ciudades[None, :, :]) ** 2).sum(axis=2))

rng = random.Random(11)
casos = []
for n, iteraciones in ((10, 40), (50, 25)):
    prob = Viajero(D[:n, :n])
    vecinos = n * (n - 3) // 2
    for permanencia in (0, 1, 2, 5, 20):
        x0 = rng.sample(list(range(n)), n)
        _, mejor_c, historia = busqueda_tabu(prob, Presupuesto(vecinos * iteraciones), permanencia, x0=list(x0))
        casos.append({'n': n, 'permanencia': permanencia, 'iteraciones': iteraciones, 'x0': x0,
                      'actual': [float(h[0]) for h in historia], 'mejor': [float(h[1]) for h in historia], 'final': float(mejor_c)})
json.dump({'casos': casos}, open(sys.argv[2], 'w', encoding='utf-8'))
print(len(casos), 'casos')
