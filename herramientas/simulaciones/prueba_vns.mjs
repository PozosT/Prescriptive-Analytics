// prueba_vns.mjs — comprueba taller.js contra el evaluador del capítulo 8 y el VND del capítulo 6,
// y revisa las invariantes de la VNS.
// Uso: node prueba_vns.mjs <carpeta de las simulaciones> <referencias_taller.json>
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const carpeta = resolve(process.argv[2] || ".");
const ref = JSON.parse(readFileSync(process.argv[3] || "referencias_taller.json", "utf-8"));
const cargar = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
const {generador} = await cargar("comun.js");
const {TALLER_3x3, TALLER_6x6, OPTIMO_TALLER_3x3, OPTIMO_TALLER_6x6} = await cargar("instancias.js");
const {TallerTrabajos, VECINDARIOS, vnd, vns, agitar, Presupuesto} = await cargar("taller.js");

let fallas = 0, pruebas = 0;
const comprobar = (cond, mensaje) => { pruebas++; if (!cond) { fallas++; console.log("FALLA:", mensaje); } };
const PROBS = {"3x3": new TallerTrabajos(TALLER_3x3), "6x6": new TallerTrabajos(TALLER_6x6)};

// 1. Programas: el mismo C_max y los mismos inicios que evaluar_solucion del capítulo 8
let bloqueadas = 0;
for (const caso of ref.evaluaciones) {
  const p = PROBS[caso.instancia], {cmax, inicios} = p.programa(caso.x);
  if (caso.cmax === null) { bloqueadas++; comprobar(cmax === Infinity, `${caso.instancia}: debía bloquearse`); }
  else comprobar(cmax === caso.cmax && JSON.stringify(inicios) === JSON.stringify(caso.inicios), `${caso.instancia}: ${cmax} vs ${caso.cmax}`);
}
comprobar(bloqueadas > 0, "hay soluciones bloqueadas entre los casos");

// 2. VND: con el orden de vecinos fijo, el mismo resultado que vnd del capítulo 6
for (const caso of ref.vnd) {
  const p = PROBS[caso.instancia], vecs = caso.vecindarios.map((v) => VECINDARIOS[v]);
  const r = vnd(p, vecs, caso.x0, new Presupuesto(1e9), generador(1), {barajarVecinos: false});
  comprobar(r.c === caso.c && JSON.stringify(r.x) === JSON.stringify(caso.x), `VND ${caso.instancia} ${caso.vecindarios}: ${r.c} vs ${caso.c}`);
}

// 3. Óptimos, cotas y vecindarios
comprobar(OPTIMO_TALLER_3x3 === 11 && OPTIMO_TALLER_6x6 === 53, "óptimos 11 y 53");
comprobar(PROBS["3x3"].cota === 10 && PROBS["6x6"].cota <= 53, "cotas");
const x6 = PROBS["6x6"].aleatoria(generador(3));
comprobar(VECINDARIOS.adyacente.movimientos(x6).length === 30 && VECINDARIOS.intercambio.movimientos(x6).length === 90 && VECINDARIOS.insercion.movimientos(x6).length === 180, "tamaños de N1, N2 y N3");
for (let s = 1; s <= 30; s++) {
  const p = PROBS["6x6"], x = p.aleatoria(generador(s));
  comprobar(Number.isFinite(p.costo(x)), "la solución inicial siempre tiene programa");
  for (let k = 1; k <= 6; k++) {
    const {y, cambios} = agitar(p, x, k, generador(100 * s + k));
    comprobar(Number.isFinite(p.costo(y)) && cambios.length === k, "la agitación da k intercambios con programa");
    comprobar(y.every((sec, m) => sec.length === x[m].length && sec.every(([j, i]) => p.trabajos[j][i][0] === m)), "cada operación sigue en su máquina");
  }
}

// 4. Invariantes de la VNS y de su traza
for (const busq of [["adyacente"], ["adyacente", "intercambio", "insercion"]]) for (const s of [1, 2, 3]) {
  const p = PROBS["6x6"], vecs = busq.map((v) => VECINDARIOS[v]), traza = [];
  const r = vns(p, {vecindarios: vecs, kMax: 3, presupuesto: new Presupuesto(1e9), azar: generador(s), iteraciones: 20, traza});
  comprobar(r.c >= OPTIMO_TALLER_6x6 && r.c === p.costo(r.x), "C_max final válido");
  comprobar(r.historia.every((h, k) => k === 0 || h[1] <= r.historia[k - 1][1]), "C_max de x no sube");
  let kEsperada = 1, cx = null;
  for (const e of traza) {
    if (e.tipo === "mejora") comprobar(e.c < e.cAntes && e.c === p.costo(e.x), "cada paso del VND mejora");
    if (e.tipo === "agitar") comprobar(e.k === kEsperada, `k de la agitación: ${e.k} vs ${kEsperada}`);
    if (e.tipo === "decidir") {
      if (e.iter > 0) comprobar(e.acepta === (e.cy < cx), "regla de aceptación");
      kEsperada = e.k; cx = e.c;
      comprobar(e.k === (e.iter === 0 || e.acepta ? 1 : e.kAntes < 3 ? e.kAntes + 1 : 1), "actualización de k");
    }
  }
}
const pres = new Presupuesto(3000);
vns(PROBS["6x6"], {vecindarios: [VECINDARIOS.adyacente, VECINDARIOS.intercambio], kMax: 3, presupuesto: pres, azar: generador(9)});
comprobar(pres.usadas === 3000, `respeta el presupuesto: ${pres.usadas}`);

console.log(`${pruebas - fallas} de ${pruebas} comprobaciones superadas.`);
process.exit(fallas ? 1 : 0);
