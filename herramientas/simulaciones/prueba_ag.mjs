// prueba_ag.mjs — comprueba flujo.js contra el capítulo 8 (tiempo de terminación) y el capítulo 9
// (cruces y mutaciones), y revisa las invariantes del algoritmo genético.
// Uso: node prueba_ag.mjs <carpeta de las simulaciones> <referencias_flujo.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_flujo.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {FLUJO_20x5} = await cargar("instancias.js");
const {TallerFlujo, CRUCES, MUTACIONES, algoritmoGenetico, neh} = await cargar("flujo.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const prob = new TallerFlujo(FLUJO_20x5);

for (const c of ref.makespan) comprobar(prob.costo(c.sec) === c.cmax && prob.programa(c.sec).cmax === c.cmax, `C_max ${prob.costo(c.sec)} vs ${c.cmax}`);
for (const c of ref.cruces) comprobar(igual(CRUCES[c.cruce].aplicar(c.p1, c.p2, c.i, c.j), [c.h1, c.h2]), `cruce ${c.cruce} (${c.i}, ${c.j})`);
for (const c of ref.mutaciones) comprobar(igual(MUTACIONES[c.mutacion].aplicar(c.s, c.pos), c.r), `mutación ${c.mutacion} ${c.pos}`);

// Programa: cada operación empieza después de la anterior del trabajo y de la anterior de la máquina
const sec = generador(4).permutacion(20), {inicios} = prob.programa(sec);
sec.forEach((j, k) => {
  for (let m = 0; m < prob.M; m++) {
    if (m > 0) comprobar(inicios[j][m] >= inicios[j][m - 1] + prob.p[j][m - 1], "orden de las máquinas");
    if (k > 0) { const a = sec[k - 1]; comprobar(inicios[j][m] >= inicios[a][m] + prob.p[a][m], "una operación a la vez por máquina"); }
  }
});
comprobar(prob.cota <= 1308 && neh(prob).c >= prob.cota, "cota y NEH");

// Operadores al azar: siempre permutaciones
const az = generador(8), esPerm = (h, n) => igual([...h].sort((a, b) => a - b), Array.from({length: n}, (_, k) => k));
for (let r = 0; r < 300; r++) {
  const n = 3 + az.entero(18), a = az.permutacion(n), b = az.permutacion(n);
  for (const c of Object.values(CRUCES)) { const [i, j] = c.sortear(n, az); comprobar(i < j && c.aplicar(a, b, i, j).every((h) => esPerm(h, n)), "cruce válido"); }
  for (const m of Object.values(MUTACIONES)) comprobar(esPerm(m.aplicar(a, m.sortear(n, az)), n), "mutación válida");
}

// Algoritmo genético: presupuesto, elitismo y mejor encontrado
for (const elitismo of [true, false]) for (const s of [1, 2]) {
  const traza = [];
  const r = algoritmoGenetico(prob, {tam: 20, pc: 0.9, pm: 0.3, cruce: "pmx", mutacion: "intercambio", elitismo, presupuesto: 3000, azar: generador(s), traza});
  comprobar(r.historia.at(-1)[0] <= 3000 && r.mejor.c === prob.costo(r.mejor.x), "presupuesto y costo del mejor");
  comprobar(r.historia.every((h, k) => k === 0 || h[1] <= r.historia[k - 1][1]), "el mejor encontrado no empeora");
  if (elitismo) comprobar(r.historia.every((h, k) => k === 0 || h[3] <= r.historia[k - 1][3]), "con elitismo, el mejor de la población no empeora");
  for (const e of traza.filter((p) => p.tipo === "seleccion"))
    for (const t of e.torneos) comprobar(t.competidores.includes(t.ganador) && e.poblacion[t.ganador].c === Math.min(...t.competidores.map((c) => e.poblacion[c].c)), "el torneo lo gana el menor C_max");
}

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
