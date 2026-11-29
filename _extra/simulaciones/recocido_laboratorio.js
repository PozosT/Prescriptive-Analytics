// recocido_laboratorio.js — página «Recocido simulado: laboratorio de parámetros».
import {viajero50, generador, empeoramientoPromedio, num, numSig, avisarAltura} from "./comun.js";
import {correrRecocido} from "./recocido.js";
import {graficoLineas, graficoPuntos, mapaRecorrido} from "./graficos.js";

const prob = viajero50();
const $ = (id) => document.getElementById(id);
const PRESUPUESTO = 200000, SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), CADA = 1000;
const MEJOR_LIBRO = 556.20;   // mejor recorrido de la comparación del capítulo 5
const VALORES = {
  T0: [0.1, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000],
  alfa: [0.9, 0.95, 0.97, 0.99, 0.995, 0.999, 0.9995, 0.9999, 0.99995, 0.99997, 0.99999, 0.999995, 0.999999],
  L: [1, 10, 100, 1000],
};
const INICIALES = {T0: 100, alfa: 0.99995, L: 1};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const TINTA = "#1a1a2e";

// Δ̄⁺ de la calibración del capítulo 7, desde el recorrido inicial de la semilla 1
const DMAS = (() => { const az = generador(1); const r = az.permutacion(prob.n); return empeoramientoPromedio(prob, r, generador(7920), 100); })();

let actual = null;        // resultado de la configuración actual
const fijadas = [];       // [{par, res, ranura}]

const probTexto = (p) => (p < 1e-6 ? "menos de una en un millón" : p < 0.001 ? numSig(p, 2) : num(p, 3));
const decimal = (v) => String(v).replace(".", ",");
const leer = () => ({T0: VALORES.T0[$("T0").value], alfa: VALORES.alfa[$("alfa").value], L: VALORES.L[$("L").value]});
const Tfinal = (par) => par.T0 * par.alfa ** (PRESUPUESTO / par.L);
const nombreConfig = (par) => `T₀ = ${decimal(par.T0)}, α = ${decimal(par.alfa)}, L = ${par.L}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => correrRecocido(prob, {...par, presupuesto: PRESUPUESTO, semilla, cada: CADA}));
  const finales = corridas.map((c) => c.fMejor);
  // Semilla mediana: la que queda en la posición 5 al ordenar (de 10)
  const orden = corridas.map((c, k) => [c.fMejor, k]).sort((a, b) => a[0] - b[0]);
  const ev = corridas[0].serie.evaluaciones;
  const porPunto = (campo, f) => ev.map((x, k) => [x, f(corridas.map((c) => c.serie[campo][k]).filter((v) => v !== null))]);
  return {
    corridas, finales, mediana: corridas[orden[4][1]],
    mejorMed: porPunto("mejor", mediana),
    banda: ev.map((x, k) => { const v = corridas.map((c) => c.serie.mejor[k]); return [x, Math.min(...v), Math.max(...v)]; }),
    aceptacion: porPunto("aceptacion", (v) => (v.length ? 100 * v.reduce((a, b) => a + b, 0) / v.length : null)),
    temperatura: ev.map((x, k) => [x, corridas[0].serie.temperatura[k]]),
  };
}

// ----------------------------------------------------------------------
// Dibujo
// ----------------------------------------------------------------------
const fmtEv = (v, info) => (info ? num(v, 0) : v === 0 ? "0" : `${num(v / 1000, 0)} mil`);

function pintarNota(par) {
  const Tf = Tfinal(par), niveles = PRESUPUESTO / par.L;
  $("nota-parametros").innerHTML =
    `La temperatura baja ${num(niveles, 0)} veces y termina en T = T₀·α<sup>${num(niveles, 0)}</sup> = ${numSig(Tf)}. ` +
    `Desde el recorrido inicial de la semilla 1, los empeoramientos de 100 vecinos al azar promedian Δ̄⁺ = ${num(DMAS)}; ` +
    `un empeoramiento de ese tamaño se acepta al comienzo con probabilidad ${num(Math.exp(-DMAS / par.T0), 3)} y al final con ${probTexto(Math.exp(-DMAS / Tf))}. ` +
    `La calibración del capítulo 7, que pide 0,8 al comienzo, daría T₀ ≈ ${num(-DMAS / Math.log(0.8), 0)}.`;
}

function pintar() {
  const par = leer();
  for (const k of ["T0", "alfa", "L"]) $(`${k}-valor`).textContent = decimal(par[k]);
  pintarNota(par);
  const res = actual;
  const med = res.mediana;

  mapaRecorrido($("mapa"), prob.coord, {ruta: med.mejor, etiquetas: false, lado: 420});
  $("nota-mapa").textContent = `Semilla ${med.semilla}: ${num(med.fMejor)}. El mejor recorrido encontrado en la comparación del capítulo 5 mide 556,20.`;

  const ev = med.serie.evaluaciones;
  graficoLineas($("g-corrida"), {
    series: [
      {nombre: "Longitud actual", color: "#9a9893", puntos: ev.map((x, k) => [x, med.serie.actual[k]]), ancho: 1.5},
      {nombre: "Mejor longitud", color: TINTA, puntos: ev.map((x, k) => [x, med.serie.mejor[k]])},
    ],
    alto: 230, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Longitud del recorrido", dominio: [540, 1000]},
    referencias: [{y: MEJOR_LIBRO, texto: "556,20"}], formatoX: fmtEv, formatoY: (v, info) => num(v, info ? 2 : 0),
  });

  const configs = [{nombre: "Actual", color: TINTA, res, par, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res, par: f.par}))];
  const leyendaNombre = (c) => `${c.nombre} (${nombreConfig(c.par)})`;

  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 230, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Mejor longitud encontrada, mediana de 10 semillas", dominio: [540, 1000]},
    referencias: [{y: MEJOR_LIBRO, texto: "556,20"}], formatoX: fmtEv, formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  graficoLineas($("g-aceptacion"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.aceptacion, ancho: c.actual ? 2.5 : 2})),
    alto: 190, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Empeoramientos aceptados en cada tramo de 1000 evaluaciones (%)", dominio: [0, 100]},
    formatoX: fmtEv, formatoY: (v, info) => (info ? num(v, 1) + " %" : num(v, 0)), leyenda: false,
  });
  graficoLineas($("g-temperatura"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.temperatura.map(([x, T]) => [x, Math.max(T, 1e-6)]), ancho: c.actual ? 2.5 : 2})),
    alto: 190, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Temperatura (escala logarítmica; por debajo de 10⁻⁶ se dibuja en 10⁻⁶)", log: true, dominio: [1e-6, 2000]},
    formatoX: fmtEv, formatoY: (v) => numSig(v), leyenda: false,
  });

  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "mejor longitud al final", referencias: [{x: MEJOR_LIBRO, texto: "556,20"}],
  });

  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, media = f.reduce((a, b) => a + b, 0) / f.length;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${decimal(c.par.T0)}</td><td>${decimal(c.par.alfa)}</td><td>${c.par.L}</td>` +
      `<td>${numSig(Tfinal(c.par))}</td><td>${num(mediana(f))}</td><td>${num(media)}</td><td>${num(Math.min(...f))}</td><td>${num(Math.max(...f))}</td><td>${quitar}</td></tr>`;
  }).join("");
  for (const b of document.querySelectorAll("[data-quitar]")) b.addEventListener("click", () => { fijadas.splice(Number(b.dataset.quitar), 1); pintar(); });
  $("fijar").disabled = fijadas.length >= 4;
  $("limpiar").disabled = fijadas.length === 0;
}

let pendiente = null;
function recalcular() {
  const par = leer();
  for (const k of ["T0", "alfa", "L"]) $(`${k}-valor`).textContent = decimal(par[k]);
  pintarNota(par);
  clearTimeout(pendiente);
  document.body.style.cursor = "progress";
  pendiente = setTimeout(() => { actual = correr(par); actual.par = par; pintar(); document.body.style.cursor = ""; }, 60);
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const k of ["T0", "alfa", "L"]) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => { const par = leer(); $(`${k}-valor`).textContent = decimal(par[k]); pintarNota(par); });
  $(k).addEventListener("change", recalcular);
}
$("fijar").addEventListener("click", () => {
  if (fijadas.length >= 4 || !actual) return;
  const usadas = new Set(fijadas.map((f) => f.ranura));
  const ranura = [0, 1, 2, 3].find((r) => !usadas.has(r));
  fijadas.push({par: actual.par, res: actual, ranura});
  pintar();
});
$("limpiar").addEventListener("click", () => { fijadas.length = 0; pintar(); });
let anchoPrevio = window.innerWidth;
window.addEventListener("resize", () => { if (actual && Math.abs(window.innerWidth - anchoPrevio) > 20) { anchoPrevio = window.innerWidth; pintar(); } });
if (window.parent === window) $("abrir").style.display = "none";

recalcular();
avisarAltura();
