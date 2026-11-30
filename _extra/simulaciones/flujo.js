// flujo.js — taller de flujo de permutación del capítulo 8 y algoritmo genético del capítulo 9.
// Los operadores reciben los puntos de corte o las posiciones ya sorteadas, para que la pasada
// los muestre y las pruebas los comparen con las funciones del capítulo 9.

/** Taller de flujo. `tiempos[j][m]` es el tiempo del trabajo j en la máquina m. */
export class TallerFlujo {
  constructor(tiempos) {
    this.p = tiempos;
    this.n = tiempos.length;
    this.M = tiempos[0].length;
  }

  /** Recurrencia del capítulo 8: C[k][m] = max(C[k][m−1], C[k−1][m]) + p[π_k][m]. */
  costo(sec) {
    const fin = Array(this.M).fill(0);
    for (const j of sec) {
      fin[0] += this.p[j][0];
      for (let m = 1; m < this.M; m++) fin[m] = Math.max(fin[m], fin[m - 1]) + this.p[j][m];
    }
    return fin[this.M - 1];
  }

  /** Inicios de cada trabajo en cada máquina, para el diagrama de Gantt. */
  programa(sec) {
    const fin = Array(this.M).fill(0), inicios = {};
    for (const j of sec) {
      inicios[j] = [];
      for (let m = 0; m < this.M; m++) {
        const ini = m === 0 ? fin[0] : Math.max(fin[m], fin[m - 1]);
        inicios[j].push(ini);
        fin[m] = ini + this.p[j][m];
      }
    }
    return {cmax: fin[this.M - 1], inicios};
  }

  /** Cota inferior: la carga de cada máquina más lo mínimo que hay antes y después de ella. */
  get cota() {
    let c = Math.max(...this.p.map((t) => t.reduce((a, b) => a + b, 0)));
    for (let m = 0; m < this.M; m++) {
      const carga = this.p.reduce((a, t) => a + t[m], 0);
      const antes = Math.min(...this.p.map((t) => t.slice(0, m).reduce((a, b) => a + b, 0)));
      const despues = Math.min(...this.p.map((t) => t.slice(m + 1).reduce((a, b) => a + b, 0)));
      c = Math.max(c, antes + carga + despues);
    }
    return c;
  }
}

// ----------------------------------------------------------------------
// Operadores del capítulo 9, con los sorteos como argumentos
// ----------------------------------------------------------------------
const dosPosiciones = (n, azar) => { let i = azar.entero(n), j = azar.entero(n - 1); if (j >= i) j++; return [Math.min(i, j), Math.max(i, j)]; };

/** Cruce de orden (OX): copia el tramo [i, j] de un padre y completa con el orden del otro, desde j + 1. */
export function cruceOX(p1, p2, i, j) {
  const n = p1.length;
  const hijo = (a, b) => {
    const tramo = a.slice(i, j + 1), enTramo = new Set(tramo);
    const resto = [...b.slice(j + 1), ...b.slice(0, j + 1)].filter((c) => !enTramo.has(c));
    const h = Array(n).fill(null);
    for (let k = i; k <= j; k++) h[k] = a[k];
    const posiciones = [...Array.from({length: n - j - 1}, (_, k) => j + 1 + k), ...Array.from({length: i}, (_, k) => k)];
    posiciones.forEach((pos, k) => { h[pos] = resto[k]; });
    return h;
  };
  return [hijo(p1, p2), hijo(p2, p1)];
}

/** Cruce parcialmente emparejado (PMX): copia el tramo y resuelve los repetidos con la correspondencia del tramo. */
export function crucePMX(p1, p2, i, j) {
  const n = p1.length;
  const hijo = (a, b) => {
    const h = Array(n).fill(null);
    for (let k = i; k <= j; k++) h[k] = a[k];
    const posEnB = new Map(b.map((c, k) => [c, k]));
    const tramo = new Set(a.slice(i, j + 1));
    for (let k = i; k <= j; k++) {
      const c = b[k];
      if (tramo.has(c)) continue;
      let pos = k;
      while (pos >= i && pos <= j) pos = posEnB.get(a[pos]);
      h[pos] = c;
    }
    for (let k = 0; k < n; k++) if (h[k] === null) h[k] = b[k];
    return h;
  };
  return [hijo(p1, p2), hijo(p2, p1)];
}

export const CRUCES = {
  ox: {nombre: "OX", aplicar: cruceOX, sortear: (n, azar) => dosPosiciones(n, azar)},
  pmx: {nombre: "PMX", aplicar: crucePMX, sortear: (n, azar) => dosPosiciones(n, azar)},
};

/** Mutaciones del capítulo 9. `sortear` da las posiciones; `aplicar` hace el cambio. */
export const MUTACIONES = {
  intercambio: {
    nombre: "intercambio",
    sortear: (n, azar) => { const i = azar.entero(n); let j = azar.entero(n - 1); if (j >= i) j++; return [i, j]; },
    aplicar: (s, [i, j]) => { const t = s.slice(); [t[i], t[j]] = [t[j], t[i]]; return t; },
  },
  insercion: {
    nombre: "inserción",
    sortear: (n, azar) => [azar.entero(n), azar.entero(n)],
    aplicar: (s, [i, j]) => { const t = s.slice(); const [c] = t.splice(i, 1); t.splice(j, 0, c); return t; },
  },
  inversion: {
    nombre: "inversión",
    sortear: (n, azar) => dosPosiciones(n, azar),
    aplicar: (s, [i, j]) => [...s.slice(0, i), ...s.slice(i, j + 1).reverse(), ...s.slice(j + 1)],
  },
};

/**
 * Algoritmo genético generacional del capítulo 9 con la codificación por permutaciones:
 * torneo de 2, cruce con probabilidad pc, mutación del hijo con probabilidad pm, reemplazo
 * generacional y elitismo (el mejor padre reemplaza al peor hijo si es mejor que todos los hijos).
 * Cada evaluación gasta una unidad del presupuesto. Con `traza` guarda cada paso para la pasada.
 */
export function algoritmoGenetico(prob, {tam = 50, pc = 0.9, pm = 0.3, cruce = "ox", mutacion = "insercion", elitismo = true, presupuesto, azar, generaciones = Infinity, traza = null}) {
  let usadas = 0;
  const anotar = (e) => { if (traza) traza.push(e); };
  const evaluar = (x) => { usadas++; return {x, c: prob.costo(x)}; };
  let poblacion = Array.from({length: tam}, () => evaluar(azar.permutacion(prob.n)));
  let mejor = poblacion.reduce((a, b) => (b.c < a.c ? b : a));
  // historia: [evaluaciones, mejor encontrado, media de la población, mejor de la población]
  const historia = [[usadas, mejor.c, media(poblacion), mejor.c]];
  anotar({tipo: "inicio", gen: 0, poblacion, mejor, usadas});
  const torneo = () => {
    const a = azar.entero(poblacion.length); let b = azar.entero(poblacion.length - 1); if (b >= a) b++;
    const ganador = poblacion[a].c <= poblacion[b].c ? a : b;
    return {competidores: [a, b], ganador};
  };
  let gen = 0;
  while (usadas < presupuesto && gen < generaciones) {
    gen++;
    const hijos = [];
    while (hijos.length < tam && usadas < presupuesto) {
      const t1 = torneo(), t2 = torneo();
      const p1 = poblacion[t1.ganador].x, p2 = poblacion[t2.ganador].x;
      anotar({tipo: "seleccion", gen, torneos: [t1, t2], poblacion, hijos: hijos.slice(), usadas});
      let h1, h2, corte = null;
      const cruza = azar() < pc;
      if (cruza) { corte = CRUCES[cruce].sortear(prob.n, azar); [h1, h2] = CRUCES[cruce].aplicar(p1, p2, corte[0], corte[1]); }
      else { h1 = p1.slice(); h2 = p2.slice(); }
      anotar({tipo: "cruce", gen, padres: [p1, p2], indices: [t1.ganador, t2.ganador], cruza, corte, hijosCruce: [h1, h2], poblacion, hijos: hijos.slice(), usadas});
      const mutados = [h1, h2].map((h) => {
        if (azar() < pm) { const pos = MUTACIONES[mutacion].sortear(prob.n, azar); return {antes: h, x: MUTACIONES[mutacion].aplicar(h, pos), pos}; }
        return {antes: h, x: h, pos: null};
      });
      const nuevos = [];
      for (const m of mutados) if (hijos.length < tam && usadas < presupuesto) { const ind = evaluar(m.x); hijos.push(ind); nuevos.push({...m, c: ind.c}); }
      for (const h of nuevos) if (h.c < mejor.c) mejor = {x: h.x, c: h.c};
      anotar({tipo: "mutacion", gen, mutados: nuevos, poblacion, hijos: hijos.slice(), mejor, usadas});
    }
    if (hijos.length < tam) break;
    let elite = null;
    const nueva = hijos.slice();
    if (elitismo) {
      const iMejorPadre = poblacion.reduce((a, b, k) => (b.c < poblacion[a].c ? k : a), 0);
      const iPeor = nueva.reduce((a, b, k) => (b.c > nueva[a].c ? k : a), 0);
      const mejorHijo = Math.min(...nueva.map((h) => h.c));
      if (poblacion[iMejorPadre].c < mejorHijo) { elite = {padre: iMejorPadre, reemplaza: iPeor, cPeor: nueva[iPeor].c}; nueva[iPeor] = poblacion[iMejorPadre]; }
      else elite = {padre: iMejorPadre, reemplaza: null, mejorHijo};
    }
    anotar({tipo: "reemplazo", gen, anterior: poblacion, poblacion: nueva, elite, mejor, usadas});
    poblacion = nueva;
    historia.push([usadas, mejor.c, media(poblacion), Math.min(...poblacion.map((i) => i.c))]);
  }
  return {mejor, historia, generaciones: gen, poblacion};
}
const media = (pob) => pob.reduce((a, b) => a + b.c, 0) / pob.length;

/** NEH (Nawaz, Enscore y Ham), referencia clásica para el taller de flujo. */
export function neh(prob) {
  const orden = [...Array(prob.n).keys()].sort((a, b) => prob.p[b].reduce((x, y) => x + y, 0) - prob.p[a].reduce((x, y) => x + y, 0));
  let sec = [];
  for (const j of orden) {
    let mejor = null, cMejor = Infinity;
    for (let k = 0; k <= sec.length; k++) {
      const s = [...sec.slice(0, k), j, ...sec.slice(k)], c = prob.costo(s);
      if (c < cMejor) { cMejor = c; mejor = s; }
    }
    sec = mejor;
  }
  return {sec, c: prob.costo(sec)};
}

// ----------------------------------------------------------------------
// LNS del capítulo 8 para el taller de flujo
// ----------------------------------------------------------------------

/** Destrucción: retira los trabajos de las posiciones dadas y los devuelve en el orden en que estaban. */
export function destruir(sec, posiciones) {
  const quitar = new Set(posiciones);
  return {parcial: sec.filter((_, k) => !quitar.has(k)), retirados: [...posiciones].sort((a, b) => a - b).map((k) => sec[k])};
}

/**
 * Reparación voraz del capítulo: inserta cada trabajo retirado, en orden, en la posición de menor
 * C_max (la primera, si hay empate). Devuelve también el C_max de cada posición probada.
 */
export function reparar(prob, parcial, retirados) {
  let sec = parcial.slice();
  const pruebas = [];
  for (const j of retirados) {
    const costos = [];
    let mejor = 0, cMejor = Infinity;
    for (let pos = 0; pos <= sec.length; pos++) {
      const c = prob.costo([...sec.slice(0, pos), j, ...sec.slice(pos)]);
      costos.push(c);
      if (c < cMejor) { cMejor = c; mejor = pos; }
    }
    pruebas.push({trabajo: j, antes: sec, costos, posicion: mejor, cmax: cMejor});
    sec = [...sec.slice(0, mejor), j, ...sec.slice(mejor)];
  }
  return {sec, pruebas};
}

/**
 * LNS_Flowshop del capítulo 8: la mejor de `iniciales` permutaciones al azar y, en cada iteración,
 * destruir d = max(1, ⌊n δ⌋) trabajos de la mejor solución, reparar y aceptar si mejora
 * estrictamente. `aceptarIguales` es una variante que no está en el capítulo y acepta también empates.
 */
export function lnsFlujo(prob, {delta = 0.3, iteraciones = 100, iniciales = 10, aceptarIguales = false}, azar, {traza = null} = {}) {
  const n = prob.n, d = Math.max(1, Math.floor(n * delta));
  let mejor = null, cMejor = Infinity, evaluaciones = 0;
  for (let k = 0; k < iniciales; k++) {
    const s = azar.permutacion(n), c = prob.costo(s);
    evaluaciones++;
    if (c < cMejor) { mejor = s; cMejor = c; }
  }
  const historia = [[0, cMejor, evaluaciones]];
  if (traza) traza.push({tipo: "inicio", it: 0, sec: mejor, cmax: cMejor, d});
  for (let it = 1; it <= iteraciones; it++) {
    const pos = Array.from({length: n}, (_, k) => k);
    for (let k = 0; k < d; k++) { const m = k + azar.entero(n - k); [pos[k], pos[m]] = [pos[m], pos[k]]; }
    const {parcial, retirados} = destruir(mejor, pos.slice(0, d));
    const {sec, pruebas} = reparar(prob, parcial, retirados);
    evaluaciones += pruebas.reduce((a, p) => a + p.costos.length, 0) + 1;
    const c = prob.costo(sec);
    const acepta = aceptarIguales ? c <= cMejor : c < cMejor;
    if (traza) traza.push({tipo: "iteracion", it, antes: mejor, cAntes: cMejor, posiciones: pos.slice(0, d).sort((a, b) => a - b), parcial, retirados, pruebas, sec, cmax: c, acepta});
    if (acepta) { mejor = sec; cMejor = c; }
    historia.push([it, cMejor, evaluaciones]);
  }
  return {sec: mejor, cmax: cMejor, historia, evaluaciones, d};
}
