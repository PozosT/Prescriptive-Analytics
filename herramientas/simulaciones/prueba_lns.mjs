// prueba_lns.mjs — comprueba el LNS de flujo.js contra LNS_Flowshop del capítulo 8 y revisa sus invariantes.
// Uso: node prueba_lns.mjs <carpeta de las simulaciones> <referencias_lns.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_lns.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {FLUJO_20x5} = await cargar("instancias.js");
const {TallerFlujo, destruir, reparar, lnsFlujo} = await cargar("flujo.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

for (const c of ref.casos) {
  const prob = new TallerFlujo(FLUJO_20x5.slice(0, c.n));
  const {parcial, retirados} = destruir(c.sec, c.posiciones);
  comprobar(igual(parcial, c.parcial) && igual(retirados, c.retirados), `destrucción n=${c.n}`);
  const {sec, pruebas: pr} = reparar(prob, parcial, retirados);
  comprobar(igual(sec, c.reparada) && prob.costo(sec) === c.cmax, `reparación n=${c.n}: ${prob.costo(sec)} vs ${c.cmax}`);
  comprobar(pr.every((p) => p.costos.length === p.antes.length + 1 && p.cmax === Math.min(...p.costos) && p.costos.indexOf(p.cmax) === p.posicion), "cada inserción va a la primera posición de menor C_max");
}

const prob = new TallerFlujo(FLUJO_20x5), p8 = new TallerFlujo(FLUJO_20x5.slice(0, 8));
for (const aceptarIguales of [false, true]) for (const s of [1, 2, 3]) {
  const traza = [];
  const r = lnsFlujo(prob, {delta: 0.3, iteraciones: 40, iniciales: 5, aceptarIguales}, generador(s), {traza});
  comprobar(r.d === 6 && prob.costo(r.sec) === r.cmax, "d = ⌊20 · 0,3⌋ y costo final");
  comprobar(r.historia.every((h, k) => k === 0 || h[1] <= r.historia[k - 1][1]), "la mejor no empeora");
  for (const e of traza.filter((p) => p.tipo === "iteracion")) {
    comprobar(e.retirados.length === 6 && new Set(e.sec).size === 20, "seis retirados y una permutación completa");
    comprobar(e.acepta === (aceptarIguales ? e.cmax <= e.cAntes : e.cmax < e.cAntes), "criterio de aceptación");
  }
}
comprobar(lnsFlujo(p8, {delta: 0.3, iteraciones: 15}, generador(1)).cmax === 686, "la pasada por omisión llega al óptimo de 8 trabajos");

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
