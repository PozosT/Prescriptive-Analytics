// geneticos_laboratorio.js — página «Algoritmo genético: laboratorio de parámetros» (taller de flujo).
import {generador, num, avisarAltura} from "./comun.js";
import {FLUJO_20x5} from "./instancias.js";
import {TallerFlujo, algoritmoGenetico, CRUCES, MUTACIONES, neh} from "./flujo.js";
import {graficoLineas, graficoPuntos, gantt} from "./graficos.js";

const prob = new TallerFlujo(FLUJO_20x5);
const LNS = 1308, NEH = neh(prob).c, COTA = prob.cota;
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), PUNTOS = 100;
const VALORES = {tam: [10, 20, 50, 100, 200], pc: [0, 0.5, 0.9, 1], pm: [0, 0.1, 0.3, 0.6, 1], presupuesto: [2000, 5000, 20000]};
const INICIALES = {tam: 50, pc: 0.9, pm: 0.3, presupuesto: 5000};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const TINTA = "#1a1a2e";

let actual = null;
const fijadas = [];
const decimal = (v) => String(v).replace(".", ",");
const leer = () => ({tam: VALORES.tam[$("tam").value], pc: VALORES.pc[$("pc").value], pm: VALORES.pm[$("pm").value], presupuesto: VALORES.presupuesto[$("presupuesto").value],
  cruce: $("cruce").value, mutacion: $("mutacion").value, elitismo: $("elitismo").checked});
const operadores = (p) => `${CRUCES[p.cruce].nombre} + ${MUTACIONES[p.mutacion].nombre}`;
const nombreConfig = (p) => `N = ${p.tam}, pc = ${decimal(p.pc)}, pm = ${decimal(p.pm)}, ${operadores(p)}${p.elitismo ? "" : ", sin élite"}, ${num(p.presupuesto, 0)} eval.`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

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
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...algoritmoGenetico(prob, {...par, azar: generador(semilla)})}));
  const finales = corridas.map((c) => c.mejor.c);
  const orden = corridas.map((c, k) => [c.mejor.c, k]).sort((a, b) => a[0] - b[0]);
  const series = corridas.map((c) => muestrear(c.historia, par.presupuesto));
  const xs = Array.from({length: PUNTOS + 1}, (_, k) => k / PUNTOS);
  return {par, corridas, finales, mediana: corridas[orden[4][1]],
    mejorMed: xs.map((x, k) => [x, mediana(series.map((s) => s[k]))]),
    banda: xs.map((x, k) => [x, Math.min(...series.map((s) => s[k])), Math.max(...series.map((s) => s[k]))])};
}

function mostrarValores(par) {
  $("tam-valor").textContent = par.tam; $("pc-valor").textContent = decimal(par.pc); $("pm-valor").textContent = decimal(par.pm);
  $("presupuesto-valor").textContent = num(par.presupuesto, 0);
}

function pintar() {
  const par = leer();
  mostrarValores(par);
  const res = actual, med = res.mediana;
  const {inicios} = prob.programa(med.mejor.x);
  gantt($("gantt"), {
    barras: med.mejor.x.flatMap((j, k) => prob.p[j].map((d, m) => ({maquina: m, inicio: inicios[j][m], duracion: d, trabajo: j, etiqueta: `${j}`, pos: k}))),
    M: prob.M, horizonte: Math.max(med.mejor.c, NEH) * 1.05, color: (b) => (b.pos % 2 ? "#8fb6ea" : "#2a78d6"),
    referencias: [{x: med.mejor.c, texto: `Cmax = ${med.mejor.c}`, clase: "referencia-cmax"}, {x: COTA, texto: `cota ${COTA}`, arriba: true}],
    infoBarra: (b) => `<div class="info-x">Trabajo ${b.trabajo}, posición ${b.pos} de la secuencia</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`,
  });
  $("nota-gantt").textContent = `Semilla ${med.semilla}: Cmax = ${med.mejor.c}, en ${num(med.generaciones, 0)} generaciones. Los trabajos alternan dos tonos de azul para que se distingan las barras vecinas; el número es el trabajo.`;

  graficoLineas($("g-corrida"), {
    series: [
      {nombre: "Media de la población", color: "#9a9893", puntos: med.historia.map((h) => [h[0], h[2]]), ancho: 1.5},
      {nombre: "Mejor de la población", color: "#2a78d6", puntos: med.historia.map((h) => [h[0], h[3]]), ancho: 1.5},
      {nombre: "Mejor encontrado", color: TINTA, puntos: med.historia.map((h) => [h[0], h[1]])},
    ],
    alto: 220, x: {etiqueta: "evaluaciones", dominio: [0, par.presupuesto]}, y: {etiqueta: "Cmax", dominio: [1290, 1600]},
    referencias: [{y: LNS, texto: "LNS del capítulo 8: 1308"}], formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 1 : 0),
  });

  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "fracción del presupuesto", dominio: [0, 1]}, y: {etiqueta: "Mejor Cmax encontrado, mediana de 10 semillas", dominio: [1290, 1500]},
    referencias: [{y: LNS, texto: "1308"}, {y: NEH, texto: `NEH ${NEH}`}], formatoX: (v, info) => (info ? `${num(100 * v, 0)} %` : num(v, 1)), formatoY: (v, info) => num(v, info ? 1 : 0),
  });
  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "mejor Cmax al final", referencias: [{x: LNS, texto: "1308"}],
  });
  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, p = c.res.par;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${p.tam}</td><td>${decimal(p.pc)}</td><td>${decimal(p.pm)}</td><td>${operadores(p)}</td><td>${p.elitismo ? "sí" : "no"}</td>` +
      `<td>${num(p.presupuesto, 0)}</td><td>${num(mediana(c.res.corridas.map((x) => x.generaciones)), 0)}</td><td>${num(mediana(f), 1)}</td><td>${Math.min(...f)}</td><td>${Math.max(...f)}</td><td>${quitar}</td></tr>`;
  }).join("");
  for (const b of document.querySelectorAll("[data-quitar]")) b.addEventListener("click", () => { fijadas.splice(Number(b.dataset.quitar), 1); pintar(); });
  $("fijar").disabled = fijadas.length >= 4;
  $("limpiar").disabled = fijadas.length === 0;
}

let pendiente = null;
function recalcular() {
  const par = leer();
  mostrarValores(par);
  clearTimeout(pendiente);
  document.body.style.cursor = "progress";
  pendiente = setTimeout(() => { actual = correr(par); pintar(); document.body.style.cursor = ""; }, 60);
}

for (const k of ["tam", "pc", "pm", "presupuesto"]) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => mostrarValores(leer()));
  $(k).addEventListener("change", recalcular);
}
for (const k of ["cruce", "mutacion", "elitismo"]) $(k).addEventListener("change", recalcular);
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
