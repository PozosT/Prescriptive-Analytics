// hormigas_laboratorio.js — página «Colonia de hormigas: laboratorio de parámetros» (mochila de 50 objetos).
import {generador, num, avisarAltura} from "./comun.js";
import {MOCHILA_50} from "./instancias.js";
import {colonia} from "./hormigas.js";
import {graficoLineas, graficoPuntos, mapaCalor} from "./graficos.js";

const inst = MOCHILA_50, OPT = inst.optimo, VORAZ = 1449, T = 100;
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1);
const VALORES = {m: [5, 10, 15, 20, 30, 50], alfa: [0, 0.5, 1, 2, 3], beta: [0, 0.5, 1, 2, 3, 5], rho: [0.01, 0.05, 0.1, 0.2, 0.3, 0.5], q0: [0, 0.5, 0.6, 0.7, 0.9, 0.99]};
const INICIALES = {m: 10, alfa: 1, beta: 2, rho: 0.1, q0: 0.9};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const TINTA = "#1a1a2e";

let actual = null;
const fijadas = [];
const decimal = (v) => String(v).replace(".", ",");
const leer = () => Object.fromEntries(Object.keys(VALORES).map((k) => [k, VALORES[k][$(k).value]]));
const nombreConfig = (p) => `m = ${p.m}, α = ${decimal(p.alfa)}, β = ${decimal(p.beta)}, ρ = ${decimal(p.rho)}, q0 = ${decimal(p.q0)}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...colonia(inst, {...par, iteraciones: T}, generador(semilla), {guardarTau: true})}));
  const finales = corridas.map((c) => c.mejor.valor);
  const orden = corridas.map((c, k) => [c.mejor.valor, k]).sort((a, b) => a[0] - b[0]);
  const its = Array.from({length: T}, (_, k) => k + 1);
  return {par, corridas, finales, mediana: corridas[orden[4][1]],
    mejorMed: its.map((t, k) => [t, mediana(corridas.map((c) => c.historia[k]))]),
    banda: its.map((t, k) => [t, Math.min(...corridas.map((c) => c.historia[k])), Math.max(...corridas.map((c) => c.historia[k]))]),
    distintas: its.map((t, k) => [t, corridas.reduce((a, c) => a + c.distintas[k], 0) / corridas.length])};
}

const mostrarValores = (par) => { for (const k of Object.keys(VALORES)) $(`${k}-valor`).textContent = decimal(par[k]); };

function pintar() {
  const par = leer();
  mostrarValores(par);
  const res = actual, med = res.mediana;
  mapaCalor($("calor"), {valores: med.taus, maximo: 1, etiquetaFila: (f) => `${f}`, etiquetaColumnas: "iteración (filas: objetos 0 a 49)", titulo: "Feromona por objeto e iteración"});
  const enMejor = new Set(med.mejor.sol);
  $("nota-calor").textContent = `Semilla ${med.semilla}: la mejor mochila vale ${med.mejor.valor} y tiene ${enMejor.size} objetos. Más oscuro, más feromona, en una escala de 0 a 1.`;

  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  const minimo = Math.min(...configs.flatMap((c) => c.res.banda.map((b) => b[1])));
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "iteración", dominio: [1, T]}, y: {etiqueta: "Mejor valor encontrado, mediana de 10 semillas", dominio: [Math.max(Math.min(minimo, 1440) - 5, 1000), OPT + 3]},
    referencias: [{y: OPT, texto: `óptimo ${OPT}`}, {y: VORAZ, texto: `voraz ${VORAZ}`}], formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 1 : 0),
  });
  graficoLineas($("g-distintas"), {
    series: configs.map((c) => ({nombre: c.nombre, color: c.color, puntos: c.res.distintas, ancho: c.actual ? 2.5 : 2})),
    alto: 170, x: {etiqueta: "iteración", dominio: [1, T]}, y: {etiqueta: "Mochilas distintas por iteración, promedio de 10 semillas", dominio: [0, Math.max(...configs.map((c) => c.res.par.m)) + 1]},
    formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 1 : 0), leyenda: false,
  });
  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "mejor valor al final", referencias: [{x: OPT, texto: "óptimo"}, {x: VORAZ, texto: "voraz"}],
  });
  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, p = c.res.par;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${p.m}</td><td>${decimal(p.alfa)}</td><td>${decimal(p.beta)}</td><td>${decimal(p.rho)}</td><td>${decimal(p.q0)}</td>` +
      `<td>${f.filter((v) => v === OPT).length} de 10</td><td>${num(mediana(f), 1)}</td><td>${Math.max(...f)}</td><td>${Math.min(...f)}</td><td>${quitar}</td></tr>`;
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

for (const k of Object.keys(VALORES)) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => mostrarValores(leer()));
  $(k).addEventListener("change", recalcular);
}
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
