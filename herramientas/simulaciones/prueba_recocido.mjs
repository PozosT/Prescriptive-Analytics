// prueba_recocido.mjs — comprueba las simulaciones del recocido contra Python y por invariantes.
// Uso: node prueba_recocido.mjs <carpeta de las simulaciones> <referencias_python.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_python.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {Viajero, viajero10, viajero50, generador, num, numSig} = await cargar("comun.js");
const {CIUDADES_50, OPTIMO_10, RUTA_OPTIMA_10} = await cargar("instancias.js");
const {trazarPasada, correrRecocido} = await cargar("recocido.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const cerca = (a, b, tol = 1e-4) => Math.abs(a - b) <= tol;

// 1. Costos y ΔE del 2-opt, valor a valor contra Python
const p10 = viajero10(), p50 = viajero50();
for (const caso of ref.pruebas) {
  const p = caso.n === 10 ? p10 : p50;
  comprobar(cerca(p.costo(caso.ruta), caso.costo), `costo n=${caso.n}: ${p.costo(caso.ruta)} vs ${caso.costo}`);
  for (const m of caso.movimientos) {
    const mov = [m.i, m.j];
    comprobar(cerca(p.delta(caso.ruta, mov), m.delta), `delta n=${caso.n} (${m.i},${m.j})`);
    const nueva = p.aplicar(caso.ruta, mov);
    comprobar(cerca(p.costo(nueva), m.costo_nuevo), `costo tras aplicar n=${caso.n} (${m.i},${m.j})`);
    const enSitio = caso.ruta.slice(); p.aplicarEnSitio(enSitio, mov);
    comprobar(enSitio.join() === nueva.join(), "aplicarEnSitio coincide con aplicar");
  }
}

// 2. Óptimo de las 10 ciudades: el de Python y el de una enumeración en JavaScript
comprobar(cerca(OPTIMO_10, ref.optimo_10, 1e-6) && cerca(OPTIMO_10, 223.07, 0.005), "óptimo 223,07");
comprobar(cerca(p10.costo(RUTA_OPTIMA_10), OPTIMO_10), "costo de la ruta óptima");
let mejorEnum = Infinity;
const resto = [1, 2, 3, 4, 5, 6, 7, 8, 9];
(function permutar(k) {
  if (k === resto.length) { const c = p10.costo([0, ...resto]); if (c < mejorEnum) mejorEnum = c; return; }
  for (let m = k; m < resto.length; m++) { [resto[k], resto[m]] = [resto[m], resto[k]]; permutar(k + 1); [resto[k], resto[m]] = [resto[m], resto[k]]; }
})(0);
comprobar(cerca(mejorEnum, OPTIMO_10, 1e-5), `enumeración en JavaScript: ${mejorEnum}`);

// 3. El movimiento aleatorio solo da pares válidos y los da todos con frecuencias parecidas
const az = generador(123), cuenta = new Map();
for (let k = 0; k < 70000; k++) {
  const [i, j] = p10.movimientoAleatorio(az);
  comprobar(j >= i + 2 && !(i === 0 && j === 9), `movimiento inválido (${i},${j})`);
  cuenta.set(`${i},${j}`, (cuenta.get(`${i},${j}`) || 0) + 1);
}
const validos = 10 * 7 / 2;   // n(n−3)/2 = 35
comprobar(cuenta.size === validos, `pares distintos: ${cuenta.size} de ${validos}`);
const esperado = 70000 / validos;
comprobar([...cuenta.values()].every((c) => Math.abs(c - esperado) < 0.1 * esperado), "frecuencias uniformes (±10 %)");

// 4. Invariantes de la pasada
for (const semilla of [1, 2, 3, 17]) {
  const par = {T0: 100, alfa: 0.985, iteraciones: 300, semilla};
  const tr = trazarPasada(p10, par);
  comprobar(cerca(tr.inicial.fx, p10.costo(tr.inicial.x)), "costo inicial");
  let fMejorPrevio = tr.inicial.fMejor, T = par.T0;
  for (const r of tr.registros) {
    comprobar(cerca(r.antes.T, T, 1e-9), "temperatura geométrica");
    comprobar(cerca(r.dE, p10.costo(p10.aplicar(r.antes.x, r.mov)) - p10.costo(r.antes.x)), "ΔE coincide con la diferencia de costos");
    if (r.dE < 0) comprobar(r.acepta && r.u === null, "una mejora se acepta sin sortear u");
    else comprobar(cerca(r.p, Math.exp(-r.dE / r.antes.T), 1e-12) && r.acepta === (r.u < r.p), "regla de Metropolis");
    comprobar(cerca(r.despues.fx, p10.costo(r.despues.x)), "costo después");
    comprobar(r.acepta ? r.despues.x !== r.antes.x : r.despues.x === r.antes.x, "la ruta cambia solo si se acepta");
    comprobar(r.despues.fMejor <= fMejorPrevio + 1e-9 && cerca(r.despues.fMejor, p10.costo(r.despues.mejor)), "mejor solución");
    comprobar(r.despues.fMejor <= r.despues.fx + 1e-9, "la mejor no es peor que la actual");
    fMejorPrevio = r.despues.fMejor; T *= par.alfa;
  }
  const otra = trazarPasada(p10, par);
  comprobar(otra.registros.at(-1).despues.fMejor === tr.registros.at(-1).despues.fMejor, "misma semilla, mismo resultado");
}

// 5. Corrida del laboratorio
const r1 = correrRecocido(p50, {T0: 100, alfa: 0.99995, L: 1, presupuesto: 200000, semilla: 5});
comprobar(cerca(r1.fMejor, p50.costo(r1.mejor)), "costo de la mejor ruta del laboratorio");
comprobar(r1.serie.evaluaciones.length === 201 && r1.serie.evaluaciones.at(-1) === 200000, "muestras cada 1000 evaluaciones");
comprobar(r1.serie.mejor.every((v, k) => k === 0 || v <= r1.serie.mejor[k - 1] + 1e-9), "la mejor longitud no sube");
comprobar(r1.serie.mejor.every((v, k) => v <= r1.serie.actual[k] + 1e-6), "la mejor no supera a la actual");
comprobar(cerca(r1.serie.temperatura.at(-1), 100 * 0.99995 ** 200000, 1e-9), "temperatura final");
const r2 = correrRecocido(p50, {T0: 100, alfa: 0.995, L: 100, presupuesto: 200000, semilla: 5});
comprobar(cerca(r2.serie.temperatura[1], 100 * 0.995 ** 10, 1e-9), "con L = 100 la temperatura baja cada 100 evaluaciones");
const frio = correrRecocido(p50, {T0: 1e-12, alfa: 1, L: 1, presupuesto: 20000, semilla: 3});
comprobar(frio.serie.aceptacion.slice(1).every((a) => a === null || a < 0.01), "con T casi cero apenas se aceptan empeoramientos");
const caliente = correrRecocido(p50, {T0: 1e9, alfa: 1, L: 1, presupuesto: 20000, semilla: 3});
comprobar(caliente.serie.aceptacion.slice(1).every((a) => a > 0.999), "con T enorme se acepta todo");

// 6. Formato
comprobar(num(1234.5) === "1234,50" && num(-0.25, 2) === "−0,25" && num(200000, 0) === "200 000", "formato de números");
comprobar(numSig(0.00454) === "0,00454" && numSig(100) === "100", "cifras significativas");

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
