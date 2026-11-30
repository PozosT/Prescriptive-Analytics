// hormigas_pasada.js — página «Colonia de hormigas, hormiga por hormiga» (mochila).
import {generador, num, avisarAltura} from "./comun.js";
import {MOCHILA_10} from "./instancias.js";
import {colonia} from "./hormigas.js";
import {graficoLineas, mapaCalor} from "./graficos.js";

const inst = MOCHILA_10, n = inst.pesos.length;
const $ = (id) => document.getElementById(id);
const VELOCIDADES = [1, 2, 4, 8, 15, 30];
let pasos = [], par = null, s = 0, modo = "paso", reloj = null, tausPorIt = [];

function leer() {
  const real = (id, a, b, d) => { const v = Number($(id).value); return Number.isFinite(v) ? Math.min(Math.max(v, a), b) : d; };
  return {m: Math.round(real("m", 1, 10, 4)), alfa: real("alfa", 0, 5, 1), beta: real("beta", 0, 5, 2), rho: real("rho", 0.01, 1, 0.1),
    q0: real("q0", 0, 1, 0.5), iteraciones: Math.round(real("T", 1, 40, 8)), semilla: Math.max(1, Math.round(Number($("semilla").value) || 1))};
}

function recalcular() {
  detener();
  par = leer();
  pasos = [];
  colonia(inst, par, generador(par.semilla), {traza: pasos});
  tausPorIt = [pasos[0].tau, ...pasos.filter((p) => p.tipo === "actualizar").map((p) => p.tau)];
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación: por elección, por hormiga o por iteración
// ----------------------------------------------------------------------
const fin = {paso: () => true, hormiga: (p) => p.tipo === "hormiga" || p.tipo === "actualizar", iteracion: (p) => p.tipo === "actualizar"};
function adelante() {
  if (s >= pasos.length - 1) return false;
  do s++; while (s < pasos.length - 1 && !fin[modo](pasos[s]));
  return true;
}
function atras() {
  if (s === 0) return false;
  do s--; while (s > 0 && !fin[modo](pasos[s]));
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
// Dibujo
// ----------------------------------------------------------------------
function pintar() {
  const e = pasos[s];
  $("i-it").textContent = e.tipo === "inicio" ? "0" : e.tipo === "actualizar" ? `${e.it} · fin` : `${e.it} · ${e.hormiga + 1} de ${par.m}`;
  $("i-paso").textContent = {inicio: "antes de empezar", eleccion: e.explota ? "elección: explota" : "elección: explora", hormiga: "hormiga terminada", actualizar: "actualización de la feromona"}[e.tipo];
  $("i-mejor").textContent = e.mejor.valor ? `${e.mejor.valor}` : "—";
  const activas = {inicio: [0], eleccion: e.explota ? [4, 6] : [5, 6], hormiga: [2, 3], actualizar: [7, 8]}[e.tipo];
  if (s === pasos.length - 1) activas.push(9);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));
  pintarObjetos(e);
  pintarMochila(e);
  $("narracion").innerHTML = narrar(e);
  pintarHormigas(e);

  const itActual = e.tipo === "actualizar" ? e.it : e.it ? e.it - 1 : 0;
  // Las iteraciones futuras quedan en blanco, para no adelantar lo que va a pasar
  const visibles = tausPorIt.map((t, c) => (c <= itActual ? t : t.map(() => null)));
  mapaCalor($("calor"), {valores: visibles, maximo: 1, etiquetaFila: (f) => `${f}`, etiquetaColumnas: "iteración (filas: objetos)", marcar: itActual, titulo: "Feromona por objeto e iteración"});
  const mejores = [];
  for (let r = 0; r <= s; r++) if (pasos[r].tipo === "actualizar") mejores.push([pasos[r].it, pasos[r].mejor.valor]);
  const g = graficoLineas($("g-mejor"), {
    series: [{nombre: "Mejor mochila", color: "#1a1a2e", puntos: mejores}],
    alto: 200, x: {etiqueta: "iteración", dominio: [0, par.iteraciones]}, y: {etiqueta: "Valor", dominio: [200, inst.optimo + 10]},
    referencias: [{y: inst.optimo, texto: `óptimo ${inst.optimo}`}], formatoX: (v) => num(v, 0), formatoY: (v) => num(v, 0),
  });
  g.marcarX(itActual);
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= pasos.length - 1;
}

function pintarObjetos(e) {
  const tau = e.tipo === "actualizar" ? e.tau : e.tau, eta = e.eta;
  const prodAll = tau.map((t, j) => t ** par.alfa * eta[j] ** par.beta);
  const maxProd = Math.max(...prodAll);
  const dentro = e.tipo === "eleccion" ? e.solAntes : e.tipo === "hormiga" ? e.sol : [];
  const validos = e.tipo === "eleccion" ? e.validos : [];
  $("objetos").innerHTML = inst.pesos.map((w, j) => {
    const k = validos.indexOf(j), p = k >= 0 ? e.prob[k] : null;
    let estado = "", clase = "";
    if (e.tipo === "eleccion") {
      if (j === e.elegido) { estado = "elegido"; clase = "elegido"; }
      else if (dentro.includes(j)) { estado = "en la mochila"; clase = "dentro"; }
      else if (k < 0) { estado = "no cabe"; clase = "no-cabe"; }
      else estado = "cabe";
    } else if (e.tipo === "hormiga" && dentro.includes(j)) { estado = "en la mochila"; clase = "elegido"; }
    else if (e.tipo === "actualizar") estado = `depósito ${num(e.deposito[j], 2)}; antes ${num(e.antes[j], 2)}`;
    const barraTau = `<span class="barra-celda" style="width:${Math.round(40 * Math.min(tau[j], 1))}px"></span>${num(tau[j], 2)}`;
    const barraP = p !== null ? `<span class="barra-celda prob" style="width:${Math.round(40 * p)}px"></span>${num(p, 2)}` : "";
    return `<tr class="${clase}"><td>${j}</td><td>${w}</td><td>${inst.valores[j]}</td><td>${num(eta[j], 2)}</td><td style="text-align:left">${barraTau}</td><td>${num(prodAll[j] / maxProd, 2)}</td><td style="text-align:left">${barraP}</td><td>${estado}</td></tr>`;
  }).join("");
  $("nota-objetos").innerHTML = e.tipo === "actualizar"
    ? "La columna τ<sub>j</sub> ya tiene la feromona nueva; el estado muestra el depósito y la feromona anterior."
    : "La columna τ<sup>α</sup>η<sup>β</sup> está dividida por su máximo, para comparar los objetos. La probabilidad p<sub>j</sub> solo se calcula entre los objetos que caben.";
}

function pintarMochila(e) {
  let sol = [], nuevo = null, k = null;
  if (e.tipo === "eleccion") { sol = [...e.solAntes, e.elegido]; nuevo = e.elegido; k = e.hormiga; }
  else if (e.tipo === "hormiga") { sol = e.sol; k = e.hormiga; }
  const peso = sol.reduce((a, j) => a + inst.pesos[j], 0);
  $("titulo-mochila").textContent = k === null ? "Mochila" : `Mochila de la hormiga ${k + 1}`;
  $("capacidad").innerHTML = sol.map((j) => `<span class="${j === nuevo ? "nuevo" : ""}" style="width:${(100 * inst.pesos[j]) / inst.capacidad}%">${j}</span>`).join("");
  $("nota-capacidad").textContent = k === null ? `Capacidad ${inst.capacidad}.` : `Peso ${peso} de ${inst.capacidad}; valor ${sol.reduce((a, j) => a + inst.valores[j], 0)}. Cada bloque mide el peso del objeto.`;
}

function narrar(e) {
  const cab = (t) => `<span class="fase">${t}</span>`;
  if (e.tipo === "inicio") return cab("Inicio") + `Todos los objetos empiezan con feromona 0,5. La información heurística de cada objeto es su razón entre valor y peso, η<sub>j</sub> = v<sub>j</sub>/w<sub>j</sub>, que no cambia.`;
  if (e.tipo === "eleccion") {
    const k = e.validos.indexOf(e.elegido);
    let t = `La hormiga lleva ${e.pesoAntes} de ${inst.capacidad}, y caben ${e.validos.length === 1 ? "un objeto" : `${e.validos.length} objetos`} (${e.validos.join(", ")}). Se sortea u = ${num(e.u, 3)}. `;
    t += e.explota
      ? `Como u &lt; q<sub>0</sub> = ${num(par.q0, 2)}, la hormiga explota y toma el objeto de mayor τ<sup>α</sup>η<sup>β</sup>, el ${e.elegido}.`
      : `Como u ≥ q<sub>0</sub> = ${num(par.q0, 2)}, la hormiga explora: sortea r = ${num(e.r, 3)} y, con la ruleta de las probabilidades p<sub>j</sub>, elige el objeto ${e.elegido}, que tenía probabilidad ${num(e.prob[k], 2)}.`;
    return cab(`Iteración ${e.it} · hormiga ${e.hormiga + 1}`) + t;
  }
  if (e.tipo === "hormiga") {
    return cab(`Iteración ${e.it} · hormiga ${e.hormiga + 1}`) + `Ya no cabe ningún objeto. La mochila tiene los objetos ${[...e.sol].sort((a, b) => a - b).join(", ")}, con peso ${e.peso} y valor ${e.valor}. ` +
      (e.nuevoMejor ? `Es la mejor mochila encontrada hasta ahora${e.valor === inst.optimo ? ", y es óptima" : ""}.` : `La mejor sigue valiendo ${e.mejor.valor}.`);
  }
  const top = e.deposito.map((d, j) => [d, j]).sort((a, b) => b[0] - a[0]);
  const nadie = e.deposito.map((d, j) => (d === 0 ? j : -1)).filter((j) => j >= 0);
  return cab(`Iteración ${e.it} · actualización`) + `Cada objeto conserva el ${num(100 * (1 - par.rho), 0)} % de su feromona y suma ρ = ${num(par.rho, 2)} veces su depósito, que es la frecuencia con que lo eligieron las ${par.m} hormigas, ponderada por V<sub>k</sub>/V* con V* = ${e.mejor.valor}. ` +
    `El objeto ${top[0][1]} recibe el mayor depósito, ${num(top[0][0], 2)}. ` + (nadie.length ? `Ninguna hormiga eligió ${nadie.length === 1 ? "el objeto" : "los objetos"} ${nadie.join(", ")}, cuya feromona solo se evapora.` : "Todas las hormigas eligieron al menos una vez cada objeto.");
}

function pintarHormigas(e) {
  const sols = e.soluciones || [], vals = e.valores || [];
  $("hormigas").innerHTML = sols.length
    ? sols.map((sol, k) => `<tr><td>hormiga ${k + 1}</td><td>${[...sol].sort((a, b) => a - b).join(", ")}</td><td class="cifra-celda">${vals[k]}</td></tr>`).join("")
    : `<tr><td class="marca-texto">Todavía no termina ninguna hormiga en esta iteración.</td></tr>`;
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["m", "alfa", "beta", "rho", "q0", "T", "semilla"]) $(id).addEventListener("change", recalcular);
$("adelante").addEventListener("click", () => { detener(); adelante(); pintar(); });
$("atras").addEventListener("click", () => { detener(); atras(); pintar(); });
$("reiniciar").addEventListener("click", () => { detener(); s = 0; pintar(); });
$("reproducir").addEventListener("click", reproducir);
for (const [id, valor] of [["por-paso", "paso"], ["por-hormiga", "hormiga"], ["por-iteracion", "iteracion"]])
  $(id).addEventListener("click", () => { modo = valor; for (const b of ["por-paso", "por-hormiga", "por-iteracion"]) $(b).setAttribute("aria-pressed", b === id); });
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
