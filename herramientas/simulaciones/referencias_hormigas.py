"""Referencias para hormigas.js con la clase ColoniaHormigasMochila del capítulo 10: la elección
en explotación, las probabilidades de la exploración y la actualización de la feromona, para
estados de feromona conocidos.
Uso: python referencias_hormigas.py <cuaderno cap. 10> <salida.json>"""
import ast, json, math, random, sys
import numpy as np

nb = json.load(open(sys.argv[1], encoding='utf-8'))
codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
piezas = [n for n in ast.parse(codigo).body if isinstance(n, (ast.ClassDef, ast.FunctionDef)) and n.name in ('ColoniaHormigasMochila', 'generar_problema_mochila')]
amb = {'np': np, 'random': random, 'math': math}
exec(compile(ast.Module(body=piezas, type_ignores=[]), 'cap10', 'exec'), amb)
Colonia, generar = amb['ColoniaHormigasMochila'], amb['generar_problema_mochila']
pesos, valores, cap = generar(50)

rng = np.random.default_rng(7)
salida = {'eleccion': [], 'actualizacion': []}
original_random, original_choice = np.random.random, np.random.choice
for caso in range(40):
    alfa, beta = float(rng.choice([0, 0.5, 1, 2, 3])), float(rng.choice([0.5, 1, 2, 5]))
    col = Colonia(pesos, valores, cap, alpha=alfa, beta=beta, q0=0.5)
    col.feromonas = rng.uniform(0.1, 1.0, size=50)
    disponibles = sorted(rng.choice(50, size=int(rng.integers(5, 50)), replace=False).tolist())
    peso = int(rng.integers(0, cap))
    np.random.random = lambda: 0.0  # explota
    explota = col.seleccionar_objeto(list(disponibles), peso)
    capturado = {}
    def eleccion(a, p=None):
        capturado['validos'], capturado['p'] = list(a), list(p)
        return a[0]
    np.random.random, np.random.choice = (lambda: 0.99), eleccion  # explora
    col.seleccionar_objeto(list(disponibles), peso)
    np.random.random, np.random.choice = original_random, original_choice
    salida['eleccion'].append({'alfa': alfa, 'beta': beta, 'tau': col.feromonas.tolist(), 'disponibles': disponibles, 'peso': peso,
                               'explota': None if explota is None else int(explota),
                               'validos': [int(v) for v in capturado.get('validos', [])], 'p': [float(x) for x in capturado.get('p', [])]})
for caso in range(20):
    rho = float(rng.choice([0.01, 0.1, 0.3, 0.5]))
    col = Colonia(pesos, valores, cap, rho=rho)
    col.feromonas = rng.uniform(0.1, 1.0, size=50)
    tau0 = col.feromonas.tolist()
    m = int(rng.integers(1, 12))
    soluciones = [sorted(rng.choice(50, size=int(rng.integers(1, 25)), replace=False).tolist()) for _ in range(m)]
    vals = [int(sum(valores[j] for j in s)) for s in soluciones]
    mejor = max(vals) + int(rng.integers(0, 50))
    col.actualizar_feromonas(soluciones, vals, mejor)
    salida['actualizacion'].append({'rho': rho, 'tau': tau0, 'soluciones': soluciones, 'valores': vals, 'mejor': mejor, 'resultado': col.feromonas.tolist()})
json.dump(salida, open(sys.argv[2], 'w', encoding='utf-8'))
print(len(salida['eleccion']), 'elecciones,', len(salida['actualizacion']), 'actualizaciones')
