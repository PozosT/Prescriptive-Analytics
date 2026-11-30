// vns_pasada.js — página «Búsqueda de vecindad variable, paso a paso» (taller de trabajos).
import {generador, num, avisarAltura} from "./comun.js";
import {TALLER_3x3, TALLER_6x6, OPTIMO_TALLER_3x3, OPTIMO_TALLER_6x6} from "./instancias.js";
import {TallerTrabajos, VECINDARIOS, vns, Presupuesto} from "./taller.js";
import {graficoLineas, gantt, COLORES_TRABAJOS} from "./graficos.js";

const $ = (id) => document.getElementById(id);
const INSTANCIAS = {"6x6": {trabajos: TALLER_6x6, optimo: OPTIMO_TALLER_6x6}, "3x3": {trabajos: TALLER_3x3, optimo: OPTIMO_TALLER_3x3}};
const BUSQUEDAS = {
  vnd3: [VECINDARIOS.adyacente, VECINDARIOS.intercambio, VECINDARIOS.insercion],
  vnd2: [VECINDARIOS.adyacente, VECINDARIOS.intercambio],
  ls1: [VECINDARIOS.adyacente],
};
const VELOCIDADES = [1, 2, 4, 8, 15, 30];

let prob, optimo, vecs, pasos = [], s = 0, porIteracion = false, reloj = null;

function leer() {
  const inst = INSTANCIAS[$("instancia").value];
  return {
    inst, vecs: BUSQUEDAS[$("busqueda").value],
    kMax: Math.min(Math.max(Math.round(Number($("kmax").value) || 3), 1), 8),
    N: Math.min(Math.max(Math.round(Number($("N").value) || 15), 3), 60),
    semilla: Math.max(Math.round(Number($("semilla").value) || 1), 1),
  };
}

function recalcular() {
  detener();
  const par = leer();
  prob = new TallerTrabajos(par.inst.trabajos); optimo = par.inst.optimo; vecs = par.vecs;
  pasos = [];
  vns(prob, {vecindarios: vecs, kMax: par.kMax, presupuesto: new Presupuesto(1e9), azar: generador(par.semilla), iteraciones: par.N, traza: pasos});
  $("nota-instancia").innerHTML = `La cota de la carga de máquinas y trabajos es ${prob.cota}, y el óptimo, calculado por ramificación y acotamiento, es ${optimo}. ` +
    `El LNS del capítulo 8 llegó a ${par.inst.trabajos.length === 6 ? 69 : 12} en esta instancia. Las semillas de esta página no son las del libro.`;
  $("leyenda-trabajos").innerHTML = prob.trabajos.map((_, j) => `<span><span class="muestra" style="background:${COLORES_TRABAJOS[j]}"></span>trabajo ${j}</span>`).join("");
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación por pasos (cada evento de la traza es un paso)
// ----------------------------------------------------------------------
function adelante() {
  if (s >= pasos.length - 1) return false;
  if (!porIteracion) { s++; return true; }
  do s++; while (s < pasos.length - 1 && pasos[s].tipo !== "decidir");
  return true;
}
function atras() {
  if (s === 0) return false;
  if (!porIteracion) { s--; return true; }
  do s--; while (s > 0 && pasos[s].tipo !== "decidir");
  return true;
}
function detener() { if (reloj) { clearInterval(reloj); reloj = null; } $("reproducir").textContent = "Reproducir"; }
function reproducir() {
  if (reloj) { detener(); return; }
  if (s >= pasos.length - 1) s = 0;
  $("reproducir").textContent = "Pausa";
  reloj = setInterval(() => { if (!adelante()) detener(); pintar(); }, 1000 / VELOCIDADES[$("velocidad").value]);
}

// ----------------------------------------------------------------------
// Estado en el paso s
// ----------------------------------------------------------------------
function estado() {
  const e = pasos[s];
  let x = pasos[0].x, cx = pasos[0].c, k = 1, y = null, cy = null;
  for (let r = 0; r <= s; r++) {
    const p = pasos[r];
    if (p.tipo === "decidir") { x = p.x; cx = p.c; k = p.k; }
    if (p.tipo === "agitar" || p.tipo === "mejora" || p.tipo === "optimo") { y = p.x; cy = p.c; }
    if (p.tipo === "decidir" && r < s) { y = null; cy = null; }
  }
  if (e.tipo === "inicio") { x = e.x; cx = e.c; y = null; }
  // En la iteración 0 todavía no hay x aceptada: lo que se explora es el VND desde la solución inicial
  if (e.iter === 0 && e.tipo !== "decidir") { x = pasos[0].x; cx = pasos[0].c; }
  const kUsada = e.tipo === "agitar" ? e.k : e.tipo === "decidir" ? e.kAntes : (pasos.slice(0, s + 1).reverse().find((p) => p.tipo === "agitar" && p.iter === e.iter) || {}).k;
  return {e, x, cx, y, cy, k, kUsada};
}

const opsMovidas = (e) => {
  if (e.tipo === "agitar") return e.cambios.flatMap(([m, p, q]) => [e.x[m][p], e.x[m][q]]);
  if (e.tipo === "mejora") {
    const [m, p, q] = e.mov;
    return e.vecindario === 2 && vecs[2] === VECINDARIOS.insercion ? [e.x[m][q]] : [e.x[m][p], e.x[m][q]];
  }
  return [];
};

function barras(sol, movidas = []) {
  const {inicios} = prob.programa(sol);
  const esMovida = (j, i) => movidas.some((o) => o && o[0] === j && o[1] === i);
  return prob.trabajos.flatMap((t, j) => t.map(([m, p], i) => ({maquina: m, inicio: inicios[j][i], duracion: p, trabajo: j, etiqueta: `${j}`, resaltada: esMovida(j, i), op: i})));
}
const infoBarra = (b) => `<div class="info-x">Trabajo ${b.trabajo}, operación ${b.op}</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`;

function pintar() {
  const st = estado(), e = st.e;
  // Las dos soluciones comparten el eje de tiempo, para que se puedan comparar a ojo
  const horizonte = Math.max(st.cx, st.cy || 0, optimo) * 1.06;
  gantt($("gantt-x"), {barras: barras(st.x), M: prob.M, horizonte, infoBarra,
    referencias: [{x: st.cx, texto: `Cmax = ${st.cx}`, clase: "referencia-cmax"}, {x: optimo, texto: `óptimo ${optimo}`, arriba: true}]});
  $("t-x").textContent = `· Cmax = ${st.cx}`;
  if (st.y) {
    gantt($("gantt-y"), {barras: barras(st.y, opsMovidas(e)), M: prob.M, horizonte, infoBarra,
      referencias: [{x: st.cy, texto: `Cmax = ${st.cy}`, clase: "referencia-cmax"}, {x: optimo, texto: `óptimo ${optimo}`, arriba: true}]});
    $("t-y").textContent = `· Cmax = ${st.cy}`;
  } else {
    $("gantt-y").innerHTML = `<p class="nota" style="padding:8px 0">${e.tipo === "decidir" ? "La iteración terminó; la siguiente empieza agitando x." : "Todavía no hay una solución en exploración."}</p>`;
    $("t-y").textContent = "";
  }

  const iter = e.iter ?? 0;
  $("i-iter").textContent = e.tipo === "inicio" ? "0" : `${iter} de ${pasos.at(-1).iter}`;
  $("i-paso").textContent = {inicio: "solución inicial", agitar: "agitación", mejora: "VND: mejora", optimo: "VND: óptimo local", decidir: "decisión"}[e.tipo];
  $("i-k").textContent = iter === 0 ? "—" : st.kUsada;
  $("i-cx").textContent = st.cx;
  $("i-ev").textContent = num(e.usadas, 0);

  const activas = {inicio: [0], agitar: [2], mejora: [4, 5], optimo: [3, 5], decidir: iter === 0 ? [0] : e.acepta ? [6] : [7]}[e.tipo];
  if (s === pasos.length - 1) activas.push(8);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));
  $("narracion").innerHTML = narrar(st);
  pintarVecindarios(st);
  pintarTrayectoria();
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= pasos.length - 1;
}

const op = ([j, i]) => `${i + 1}.ª operación del trabajo ${j}`;
function narrar(st) {
  const e = st.e, cab = (t) => `<span class="fase">${t}</span>`;
  if (e.tipo === "inicio") return cab("Inicio") + `La solución inicial reparte en las máquinas las operaciones de una lista de trabajos barajada, como en el capítulo 8, y tiene C<sub>max</sub> = ${e.c}. Antes de agitar, la VNS le aplica el VND.`;
  if (e.tipo === "agitar") {
    const lista = e.cambios.map(([m, p, q]) => `en la máquina ${m}, las posiciones ${p} y ${q}`).join("; ");
    return cab(`Iteración ${e.iter} · agitación`) + `Como k = ${e.k}, ${e.k === 1 ? "se aplica un intercambio" : `se aplican ${e.k} intercambios`} al azar a x (${lista}). ` +
      `Si un intercambio deja secuencias que se bloquean, se sortea otro. La solución agitada y tiene C<sub>max</sub> = ${e.c}${e.c > st.cx ? ", peor que x, y es el punto de partida del VND" : ""}.`;
  }
  if (e.tipo === "mejora") {
    const v = vecs[e.vecindario], [m, p, q] = e.mov;
    const que = v === VECINDARIOS.insercion ? `mueve la operación de la posición ${p} a la ${q} en la máquina ${m}` : `intercambia las posiciones ${p} y ${q} de la máquina ${m}`;
    const n = e.cuenta[e.vecindario].evaluados;
    return cab(`Iteración ${e.iter} · VND`) + `En ${v.corto}, ${v.nombre}, el ${n === 1 ? "primer vecino evaluado" : `vecino número ${n} que se evaluó`} ${que} y baja C<sub>max</sub> de ${e.cAntes} a ${e.c}. ` +
      (e.vecindario > 0 ? `Los vecindarios anteriores no tenían ningún vecino mejor. ` : "") + `El VND se mueve a ese vecino y vuelve a N1.`;
  }
  if (e.tipo === "optimo") {
    if (e.agotado) return cab(`Iteración ${e.iter} · VND`) + "Se agotó el presupuesto de evaluaciones.";
    return cab(`Iteración ${e.iter} · VND`) + `Ningún vecino de ${vecs.map((v) => v.corto).join(", ")} mejora y, de modo que y es un óptimo local con respecto a ${vecs.length === 1 ? "ese vecindario" : `los ${vecs.length} vecindarios`}, con C<sub>max</sub> = ${e.c}.`;
  }
  if (e.iter === 0) return cab("Iteración 0 · decisión") + `El VND deja la solución inicial en un óptimo local con C<sub>max</sub> = ${e.c}, que es la primera x. La VNS empieza con k = 1.`;
  const kmax = Number($("kmax").value);
  if (e.acepta) return cab(`Iteración ${e.iter} · decisión`) + `<span class="acepta">C<sub>max</sub>(y) = ${e.cy} es menor que ${pasos.slice(0, s).reverse().find((p) => p.tipo === "decidir").c}</span>, así que x ← y y la agitación vuelve a k = 1.`;
  return cab(`Iteración ${e.iter} · decisión`) + `<span class="rechaza">C<sub>max</sub>(y) = ${e.cy} no mejora a x</span>, que sigue con C<sub>max</sub> = ${e.c}. ` +
    (e.kAntes < kmax ? `La agitación crece a k = ${e.k}.` : `Como k llegó a k<sub>max</sub> = ${kmax}, vuelve a k = 1.`);
}

function pintarVecindarios(st) {
  const e = st.e, cuenta = e.cuenta || vecs.map(() => null);
  const tam = (v) => v.movimientos(st.y || st.x).length;
  $("vecindarios").innerHTML = vecs.map((v, k) => {
    const c = cuenta[k], activo = e.tipo === "mejora" && e.vecindario === k;
    return `<tr class="${activo ? "activo" : ""}"><td>${v.corto}, ${v.nombre}</td><td>${tam(v)}</td><td>${c ? c.evaluados : "—"}</td><td>${c ? c.bloqueados : "—"}</td></tr>`;
  }).join("");
  $("nota-vecindarios").textContent = e.tipo === "mejora"
    ? "Evaluaciones de esta pasada del VND hasta encontrar la mejora; la fila resaltada es el vecindario donde la encontró."
    : e.tipo === "optimo"
      ? "En la última pasada el VND revisó los vecindarios completos sin encontrar mejora."
      : "Los vecinos sin programa son ordenes de máquina que se bloquean entre sí; el VND los descarta.";
}

function pintarTrayectoria() {
  const actual = [], local = [];
  for (let r = 0; r <= s; r++) {
    const p = pasos[r];
    if (p.tipo === "decidir") { actual.push([p.iter, p.c]); if (p.iter > 0) local.push([p.iter, p.cy]); }
  }
  const todos = pasos.filter((p) => p.tipo === "decidir").flatMap((p) => [p.c, p.cy ?? p.c]).concat(optimo);
  const g = graficoLineas($("g-trayectoria"), {
    series: [
      {nombre: "Cmax del óptimo local y", color: "#9a9893", puntos: local, ancho: 1.5},
      {nombre: "Cmax de x", color: "#1a1a2e", puntos: actual},
    ],
    alto: 180, x: {etiqueta: "iteración", dominio: [0, pasos.at(-1).iter]}, y: {etiqueta: "Tiempo total de terminación", dominio: [Math.min(...todos) - 2, Math.max(...todos) + 2]},
    referencias: [{y: optimo, texto: `óptimo ${optimo}`}], formatoX: (v) => num(v, 0), formatoY: (v) => num(v, 0),
  });
  g.marcarX(pasos[s].iter ?? 0);
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["instancia", "busqueda", "kmax", "N", "semilla"]) $(id).addEventListener("change", recalcular);
$("adelante").addEventListener("click", () => { detener(); adelante(); pintar(); });
$("atras").addEventListener("click", () => { detener(); atras(); pintar(); });
$("reiniciar").addEventListener("click", () => { detener(); s = 0; pintar(); });
$("reproducir").addEventListener("click", reproducir);
const fijarModo = (f) => { porIteracion = f; $("por-paso").setAttribute("aria-pressed", !f); $("por-iteracion").setAttribute("aria-pressed", f); };
$("por-paso").addEventListener("click", () => fijarModo(false));
$("por-iteracion").addEventListener("click", () => fijarModo(true));
const mostrarVelocidad = () => { $("velocidad-valor").textContent = `${VELOCIDADES[$("velocidad").value]} pasos por segundo`; };
$("velocidad").addEventListener("input", () => { mostrarVelocidad(); if (reloj) { detener(); reproducir(); } });
document.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "INPUT" || ev.target.tagName === "SELECT") return;
  if (ev.key === "ArrowRight") { detener(); adelante(); pintar(); ev.preventDefault(); }
  else if (ev.key === "ArrowLeft") { detener(); atras(); pintar(); ev.preventDefault(); }
  else if (ev.key === " ") { reproducir(); ev.preventDefault(); }
});
let anchoPrevio = window.innerWidth;
window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - anchoPrevio) > 20) { anchoPrevio = window.innerWidth; pintar(); } });
if (window.parent === window) $("abrir").style.display = "none";

mostrarVelocidad();
recalcular();
avisarAltura();
