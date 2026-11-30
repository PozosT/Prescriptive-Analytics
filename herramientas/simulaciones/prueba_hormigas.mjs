// prueba_hormigas.mjs — comprueba hormigas.js contra ColoniaHormigasMochila del capítulo 10 y
// revisa las invariantes de la colonia.
// Uso: node prueba_hormigas.mjs <carpeta de las simulaciones> <referencias_hormigas.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_hormigas.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {MOCHILA_50, MOCHILA_10} = await cargar("instancias.js");
const {elegir, actualizar, colonia, construir} = await cargar("hormigas.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const inst = MOCHILA_50, eta = inst.pesos.map((w, j) => inst.valores[j] / w);

for (const c of ref.eleccion) {
  const validos = c.disponibles.filter((j) => c.peso + inst.pesos[j] <= inst.capacidad);
  if (!validos.length) { comprobar(c.explota === null, "sin objetos que quepan"); continue; }
  const par = {alfa: c.alfa, beta: c.beta, q0: 0.5};
  comprobar(elegir(c.tau, eta, validos, par, 0, null).elegido === c.explota, `explotación: ${c.explota}`);
  const {prob} = elegir(c.tau, eta, validos, par, 0.99, 0.5);
  comprobar(JSON.stringify(validos) === JSON.stringify(c.validos) && prob.every((p, k) => cerca(p, c.p[k], 1e-12)), "probabilidades de la exploración");
}
for (const c of ref.actualizacion) {
  const {tau} = actualizar(c.tau, c.soluciones, c.valores, c.mejor, c.rho);
  comprobar(tau.every((t, j) => cerca(t, c.resultado[j], 1e-12)), "actualización de la feromona");
}

// Ruleta: con r uniforme, las frecuencias se parecen a las probabilidades
const az = generador(5), validos = [0, 3, 7, 9, 12], tau = Array(50).fill(0.5), par = {alfa: 1, beta: 2, q0: 0};
const cuenta = Object.fromEntries(validos.map((j) => [j, 0])), N = 40000;
for (let k = 0; k < N; k++) cuenta[elegir(tau, eta, validos, par, 1, az()).elegido]++;
const {prob} = elegir(tau, eta, validos, par, 1, 0);
comprobar(validos.every((j, k) => Math.abs(cuenta[j] / N - prob[k]) < 0.01), "la ruleta respeta las probabilidades");

// Mochilas factibles y maximales; feromona entre 0,1 y 1; el mejor no empeora
for (const s of [1, 2, 3]) {
  const tr = [];
  const r = colonia(MOCHILA_10, {m: 4, alfa: 1, beta: 2, rho: 0.2, q0: 0.5, iteraciones: 10}, generador(s), {traza: tr, guardarTau: true});
  for (const e of tr.filter((p) => p.tipo === "hormiga")) {
    comprobar(e.peso <= MOCHILA_10.capacidad && new Set(e.sol).size === e.sol.length, "mochila factible");
    comprobar(MOCHILA_10.pesos.every((w, j) => e.sol.includes(j) || e.peso + w > MOCHILA_10.capacidad), "no queda ningún objeto que quepa");
  }
  comprobar(r.taus.every((t) => t.every((v) => v >= 0.1 - 1e-12 && v <= 1 + 1e-12)), "feromona entre 0,1 y 1");
  comprobar(r.historia.every((v, k) => k === 0 || v >= r.historia[k - 1]), "el mejor valor no empeora");
  comprobar(r.mejor.valor <= MOCHILA_10.optimo, "nunca supera al óptimo");
}
comprobar(MOCHILA_50.optimo === 1456 && MOCHILA_10.optimo === 285 && MOCHILA_50.capacidad === 437 && MOCHILA_10.capacidad === 98, "instancias y óptimos");

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
