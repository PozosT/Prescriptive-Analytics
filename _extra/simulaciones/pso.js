// pso.js — PSO con llaves aleatorias para el ruteo de vehículos, como PSO_VRP del capítulo 11.
// La posición es un vector de llaves en [0, 1], una por cliente; el decodificador del capítulo
// ordena los clientes por llave y asigna cada uno al vehículo de menor carga que lo pueda llevar.
// Orden de una iteración, como en el capítulo: mover (x ← x + v), evaluar, actualizar el mejor
// global y, al final, actualizar las velocidades.

const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);

export class Ruteo {
  constructor({clientes, deposito, capacidad, vehiculos}) {
    this.clientes = clientes; this.deposito = deposito; this.capacidad = capacidad; this.K = vehiculos; this.n = clientes.length;
  }

  /**
   * Decodificador del capítulo: orden por llave y vehículo de menor carga con capacidad (empate: el de menor
   * índice); si ninguno tiene capacidad, el de menor carga. Con `pasos` devuelve cada asignación.
   * La variante «secuencial», que no está en el capítulo, llena un vehículo tras otro en el orden de las llaves.
   */
  decodificar(llaves, {variante = "carga", pasos = false} = {}) {
    const orden = Array.from({length: this.n}, (_, i) => i).sort((a, b) => llaves[a] - llaves[b]);
    const rutas = Array.from({length: this.K}, () => []), carga = Array(this.K).fill(0), detalle = [];
    let actual = 0;
    for (const c of orden) {
      const q = this.clientes[c][2], antes = carga.slice();
      let v;
      if (variante === "secuencial") {
        while (actual < this.K - 1 && carga[actual] + q > this.capacidad) actual++;
        v = actual;
      } else {
        v = -1; let min = Infinity;
        for (let k = 0; k < this.K; k++) if (carga[k] + q <= this.capacidad && carga[k] < min) { min = carga[k]; v = k; }
        if (v < 0) v = carga.indexOf(Math.min(...carga));
      }
      rutas[v].push(c); carga[v] += q;
      if (pasos) detalle.push({cliente: c, demanda: q, cargasAntes: antes, vehiculo: v});
    }
    return {orden, rutas, carga, detalle};
  }

  /** Distancia total más 100 por cada unidad de exceso de carga. */
  costo(rutas) {
    let total = 0;
    for (const r of rutas) {
      if (!r.length) continue;
      total += dist(this.deposito, this.clientes[r[0]]);
      for (let k = 0; k + 1 < r.length; k++) total += dist(this.clientes[r[k]], this.clientes[r[k + 1]]);
      total += dist(this.clientes[r.at(-1)], this.deposito);
    }
    for (const r of rutas) { const q = r.reduce((a, c) => a + this.clientes[c][2], 0); if (q > this.capacidad) total += (q - this.capacidad) * 100; }
    return total;
  }
}

const recortar = (v, a, b) => Math.min(Math.max(v, a), b);

/**
 * Nueva velocidad de una partícula con los números r1 y r2 de cada coordenada; devuelve también
 * las tres componentes, para la pasada.
 */
export function nuevaVelocidad(x, v, p, g, {w, c1, c2, vmax}, r1, r2) {
  const inercia = v.map((vi) => w * vi);
  const cognitiva = x.map((xi, i) => c1 * r1[i] * (p[i] - xi));
  const social = x.map((xi, i) => c2 * r2[i] * (g[i] - xi));
  const nueva = x.map((_, i) => recortar(inercia[i] + cognitiva[i] + social[i], -vmax, vmax));
  return {nueva, inercia, cognitiva, social};
}

/** PSO_VRP del capítulo 11. Con `traza` guarda cada fase de cada iteración para la pasada. */
export function psoRuteo(prob, {particulas = 50, iteraciones = 100, w = 0.5, c1 = 1.5, c2 = 1.5, vmax = 0.1, variante = "carga"}, azar, {traza = null} = {}) {
  const n = prob.n;
  const evaluar = (x) => { const d = prob.decodificar(x, {variante}); return {rutas: d.rutas, costo: prob.costo(d.rutas)}; };
  const enjambre = Array.from({length: particulas}, () => {
    const x = Array.from({length: n}, () => azar());
    const v = Array.from({length: n}, () => -vmax + 2 * vmax * azar());
    const e = evaluar(x);
    return {x, v, costo: e.costo, rutas: e.rutas, p: x.slice(), costoP: e.costo};
  });
  let g = null, costoG = Infinity, rutasG = null;
  for (const s of enjambre) if (s.costo < costoG) { costoG = s.costo; g = s.x.slice(); rutasG = s.rutas; }
  // Dispersión: distancia media de las llaves de cada partícula a las de g
  const dispersion = () => enjambre.reduce((a, q) => a + q.x.reduce((b, xi, i) => b + Math.abs(xi - g[i]), 0) / n, 0) / enjambre.length;
  const historia = [costoG], dispersiones = [dispersion()];
  const foto = () => enjambre.map((s) => ({x: s.x.slice(), v: s.v.slice(), costo: s.costo, rutas: s.rutas.map((r) => r.slice()), p: s.p.slice(), costoP: s.costoP}));
  if (traza) traza.push({tipo: "inicio", it: 0, enjambre: foto(), g: g.slice(), costoG, rutasG});
  for (let it = 1; it <= iteraciones; it++) {
    const antes = traza ? foto() : null;
    const mejoraP = [];
    for (const s of enjambre) {
      s.x = s.x.map((xi, i) => recortar(xi + s.v[i], 0, 1));
      const e = evaluar(s.x);
      s.costo = e.costo; s.rutas = e.rutas;
      const mejora = s.costo < s.costoP;
      if (mejora) { s.costoP = s.costo; s.p = s.x.slice(); }
      mejoraP.push(mejora);
    }
    if (traza) traza.push({tipo: "mover", it, antes, enjambre: foto(), mejoraP, g: g.slice(), costoG, rutasG});
    let nuevoG = -1;
    enjambre.forEach((s, k) => { if (s.costo < costoG) { costoG = s.costo; g = s.x.slice(); rutasG = s.rutas; nuevoG = k; } });
    if (traza) traza.push({tipo: "global", it, enjambre: foto(), nuevoG, g: g.slice(), costoG, rutasG});
    const componentes = [];
    for (const s of enjambre) {
      const r1 = Array.from({length: n}, () => azar()), r2 = Array.from({length: n}, () => azar());
      const c = nuevaVelocidad(s.x, s.v, s.p, g, {w, c1, c2, vmax}, r1, r2);
      s.v = c.nueva;
      componentes.push(c);
    }
    if (traza) traza.push({tipo: "velocidad", it, enjambre: foto(), componentes, g: g.slice(), costoG, rutasG});
    historia.push(costoG);
    dispersiones.push(dispersion());
  }
  return {costoG, g, rutasG, historia, dispersiones, enjambre};
}
