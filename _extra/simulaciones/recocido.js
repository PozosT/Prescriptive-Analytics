// recocido.js — recocido simulado para el agente viajero con 2-opt, como en el capítulo 7:
// enfriamiento geométrico T ← α·T y regla de Metropolis
// «ΔE < 0 o u < exp(−ΔE/T)», en la que u solo se sortea si ΔE ≥ 0.

import {generador} from "./comun.js";

/**
 * Corre el recocido iteración por iteración y guarda todo lo que la pasada muestra.
 * La temperatura baja en cada iteración (un nivel por iteración).
 */
export function trazarPasada(prob, {T0, alfa, iteraciones, semilla}) {
  const azar = generador(semilla);
  let x = azar.permutacion(prob.n), fx = prob.costo(x);
  let mejor = x, fMejor = fx, T = T0, aceptados = 0, empeorasAceptados = 0, rechazados = 0;
  const inicial = {x, fx, mejor, fMejor, T};
  const registros = [];
  for (let t = 1; t <= iteraciones; t++) {
    const mov = prob.movimientoAleatorio(azar);
    const ext = prob.extremos(x, mov);
    const dE = prob.delta(x, mov);
    let p = 1, u = null, acepta;
    if (dE < 0) acepta = true;
    else {
      p = Math.exp(-dE / T);
      u = azar();
      acepta = u < p;
    }
    const antes = {x, fx, mejor, fMejor, T};
    let nuevoMejor = false;
    if (acepta) {
      x = prob.aplicar(x, mov);
      fx += dE;
      aceptados++;
      if (dE >= 0) empeorasAceptados++;
      if (fx < fMejor - 1e-9) { mejor = x; fMejor = fx; nuevoMejor = true; }
    } else rechazados++;
    const Tnueva = alfa * T;
    registros.push({
      t, mov, ext, dE, p, u, acepta, nuevoMejor, antes,
      despues: {x, fx, mejor, fMejor, T: Tnueva},
      cuentas: {aceptados, empeorasAceptados, rechazados},
    });
    T = Tnueva;
  }
  return {inicial, registros};
}

/**
 * Corrida larga para el laboratorio. La temperatura baja cada L evaluaciones.
 * Guarda una muestra cada `cada` evaluaciones: costo actual, mejor costo, temperatura
 * y proporción de empeoramientos aceptados en el tramo.
 */
export function correrRecocido(prob, {T0, alfa, L, presupuesto, semilla, cada = 1000}) {
  const azar = generador(semilla);
  const x = azar.permutacion(prob.n);
  let fx = prob.costo(x), fMejor = fx, mejor = x.slice(), T = T0;
  const serie = {evaluaciones: [0], actual: [fx], mejor: [fx], temperatura: [T], aceptacion: [null]};
  let propuestosPeores = 0, aceptadosPeores = 0;
  for (let k = 1; k <= presupuesto; k++) {
    const mov = prob.movimientoAleatorio(azar);
    const dE = prob.delta(x, mov);
    let acepta;
    if (dE < 0) acepta = true;
    else {
      propuestosPeores++;
      acepta = azar() < Math.exp(-dE / T);
      if (acepta) aceptadosPeores++;
    }
    if (acepta) {
      prob.aplicarEnSitio(x, mov);
      fx += dE;
      if (fx < fMejor - 1e-9) { fMejor = fx; mejor = x.slice(); }
    }
    if (k % L === 0) T *= alfa;
    if (k % cada === 0) {
      serie.evaluaciones.push(k);
      serie.actual.push(fx);
      serie.mejor.push(fMejor);
      serie.temperatura.push(T);
      serie.aceptacion.push(propuestosPeores ? aceptadosPeores / propuestosPeores : null);
      propuestosPeores = aceptadosPeores = 0;
    }
  }
  // fx se actualiza con los ΔE; se recalcula al final para no arrastrar error de redondeo
  return {serie, mejor, fMejor: prob.costo(mejor), semilla};
}
