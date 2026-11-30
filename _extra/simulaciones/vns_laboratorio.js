// vns_laboratorio.js — página «Búsqueda de vecindad variable: laboratorio de parámetros».
import {generador, num, avisarAltura} from "./comun.js";
import {TALLER_6x6, OPTIMO_TALLER_6x6} from "./instancias.js";
import {TallerTrabajos, VECINDARIOS, vns, Presupuesto} from "./taller.js";
import {graficoLineas, graficoPuntos, gantt} from "./graficos.js";

const prob = new TallerTrabajos(TALLER_6x6), OPT = OPTIMO_TALLER_6x6;
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), PUNTOS = 100;
const V = VECINDARIOS;
const BUSQUEDAS = {
  vnd3: {nombre: "VND N1, N2, N3", vecs: [V.adyacente, V.intercambio, V.insercion]},
  vnd2: {nombre: "VND N1, N2", vecs: [V.adyacente, V.intercambio]},
  ls2: {nombre: "local N2", vecs: [V.intercambio]},
  ls1: {nombre: "local N1", vecs: [V.adyacente]},
};
const VALORES = {kmax: [1, 2, 3, 4, 6, 8], presupuesto: [2000, 5000, 20000]};
const INICIALES = {kmax: 3, presupuesto: 5000};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const TINTA = "#1a1a2e";

let actual = null;
const fijadas = [];

const leer = () => ({busqueda: $("busqueda").value, kMax: VALORES.kmax[$("kmax").value], presupuesto: VALORES.presupuesto[$("presupuesto").value]});
const nombreConfig = (par) => `${BUSQUEDAS[par.busqueda].nombre}, kmax = ${par.kMax}, ${num(par.presupuesto, 0)} evaluaciones`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

/** Valor de C_max(x) en cada fracción del presupuesto, a partir de la historia [evaluaciones, C_max]. */
function muestrear(historia, presupuesto) {
  const out = [];
  let r = 0;
  for (let k = 0; k <= PUNTOS; k++) {
    const ev = (k / PUNTOS) * presupuesto;
    while (r + 1 < historia.length && historia[r + 1][0] <= ev) r++;
    out.push(historia[r][1]);
  }
  return out;
}

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...vns(prob, {vecindarios: BUSQUEDAS[par.busqueda].vecs, kMax: par.kMax, presupuesto: new Presupuesto(par.presupuesto), azar: generador(semilla)})}));
  const finales = corridas.map((c) => c.c);
  const orden = corridas.map((c, k) => [c.c, k]).sort((a, b) => a[0] - b[0]);
  const series = corridas.map((c) => muestrear(c.historia, par.presupuesto));
  const xs = Array.from({length: PUNTOS + 1}, (_, k) => k / PUNTOS);
  return {
    par, corridas, finales, mediana: corridas[orden[4][1]],
    mejorMed: xs.map((x, k) => [x, mediana(series.map((s) => s[k]))]),
    banda: xs.map((x, k) => [x, Math.min(...series.map((s) => s[k])), Math.max(...series.map((s) => s[k]))]),
  };
}

function pintar() {
  const par = leer();
  $("kmax-valor").textContent = par.kMax;
  $("presupuesto-valor").textContent = num(par.presupuesto, 0);
  const res = actual, med = res.mediana;

  const {inicios} = prob.programa(med.x);
  gantt($("gantt"), {
    barras: prob.trabajos.flatMap((t, j) => t.map(([m, p], i) => ({maquina: m, inicio: inicios[j][i], duracion: p, trabajo: j, etiqueta: `${j}`, op: i}))),
    M: prob.M, horizonte: Math.max(med.c, OPT) * 1.06,
    referencias: [{x: med.c, texto: `Cmax = ${med.c}`, clase: "referencia-cmax"}, {x: OPT, texto: `óptimo ${OPT}`, arriba: true}],
    infoBarra: (b) => `<div class="info-x">Trabajo ${b.trabajo}, operación ${b.op}</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`,
  });
  $("nota-gantt").textContent = `Semilla ${med.semilla}: Cmax = ${med.c}, después de ${num(med.iteraciones, 0)} iteraciones de la VNS. El número de cada barra es el trabajo.`;

  graficoLineas($("g-corrida"), {
    series: [{nombre: "Cmax de x", color: TINTA, puntos: med.historia.map(([e, c]) => [e, c])}],
    alto: 200, x: {etiqueta: "evaluaciones", dominio: [0, par.presupuesto]}, y: {etiqueta: "Tiempo total de terminación", dominio: [OPT - 2, Math.max(...med.historia.map((h) => h[1])) + 2]},
    referencias: [{y: OPT, texto: `óptimo ${OPT}`}], formatoX: (v) => num(v, 0), formatoY: (v) => num(v, 0),
  });

  const intentos = Array(par.kMax + 1).fill(0), mejoras = Array(par.kMax + 1).fill(0);
  for (const c of res.corridas) for (let k = 1; k <= par.kMax; k++) { intentos[k] += c.intentosPorK[k]; mejoras[k] += c.mejorasPorK[k]; }
  $("tabla-k").innerHTML = intentos.slice(1).map((n, k) => `<tr><td>${k + 1}</td><td>${num(n, 0)}</td><td>${mejoras[k + 1]}</td><td>${n ? num(100 * mejoras[k + 1] / n, 1) + " %" : "—"}</td></tr>`).join("");

  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  const todos = configs.flatMap((c) => c.res.banda.flatMap((b) => [b[1], b[2]]));
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "fracción del presupuesto", dominio: [0, 1]}, y: {etiqueta: "Cmax de x, mediana de 10 semillas", dominio: [OPT - 2, Math.min(Math.max(...todos), 90) + 2]},
    referencias: [{y: OPT, texto: `óptimo ${OPT}`}], formatoX: (v, info) => (info ? `${num(100 * v, 0)} %` : num(v, 1)), formatoY: (v, info) => num(v, info ? 1 : 0),
  });

  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "Cmax al final", referencias: [{x: OPT, texto: `óptimo ${OPT}`}],
  });

  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, media = f.reduce((a, b) => a + b, 0) / f.length, p = c.res.par;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${BUSQUEDAS[p.busqueda].nombre}</td><td>${p.kMax}</td><td>${num(p.presupuesto, 0)}</td>` +
      `<td>${num(mediana(c.res.corridas.map((x) => x.iteraciones)), 0)}</td><td>${f.filter((v) => v === OPT).length} de 10</td>` +
      `<td>${num(mediana(f), 1)}</td><td>${num(media, 1)}</td><td>${Math.min(...f)}</td><td>${Math.max(...f)}</td><td>${quitar}</td></tr>`;
  }).join("");
  for (const b of document.querySelectorAll("[data-quitar]")) b.addEventListener("click", () => { fijadas.splice(Number(b.dataset.quitar), 1); pintar(); });
  $("fijar").disabled = fijadas.length >= 4;
  $("limpiar").disabled = fijadas.length === 0;
}

let pendiente = null;
function recalcular() {
  const par = leer();
  $("kmax-valor").textContent = par.kMax;
  $("presupuesto-valor").textContent = num(par.presupuesto, 0);
  clearTimeout(pendiente);
  document.body.style.cursor = "progress";
  pendiente = setTimeout(() => { actual = correr(par); pintar(); document.body.style.cursor = ""; }, 60);
}

for (const k of ["kmax", "presupuesto"]) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => { const par = leer(); $("kmax-valor").textContent = par.kMax; $("presupuesto-valor").textContent = num(par.presupuesto, 0); });
  $(k).addEventListener("change", recalcular);
}
$("busqueda").addEventListener("change", recalcular);
$("fijar").addEventListener("click", () => {
  if (fijadas.length >= 4 || !actual) return;
  const usadas = new Set(fijadas.map((f) => f.ranura));
  fijadas.push({res: actual, ranura: [0, 1, 2, 3].find((r) => !usadas.has(r))});
  pintar();
});
$("limpiar").addEventListener("click", () => { fijadas.length = 0; pintar(); });
let anchoPrevio = window.innerWidth;
window.addEventListener("resize", () => { if (actual && Math.abs(window.innerWidth - anchoPrevio) > 20) { anchoPrevio = window.innerWidth; pintar(); } });
if (window.parent === window) $("abrir").style.display = "none";

recalcular();
avisarAltura();
