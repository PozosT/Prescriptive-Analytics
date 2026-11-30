// nsga2_laboratorio.js — página «NSGA-II: laboratorio de parámetros» (portafolio del capítulo 14).
import {generador, num, avisarAltura} from "./comun.js";
import {PORTAFOLIO} from "./instancias.js";
import {Portafolio, nsga2} from "./nsga2.js";
import {graficoLineas, graficoPuntos, dispersion} from "./graficos.js";

const prob = new Portafolio(PORTAFOLIO);
const $ = (id) => document.getElementById(id);
const SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), PUNTOS = 50;
const VALORES = {N: [10, 20, 50, 100, 200], G: [5, 10, 25, 50, 100], pc: [0, 0.5, 0.9, 1], pm: [0, 0.05, 0.1, 0.3, 0.5], sigma: [0.01, 0.05, 0.1, 0.3]};
const INICIALES = {N: 100, G: 100, pc: 0.9, pm: 0.1, sigma: 0.1};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"], TINTA = "#1a1a2e";
const [R_MIN, R_MAX] = [prob.frente[0][0], prob.frente.at(-1)[0]];

let actual = null;
const fijadas = [];
const decimal = (v) => String(v).replace(".", ",");
const leer = () => Object.fromEntries(Object.keys(VALORES).map((k) => [k, VALORES[k][$(k).value]]));
const nombreConfig = (p) => `N = ${p.N}, ${p.G} gen., pc = ${decimal(p.pc)}, pm = ${decimal(p.pm)}, σ = ${decimal(p.sigma)}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };
// Fracción del rango de rendimientos del frente exacto que abarca el frente encontrado (los puntos
// con menos rendimiento que el portafolio de mínima varianza no cuentan)
const cobertura = (frente) => { const r = frente.map((p) => -p.f[0]); return Math.max(0, Math.min(Math.max(...r), R_MAX) - Math.max(Math.min(...r), R_MIN)) / (R_MAX - R_MIN); };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => ({semilla, ...nsga2(prob, {N: par.N, generaciones: par.G, pc: par.pc, pm: par.pm, sigma: par.sigma}, generador(semilla))}));
  const hv = corridas.map((c) => c.historia.at(-1).hv);
  const orden = hv.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]);
  // HV por fracción de las generaciones
  const xs = Array.from({length: PUNTOS + 1}, (_, k) => k / PUNTOS);
  const serie = (c) => xs.map((x) => c.historia[Math.round(x * par.G)].hv);
  const series = corridas.map(serie);
  return {par, corridas, hv, mediana: corridas[orden[4][1]],
    hvMed: xs.map((x, k) => [x, 100 * mediana(series.map((s) => s[k]))]),
    banda: xs.map((x, k) => [x, 100 * Math.min(...series.map((s) => s[k])), 100 * Math.max(...series.map((s) => s[k]))])};
}

const mostrarValores = (p) => { for (const k of Object.keys(VALORES)) $(`${k}-valor`).textContent = decimal(p[k]); };

function pintar() {
  const par = leer();
  mostrarValores(par);
  const res = actual;
  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  const puntos = configs.flatMap((c) => c.res.mediana.frente.map((p) => ({x: p.f[1], y: -p.f[0], color: c.color, forma: c.actual ? "circulo" : "triangulo",
    info: `<div class="info-x">${c.nombre}</div><div>rendimiento ${num(-p.f[0], 4)}, riesgo ${num(p.f[1], 5)}</div><div>pesos ${p.w.map((x) => num(x, 2)).join(" · ")}</div>`})));
  const curva = prob.frente.map(([r, v]) => [v, r]);
  const xs = curva.map((c) => c[0]).concat(puntos.map((p) => p.x)), ys = curva.map((c) => c[1]).concat(puntos.map((p) => p.y));
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  dispersion($("espacio"), {puntos, curva, dominio: [[ax - (bx - ax) * 0.03, bx + (bx - ax) * 0.03], [ay - (by - ay) * 0.05, by + (by - ay) * 0.05]],
    etiquetaX: "riesgo (varianza)", etiquetaY: "Rendimiento esperado", formatoX: (v) => num(v, 4), formatoY: (v) => num(v, 3), alto: 340});
  $("leyenda").innerHTML = configs.map((c) => `<span><span class="muestra" style="background:${c.color}"></span>${c.nombre}${c.actual ? " (círculos)" : " (triángulos)"}</span>`).join("") +
    `<span><svg width="22" height="8"><line x1="1" x2="21" y1="4" y2="4" stroke="#1a1a2e" stroke-width="1.5" stroke-dasharray="5 3"/></svg>frente exacto</span>`;
  const m = res.mediana;
  $("nota-espacio").textContent = `Semilla ${m.semilla} de la configuración actual: ${m.frente.length} portafolios en el primer frente, hipervolumen ${num(100 * m.historia.at(-1).hv, 2)} % y cobertura ${num(100 * cobertura(m.frente), 1)} %.`;

  graficoLineas($("g-hv"), {
    series: configs.map((c) => ({nombre: `${c.nombre} (${nombreConfig(c.res.par)})`, color: c.color, puntos: c.res.hvMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 240, x: {etiqueta: "fracción de las generaciones", dominio: [0, 1]}, y: {etiqueta: "Hipervolumen del primer frente, % del frente exacto (mediana de 10 semillas)", dominio: [40, 100.5]},
    referencias: [{y: 100, texto: "frente exacto"}], formatoX: (v, info) => (info ? `${num(100 * v, 0)} %` : num(v, 1)), formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.hv.map((v, k) => ({valor: 100 * v, dy: ((k % 5) - 2) * 3, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => `${num(v, 1)} %`, etiquetaX: "hipervolumen al final",
  });
  $("tabla").innerHTML = configs.map((c, k) => {
    const p = c.res.par, cs = c.res.corridas;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${p.N}</td><td>${p.G}</td><td>${decimal(p.pc)}</td><td>${decimal(p.pm)}</td><td>${decimal(p.sigma)}</td>` +
      `<td>${num(100 * mediana(c.res.hv), 2)} %</td><td>${num(100 * Math.min(...c.res.hv), 2)} %</td><td>${num(mediana(cs.map((x) => x.frente.length)), 0)}</td><td>${num(100 * mediana(cs.map((x) => cobertura(x.frente))), 1)} %</td><td>${quitar}</td></tr>`;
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
