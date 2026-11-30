// lns_laboratorio.js — página «Búsqueda en vecindarios grandes: laboratorio de parámetros» (taller de flujo).
import {generador, num, avisarAltura} from "./comun.js";
import {FLUJO_20x5} from "./instancias.js";
import {TallerFlujo, lnsFlujo} from "./flujo.js";
import {graficoLineas, graficoPuntos, gantt} from "./graficos.js";

const prob = new TallerFlujo(FLUJO_20x5), LIBRO = 1308, COTA = prob.cota;
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), PUNTOS = 80;
const VALORES = {delta: [0.05, 0.1, 0.2, 0.3, 0.5, 0.8], iteraciones: [25, 50, 100, 200], iniciales: [1, 10, 100]};
const INICIALES = {delta: 0.3, iteraciones: 100, iniciales: 10};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"], TINTA = "#1a1a2e";

let actual = null;
const fijadas = [];
const decimal = (v) => String(v).replace(".", ",");
const leer = () => ({...Object.fromEntries(Object.keys(VALORES).map((k) => [k, VALORES[k][$(k).value]])), aceptarIguales: $("aceptacion").value === "empates"});
const dDe = (p) => Math.max(1, Math.floor(prob.n * p.delta));
const nombreConfig = (p) => `δ = ${decimal(p.delta)}, ${p.iteraciones} it., ${p.iniciales} inic.${p.aceptarIguales ? ", empates" : ""}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...lnsFlujo(prob, par, generador(semilla))}));
  const finales = corridas.map((c) => c.cmax);
  const orden = finales.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]);
  // Mejor C_max en función de las evaluaciones (todas las semillas gastan casi lo mismo)
  const maxEv = Math.max(...corridas.map((c) => c.evaluaciones));
  const xs = Array.from({length: PUNTOS + 1}, (_, k) => (k / PUNTOS) * maxEv);
  const enEv = (c, ev) => { let v = c.historia[0][1]; for (const [, cm, e] of c.historia) { if (e <= ev) v = cm; else break; } return v; };
  const series = corridas.map((c) => xs.map((x) => enEv(c, x)));
  return {par, corridas, finales, mediana: corridas[orden[4][1]], maxEv,
    mejorMed: xs.map((x, k) => [x, mediana(series.map((s) => s[k]))]),
    banda: xs.map((x, k) => [x, Math.min(...series.map((s) => s[k])), Math.max(...series.map((s) => s[k]))])};
}

function mostrarValores(p) {
  for (const k of Object.keys(VALORES)) $(`${k}-valor`).textContent = decimal(p[k]);
  $("nota-parametros").textContent = `Con δ = ${decimal(p.delta)}, cada iteración retira d = ${dDe(p)} de los 20 trabajos y prueba cada uno en todas las posiciones de la secuencia.`;
}

function pintar() {
  const par = leer();
  mostrarValores(par);
  const res = actual, med = res.mediana;
  const {inicios} = prob.programa(med.sec);
  gantt($("gantt"), {
    barras: med.sec.flatMap((j, k) => prob.p[j].map((d, m) => ({maquina: m, inicio: inicios[j][m], duracion: d, trabajo: j, etiqueta: `${j}`, pos: k}))),
    M: prob.M, horizonte: Math.max(med.cmax, LIBRO) * 1.05, color: (b) => (b.pos % 2 ? "#8fb6ea" : "#2a78d6"),
    referencias: [{x: med.cmax, texto: `Cmax = ${med.cmax}`, clase: "referencia-cmax"}, {x: COTA, texto: `cota ${COTA}`, arriba: true}],
    infoBarra: (b) => `<div class="info-x">Trabajo ${b.trabajo}, posición ${b.pos}</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`,
  });
  $("nota-gantt").textContent = `Semilla ${med.semilla}: Cmax = ${med.cmax}. Los trabajos alternan dos tonos de azul para que se distingan las barras vecinas; el número es el trabajo.`;

  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  const maxEv = Math.max(...configs.map((c) => c.res.maxEv));
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "evaluaciones", dominio: [0, maxEv]}, y: {etiqueta: "Mejor Cmax, mediana de 10 semillas", dominio: [1300, 1420]},
    referencias: [{y: LIBRO, texto: "1308"}], formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 1 : 0),
  });
  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "Cmax al final", referencias: [{x: LIBRO, texto: "1308"}],
  });
  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, p = c.res.par;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${decimal(p.delta)}</td><td>${dDe(p)}</td><td>${p.iteraciones}</td><td>${p.iniciales}</td><td>${p.aceptarIguales ? "empates" : "estricta"}</td>` +
      `<td>${num(mediana(c.res.corridas.map((x) => x.evaluaciones)), 0)}</td><td>${f.filter((v) => v === LIBRO).length} de 10</td><td>${num(mediana(f), 1)}</td><td>${Math.min(...f)}</td><td>${Math.max(...f)}</td><td>${quitar}</td></tr>`;
  }).join("");
  for (const b of document.querySelectorAll("[data-quitar]")) b.addEventListener("click", () => { fijadas.splice(Number(b.dataset.quitar), 1); pintar(); });
  $("fijar").disabled = fijadas.length >= 4;
  $("limpiar").disabled = fijadas.length === 0;
}

let pendiente = null;
function recalcular() {
  mostrarValores(leer());
  clearTimeout(pendiente);
  document.body.style.cursor = "progress";
  pendiente = setTimeout(() => { actual = correr(leer()); pintar(); document.body.style.cursor = ""; }, 60);
}
for (const k of Object.keys(VALORES)) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => mostrarValores(leer()));
  $(k).addEventListener("change", recalcular);
}
$("aceptacion").addEventListener("change", recalcular);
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
