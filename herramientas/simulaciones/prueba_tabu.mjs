// prueba_tabu.mjs — comprueba las simulaciones de la búsqueda tabú contra la función
// busqueda_tabu del capítulo 5 (con el orden de los vecinos fijo) y por invariantes.
// Uso: node prueba_tabu.mjs <carpeta de las simulaciones> <referencias_tabu.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_tabu.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {Viajero} = await cargar("comun.js");
const {CIUDADES_50} = await cargar("instancias.js");
const {trazarTabu, correrTabu, todosLosMovimientos, canonica} = await cargar("tabu.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const cerca = (a, b, tol = 1e-4) => Math.abs(a - b) <= tol;

// 1. Trayectorias idénticas a las del capítulo 5, con el orden de vecinos fijo
for (const caso of ref.casos) {
  const prob = new Viajero(CIUDADES_50.slice(0, caso.n));
  const etiqueta = `n=${caso.n} p=${caso.permanencia}`;
  const tr = trazarTabu(prob, {permanencia: caso.permanencia, iteraciones: caso.iteraciones, semilla: 1, x0: caso.x0, barajarVecinos: false});
  // La historia de Python no anota las iteraciones en que todos los vecinos son tabú y no hay movimiento
  const conMovimiento = tr.registros.filter((r) => r.elegido >= 0);
  comprobar(conMovimiento.length === caso.actual.length, `${etiqueta}: número de iteraciones con movimiento`);
  conMovimiento.forEach((r, k) => {
    comprobar(cerca(r.despues.fx, caso.actual[k]) && cerca(r.despues.fMejor, caso.mejor[k]), `${etiqueta}, iteración ${k + 1}: ${r.despues.fx} vs ${caso.actual[k]}`);
  });
  const lab = correrTabu(prob, {permanencia: caso.permanencia, presupuesto: caso.n * (caso.n - 3) / 2 * caso.iteraciones, semilla: 1, x0: caso.x0, barajarVecinos: false});
  comprobar(cerca(lab.fMejor, caso.final) && lab.iteraciones === caso.iteraciones, `${etiqueta}: corrida del laboratorio ${lab.fMejor} vs ${caso.final}`);
}

// 2. Invariantes de la pasada, con el orden aleatorio
const p10 = new Viajero(CIUDADES_50.slice(0, 10));
comprobar(todosLosMovimientos(10).length === 35 && todosLosMovimientos(50).length === 1175, "tamaño del vecindario n(n−3)/2");
for (const permanencia of [0, 1, 2, 5, 8]) for (const semilla of [1, 2, 3]) {
  const tr = trazarTabu(p10, {permanencia, iteraciones: 40, semilla});
  for (const r of tr.registros) {
    const t = r.t, activos = new Map(r.antes.tabu.map((u) => [[Math.min(u.a, u.b), Math.max(u.a, u.b)].join("-"), u.h]));
    comprobar(r.vecinos.length === 35, "se evalúan los 35 vecinos");
    comprobar(r.antes.tabu.every((u) => u.h >= t), "la lista activa solo tiene arcos prohibidos en t");
    for (const v of r.vecinos) {
      const {a, b, c, e} = v.ext;
      const entra = [[a, c], [b, e]].map(([p, q]) => [Math.min(p, q), Math.max(p, q)].join("-"));
      comprobar(v.tabu === entra.some((k) => activos.has(k)), "un vecino es tabú si y solo si pone un arco prohibido");
      comprobar(v.aspira === (v.tabu && r.antes.fx + v.dE < r.antes.fMejor - 1e-9), "criterio de aspiración");
      comprobar(cerca(v.dE, p10.costo(p10.aplicar(r.antes.x, v.mov)) - r.antes.fx), "ΔE");
    }
    const admisibles = r.vecinos.filter((v) => v.admisible);
    if (r.elegido >= 0) {
      const v = r.vecinos[r.elegido];
      comprobar(v.admisible && admisibles.every((w) => w.dE >= v.dE - 1e-12), "se elige el admisible de menor ΔE");
      comprobar(cerca(r.despues.fx, p10.costo(r.despues.x)) && cerca(r.despues.fx, r.antes.fx + v.dE), "costo después del movimiento");
      comprobar(r.prohibe.every((u) => u.h === t + permanencia), "los arcos quitados quedan prohibidos hasta t + p");
      comprobar(r.despues.tabu.length <= 2 * permanencia, "la lista tiene a lo sumo 2p arcos");
    } else comprobar(admisibles.length === 0 && r.despues.x === r.antes.x, "sin admisibles no hay movimiento");
    comprobar(r.despues.fMejor <= r.antes.fMejor + 1e-9 && cerca(r.despues.fMejor, p10.costo(r.despues.mejor)), "mejor solución");
  }
  const otra = trazarTabu(p10, {permanencia, iteraciones: 40, semilla: 1});
  const base = trazarTabu(p10, {permanencia, iteraciones: 40, semilla: 1});
  comprobar(otra.registros.at(-1).despues.fx === base.registros.at(-1).despues.fx, "misma semilla, mismo resultado");
}

// 3. Laboratorio
const p50 = new Viajero(CIUDADES_50);
for (const muestra of [null, 50]) {
  const r = correrTabu(p50, {permanencia: 20, muestra, presupuesto: 200000, semilla: 4});
  comprobar(cerca(r.fMejor, p50.costo(r.mejor)), "costo de la mejor ruta");
  comprobar(r.serie.evaluaciones.length === 201 && r.serie.evaluaciones.at(-1) === 200000, "muestras cada 1000 evaluaciones");
  comprobar(r.serie.mejor.every((v, k) => k === 0 || v <= r.serie.mejor[k - 1] + 1e-9), "la mejor longitud no sube");
  comprobar(r.serie.repetidos.every((v, k) => k === 0 || v >= r.serie.repetidos[k - 1]), "los repetidos se acumulan");
  comprobar(r.iteraciones === Math.ceil(200000 / (muestra || 1175)), `iteraciones: ${r.iteraciones}`);
}
const sinMemoria = correrTabu(p50, {permanencia: 0, presupuesto: 200000, semilla: 2});
comprobar(sinMemoria.aspiraciones === 0 && sinMemoria.serie.tabu.slice(1).every((v) => v === 0), "con p = 0 no hay vecinos tabú");
comprobar(sinMemoria.repetidos > 50, `con p = 0 la búsqueda cicla (${sinMemoria.repetidos} repetidos)`);
comprobar(canonica([3, 1, 0, 2]) === canonica([0, 1, 3, 2]) && canonica([1, 0, 2, 3]) === canonica([0, 1, 3, 2]), "forma canónica del recorrido");

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
