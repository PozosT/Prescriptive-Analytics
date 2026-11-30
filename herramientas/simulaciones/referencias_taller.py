"""Referencias para taller.js. Evalúa programas con LNS_JobShop.evaluar_solucion del capítulo 8
y corre la función vnd del capítulo 6, con los vecindarios del taller y el orden de los vecinos
fijo, desde soluciones iniciales conocidas.
Uso: python referencias_taller.py <cuaderno cap. 8> <cuaderno cap. 6> <salida.json>"""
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

c8 = tomar(sys.argv[1], ['Trabajo', 'LNS_JobShop'])
c6 = tomar(sys.argv[2], ['Presupuesto', 'vnd'])
Trabajo, LNS, Presupuesto, vnd = c8['Trabajo'], c8['LNS_JobShop'], c6['Presupuesto'], c6['vnd']

TALLER_3x3 = [[(0, 3), (1, 2), (2, 2)], [(0, 2), (2, 1), (1, 4)], [(1, 4), (0, 3), (2, 3)]]
random.seed(42)
TALLER_6x6 = []
for j in range(6):
    maquinas = list(range(6)); random.shuffle(maquinas)
    TALLER_6x6.append([(m, random.randint(1, 10)) for m in maquinas])


class Taller:
    """Interfaz del capítulo 6 sobre el evaluador del capítulo 8."""
    def __init__(self, ops):
        self.lns = LNS([Trabajo(j, o) for j, o in enumerate(ops)], num_maquinas=len(ops[0]))
    def costo(self, x):
        return self.lns.evaluar_solucion([[tuple(o) for o in s] for s in x])


def copiar(x):
    return [list(s) for s in x]


class Vecindario:
    def __init__(self, prob, tipo):
        self.p, self.tipo = prob, tipo
    def movimientos(self, x):  # mismo orden que taller.js
        movs = []
        for m, s in enumerate(x):
            L = len(s)
            if self.tipo == 'adyacente':
                movs += [(m, p, p + 1) for p in range(L - 1)]
            elif self.tipo == 'intercambio':
                movs += [(m, p, q) for p in range(L) for q in range(p + 1, L)]
            else:
                movs += [(m, p, q) for p in range(L) for q in range(L) if q != p]
        return movs
    def aplicar(self, x, mov):
        m, p, q = mov
        y = copiar(x)
        if self.tipo == 'insercion':
            op = y[m].pop(p); y[m].insert(q, op)
        else:
            y[m][p], y[m][q] = y[m][q], y[m][p]
        return y
    def delta(self, x, mov):
        c = self.p.costo(self.aplicar(x, mov))
        return None if math.isinf(c) else c - self.p.costo(x)


salida = {'evaluaciones': [], 'vnd': []}
for nombre, ops in (('3x3', TALLER_3x3), ('6x6', TALLER_6x6)):
    prob = Taller(ops)
    rng = random.Random(5)
    for r in range(12):
        random.seed(100 + r)
        x = [[list(o) for o in s] for s in prob.lns.generar_solucion_inicial()]
        if r % 3 == 2:  # algunas soluciones con un intercambio al azar, que pueden quedar bloqueadas
            m = rng.randrange(len(x)); p, q = rng.sample(range(len(x[m])), 2)
            x[m][p], x[m][q] = x[m][q], x[m][p]
        c = prob.costo(x)
        inicios = [list(t.inicio_ops) for t in prob.lns.trabajos] if not math.isinf(c) else None
        salida['evaluaciones'].append({'instancia': nombre, 'x': x, 'cmax': None if math.isinf(c) else c, 'inicios': inicios})
    for vecs in (['adyacente'], ['adyacente', 'intercambio'], ['adyacente', 'intercambio', 'insercion']):
        for r in range(3):
            random.seed(200 + r)
            x0 = [[list(o) for o in s] for s in prob.lns.generar_solucion_inicial()]
            random.shuffle = lambda lista: None
            x, c = vnd([Vecindario(prob, v) for v in vecs], prob, x0, Presupuesto(10 ** 7))
            random.shuffle = random.Random().shuffle
            salida['vnd'].append({'instancia': nombre, 'vecindarios': vecs, 'x0': x0, 'x': x, 'c': c})
json.dump(salida, open(sys.argv[3], 'w', encoding='utf-8'))
print(len(salida['evaluaciones']), 'evaluaciones,', len(salida['vnd']), 'corridas del VND')
