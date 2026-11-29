// recocido_pasada.js — página «Recocido simulado, iteración por iteración».
import {viajero10, generador, empeoramientoPromedio, temperaturaPara, num, numSig, avisarAltura} from "./comun.js";
import {OPTIMO_10} from "./instancias.js";
import {trazarPasada} from "./recocido.js";
import {graficoLineas, mapaRecorrido, el} from "./graficos.js";

const prob = viajero10();
const $ = (id) => document.getElementById(id);
const FASES = ["Propuesta", "Evaluación", "Decisión", "Actualización"];
const VELOCIDADES = [1, 2, 4, 8, 15, 30, 60];   // pasos por segundo

let traza = null, par = null, xMaxAceptacion = 10, t = 0, fase = 3, porFase = true, reloj = null;
let gCosto = null, gTemp = null;

// ----------------------------------------------------------------------
// Parámetros y corrida
// ----------------------------------------------------------------------
function leerParametros() {
  const T0 = Math.max(Number($("T0").value) || 100, 1e-3);
  const alfa = Math.min(Math.max(Number($("alfa").value) || 0.985, 0.5), 0.99999);
  const N = Math.min(Math.max(Math.round(Number($("N").value) || 300), 10), 2000);
  const semilla = Math.max(Math.round(Number($("semilla").value) || 1), 1);
  return {T0, alfa, iteraciones: N, semilla};
}

function recalcular() {
  detener();
  par = leerParametros();
  traza = trazarPasada(prob, par);
  // Eje fijo para la curva de aceptación: así se ve cómo se encoge al bajar T
  const peor = Math.max(...traza.registros.map((r) => r.dE));
  xMaxAceptacion = Math.max(10, Math.ceil(peor / 10) * 10);
  // Calibración del capítulo 7 desde la misma ruta inicial, con otro generador para no alterar la corrida
  const az = generador(par.semilla + 7919);
  const dMas = empeoramientoPromedio(prob, traza.inicial.x, az, 100);
  const Tfin = par.T0 * par.alfa ** par.iteraciones;
  $("nota-parametros").innerHTML =
    `Con estos valores la temperatura termina en T = T₀·α<sup>N</sup> = ${numSig(Tfin)}. ` +
    `Desde esta ruta inicial, los empeoramientos de 100 vecinos al azar promedian Δ̄⁺ = ${num(dMas)}; ` +
    `la calibración del capítulo 7 (aceptarlos con probabilidad 0,8 al comienzo y 0,01 al final) sugiere T₀ ≈ ${num(temperaturaPara(dMas, 0.8), 0)} y T final ≈ ${num(temperaturaPara(dMas, 0.01), 1)}.`;
  t = 0; fase = 3;
  dibujarGraficosFijos(par);
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
const N = () => traza.registros.length;
function adelante() {
  if (t === 0) { t = 1; fase = porFase ? 0 : 3; return true; }
  if (porFase && fase < 3) { fase++; return true; }
  if (t >= N()) return false;
  t++; fase = porFase ? 0 : 3; return true;
}
function atras() {
  if (t === 0) return false;
  if (porFase && fase > 0) { fase--; return true; }
  if (t === 1) { t = 0; fase = 3; return true; }
  t--; fase = 3; return true;
}
function detener() { if (reloj) { clearInterval(reloj); reloj = null; } $("reproducir").textContent = "Reproducir"; }
function reproducir() {
  if (reloj) { detener(); return; }
  if (t >= N() && fase === 3) { t = 0; fase = 3; }
  $("reproducir").textContent = "Pausa";
  reloj = setInterval(() => { if (!adelante()) detener(); pintar(); }, 1000 / VELOCIDADES[$("velocidad").value]);
}

// ----------------------------------------------------------------------
// Dibujo
// ----------------------------------------------------------------------
function estado() {
  if (t === 0) return {r: null, x: traza.inicial.x, fx: traza.inicial.fx, mejor: traza.inicial.mejor, fMejor: traza.inicial.fMejor, T: traza.inicial.T};
  const r = traza.registros[t - 1];
  const e = fase === 3 ? r.despues : r.antes;
  return {r, ...e, Tusada: r.antes.T};
}

function pintar() {
  const s = estado(), r = s.r, verMejor = $("ver-mejor").checked;
  // Mapa
  let sale = [], entra = [], extremos = [];
  if (r && fase < 3) {
    const {a, b, c, e} = r.ext;
    sale = [[a, b], [c, e]]; entra = [[a, c], [b, e]]; extremos = [a, b, c, e];
  } else if (r && fase === 3 && r.acepta) {
    const {a, b, c, e} = r.ext;
    entra = [[a, c], [b, e]];
  }
  mapaRecorrido($("mapa"), prob.coord, {ruta: s.x, sale, entra, extremos, mejor: verMejor ? s.mejor : null});

  // Indicadores
  $("i-iter").textContent = `${t} de ${N()}`;
  $("i-fase").textContent = t > 0 ? `fase: ${FASES[fase].toLowerCase()}` : "antes de empezar";
  $("i-T").textContent = numSig(r && fase < 3 ? r.antes.T : s.T);
  $("i-f").textContent = num(s.fx);
  $("i-mejor").textContent = num(s.fMejor);

  // Seudocódigo
  const lineas = $("seudocodigo").children;
  const activas = t === 0 ? [0] : fase === 0 ? [2] : fase === 1 ? [3] : fase === 2 ? [4] : r.acepta ? [5, 6, 7] : [7];
  if (t === N() && fase === 3) activas.push(8);
  [...lineas].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));

  $("narracion").innerHTML = narrar(s);
  pintarAceptacion(s);
  pintarTrayectoria();
  pintarTraza();
  $("atras").disabled = t === 0;
  $("adelante").disabled = t >= N() && fase === 3;
}

function narrar(s) {
  const r = s.r, d = prob.d;
  if (!r) return `<span class="fase">Inicio</span>Se parte de un recorrido aleatorio de longitud ${num(s.fx)}, que es también la mejor solución conocida. La temperatura inicial es T₀ = ${numSig(s.T)}. Avance para ver la primera iteración.`;
  const {a, b, c, e} = r.ext, [i, j] = r.mov;
  const encabezado = `<span class="fase">Iteración ${r.t} · ${FASES[fase]}</span>`;
  if (fase === 0)
    return encabezado + `Se sortean las posiciones i = ${i} y j = ${j} del recorrido, de modo que a = ${a}, b = ${b}, c = ${c} y e = ${e}. ` +
      `Salen los arcos ${a}–${b} y ${c}–${e} y entrarían ${a}–${c} y ${b}–${e}; el tramo de la ciudad ${b} a la ${c} se recorrería al revés.`;
  if (fase === 1) {
    const tipo = r.dE < -1e-9 ? "más corto" : r.dE > 1e-9 ? "más largo" : "igual de largo";
    return encabezado + `<span class="formula">ΔE = d(${a},${c}) + d(${b},${e}) − d(${a},${b}) − d(${c},${e}) = ${num(d[a][c])} + ${num(d[b][e])} − ${num(d[a][b])} − ${num(d[c][e])} = ${num(r.dE)}</span>. ` +
      `El vecino es ${tipo} que el recorrido actual.`;
  }
  if (fase === 2) {
    if (r.dE < 0) return encabezado + `Como ΔE &lt; 0, el vecino mejora el recorrido y <span class="acepta">se acepta</span> sin sortear nada.`;
    return encabezado + `Como ΔE ≥ 0, se calcula <span class="formula">p = e^(−${num(r.dE)}/${numSig(r.antes.T)}) = ${num(r.p, 3)}</span> y se sortea u, uniforme entre 0 y 1: u = ${num(r.u, 3)}. ` +
      (r.acepta ? `Como u &lt; p, el empeoramiento <span class="acepta">se acepta</span>.` : `Como u ≥ p, el vecino <span class="rechaza">se rechaza</span>.`);
  }
  const enfria = `La temperatura baja a T = ${String(par.alfa).replace(".", ",")} · ${numSig(r.antes.T)} = ${numSig(r.despues.T)}.`;
  if (!r.acepta) return encabezado + `El recorrido no cambia. ${enfria}`;
  return encabezado + `El recorrido pasa a medir ${num(r.despues.fx)}. ` +
    (r.nuevoMejor ? `Es el mejor encontrado hasta ahora, así que x* ← x. ` : r.dE >= 0 ? `La mejor solución sigue siendo la de ${num(r.despues.fMejor)}, porque se aceptó un empeoramiento. ` : `No mejora la mejor solución, que mide ${num(r.despues.fMejor)}. `) +
    enfria + (Math.abs(r.despues.fx - OPTIMO_10) < 0.005 ? " Este recorrido es el óptimo." : "");
}

function pintarAceptacion(s) {
  const r = s.r, T = r && fase < 3 ? r.antes.T : s.T;
  const dE = r && fase >= 1 ? r.dE : null;
  const xMax = xMaxAceptacion;
  const puntos = Array.from({length: 121}, (_, k) => { const x = (k / 120) * xMax; return [x, Math.exp(-x / T)]; });
  const refs = r && fase >= 2 && r.u !== null ? [{y: r.u, texto: `u = ${num(r.u, 3)}`}] : [];
  const g = graficoLineas($("g-aceptacion"), {
    series: [{nombre: `T = ${numSig(T)}`, color: "#1a1a2e", puntos}],
    alto: 200, x: {etiqueta: "ΔE", dominio: [0, xMax]}, y: {etiqueta: "p = e^(−ΔE/T)", dominio: [0, 1.02]}, referencias: refs,
    formatoX: (v) => num(v, xMax < 10 ? 1 : 0), formatoY: (v, info) => num(v, info ? 3 : 1),
  });
  let nota = `Curva de la regla de Metropolis con la temperatura actual, T = ${numSig(T)}. `;
  if (dE !== null && dE >= 0) {
    const p = Math.exp(-dE / T);
    el("line", {x1: g.X(dE), x2: g.X(dE), y1: g.Y(0), y2: g.Y(p), stroke: "#eb6834", "stroke-width": 1.5, "stroke-dasharray": "3 3"}, g.svg);
    el("circle", {cx: g.X(dE), cy: g.Y(p), r: 6, fill: "#eb6834", stroke: "#fff", "stroke-width": 2}, g.svg);
    nota += `El punto naranja es el vecino propuesto (ΔE = ${num(dE)}, p = ${num(p, 3)}).` + (refs.length ? " Se acepta si u queda por debajo del punto." : "");
  } else if (dE !== null) nota += `El vecino propuesto mejora (ΔE = ${num(dE)} &lt; 0) y se acepta siempre, sin usar la curva.`;
  else nota += "Para un mismo empeoramiento ΔE, la probabilidad de aceptarlo cae a medida que la temperatura baja; el eje horizontal llega hasta el mayor ΔE de la corrida.";
  $("nota-aceptacion").innerHTML = nota;
}

function dibujarGraficosFijos(par) {
  const temps = [[0, traza.inicial.T], ...traza.registros.map((r) => [r.t, r.despues.T])];
  gTemp = graficoLineas($("g-temperatura"), {
    series: [{nombre: "Temperatura", color: "#52514e", puntos: temps}],
    alto: 120, x: {etiqueta: "iteración t", dominio: [0, par.iteraciones]}, y: {etiqueta: "Temperatura T"},
    formatoX: (v) => num(v, 0), formatoY: (v, info) => (info ? numSig(v) : num(v, v > 0 && v < 10 ? 1 : 0)),
  });
}

function pintarTrayectoria() {
  const hasta = fase === 3 ? t : t - 1;
  const act = [[0, traza.inicial.fx]], mej = [[0, traza.inicial.fMejor]];
  for (let k = 0; k < hasta; k++) { const r = traza.registros[k]; act.push([r.t, r.despues.fx]); mej.push([r.t, r.despues.fMejor]); }
  const todos = [traza.inicial.fx, ...traza.registros.map((r) => r.despues.fx), OPTIMO_10];
  gCosto = graficoLineas($("g-costo"), {
    series: [
      {nombre: "Longitud actual f(x)", color: "#9a9893", puntos: act, ancho: 1.5},
      {nombre: "Mejor longitud f(x*)", color: "#1a1a2e", puntos: mej, ancho: 2},
    ],
    alto: 190, x: {etiqueta: "iteración t", dominio: [0, N()]}, y: {etiqueta: "Longitud del recorrido", dominio: [Math.min(...todos) - 10, Math.max(...todos) + 10]},
    referencias: [{y: OPTIMO_10, texto: "óptimo 223,07"}],
    formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  gCosto.marcarX(t);
  gTemp.marcarX(t);
}

function pintarTraza() {
  const filas = [];
  const ultimo = t;
  for (let k = Math.max(1, ultimo - 7); k <= ultimo; k++) {
    const r = traza.registros[k - 1], esActual = k === t;
    const ve = (f) => !esActual || fase >= f;   // ¿ya se conoce el dato en esta fase?
    const celdas = [
      k, ve(0) ? `(${r.mov[0]}, ${r.mov[1]})` : "", ve(1) ? num(r.dE) : "", numSig(r.antes.T),
      ve(2) && r.u !== null ? num(r.p, 3) : "", ve(2) && r.u !== null ? num(r.u, 3) : "",
      ve(2) ? (r.acepta ? "sí" : "no") : "", ve(3) ? num(r.despues.fx) : "", ve(3) ? num(r.despues.fMejor) : "",
    ];
    filas.push(`<tr class="${esActual ? "actual" : ""}">${celdas.map((c, m) => `<td class="${m === 6 && c ? (c === "sí" ? "si" : "no") : ""}">${c}</td>`).join("")}</tr>`);
  }
  $("traza").innerHTML = filas.length ? filas.join("") : `<tr><td colspan="9" style="text-align:left;color:var(--tinta-2)">Todavía no hay iteraciones.</td></tr>`;
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["T0", "alfa", "N", "semilla"]) $(id).addEventListener("change", recalcular);
$("adelante").addEventListener("click", () => { detener(); adelante(); pintar(); });
$("atras").addEventListener("click", () => { detener(); atras(); pintar(); });
$("reiniciar").addEventListener("click", () => { detener(); t = 0; fase = 3; pintar(); });
$("reproducir").addEventListener("click", reproducir);
$("ver-mejor").addEventListener("change", pintar);
const fijarModo = (f) => { porFase = f; $("por-fase").setAttribute("aria-pressed", f); $("por-iteracion").setAttribute("aria-pressed", !f); if (!f && t > 0) fase = 3; pintar(); };
$("por-fase").addEventListener("click", () => fijarModo(true));
$("por-iteracion").addEventListener("click", () => fijarModo(false));
const mostrarVelocidad = () => { $("velocidad-valor").textContent = `${VELOCIDADES[$("velocidad").value]} pasos por segundo`; };
$("velocidad").addEventListener("input", () => { mostrarVelocidad(); if (reloj) { detener(); reproducir(); } });
document.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "INPUT") return;
  if (ev.key === "ArrowRight") { detener(); adelante(); pintar(); ev.preventDefault(); }
  else if (ev.key === "ArrowLeft") { detener(); atras(); pintar(); ev.preventDefault(); }
  else if (ev.key === " ") { reproducir(); ev.preventDefault(); }
});
let anchoPrevio = window.innerWidth;
window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - anchoPrevio) > 20) { anchoPrevio = window.innerWidth; dibujarGraficosFijos(leerParametros()); pintar(); } });
if (window.parent === window) $("abrir").style.display = "none";

mostrarVelocidad();
recalcular();
avisarAltura();
