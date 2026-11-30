// lns_pasada.js — página «Búsqueda en vecindarios grandes, paso a paso» (taller de flujo del capítulo 8).
import {generador, num, avisarAltura} from "./comun.js";
import {FLUJO_20x5} from "./instancias.js";
import {TallerFlujo, lnsFlujo} from "./flujo.js";
import {graficoLineas, gantt, el, marcasLineales, COLORES_TRABAJOS} from "./graficos.js";

const prob = new TallerFlujo(FLUJO_20x5.slice(0, 8)), OPTIMO = 686;
const $ = (id) => document.getElementById(id);
const VELOCIDADES = [1, 2, 4, 8, 15, 30];
const color = (j) => COLORES_TRABAJOS[j % COLORES_TRABAJOS.length];
let par = null, vista = [], s = 0, porIteracion = false, reloj = null;

function leer() {
  const real = (id, a, b, d) => { const v = Number($(id).value); return Number.isFinite(v) ? Math.min(Math.max(v, a), b) : d; };
  return {delta: real("delta", 0.05, 1, 0.3), iteraciones: Math.round(real("T", 1, 60, 15)), iniciales: Math.round(real("ini", 1, 100, 10)), semilla: Math.max(1, Math.round(Number($("semilla").value) || 1))};
}

function recalcular() {
  detener();
  par = leer();
  const traza = [];
  const r = lnsFlujo(prob, par, generador(par.semilla), {traza});
  vista = [];
  for (const e of traza) {
    if (e.tipo === "inicio") { vista.push({fase: "inicio", e}); continue; }
    vista.push({fase: "destruir", e});
    e.pruebas.forEach((_, k) => vista.push({fase: "insertar", e, k}));
    vista.push({fase: "decidir", e});
  }
  $("nota-d").textContent = `Con δ = ${num(par.delta, 2)}, cada iteración retira d = max(1, ⌊8 · ${num(par.delta, 2)}⌋) = ${r.d} ${r.d === 1 ? "trabajo" : "trabajos"}.`;
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
function adelante() {
  if (s >= vista.length - 1) return false;
  if (!porIteracion) { s++; return true; }
  do s++; while (s < vista.length - 1 && vista[s].fase !== "decidir");
  return true;
}
function atras() {
  if (s === 0) return false;
  if (!porIteracion) { s--; return true; }
  do s--; while (s > 0 && vista[s].fase !== "decidir");
  return true;
}
function detener() { if (reloj) { clearInterval(reloj); reloj = null; } $("reproducir").textContent = "Reproducir"; }
function reproducir() {
  if (reloj) { detener(); return; }
  if (s >= vista.length - 1) s = 0;
  $("reproducir").textContent = "Pausa";
  reloj = setInterval(() => { if (!adelante()) detener(); pintar(); }, 1000 / VELOCIDADES[$("velocidad").value]);
}

// ----------------------------------------------------------------------
// Dibujo
// ----------------------------------------------------------------------
function fichas(sec, {apagar = [], marcar = null, hueco = null} = {}) {
  const partes = sec.map((j, k) => `<span class="gen ${apagar.includes(k) ? "atenuado" : ""} ${marcar === j ? "tramo" : ""}" style="background:${color(j)}">${j}</span>`);
  if (hueco !== null) partes.splice(hueco, 0, `<span class="gen" style="background:#fff;border:2px dashed #1a1a2e;width:18px"></span>`);
  return `<span class="cromosoma">${partes.join("")}</span>`;
}
const fila = (rotulo, contenido, nota = "") => `<div class="fila-cromosoma"><span class="rotulo">${rotulo}</span>${contenido}<span class="nota">${nota}</span></div>`;

function barrasPosiciones(prueba) {
  const cont = $("g-posiciones"); cont.replaceChildren(); cont.classList.add("grafico");
  const ancho = Math.max(300, cont.clientWidth || 600), alto = 170, m = {izq: 52, der: 10, arr: 10, aba: 34};
  const c = prueba.costos, y0 = Math.min(...c) - 15, y1 = Math.max(...c) + 5;
  const w = (ancho - m.izq - m.der) / c.length;
  const Y = (v) => m.arr + (1 - (v - y0) / (y1 - y0)) * (alto - m.arr - m.aba);
  const t = document.createElement("div"); t.className = "titulo-eje-y"; t.textContent = `Cmax si el trabajo ${prueba.trabajo} se inserta en cada posición`; cont.appendChild(t);
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto}, cont);
  for (const v of marcasLineales(y0, y1, 4)) {
    el("line", {x1: m.izq, x2: ancho - m.der, y1: Y(v), y2: Y(v), class: "rejilla"}, svg);
    el("text", {x: m.izq - 6, y: Y(v) + 4, "text-anchor": "end", class: "marca"}, svg).textContent = num(v, 0);
  }
  c.forEach((v, k) => {
    const x = m.izq + k * w + 3, elegido = k === prueba.posicion;
    el("rect", {x, y: Y(v), width: Math.max(w - 6, 2), height: alto - m.aba - Y(v), rx: 3, fill: elegido ? "#eb6834" : "#8fb6ea"}, svg);
    el("text", {x: x + (w - 6) / 2, y: Y(v) - 4, "text-anchor": "middle", class: "marca"}, svg).textContent = v;
    el("text", {x: x + (w - 6) / 2, y: alto - m.aba + 15, "text-anchor": "middle", class: "marca"}, svg).textContent = k;
  });
  el("text", {x: ancho - m.der, y: alto - 3, "text-anchor": "end", class: "etiqueta-eje"}, svg).textContent = "posición de inserción";
}

function pintar() {
  const {fase, e, k} = vista[s];
  let secGantt = e.sec, titulo = "Mejor secuencia", resaltar = null;
  if (fase === "inicio") {
    $("secuencias").innerHTML = fila("Mejor inicial", fichas(e.sec), `C<sub>max</sub> = ${e.cmax}`);
    $("g-posiciones").replaceChildren(); $("nota-posiciones").textContent = "";
  } else if (fase === "destruir") {
    $("secuencias").innerHTML = fila("x", fichas(e.antes, {apagar: e.posiciones}), `C<sub>max</sub> = ${e.cAntes}`) +
      fila("Retirados", fichas(e.retirados), "en el orden en que estaban") + fila("Parcial", fichas(e.parcial), `C<sub>max</sub> = ${prob.costo(e.parcial)}, sin los retirados`);
    $("g-posiciones").replaceChildren(); $("nota-posiciones").textContent = "";
    secGantt = e.parcial; titulo = "Secuencia parcial, sin los trabajos retirados";
  } else if (fase === "insertar") {
    const p = e.pruebas[k], despues = [...p.antes.slice(0, p.posicion), p.trabajo, ...p.antes.slice(p.posicion)];
    $("secuencias").innerHTML = fila("Antes", fichas(p.antes, {hueco: p.posicion}), `hueco: mejor posición para el trabajo ${p.trabajo}`) +
      fila("Después", fichas(despues, {marcar: p.trabajo}), `C<sub>max</sub> = ${p.cmax}`) +
      (k + 1 < e.pruebas.length ? fila("Faltan", fichas(e.retirados.slice(k + 1))) : "");
    barrasPosiciones(p);
    $("nota-posiciones").textContent = `En naranja, la posición elegida: la primera con el menor Cmax. La posición k pone el trabajo antes del que ocupa hoy la posición k.`;
    secGantt = despues; titulo = `Secuencia después de insertar el trabajo ${p.trabajo}`; resaltar = p.trabajo;
  } else {
    $("secuencias").innerHTML = fila("x", fichas(e.antes), `C<sub>max</sub> = ${e.cAntes}`) + fila("x'", fichas(e.sec), `C<sub>max</sub> = ${e.cmax}`);
    $("g-posiciones").replaceChildren(); $("nota-posiciones").textContent = "";
    secGantt = e.acepta ? e.sec : e.antes; titulo = e.acepta ? "Nueva mejor secuencia" : "La mejor secuencia no cambia";
  }
  const {inicios} = prob.programa(secGantt), cm = prob.costo(secGantt);
  gantt($("gantt"), {
    barras: secGantt.flatMap((j) => prob.p[j].map((d, m) => ({maquina: m, inicio: inicios[j][m], duracion: d, trabajo: j, etiqueta: `${j}`, resaltada: j === resaltar}))),
    M: prob.M, horizonte: Math.max(800, cm * 1.05), referencias: [{x: cm, texto: `Cmax = ${cm}`, clase: "referencia-cmax"}, {x: OPTIMO, texto: `óptimo ${OPTIMO}`, arriba: true}],
    infoBarra: (b) => `<div class="info-x">Trabajo ${b.trabajo}</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`,
  });
  $("titulo-gantt").textContent = titulo;

  const cMejor = fase === "decidir" && e.acepta ? e.cmax : fase === "inicio" ? e.cmax : e.cAntes;
  $("i-it").textContent = e.it === 0 ? "0" : `${e.it} de ${par.iteraciones}`;
  $("i-paso").textContent = {inicio: "soluciones iniciales", destruir: "destruir", insertar: `reparar: trabajo ${k + 1} de ${e.pruebas ? e.pruebas.length : 0}`, decidir: "aceptar o no"}[fase];
  $("i-mejor").textContent = cMejor;
  const activas = {inicio: [0], destruir: [2], insertar: [3, 4, 5], decidir: [6]}[fase];
  if (s === vista.length - 1) activas.push(7);
  [...$("seudocodigo").children].forEach((li, q) => li.classList.toggle("activa", activas.includes(q)));
  $("narracion").innerHTML = narrar(fase, e, k);

  const puntos = [];
  for (let r = 0; r <= s; r++) {
    const v = vista[r];
    if (v.fase === "inicio") puntos.push([0, v.e.cmax]);
    if (v.fase === "decidir") puntos.push([v.e.it, v.e.acepta ? v.e.cmax : v.e.cAntes]);
  }
  const g = graficoLineas($("g-mejor"), {
    series: [{nombre: "Mejor Cmax", color: "#1a1a2e", puntos}], alto: 170,
    x: {etiqueta: "iteración", dominio: [0, par.iteraciones]}, y: {etiqueta: "", dominio: [OPTIMO - 10, Math.max(800, ...puntos.map((p) => p[1]))]},
    referencias: [{y: OPTIMO, texto: "óptimo 686"}], formatoX: (v) => num(v, 0), formatoY: (v) => num(v, 0),
  });
  g.marcarX(e.it);
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= vista.length - 1;
}

function narrar(fase, e, k) {
  const cab = (t) => `<span class="fase">${t}</span>`;
  if (fase === "inicio") return cab("Inicio") + `Se generan ${par.iniciales} secuencias al azar y se toma la mejor, con C<sub>max</sub> = ${e.cmax}. En cada iteración se destruye y se repara esa mejor secuencia.`;
  if (fase === "destruir") return cab(`Iteración ${e.it} · destruir`) + `Se retiran ${e.retirados.length === 1 ? "el trabajo" : "los trabajos"} ${e.retirados.join(" y ")}, de las posiciones ${e.posiciones.join(" y ")}. Los demás conservan su orden, y la secuencia parcial tiene C<sub>max</sub> = ${prob.costo(e.parcial)}.`;
  if (fase === "insertar") {
    const p = e.pruebas[k];
    return cab(`Iteración ${e.it} · reparar`) + `Se prueba el trabajo ${p.trabajo} en las ${p.costos.length} posiciones de la secuencia, y el mejor C<sub>max</sub>, ${p.cmax}, se obtiene en la posición ${p.posicion}. ` +
      (k > 0 ? "Las pruebas ya incluyen los trabajos insertados antes." : "");
  }
  return cab(`Iteración ${e.it} · aceptar`) + (e.acepta ? `<span class="acepta">C<sub>max</sub>(x') = ${e.cmax} es menor que ${e.cAntes}</span>, así que x' pasa a ser la mejor secuencia.` + (e.cmax === OPTIMO ? " Es el óptimo." : "")
    : e.cmax === e.cAntes ? `C<sub>max</sub>(x') = ${e.cmax} empata con la mejor; como el criterio exige una mejora estricta, x no cambia.` : `<span class="rechaza">C<sub>max</sub>(x') = ${e.cmax} es mayor que ${e.cAntes}</span>, y x no cambia.`);
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["delta", "T", "ini", "semilla"]) $(id).addEventListener("change", recalcular);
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
$("leyenda-trabajos").innerHTML = Array.from({length: prob.n}, (_, j) => `<span><span class="muestra" style="background:${color(j)}"></span>trabajo ${j}</span>`).join("");

mostrarVelocidad();
recalcular();
avisarAltura();
