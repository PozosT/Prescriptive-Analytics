// prueba_pso.mjs — comprueba pso.js contra Particula_VRP del capítulo 11 y revisa la instancia,
// el óptimo pequeño y las invariantes del enjambre.
// Uso: node prueba_pso.mjs <carpeta de las simulaciones> <referencias_pso.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_pso.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {VRP} = await cargar("instancias.js");
const {Ruteo, nuevaVelocidad, psoRuteo} = await cargar("pso.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const vec = (a, b, tol = 1e-12) => a.length === b.length && a.every((x, i) => cerca(x, b[i], tol));

comprobar(JSON.stringify(VRP.clientes) === JSON.stringify(ref.clientes), "clientes del capítulo");
for (const c of ref.decodificacion) {
  const prob = new Ruteo({...VRP, clientes: VRP.clientes.slice(0, c.n), vehiculos: c.K});
  const d = prob.decodificar(c.llaves);
  comprobar(JSON.stringify(d.rutas) === JSON.stringify(c.rutas), `rutas n=${c.n} K=${c.K}`);
  comprobar(cerca(prob.costo(d.rutas), c.costo, 1e-9), `costo ${prob.costo(d.rutas)} vs ${c.costo}`);
}
comprobar(ref.decodificacion.some((c) => c.costo > 1000 && c.K === 2), "hay casos con penalización por exceso de carga");
for (const c of ref.velocidad) {
  const {nueva} = nuevaVelocidad(c.x, c.v, c.p, c.g, {w: c.w, c1: c.c1, c2: c.c2, vmax: 0.1}, c.r1, c.r2);
  comprobar(vec(nueva, c.v_nueva), "velocidad");
  comprobar(vec(c.x.map((x, i) => Math.min(Math.max(x + nueva[i], 0), 1)), c.x_nueva), "posición recortada a [0, 1]");
}

// Variante secuencial: cada vehículo se llena en el orden de las llaves
const p20 = new Ruteo(VRP), az = generador(4);
for (let r = 0; r < 200; r++) {
  const llaves = Array.from({length: 20}, () => az()), d = p20.decodificar(llaves, {variante: "secuencial"});
  const plano = d.rutas.flat();
  comprobar(JSON.stringify(plano) === JSON.stringify(d.orden), "la variante secuencial respeta el orden de las llaves");
  comprobar(d.carga.slice(0, -1).every((q) => q <= VRP.capacidad), "la variante secuencial no excede la capacidad salvo, si acaso, en el último vehículo");
}

// Enjambre: llaves en [0, 1], velocidades en [−vmax, vmax] y el mejor global no empeora
for (const variante of ["carga", "secuencial"]) {
  const traza = [];
  const r = psoRuteo(p20, {particulas: 10, iteraciones: 30, vmax: 0.1, variante}, generador(2), {traza});
  comprobar(r.historia.every((h, k) => k === 0 || h <= r.historia[k - 1] + 1e-12) && cerca(r.costoG, p20.costo(p20.decodificar(r.g, {variante}).rutas)), "mejor global");
  for (const e of traza.filter((p) => p.tipo === "velocidad")) comprobar(e.enjambre.every((q) => q.x.every((x) => x >= 0 && x <= 1) && q.v.every((v) => Math.abs(v) <= 0.1 + 1e-15)), "llaves y velocidades acotadas");
  for (const e of traza.filter((p) => p.tipo === "mover")) comprobar(e.enjambre.every((q) => q.costoP <= q.costo + 1e-12), "el mejor personal no es peor que el actual");
}
comprobar(cerca(VRP.optimo8, 317.071125, 1e-5), "óptimo del ruteo de 8 clientes");

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
