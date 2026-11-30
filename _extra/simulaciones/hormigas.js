// hormigas.js — colonia de hormigas para la mochila, como ColoniaHormigasMochila del capítulo 10.
// Feromona por objeto, que empieza en 0,5; heurística η_j = v_j / w_j; regla pseudoaleatoria
// proporcional con q0; actualización τ_j ← (1 − ρ) τ_j + ρ · (1/m) Σ_{k: j ∈ S_k} V_k / V*, con
// cota inferior 0,1.

/** Producto τ^α η^β de cada objeto. */
const atractivo = (tau, eta, alfa, beta, j) => tau[j] ** alfa * eta[j] ** beta;

/**
 * Una elección: entre los objetos que caben (`validos`, en orden de índice), explota si u < q0
 * (el primero de mayor atractivo) o explora con la ruleta y el número r.
 */
export function elegir(tau, eta, validos, {alfa, beta, q0}, u, r) {
  const prod = validos.map((j) => atractivo(tau, eta, alfa, beta, j));
  const suma = prod.reduce((a, b) => a + b, 0), prob = prod.map((p) => p / suma);
  if (u < q0) {
    let k = 0;
    for (let m = 1; m < prod.length; m++) if (prod[m] > prod[k]) k = m;
    return {elegido: validos[k], prod, prob};
  }
  let acum = 0, k = 0;
  for (; k < prob.length - 1; k++) { acum += prob[k]; if (r < acum) break; }
  return {elegido: validos[k], prod, prob};
}

/**
 * Una hormiga construye su mochila. Los objetos disponibles se recorren en el orden de sus índices,
 * como la lista del capítulo; en la explotación gana el primero de mayor atractivo.
 * `alPaso` recibe cada elección para la pasada.
 */
export function construir(inst, tau, eta, {alfa, beta, q0}, azar, alPaso = null) {
  const n = inst.pesos.length;
  let disponibles = Array.from({length: n}, (_, j) => j), peso = 0;
  const sol = [];
  for (;;) {
    const validos = disponibles.filter((j) => peso + inst.pesos[j] <= inst.capacidad);
    if (!validos.length) break;
    const u = azar(), r = u < q0 ? null : azar();
    const {elegido, prod, prob} = elegir(tau, eta, validos, {alfa, beta, q0}, u, r);
    if (alPaso) alPaso({validos, prod, prob, u, explota: u < q0, r, elegido, pesoAntes: peso, solAntes: sol.slice()});
    sol.push(elegido);
    peso += inst.pesos[elegido];
    disponibles = disponibles.filter((j) => j !== elegido);
  }
  const valor = sol.reduce((a, j) => a + inst.valores[j], 0);
  return {sol, valor, peso};
}

/** Actualización de la feromona; devuelve también el depósito de cada objeto para la pasada. */
export function actualizar(tau, soluciones, valores, mejorValor, rho) {
  const dep = Array(tau.length).fill(0);
  soluciones.forEach((s, k) => { for (const j of s) dep[j] += valores[k] / mejorValor; });
  for (let j = 0; j < dep.length; j++) dep[j] /= soluciones.length;
  const nueva = tau.map((t, j) => Math.max((1 - rho) * t + rho * dep[j], 0.1));
  return {tau: nueva, deposito: dep};
}

/**
 * Colonia completa. Con `traza` guarda cada elección, cada hormiga terminada y cada actualización.
 * Devuelve la historia del mejor valor por iteración y, con `guardarTau`, la feromona de cada iteración.
 */
export function colonia(inst, {m = 10, alfa = 1, beta = 2, rho = 0.1, q0 = 0.9, iteraciones = 100}, azar, {traza = null, guardarTau = false} = {}) {
  const n = inst.pesos.length;
  const eta = inst.pesos.map((w, j) => inst.valores[j] / w);
  let tau = Array(n).fill(0.5), mejor = {valor: 0, sol: null, peso: 0};
  const historia = [], taus = guardarTau ? [tau.slice()] : null, distintas = [];
  if (traza) traza.push({tipo: "inicio", it: 0, tau: tau.slice(), eta, mejor: {...mejor}});
  for (let it = 1; it <= iteraciones; it++) {
    const soluciones = [], valores = [];
    for (let k = 0; k < m; k++) {
      const r = construir(inst, tau, eta, {alfa, beta, q0}, azar,
        traza ? (e) => traza.push({tipo: "eleccion", it, hormiga: k, tau, eta, mejor: {...mejor}, soluciones: soluciones.slice(), valores: valores.slice(), ...e}) : null);
      soluciones.push(r.sol); valores.push(r.valor);
      const nuevoMejor = r.valor > mejor.valor;
      if (nuevoMejor) mejor = {valor: r.valor, sol: r.sol.slice(), peso: r.peso};
      if (traza) traza.push({tipo: "hormiga", it, hormiga: k, tau, eta, ...r, nuevoMejor, mejor: {...mejor}, soluciones: soluciones.slice(), valores: valores.slice()});
    }
    const antes = tau;
    const act = actualizar(tau, soluciones, valores, mejor.valor, rho);
    tau = act.tau;
    if (traza) traza.push({tipo: "actualizar", it, antes, tau, deposito: act.deposito, eta, mejor: {...mejor}, soluciones, valores});
    historia.push(mejor.valor);
    distintas.push(new Set(soluciones.map((s) => [...s].sort((a, b) => a - b).join(","))).size);
    if (taus) taus.push(tau.slice());
  }
  return {mejor, historia, taus, distintas, tau};
}
