// pso_laboratorio.js — página «PSO con llaves aleatorias: laboratorio de parámetros» (ruteo del capítulo 11).
import {generador, num, avisarAltura} from "./comun.js";
import {VRP} from "./instancias.js";
import {Ruteo, psoRuteo} from "./pso.js";
import {graficoLineas, graficoPuntos, el, COLORES_TRABAJOS} from "./graficos.js";

const prob = new Ruteo(VRP), CAPITULO = 928.35;
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), PUNTOS = 100;
const VALORES = {particulas: [10, 20, 50, 100], iteraciones: [50, 100, 200, 400], w: [0, 0.3, 0.5, 0.7, 0.9], c1: [0, 0.5, 1.5, 2.5], c2: [0, 0.5, 1.5, 2.5], vmax: [0.01, 0.05, 0.1, 0.3]};
const INICIALES = {particulas: 50, iteraciones: 400, w: 0.5, c1: 1.5, c2: 1.5, vmax: 0.1};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"], TINTA = "#1a1a2e";
const NOMBRE_DEC = {carga: "capítulo", secuencial: "secuencial"};

let actual = null;
const fijadas = [];
const decimal = (v) => String(v).replace(".", ",");
const leer = () => ({variante: $("variante").value, ...Object.fromEntries(Object.keys(VALORES).map((k) => [k, VALORES[k][$(k).value]]))});
const nombreConfig = (p) => `${NOMBRE_DEC[p.variante]}, ${p.particulas} part., ${p.iteraciones} it., w = ${decimal(p.w)}, c1 = ${decimal(p.c1)}, c2 = ${decimal(p.c2)}, vmax = ${decimal(p.vmax)}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...psoRuteo(prob, par, generador(semilla))}));
  const finales = corridas.map((c) => c.costoG);
  const orden = finales.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]);
  const xs = Array.from({length: PUNTOS + 1}, (_, k) => k / PUNTOS);
  const serie = (c) => xs.map((x) => c.historia[Math.round(x * par.iteraciones)]);
  const series = corridas.map(serie);
  return {par, corridas, finales, mediana: corridas[orden[4][1]],
    mejorMed: xs.map((x, k) => [x, mediana(series.map((s) => s[k]))]),
    banda: xs.map((x, k) => [x, Math.min(...series.map((s) => s[k])), Math.max(...series.map((s) => s[k]))])};
}

function pintarMapa(rutas) {
  const cont = $("mapa"); cont.replaceChildren();
  const lado = 380, P = ([x, y]) => [20 + (x / 100) * (lado - 40), lado - 20 - (y / 100) * (lado - 40)];
  const svg = el("svg", {viewBox: `0 0 ${lado} ${lado}`, role: "img", "aria-label": "Rutas"}, cont);
  rutas.forEach((r, k) => {
    if (!r.length) return;
    el("polyline", {points: [prob.deposito, ...r.map((c) => prob.clientes[c]), prob.deposito].map(P).map((p) => p.join(",")).join(" "), fill: "none", stroke: COLORES_TRABAJOS[k], "stroke-width": 2.5, "stroke-linejoin": "round"}, svg);
  });
  const [dx, dy] = P(prob.deposito);
  el("rect", {x: dx - 7, y: dy - 7, width: 14, height: 14, fill: TINTA}, svg);
  prob.clientes.forEach((c, i) => { const [x, y] = P(c); el("circle", {cx: x, cy: y, r: 8, fill: "#fff", stroke: TINTA, "stroke-width": 1.3}, svg); el("text", {x, y: y + 3.5, "text-anchor": "middle", class: "texto-barra"}, svg).textContent = i; });
}

const mostrarValores = (p) => { for (const k of Object.keys(VALORES)) $(`${k}-valor`).textContent = decimal(p[k]); };

function pintar() {
  const par = leer();
  mostrarValores(par);
  const res = actual, med = res.mediana;
  pintarMapa(med.rutasG);
  const cargas = med.rutasG.map((r) => r.reduce((a, c) => a + prob.clientes[c][2], 0));
  $("nota-mapa").textContent = `Semilla ${med.semilla}: costo ${num(med.costoG)}; cargas ${cargas.join(", ")} de 30. Cada color es un vehículo y el cuadrado, el depósito.`;
  graficoLineas($("g-dispersion"), {
    series: [{nombre: "Dispersión", color: TINTA, puntos: med.dispersiones.map((d, k) => [k, d])}],
    alto: 200, x: {etiqueta: "iteración", dominio: [0, par.iteraciones]}, y: {etiqueta: "Distancia media a g", desdeCero: true},
    formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 4 : 2),
  });
  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "fracción de las iteraciones", dominio: [0, 1]}, y: {etiqueta: "Mejor costo global, mediana de 10 semillas", dominio: [650, 1300]},
    referencias: [{y: CAPITULO, texto: "capítulo: 928,35"}], formatoX: (v, info) => (info ? `${num(100 * v, 0)} %` : num(v, 1)), formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "costo al final", referencias: [{x: CAPITULO, texto: "capítulo"}],
  });
  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, p = c.res.par;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${NOMBRE_DEC[p.variante]}</td><td>${p.particulas}</td><td>${p.iteraciones}</td><td>${decimal(p.w)}</td><td>${decimal(p.c1)}</td><td>${decimal(p.c2)}</td><td>${decimal(p.vmax)}</td>` +
      `<td>${num(mediana(f))}</td><td>${num(Math.min(...f))}</td><td>${num(Math.max(...f))}</td><td>${quitar}</td></tr>`;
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
$("variante").addEventListener("change", recalcular);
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
