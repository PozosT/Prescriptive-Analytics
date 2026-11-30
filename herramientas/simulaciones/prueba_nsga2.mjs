// prueba_nsga2.mjs — comprueba nsga2.js contra el código de NSGA-II del capítulo 14 y revisa
// el frente exacto, el hipervolumen y las invariantes del algoritmo.
// Uso: node prueba_nsga2.mjs <carpeta de las simulaciones> <referencias_nsga2.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_nsga2.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {PORTAFOLIO} = await cargar("instancias.js");
const {Portafolio, ordenarFrentes, apinamiento, torneo, cruceAritmetico, mutar, nsga2, hipervolumen, domina} = await cargar("nsga2.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const cerca = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol;
const vec = (a, b, tol = 1e-12) => a.length === b.length && a.every((x, i) => cerca(x, b[i], tol));
const inf = (v) => (v === "inf" ? Infinity : v);
const prob = new Portafolio(PORTAFOLIO);

comprobar(vec(prob.mu, ref.mu), "rendimientos del capítulo");
for (const c of ref.objetivos) comprobar(vec(prob.evaluar(c.w), c.f, 1e-14), "objetivos (−R, V)");
for (const c of ref.frentes) {
  const pob = c.f.map((f) => ({f}));
  const frentes = ordenarFrentes(pob);
  comprobar(pob.every((p, k) => p.rango === c.rango[k]), "rangos de los frentes");
  for (const fr of frentes) apinamiento(pob, fr);
  // Con empates, el orden de los empatados (que en Python depende de un conjunto) cambia el apiñamiento
  if (!c.empates) comprobar(pob.every((p, k) => (p.apin === Infinity ? inf(c.apin[k]) === Infinity : cerca(p.apin, c.apin[k], 1e-12))), "distancia de apiñamiento");
}
for (const c of ref.cruces) {
  const h = c.u > 0.9 ? [c.a, c.b] : cruceAritmetico(c.a, c.b, c.alfa, generador(1));
  comprobar(vec(h[0], c.h1) && vec(h[1], c.h2), "cruce aritmético");
}
for (const c of ref.mutaciones) comprobar(vec(mutar(c.w, 0.4, 0.3, generador(1), c.ruidos).w, c.r), "mutación gaussiana");
for (const c of ref.torneos) {
  const pob = c.rango.map((r, k) => ({rango: r, apin: inf(c.apin[k])}));
  comprobar(torneo(pob, c.a, c.b) === c.gana, "torneo por rango y apiñamiento");
}

// Frente exacto: ningún portafolio al azar lo domina, y es creciente en rendimiento y en riesgo
const az = generador(21);
let dominados = 0;
for (let k = 0; k < 5000; k++) {
  const r = Array.from({length: 5}, () => az()), s = r.reduce((a, b) => a + b, 0), f = prob.evaluar(r.map((x) => x / s));
  if (prob.frente.some(([rr, v]) => domina(f, [-rr + 1e-12, v + 1e-12]))) dominados++;
}
comprobar(dominados === 0, `portafolios que dominan el frente exacto: ${dominados}`);
comprobar(prob.frente.every((p, k) => k === 0 || (p[0] > prob.frente[k - 1][0] && p[1] >= prob.frente[k - 1][1] - 1e-15)), "el frente exacto es creciente");

// Hipervolumen: casos a mano
comprobar(cerca(hipervolumen([[1, 3], [2, 2], [3, 1]], [4, 4]), 6) && cerca(hipervolumen([[1, 1], [2, 2]], [3, 3]), 4), "hipervolumen en casos a mano");

// NSGA-II: pesos válidos, tamaño de la población y nunca por encima del frente exacto
for (const s of [1, 2]) {
  const traza = [];
  const r = nsga2(prob, {N: 20, generaciones: 15}, generador(s), {traza});
  comprobar(r.pob.length === 20 && r.pob.every((p) => p.w.every((x) => x >= 0) && cerca(p.w.reduce((a, b) => a + b, 0), 1, 1e-12)), "población válida");
  comprobar(r.historia.every((h) => h.hv <= 1 + 1e-9), "el hipervolumen no supera al del frente exacto");
  for (const e of traza.filter((p) => p.tipo === "seleccion")) {
    comprobar(e.sobreviven.length === 20 && e.R.length === 40, "R tiene 2N y sobreviven N");
    const rangoMax = Math.max(...e.sobreviven.map((k) => e.R[k].rango));
    comprobar(e.R.every((p, k) => p.rango < rangoMax ? e.sobreviven.includes(k) : true), "los frentes anteriores al corte entran completos");
    if (e.corte && e.corte.entran.length) comprobar(Math.min(...e.corte.entran.map((k) => e.apins[k])) >= Math.max(-Infinity, ...e.corte.salen.map((k) => e.apins[k])), "en el frente del corte entran los de mayor apiñamiento");
  }
}

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
