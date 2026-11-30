// tabu.js — búsqueda tabú para el agente viajero con 2-opt, como en el capítulo 5.
// En cada iteración se evalúan los vecinos (todos, en orden aleatorio, o una lista de
// candidatos sorteados con reemplazo) y se pasa al mejor admisible, aunque empeore.
// Atributos: los dos arcos que quita el movimiento, que no pueden volver a entrar.
// Al aplicar un movimiento en la iteración t, sus arcos quedan prohibidos hasta la
// iteración t + permanencia, inclusive, igual que tabu_hasta en el código del capítulo:
// un arco con «prohibido hasta» h es tabú en la iteración t si h ≥ t. Aspiración: se
// admite un movimiento tabú si da un recorrido mejor que el mejor encontrado.

import {generador} from "./comun.js";

/** Todos los movimientos 2-opt válidos (i, j), en el orden de Viajero.movimientos antes de barajar. */
export function todosLosMovimientos(n) {
  const movs = [];
  for (let i = 0; i < n - 1; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) movs.push([i, j]);
  return movs;
}
const barajar = (lista, azar) => { const p = azar.permutacion(lista.length); return p.map((k) => lista[k]); };
const clave = (n, a, b) => (a < b ? a * n + b : b * n + a);

/** Forma canónica de un recorrido (empieza en 0 y va hacia el vecino de menor número), para detectar repeticiones. */
export function canonica(ruta) {
  const n = ruta.length, k = ruta.indexOf(0);
  const adelante = ruta[(k + 1) % n] < ruta[(k - 1 + n) % n];
  const out = new Array(n);
  for (let m = 0; m < n; m++) out[m] = ruta[(k + (adelante ? m : -m) + n * n) % n];
  return out.join(",");
}

/**
 * `x0` y `barajarVecinos = false` sirven para las pruebas contra el código del capítulo.
 *
 * Corre la búsqueda tabú con el vecindario completo y guarda, en cada iteración,
 * todos los vecinos evaluados con su estado. Para la pasada paso a paso.
 */
export function trazarTabu(prob, {permanencia, iteraciones, semilla, x0 = null, barajarVecinos = true}) {
  const azar = generador(semilla), n = prob.n, base = todosLosMovimientos(n);
  let x = x0 ? x0.slice() : azar.permutacion(n), fx = prob.costo(x), mejor = x, fMejor = fx;
  const hasta = new Map();                 // clave del arco → última iteración en que está prohibido
  const activos = (t) => [...hasta.entries()].filter(([, h]) => h >= t).map(([k, h]) => ({a: Math.floor(k / n), b: k % n, h}));
  const inicial = {x, fx, mejor, fMejor, tabu: []};
  const registros = [];
  for (let t = 1; t <= iteraciones; t++) {
    const tabuAntes = activos(t);
    const vecinos = [];
    let elegido = -1, dMejor = Infinity;
    for (const mov of (barajarVecinos ? barajar(base, azar) : base)) {
      const ext = prob.extremos(x, mov), dE = prob.delta(x, mov);
      const prohibidos = [[ext.a, ext.c], [ext.b, ext.e]].filter(([p, q]) => (hasta.get(clave(n, p, q)) || 0) >= t)
        .map(([p, q]) => ({a: p, b: q, h: hasta.get(clave(n, p, q))}));
      const tabu = prohibidos.length > 0, aspira = tabu && fx + dE < fMejor - 1e-9;
      const admisible = !tabu || aspira;
      vecinos.push({mov, ext, dE, tabu, prohibidos, aspira, admisible});
      if (admisible && dE < dMejor) { dMejor = dE; elegido = vecinos.length - 1; }
    }
    const antes = {x, fx, mejor, fMejor, tabu: tabuAntes};
    let nuevoMejor = false, prohibe = [];
    if (elegido >= 0) {
      const v = vecinos[elegido], {a, b, c, e} = v.ext;
      prohibe = [{a, b, h: t + permanencia}, {a: c, b: e, h: t + permanencia}];
      for (const p of prohibe) hasta.set(clave(n, p.a, p.b), p.h);
      x = prob.aplicar(x, v.mov);
      fx += v.dE;
      if (fx < fMejor - 1e-9) { mejor = x; fMejor = fx; nuevoMejor = true; }
    }
    registros.push({t, vecinos, elegido, prohibe, nuevoMejor, antes, despues: {x, fx, mejor, fMejor, tabu: activos(t + 1)}});
  }
  return {inicial, registros};
}

/**
 * Corrida larga para el laboratorio, con presupuesto de evaluaciones como en el capítulo 5.
 * `muestra` = null usa el vecindario completo; un número usa esa lista de candidatos.
 * Guarda una muestra cada `cada` evaluaciones.
 */
export function correrTabu(prob, {permanencia, muestra = null, presupuesto, semilla, cada = 1000, x0 = null, barajarVecinos = true}) {
  const azar = generador(semilla), n = prob.n, base = todosLosMovimientos(n);
  const x = x0 ? x0.slice() : azar.permutacion(n);
  let fx = prob.costo(x), fMejor = fx, mejor = x.slice();
  const hasta = new Int32Array(n * n);   // última iteración en que cada arco está prohibido
  const vistos = new Set([canonica(x)]);
  let evaluaciones = 0, t = 0, repetidos = 0, empeoran = 0, aspiraciones = 0, evaluadosTramo = 0, tabuTramo = 0, mejorEsTabu = false;
  const serie = {evaluaciones: [0], actual: [fx], mejor: [fx], repetidos: [0], tabu: [null]};
  const registrar = () => {
    serie.evaluaciones.push(evaluaciones); serie.actual.push(fx); serie.mejor.push(fMejor);
    serie.repetidos.push(repetidos); serie.tabu.push(evaluadosTramo ? tabuTramo / evaluadosTramo : null);
    evaluadosTramo = tabuTramo = 0;
  };
  while (evaluaciones < presupuesto) {
    t++;
    const candidatos = muestra === null ? (barajarVecinos ? barajar(base, azar) : base) : Array.from({length: muestra}, () => prob.movimientoAleatorio(azar));
    let mejorMov = null, dMejor = Infinity;
    mejorEsTabu = false;
    for (const mov of candidatos) {
      if (evaluaciones >= presupuesto) break;
      const i = mov[0], j = mov[1];
      const a = x[i], b = x[i + 1], c = x[j], e = x[(j + 1) % n];
      const dE = prob.d[a][c] + prob.d[b][e] - prob.d[a][b] - prob.d[c][e];
      evaluaciones++; evaluadosTramo++;
      const tabu = hasta[a < c ? a * n + c : c * n + a] >= t || hasta[b < e ? b * n + e : e * n + b] >= t;
      if (tabu) tabuTramo++;
      if (!(tabu && !(fx + dE < fMejor - 1e-9)) && dE < dMejor) { dMejor = dE; mejorMov = mov; mejorEsTabu = tabu; }
      if (evaluaciones % cada === 0) registrar();
    }
    if (mejorMov === null) continue;
    const [i, j] = mejorMov;
    const a = x[i], b = x[i + 1], c = x[j], e = x[(j + 1) % n];
    hasta[a < b ? a * n + b : b * n + a] = t + permanencia;
    hasta[c < e ? c * n + e : e * n + c] = t + permanencia;
    prob.aplicarEnSitio(x, mejorMov);
    fx += dMejor;
    if (dMejor > 1e-9) empeoran++;
    if (mejorEsTabu) aspiraciones++;
    const k = canonica(x);
    if (vistos.has(k)) repetidos++; else vistos.add(k);
    if (fx < fMejor - 1e-9) { fMejor = fx; mejor = x.slice(); }
  }
  return {serie, mejor, fMejor: prob.costo(mejor), semilla, iteraciones: t, repetidos, empeoran, aspiraciones};
}
