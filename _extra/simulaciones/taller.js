// taller.js — taller de trabajos (job shop) del capítulo 8 y VNS del capítulo 6.
// Una solución es una secuencia por máquina con los pares [trabajo, operación]. El programa
// se construye como en evaluar_solucion del capítulo 8: cada operación empieza en
// max(máquina libre, fin de la operación anterior del trabajo); si las secuencias se bloquean
// entre sí, no hay programa y el costo es infinito.

/** Taller de trabajos. `trabajos[j]` es la lista de operaciones [máquina, tiempo] del trabajo j. */
export class TallerTrabajos {
  constructor(trabajos) {
    this.trabajos = trabajos;
    this.n = trabajos.length;
    this.M = 1 + Math.max(...trabajos.flat().map(([m]) => m));
    this.nOps = trabajos.reduce((a, t) => a + t.length, 0);
    const cargas = Array(this.M).fill(0);
    for (const t of trabajos) for (const [m, p] of t) cargas[m] += p;
    this.cota = Math.max(...cargas, ...trabajos.map((t) => t.reduce((a, [, p]) => a + p, 0)));
  }

  /** Solución inicial del capítulo 8: baraja la lista de trabajos repetidos y reparte las operaciones por máquina. */
  aleatoria(azar) {
    const orden = this.trabajos.flatMap((t, j) => t.map(() => j));
    const p = azar.permutacion(orden.length), sig = Array(this.n).fill(0);
    const x = Array.from({length: this.M}, () => []);
    for (const k of p) {
      const j = orden[k], i = sig[j]++;
      x[this.trabajos[j][i][0]].push([j, i]);
    }
    return x;
  }

  /** Programa de la solución: inicios[j][i] y tiempo total de terminación (Infinity si se bloquea). */
  programa(x) {
    const inicios = this.trabajos.map((t) => Array(t.length).fill(0));
    const libre = Array(this.M).fill(0), finTrab = Array(this.n).fill(0), sigOp = Array(this.n).fill(0), pos = Array(this.M).fill(0);
    let pendientes = this.nOps;
    while (pendientes > 0) {
      let avance = false;
      for (let m = 0; m < this.M; m++) {
        while (pos[m] < x[m].length) {
          const [j, i] = x[m][pos[m]];
          if (sigOp[j] !== i) break;
          const ini = Math.max(libre[m], finTrab[j]);
          inicios[j][i] = ini;
          libre[m] = finTrab[j] = ini + this.trabajos[j][i][1];
          sigOp[j]++; pos[m]++; pendientes--; avance = true;
        }
      }
      if (!avance) return {cmax: Infinity, inicios: null};
    }
    return {cmax: Math.max(...libre), inicios};
  }

  costo(x) { return this.programa(x).cmax; }
}

const copiar = (x) => x.map((s) => s.slice());

// ----------------------------------------------------------------------
// Vecindarios: cada uno cambia el orden de una sola máquina
// ----------------------------------------------------------------------
export const VECINDARIOS = {
  adyacente: {
    nombre: "intercambio adyacente", corto: "N1",
    movimientos: (x) => x.flatMap((s, m) => Array.from({length: Math.max(s.length - 1, 0)}, (_, p) => [m, p, p + 1])),
    aplicar: (x, [m, p, q]) => { const y = copiar(x); [y[m][p], y[m][q]] = [y[m][q], y[m][p]]; return y; },
  },
  intercambio: {
    nombre: "intercambio", corto: "N2",
    movimientos: (x) => x.flatMap((s, m) => { const r = []; for (let p = 0; p < s.length; p++) for (let q = p + 1; q < s.length; q++) r.push([m, p, q]); return r; }),
    aplicar: (x, [m, p, q]) => { const y = copiar(x); [y[m][p], y[m][q]] = [y[m][q], y[m][p]]; return y; },
  },
  insercion: {
    nombre: "inserción", corto: "N3",
    movimientos: (x) => x.flatMap((s, m) => { const r = []; for (let p = 0; p < s.length; p++) for (let q = 0; q < s.length; q++) if (q !== p) r.push([m, p, q]); return r; }),
    aplicar: (x, [m, p, q]) => { const y = copiar(x); const [op] = y[m].splice(p, 1); y[m].splice(q, 0, op); return y; },
  },
};
const barajar = (lista, azar) => azar.permutacion(lista.length).map((k) => lista[k]);

/** Contador de evaluaciones, como Presupuesto en los capítulos 4 a 6. */
export class Presupuesto {
  constructor(maximo) { this.maximo = maximo; this.usadas = 0; }
  gastar() { this.usadas++; }
  get agotado() { return this.usadas >= this.maximo; }
}

/**
 * VND del capítulo 6 con cambio de vecindad secuencial y primera mejora. `alPaso` recibe cada
 * mejora y el cierre (óptimo local) para la pasada. Un vecino sin programa (bloqueado) se descarta.
 */
export function vnd(prob, vecindarios, x, presupuesto, azar, {barajarVecinos = true, alPaso = null} = {}) {
  let c = prob.costo(x), k = 0;
  const cuenta = vecindarios.map(() => ({evaluados: 0, bloqueados: 0}));
  while (k < vecindarios.length && !presupuesto.agotado) {
    const vec = vecindarios[k], movs = vec.movimientos(x);
    let mejoro = false;
    for (const mov of (barajarVecinos ? barajar(movs, azar) : movs)) {
      if (presupuesto.agotado) break;
      const y = vec.aplicar(x, mov), cy = prob.costo(y);
      presupuesto.gastar(); cuenta[k].evaluados++;
      if (!Number.isFinite(cy)) { cuenta[k].bloqueados++; continue; }
      if (cy < c - 1e-9) {
        if (alPaso) alPaso({tipo: "mejora", vecindario: k, mov, antes: x, x: y, c: cy, cAntes: c, cuenta: cuenta.map((u) => ({...u})), usadas: presupuesto.usadas});
        x = y; c = cy; mejoro = true;
        cuenta.forEach((u) => { u.evaluados = 0; u.bloqueados = 0; });
        break;
      }
    }
    k = mejoro ? 0 : k + 1;
  }
  if (alPaso) alPaso({tipo: "optimo", x, c, cuenta: cuenta.map((u) => ({...u})), usadas: presupuesto.usadas, agotado: presupuesto.agotado});
  return {x, c};
}

/** Agitación en la vecindad k: k intercambios al azar dentro de una máquina, cada uno con programa. */
export function agitar(prob, x, k, azar) {
  let y = x;
  const cambios = [];
  for (let r = 0; r < k; r++) {
    for (let intento = 0; intento < 100; intento++) {
      const m = azar.entero(prob.M), L = y[m].length;
      if (L < 2) continue;
      let p = azar.entero(L), q = azar.entero(L);
      if (p === q) continue;
      if (p > q) [p, q] = [q, p];
      const z = VECINDARIOS.intercambio.aplicar(y, [m, p, q]);
      if (Number.isFinite(prob.costo(z))) { y = z; cambios.push([m, p, q]); break; }
    }
  }
  return {y, cambios};
}

/**
 * VNS del capítulo 6: agita la solución actual en la vecindad k, aplica el VND y, si el resultado
 * mejora, se mueve a él y vuelve a k = 1; si no, pasa a k + 1, y después de k_max vuelve a 1.
 * Con `traza` guarda cada paso para la pasada.
 */
export function vns(prob, {vecindarios, kMax, presupuesto, azar, iteraciones = Infinity, x0 = null, traza = null}) {
  const pres = presupuesto, pasos = traza;
  const anotar = (e) => { if (pasos) pasos.push(e); };
  let x = x0 || prob.aleatoria(azar);
  anotar({tipo: "inicio", x, c: prob.costo(x), usadas: pres.usadas});
  ({x} = vnd(prob, vecindarios, x, pres, azar, {alPaso: pasos ? (e) => anotar({...e, iter: 0}) : null}));
  let c = prob.costo(x), k = 1, t = 0;
  anotar({tipo: "decidir", iter: 0, acepta: true, x, c, k, kAntes: null, usadas: pres.usadas});
  const historia = [[pres.usadas, c]], mejorasPorK = Array(kMax + 1).fill(0), intentosPorK = Array(kMax + 1).fill(0);
  while (!pres.agotado && t < iteraciones) {
    t++;
    const {y, cambios} = agitar(prob, x, k, azar);
    anotar({tipo: "agitar", iter: t, k, antes: x, x: y, c: prob.costo(y), cambios, usadas: pres.usadas});
    const r = vnd(prob, vecindarios, y, pres, azar, {alPaso: pasos ? (e) => anotar({...e, iter: t}) : null});
    intentosPorK[k]++;
    const kAntes = k;
    const acepta = r.c < c - 1e-9;
    if (acepta) { mejorasPorK[k]++; x = r.x; c = r.c; k = 1; } else k = k < kMax ? k + 1 : 1;
    anotar({tipo: "decidir", iter: t, acepta, x, c, k, kAntes, cy: r.c, usadas: pres.usadas});
    historia.push([pres.usadas, c]);
  }
  return {x, c, historia, iteraciones: t, mejorasPorK, intentosPorK};
}
