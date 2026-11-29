// comun.js — piezas compartidas por las simulaciones del libro Prescriptive Analytics.
// Generador aleatorio con semilla, el problema del agente viajero con el movimiento 2-opt
// (réplica de la clase Viajero de los capítulos 4 a 6) y formato numérico en español.

import {CIUDADES_50} from "./instancias.js";

/** Generador mulberry32: reproducible con la semilla, uniforme en [0, 1). */
export function generador(semilla) {
  let a = (semilla >>> 0) || 1;
  const azar = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  azar.entero = (n) => Math.floor(azar() * n);          // entero en {0, ..., n-1}
  azar.permutacion = (n) => {                            // Fisher-Yates
    const p = Array.from({length: n}, (_, k) => k);
    for (let k = n - 1; k > 0; k--) {
      const m = azar.entero(k + 1);
      [p[k], p[m]] = [p[m], p[k]];
    }
    return p;
  };
  return azar;
}

/** Agente viajero. Costo: longitud del recorrido. Movimiento: 2-opt. */
export class Viajero {
  constructor(coordenadas) {
    this.coord = coordenadas;
    this.n = coordenadas.length;
    this.d = coordenadas.map(([x1, y1]) => coordenadas.map(([x2, y2]) => Math.hypot(x1 - x2, y1 - y2)));
  }

  costo(ruta) {
    let c = 0;
    for (let k = 0; k < this.n; k++) c += this.d[ruta[k]][ruta[(k + 1) % this.n]];
    return c;
  }

  /** Igual que movimiento_aleatorio en Python: dos posiciones al azar, i < j, j ≥ i + 2 y no (0, n-1). */
  movimientoAleatorio(azar) {
    for (;;) {
      let i = azar.entero(this.n), j = azar.entero(this.n);
      if (i === j) continue;
      if (i > j) [i, j] = [j, i];
      if (j >= i + 2 && !(i === 0 && j === this.n - 1)) return [i, j];
    }
  }

  /** Ciudades a = ruta[i], b = ruta[i+1], c = ruta[j], e = ruta[j+1] del movimiento. */
  extremos(ruta, [i, j]) {
    return {a: ruta[i], b: ruta[i + 1], c: ruta[j], e: ruta[(j + 1) % this.n]};
  }

  /** ΔE = d(a,c) + d(b,e) − d(a,b) − d(c,e). */
  delta(ruta, mov) {
    const {a, b, c, e} = this.extremos(ruta, mov), d = this.d;
    return d[a][c] + d[b][e] - d[a][b] - d[c][e];
  }

  /** Invierte el tramo entre las posiciones i+1 y j; devuelve una ruta nueva. */
  aplicar(ruta, [i, j]) {
    return [...ruta.slice(0, i + 1), ...ruta.slice(i + 1, j + 1).reverse(), ...ruta.slice(j + 1)];
  }

  /** Igual que aplicar, pero sobre la misma ruta (para las corridas largas). */
  aplicarEnSitio(ruta, [i, j]) {
    for (let p = i + 1, q = j; p < q; p++, q--) {
      const t = ruta[p]; ruta[p] = ruta[q]; ruta[q] = t;
    }
  }
}

export const viajero50 = () => new Viajero(CIUDADES_50);
export const viajero10 = () => new Viajero(CIUDADES_50.slice(0, 10));

/**
 * Calibración de la temperatura del capítulo 7: promedia los empeoramientos de
 * `vecinos` movimientos al azar desde la ruta de partida y devuelve
 * T = −Δ̄⁺ / ln p para la probabilidad p pedida.
 */
export function empeoramientoPromedio(prob, ruta, azar, vecinos = 100) {
  let suma = 0, cuenta = 0;
  for (let k = 0; k < vecinos; k++) {
    const dE = prob.delta(ruta, prob.movimientoAleatorio(azar));
    if (dE > 0) { suma += dE; cuenta++; }
  }
  return cuenta ? suma / cuenta : 0;
}
export const temperaturaPara = (empeoramiento, p) => -empeoramiento / Math.log(p);

// ----------------------------------------------------------------------
// Formato en español: coma decimal y espacio fino para los miles
// ----------------------------------------------------------------------
export function num(x, decimales = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  if (!Number.isFinite(x)) return x > 0 ? "∞" : "−∞";
  const s = Math.abs(x).toFixed(decimales);
  let [ent, dec] = s.split(".");
  if (ent.length > 4) ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (x < 0 && Number(s) !== 0 ? "−" : "") + ent + (dec ? "," + dec : "");
}
/** Número con cifras significativas, para temperaturas que van de miles a milésimas. */
export function numSig(x, cifras = 3) {
  if (x === 0) return "0";
  if (!Number.isFinite(x)) return num(x);
  const dec = Math.max(0, cifras - 1 - Math.floor(Math.log10(Math.abs(x))));
  if (Math.abs(x) < 1e-4) {
    const [m, e] = x.toExponential(cifras - 1).split("e");
    return m.replace(".", ",") + " × 10" + superindice(Number(e));
  }
  return num(x, Math.min(dec, 6));
}
const SUP = {"-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹"};
const superindice = (e) => String(e).split("").map((c) => SUP[c]).join("");

/** Avisa a la página que contiene el marco cuánto mide el documento, para ajustar su alto. */
export function avisarAltura() {
  if (window.parent === window) return;
  // Se mide el cuerpo y no el documento, porque el documento nunca es más bajo que el marco y el alto no podría bajar
  const enviar = () => window.parent.postMessage({simulacion: location.pathname, alto: document.body.getBoundingClientRect().height}, "*");
  new ResizeObserver(enviar).observe(document.body);
  enviar();
}
