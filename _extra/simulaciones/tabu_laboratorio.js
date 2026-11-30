// tabu_laboratorio.js — página «Búsqueda tabú: laboratorio de parámetros».
import {viajero50, num, avisarAltura} from "./comun.js";
import {correrTabu} from "./tabu.js";
import {graficoLineas, graficoPuntos, mapaRecorrido} from "./graficos.js";

const prob = viajero50();
const $ = (id) => document.getElementById(id);
const PRESUPUESTO = 200000, SEMILLAS = Array.from({length: 10}, (_, k) => k + 1), CADA = 1000;
const MEJOR_LIBRO = 556.20;   // mejor recorrido de la comparación de este capítulo
const VECINDARIO = prob.n * (prob.n - 3) / 2;   // 1175 vecinos 2-opt
const VALORES = {permanencia: [0, 1, 2, 5, 10, 20, 30, 50, 100, 200], muestra: [null, 500, 200, 100, 50]};
const INICIALES = {permanencia: 20, muestra: null};
const COLORES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const TINTA = "#1a1a2e";

let actual = null;
const fijadas = [];

const leer = () => ({permanencia: VALORES.permanencia[$("permanencia").value], muestra: VALORES.muestra[$("muestra").value]});
const textoMuestra = (m) => (m === null ? `todos (${num(VECINDARIO, 0)})` : `${m} al azar`);
const nombreConfig = (par) => `p = ${par.permanencia}, ${par.muestra === null ? "vecindario completo" : `${par.muestra} vecinos`}`;
const mediana = (a) => { const o = [...a].sort((x, y) => x - y), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };

function correr(par) {
  const corridas = SEMILLAS.map((semilla) => correrTabu(prob, {...par, presupuesto: PRESUPUESTO, semilla, cada: CADA}));
  const orden = corridas.map((c, k) => [c.fMejor, k]).sort((a, b) => a[0] - b[0]);
  const ev = corridas[0].serie.evaluaciones;
  const porPunto = (campo, f) => ev.map((x, k) => [x, f(corridas.map((c) => c.serie[campo][k]).filter((v) => v !== null && v !== undefined))]);
  return {
    par, corridas, finales: corridas.map((c) => c.fMejor), mediana: corridas[orden[4][1]],
    mejorMed: porPunto("mejor", mediana),
    banda: ev.map((x, k) => { const v = corridas.map((c) => c.serie.mejor[k]); return [x, Math.min(...v), Math.max(...v)]; }),
    repetidos: porPunto("repetidos", (v) => v.reduce((a, b) => a + b, 0) / v.length),
    tabu: porPunto("tabu", (v) => (v.length ? 100 * v.reduce((a, b) => a + b, 0) / v.length : null)),
  };
}

const fmtEv = (v, info) => (info ? num(v, 0) : v === 0 ? "0" : `${num(v / 1000, 0)} mil`);

function pintarNota(par) {
  const porIter = par.muestra === null ? VECINDARIO : par.muestra;
  const iter = Math.ceil(PRESUPUESTO / porIter);
  $("nota-parametros").innerHTML =
    `Cada iteración evalúa ${num(porIter, 0)} vecinos, así que el presupuesto alcanza para unas ${num(iter, 0)} iteraciones. ` +
    `Cada movimiento prohíbe dos arcos, de modo que, una vez llena, la lista tabú tiene hasta ${2 * par.permanencia} arcos, de los ${num(prob.n * (prob.n - 1) / 2, 0)} que hay entre 50 ciudades.` +
    (par.muestra !== null ? " Con una lista de candidatos, los vecinos se sortean con reemplazo en cada iteración, como en el capítulo." : "");
}

function pintar() {
  const par = leer();
  $("permanencia-valor").textContent = par.permanencia;
  $("muestra-valor").textContent = textoMuestra(par.muestra);
  pintarNota(par);
  const res = actual, med = res.mediana;

  mapaRecorrido($("mapa"), prob.coord, {ruta: med.mejor, etiquetas: false, lado: 420});
  $("nota-mapa").textContent = `Semilla ${med.semilla}: ${num(med.fMejor)}. El mejor recorrido encontrado en la comparación del capítulo mide 556,20.`;

  const ev = med.serie.evaluaciones;
  graficoLineas($("g-corrida"), {
    series: [
      {nombre: "Longitud actual", color: "#9a9893", puntos: ev.map((x, k) => [x, med.serie.actual[k]]), ancho: 1.5},
      {nombre: "Mejor longitud", color: TINTA, puntos: ev.map((x, k) => [x, med.serie.mejor[k]])},
    ],
    alto: 230, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Longitud del recorrido", dominio: [540, 1000]},
    referencias: [{y: MEJOR_LIBRO, texto: "556,20"}], formatoX: fmtEv, formatoY: (v, info) => num(v, info ? 2 : 0),
  });

  const configs = [{nombre: "Actual", color: TINTA, res, actual: true}, ...fijadas.map((f) => ({nombre: `Fijada ${f.ranura + 1}`, color: COLORES[f.ranura], res: f.res}))];
  const leyendaNombre = (c) => `${c.nombre} (${nombreConfig(c.res.par)})`;
  graficoLineas($("g-mejor"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.mejorMed, banda: c.actual ? c.res.banda : null, ancho: c.actual ? 2.5 : 2})),
    alto: 230, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Mejor longitud encontrada, mediana de 10 semillas", dominio: [540, 1000]},
    referencias: [{y: MEJOR_LIBRO, texto: "556,20"}], formatoX: fmtEv, formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  const maxRep = Math.max(...configs.flatMap((c) => c.res.repetidos.map((p) => p[1])));
  const techo = Math.max(10, maxRep * 1.05);
  // El dominio empieza un poco por debajo de cero para que una línea en cero no quede tapada por el eje
  graficoLineas($("g-repetidos"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.repetidos, ancho: c.actual ? 2.5 : 2})),
    alto: 180, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Recorridos repetidos acumulados por corrida, promedio de 10 semillas", dominio: [-techo * 0.05, techo]},
    formatoX: fmtEv, formatoY: (v, info) => num(v, info ? 1 : 0), leyenda: false,
  });
  $("nota-repetidos").textContent = maxRep === 0
    ? "En ninguna corrida de las configuraciones que se muestran la búsqueda volvió a un recorrido ya visitado, y por eso la línea se queda en cero. Pruebe una permanencia de 0 a 5 para ver los ciclos."
    : "";
  graficoLineas($("g-tabu"), {
    series: configs.map((c) => ({nombre: leyendaNombre(c), color: c.color, puntos: c.res.tabu, ancho: c.actual ? 2.5 : 2})),
    alto: 180, x: {etiqueta: "evaluaciones", dominio: [0, PRESUPUESTO]}, y: {etiqueta: "Vecinos evaluados que son tabú, en cada tramo de 1000 evaluaciones (%)", dominio: [0, 100]},
    formatoX: fmtEv, formatoY: (v, info) => (info ? num(v, 1) + " %" : num(v, 0)), leyenda: false,
  });

  graficoPuntos($("g-final"), {
    grupos: configs.map((c) => ({nombre: c.nombre, color: c.color, valores: c.res.finales.map((v, k) => ({valor: v, etiqueta: `semilla ${SEMILLAS[k]}`}))})),
    formato: (v) => num(v, 0), etiquetaX: "mejor longitud al final", referencias: [{x: MEJOR_LIBRO, texto: "556,20"}],
  });

  $("tabla").innerHTML = configs.map((c, k) => {
    const f = c.res.finales, media = f.reduce((a, b) => a + b, 0) / f.length, cs = c.res.corridas;
    const quitar = c.actual ? "" : `<button data-quitar="${k - 1}" style="padding:1px 8px;font-size:0.78rem">quitar</button>`;
    return `<tr><td><span class="muestra" style="background:${c.color}"></span>${c.nombre}</td><td>${c.res.par.permanencia}</td><td>${c.res.par.muestra === null ? "todos" : c.res.par.muestra}</td>` +
      `<td>${num(mediana(cs.map((x) => x.iteraciones)), 0)}</td><td>${num(mediana(cs.map((x) => x.repetidos)), 0)}</td><td>${num(mediana(cs.map((x) => x.aspiraciones)), 0)}</td>` +
      `<td>${num(mediana(f))}</td><td>${num(media)}</td><td>${num(Math.min(...f))}</td><td>${num(Math.max(...f))}</td><td>${quitar}</td></tr>`;
  }).join("");
  for (const b of document.querySelectorAll("[data-quitar]")) b.addEventListener("click", () => { fijadas.splice(Number(b.dataset.quitar), 1); pintar(); });
  $("fijar").disabled = fijadas.length >= 4;
  $("limpiar").disabled = fijadas.length === 0;
}

let pendiente = null;
function recalcular() {
  const par = leer();
  $("permanencia-valor").textContent = par.permanencia;
  $("muestra-valor").textContent = textoMuestra(par.muestra);
  pintarNota(par);
  clearTimeout(pendiente);
  document.body.style.cursor = "progress";
  pendiente = setTimeout(() => { actual = correr(par); pintar(); document.body.style.cursor = ""; }, 60);
}

for (const k of ["permanencia", "muestra"]) {
  $(k).value = VALORES[k].indexOf(INICIALES[k]);
  $(k).addEventListener("input", () => { const par = leer(); $("permanencia-valor").textContent = par.permanencia; $("muestra-valor").textContent = textoMuestra(par.muestra); pintarNota(par); });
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
