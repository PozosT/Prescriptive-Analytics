// nsga2.js — NSGA-II para la selección de portafolio del capítulo 14.
// Objetivos a minimizar: (−R(w), V(w)). Ordenamiento rápido no dominado, distancia de
// apiñamiento, torneo binario con el operador de comparación por apiñamiento, cruce aritmético,
// mutación gaussiana por peso y reemplazo de (μ + λ) por frentes, como en el capítulo.

/** Problema de portafolio: rendimiento esperado y varianza de unos pesos que suman 1. */
export class Portafolio {
  constructor({mu, sigma, frente}) {
    this.mu = mu; this.sigma = sigma; this.n = mu.length; this.frente = frente;
    // Punto de referencia del hipervolumen: el peor rendimiento y la mayor varianza de un solo activo,
    // que acotan a cualquier portafolio (la varianza es convexa en w)
    this.ref = [-Math.min(...mu), Math.max(...sigma.map((f, i) => f[i]))];
    this.hvFrente = hipervolumen(frente.map(([r, v]) => [-r, v]), this.ref);
  }
  evaluar(w) {
    let r = 0, v = 0;
    for (let i = 0; i < this.n; i++) { r += w[i] * this.mu[i]; for (let j = 0; j < this.n; j++) v += w[i] * this.sigma[i][j] * w[j]; }
    return [-r, v];
  }
}

/** a domina a b (minimización en todos los objetivos). */
export function domina(a, b) {
  let mejor = false;
  for (let m = 0; m < a.length; m++) { if (a[m] < b[m]) mejor = true; else if (a[m] > b[m]) return false; }
  return mejor;
}

/** Ordenamiento rápido no dominado. Devuelve los frentes como listas de índices y asigna `rango`. */
export function ordenarFrentes(pob) {
  const S = pob.map(() => []), n = pob.map(() => 0), frentes = [[]];
  for (let p = 0; p < pob.length; p++) {
    for (let q = 0; q < pob.length; q++) {
      if (p === q) continue;
      if (domina(pob[p].f, pob[q].f)) S[p].push(q);
      else if (domina(pob[q].f, pob[p].f)) n[p]++;
    }
    if (n[p] === 0) { pob[p].rango = 0; frentes[0].push(p); }
  }
  let i = 0;
  while (frentes[i].length) {
    const sig = [];
    for (const p of frentes[i]) for (const q of S[p]) { n[q]--; if (n[q] === 0) { pob[q].rango = i + 1; sig.push(q); } }
    i++;
    if (sig.length) frentes.push(sig); else break;
  }
  return frentes;
}

/** Distancia de apiñamiento dentro de un frente (lista de índices). Asigna `apin`; devuelve los vecinos de cada uno por objetivo. */
export function apinamiento(pob, frente) {
  const L = frente.length, vecinos = {};
  for (const k of frente) { pob[k].apin = 0; vecinos[k] = []; }
  if (!L) return vecinos;
  const M = pob[frente[0]].f.length;
  for (let m = 0; m < M; m++) {
    const orden = [...frente].sort((a, b) => pob[a].f[m] - pob[b].f[m]);
    pob[orden[0]].apin = Infinity; pob[orden[L - 1]].apin = Infinity;
    if (L > 2) {
      let escala = pob[orden[L - 1]].f[m] - pob[orden[0]].f[m];
      if (escala === 0) escala = 1;
      for (let i = 1; i < L - 1; i++) {
        vecinos[orden[i]][m] = [orden[i - 1], orden[i + 1]];
        if (pob[orden[i]].apin !== Infinity) pob[orden[i]].apin += (pob[orden[i + 1]].f[m] - pob[orden[i - 1]].f[m]) / escala;
      }
    }
  }
  return vecinos;
}

const normalizar = (w, azar) => {
  const c = w.map((x) => Math.min(Math.max(x, 0), 1)), s = c.reduce((a, b) => a + b, 0);
  if (s > 0) return c.map((x) => x / s);
  const r = Array.from({length: w.length}, () => azar()), t = r.reduce((a, b) => a + b, 0);
  return r.map((x) => x / t);
};
/**
 * Normal estándar aproximada con la suma de 12 uniformes menos 6 (media 0, varianza 1). Solo usa
 * sumas, así que da lo mismo en todos los navegadores; Box-Muller depende de Math.log y Math.cos,
 * que pueden diferir en el último decimal entre motores y cambiar una corrida entera.
 */
const gauss = (azar) => { let s = 0; for (let k = 0; k < 12; k++) s += azar(); return s - 6; };

/** Torneo binario: gana el de menor rango y, si empatan, el de mayor apiñamiento (el primero si también empatan). */
export function torneo(pob, a, b) {
  const A = pob[a], B = pob[b];
  if (B.rango < A.rango) return b;
  if (B.rango === A.rango && B.apin > A.apin) return b;
  return a;
}

/** Cruce aritmético con el α dado; recorta y normaliza. */
export function cruceAritmetico(w1, w2, alfa, azar) {
  return [normalizar(w1.map((x, i) => alfa * x + (1 - alfa) * w2[i]), azar), normalizar(w1.map((x, i) => (1 - alfa) * x + alfa * w2[i]), azar)];
}
/** Mutación: a cada peso con prob. pm le suma ruido N(0, σ²); `ruidos` permite fijarlos en las pruebas. */
export function mutar(w, pm, sigma, azar, ruidos = null) {
  const cambios = [];
  const x = w.map((v, i) => {
    if (ruidos ? ruidos[i] !== null : azar() < pm) { const z = ruidos ? ruidos[i] : sigma * gauss(azar); cambios.push(i); return v + z; }
    return v;
  });
  return {w: normalizar(x, azar), cambios};
}

/**
 * NSGA-II del capítulo 14. Con `traza` guarda cada paso para la pasada; con `cada` guarda el
 * hipervolumen y el primer frente cada tantas generaciones para el laboratorio.
 */
export function nsga2(prob, {N = 100, generaciones = 100, pc = 0.9, pm = 0.1, sigma = 0.1}, azar, {traza = null, cada = 1} = {}) {
  const nuevo = (w) => ({w, f: prob.evaluar(w), rango: 0, apin: 0});
  const aleatorio = () => { const r = Array.from({length: prob.n}, () => azar()), s = r.reduce((a, b) => a + b, 0); return r.map((x) => x / s); };
  let pob = Array.from({length: N}, () => nuevo(aleatorio()));
  for (const fr of ordenarFrentes(pob)) apinamiento(pob, fr);
  const historia = [];
  const registrar = (g) => { const F1 = ordenarFrentes(pob.map((p) => ({...p})))[0].map((k) => pob[k].f); historia.push({gen: g, hv: hipervolumen(F1, prob.ref) / prob.hvFrente, frente: F1}); };
  registrar(0);
  if (traza) traza.push({tipo: "inicio", gen: 0, pob: copia(pob)});
  for (let g = 1; g <= generaciones; g++) {
    const hijos = [];
    while (hijos.length < N) {
      const sorteo = () => { const a = azar.entero(pob.length); let b = azar.entero(pob.length - 1); if (b >= a) b++; return [a, b]; };
      const t1 = sorteo(), g1 = torneo(pob, ...t1), t2 = sorteo(), g2 = torneo(pob, ...t2);
      const cruza = !(azar() > pc);
      let h, alfa = null;
      if (cruza) { alfa = azar(); h = cruceAritmetico(pob[g1].w, pob[g2].w, alfa, azar); }
      else h = [pob[g1].w.slice(), pob[g2].w.slice()];
      const m1 = mutar(h[0], pm, sigma, azar), m2 = mutar(h[1], pm, sigma, azar);
      const nuevos = [nuevo(m1.w)];
      if (hijos.length + 1 < N) nuevos.push(nuevo(m2.w));
      if (traza) traza.push({tipo: "pareja", gen: g, pob: copia(pob), torneos: [[...t1, g1], [...t2, g2]], cruza, alfa, hijos: copia(nuevos), mutados: [m1.cambios, m2.cambios], previos: copia(hijos)});
      hijos.push(...nuevos);
    }
    const R = [...pob, ...hijos];
    const origen = R.map((_, k) => (k < pob.length ? "padre" : "hijo"));
    const frentes = ordenarFrentes(R);
    const nueva = [];
    let corte = null, vecinosCorte = null;
    const apins = {};
    for (const fr of frentes) {
      if (!fr.length) continue;
      const vec = apinamiento(R, fr);
      for (const k of fr) apins[k] = R[k].apin;
      if (nueva.length + fr.length <= N) nueva.push(...fr);
      else {
        const orden = [...fr].sort((a, b) => R[b].apin - R[a].apin);
        const cupo = N - nueva.length;
        corte = {frente: R[fr[0]].rango, miembros: fr, entran: orden.slice(0, cupo), salen: orden.slice(cupo)};
        vecinosCorte = vec;
        nueva.push(...orden.slice(0, cupo));
        break;
      }
    }
    if (traza) {
      const datos = {gen: g, R: copia(R), origen, frentes: frentes.map((f) => f.slice()), apins, corte, vecinosCorte, sobreviven: nueva.slice()};
      traza.push({tipo: "frentes", ...datos}, {tipo: "seleccion", ...datos});
    }
    pob = nueva.map((k) => R[k]);
    if (g % cada === 0 || g === generaciones) registrar(g);
  }
  const F1 = ordenarFrentes(pob)[0].map((k) => pob[k]);
  return {pob, frente: F1, historia};
}
const copia = (pob) => pob.map((p) => ({w: p.w.slice(), f: p.f.slice(), rango: p.rango, apin: p.apin}));

/** Hipervolumen en dos objetivos (minimización) con respecto al punto de referencia. */
export function hipervolumen(puntos, ref) {
  const nd = puntos.filter((p) => p[0] < ref[0] && p[1] < ref[1]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let hv = 0, yPrev = ref[1];
  for (const [x, y] of nd) if (y < yPrev) { hv += (ref[0] - x) * (yPrev - y); yPrev = y; }
  return hv;
}
