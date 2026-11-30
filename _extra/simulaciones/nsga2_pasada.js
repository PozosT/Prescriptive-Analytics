// nsga2_pasada.js — página «NSGA-II, generación por generación» (portafolio del capítulo 14).
import {generador, num, avisarAltura} from "./comun.js";
import {PORTAFOLIO} from "./instancias.js";
import {Portafolio, nsga2, hipervolumen} from "./nsga2.js";
import {dispersion} from "./graficos.js";

const prob = new Portafolio(PORTAFOLIO);
const $ = (id) => document.getElementById(id);
const VELOCIDADES = [1, 2, 4, 8, 15, 30];
const COLOR_FRENTE = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"], GRIS = "#a9a8a3";
const colorRango = (r) => (r < COLOR_FRENTE.length ? COLOR_FRENTE[r] : GRIS);
let pasos = [], par = null, s = 0, porGeneracion = false, reloj = null, dominio = null;

function leer() {
  const real = (id, a, b, d) => { const v = Number($(id).value); return Number.isFinite(v) ? Math.min(Math.max(v, a), b) : d; };
  let N = Math.round(real("N", 4, 30, 10)); if (N % 2) N++;
  return {N, generaciones: Math.round(real("G", 1, 40, 10)), pc: real("pc", 0, 1, 0.9), pm: real("pm", 0, 1, 0.1), sigma: real("sigma", 0, 1, 0.1),
    semilla: Math.max(1, Math.round(Number($("semilla").value) || 1))};
}

function recalcular() {
  detener();
  par = leer();
  pasos = [];
  nsga2(prob, par, generador(par.semilla), {traza: pasos});
  // Ejes fijos para toda la corrida, ajustados a los portafolios que aparecen; el frente exacto se recorta
  const todos = pasos.flatMap((e) => (e.R || e.pob).map((p) => p.f));
  // Se agrega la parte del frente exacto que cae en el rango de riesgo de los portafolios, y su extremo de menor riesgo
  const vmin = Math.min(...todos.map((f) => f[1])), vmax = Math.max(...todos.map((f) => f[1]));
  const frenteVisible = prob.frente.filter(([, v], k) => k === 0 || (v >= vmin && v <= vmax)).map(([r, v]) => [-r, v]);
  todos.push(...frenteVisible);
  const xs = todos.map((f) => f[1]), ys = todos.map((f) => -f[0]);
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  dominio = [[ax - (bx - ax) * 0.04, bx + (bx - ax) * 0.04], [ay - (by - ay) * 0.05, by + (by - ay) * 0.05]];
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
function adelante() {
  if (s >= pasos.length - 1) return false;
  if (!porGeneracion) { s++; return true; }
  do s++; while (s < pasos.length - 1 && pasos[s].tipo !== "seleccion");
  return true;
}
function atras() {
  if (s === 0) return false;
  if (!porGeneracion) { s--; return true; }
  do s--; while (s > 0 && pasos[s].tipo !== "seleccion");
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
const pct = (v) => `${num(100 * v, 1)} %`;
const ret = (p) => -p.f[0], rie = (p) => p.f[1];
const infoPunto = (p, k, extra = "") => `<div class="info-x">Portafolio ${k}</div><div>rendimiento ${num(ret(p), 4)}, riesgo ${num(rie(p), 5)}</div><div>pesos ${p.w.map((x) => num(x, 2)).join(" · ")}</div>${extra}`;
const hvDe = (pob) => hipervolumen(pob.filter((p) => p.rango === 0).map((p) => p.f), prob.ref) / prob.hvFrente;

function pintar() {
  const e = pasos[s];
  let puntos = [], rects = [], titulo = "", tabla = [];
  const curva = prob.frente.map(([r, v]) => [v, r]);
  if (e.tipo === "inicio" || e.tipo === "pareja") {
    const pob = e.pob;
    const elegidos = e.tipo === "pareja" ? e.torneos.flatMap(([a, b]) => [a, b]) : [];
    const ganadores = e.tipo === "pareja" ? e.torneos.map((t) => t[2]) : [];
    puntos = pob.map((p, k) => ({x: rie(p), y: ret(p), color: colorRango(p.rango), anillo: ganadores.includes(k), hueco: elegidos.includes(k) && !ganadores.includes(k), etiqueta: elegidos.includes(k) ? k : undefined,
      info: infoPunto(p, k, `<div>frente ${p.rango + 1}, apiñamiento ${num(p.apin, 3)}</div>`)}));
    if (e.tipo === "pareja") {
      const hijos = [...e.previos, ...e.hijos];
      puntos.push(...hijos.map((h, k) => ({x: rie(h), y: ret(h), color: k >= e.previos.length ? "#1a1a2e" : "#6f6e6a", forma: "triangulo", info: infoPunto(h, `hijo ${k}`)})));
    }
    titulo = e.tipo === "inicio" ? "Población inicial P, coloreada por frente" : `Generación ${e.gen}: población P y los hijos Q que se van formando (triángulos)`;
    tabla = pob.map((p, k) => ({k, origen: "P", p, frente: p.rango, apin: p.apin, marca: ganadores.includes(k) ? "gana un torneo" : elegidos.includes(k) ? "compite" : ""}));
  } else {
    const R = e.R, sobrevive = new Set(e.sobreviven), corte = e.corte;
    const enCorte = corte ? new Set(corte.miembros) : new Set();
    puntos = R.map((p, k) => ({x: rie(p), y: ret(p), color: colorRango(p.rango), forma: e.origen[k] === "hijo" ? "triangulo" : "circulo",
      tachado: e.tipo === "seleccion" && !sobrevive.has(k), hueco: e.tipo === "seleccion" && !sobrevive.has(k),
      info: infoPunto(p, k, `<div>${e.origen[k]}, frente ${p.rango + 1}, apiñamiento ${num(e.apins[k], 3)}</div>`)}));
    if (e.tipo === "seleccion" && corte)
      for (const k of corte.miembros) {
        const v = e.vecinosCorte[k][0];
        if (!v || !Number.isFinite(e.apins[k])) continue;
        const [a, b] = v.map((i) => R[i]);
        rects.push({x0: rie(a), x1: rie(b), y0: ret(a), y1: ret(b), color: corte.entran.includes(k) ? "#1baf7a" : "#b42318", opacidad: 0.08});
      }
    titulo = e.tipo === "frentes" ? `Generación ${e.gen}: R = P ∪ Q ordenada por frentes (triángulos: hijos)` : `Generación ${e.gen}: selección de la nueva población (tachados: los que salen)`;
    tabla = R.map((p, k) => ({k, origen: e.origen[k] === "padre" ? "P" : "Q", p, frente: p.rango, apin: e.apins[k], marca: e.tipo === "seleccion" ? (sobrevive.has(k) ? (enCorte.has(k) ? "entra por apiñamiento" : "entra") : "sale") : ""}))
      .sort((a, b) => a.frente - b.frente || b.apin - a.apin);
  }
  dispersion($("espacio"), {puntos, curva, rectangulos: rects, dominio, etiquetaX: "riesgo (varianza)", etiquetaY: "Rendimiento esperado",
    formatoX: (v) => num(v, 4), formatoY: (v) => num(v, 3), alto: 360});
  $("titulo-espacio").textContent = titulo;
  const nFr = Math.max(...(e.R || e.pob).map((p) => p.rango)) + 1;
  $("leyenda").innerHTML = Array.from({length: Math.min(nFr, 4)}, (_, r) => `<span><span class="muestra" style="background:${COLOR_FRENTE[r]}"></span>frente ${r + 1}</span>`).join("") +
    (nFr > 4 ? `<span><span class="muestra" style="background:${GRIS}"></span>frentes 5 en adelante</span>` : "") +
    `<span><svg width="22" height="8"><line x1="1" x2="21" y1="4" y2="4" stroke="#1a1a2e" stroke-width="1.5" stroke-dasharray="5 3"/></svg>frente exacto</span><span>● padres · ▲ hijos</span>`;

  $("i-gen").textContent = e.gen === 0 ? "0" : `${e.gen} de ${par.generaciones}`;
  $("i-paso").textContent = {inicio: "población inicial", pareja: "un par de hijos", frentes: "frentes de R", seleccion: "selección"}[e.tipo];
  const pobActual = e.tipo === "seleccion" ? e.sobreviven.map((k) => e.R[k]) : e.pob || e.R.slice(0, par.N);
  $("i-hv").textContent = pct(hvDe(pobActual));
  const activas = {inicio: [0], pareja: [2], frentes: [3], seleccion: [4, 5]}[e.tipo];
  if (s === pasos.length - 1) activas.push(6);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));
  $("narracion").innerHTML = narrar(e);
  $("titulo-tabla").textContent = e.R ? "R = P ∪ Q" : "Población P";
  $("tabla").innerHTML = tabla.map((t) => `<tr class="${t.marca === "sale" ? "" : t.marca.startsWith("entra por") || t.marca === "gana un torneo" ? "activo" : ""}"><td>${t.origen}${t.k}</td><td>${num(ret(t.p), 4)}</td><td>${num(rie(t.p), 5)}</td><td>${t.frente + 1}</td><td>${t.apin === undefined ? "—" : Number.isFinite(t.apin) ? num(t.apin, 3) : "∞"}</td><td style="text-align:left">${t.marca}</td></tr>`).join("");
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= pasos.length - 1;
}

function narrar(e) {
  const cab = (t) => `<span class="fase">${t}</span>`;
  if (e.tipo === "inicio") {
    const n1 = e.pob.filter((p) => p.rango === 0).length;
    return cab("Inicio") + `La población inicial tiene ${e.pob.length} portafolios con pesos al azar. ${n1 === 1 ? "Uno de ellos no está dominado" : `${n1} de ellos no están dominados`} y forma${n1 === 1 ? "" : "n"} el primer frente. Ninguno está sobre el frente exacto, la línea punteada.`;
  }
  if (e.tipo === "pareja") {
    const t = e.torneos.map(([a, b, g], k) => {
      const A = e.pob[a], B = e.pob[b];
      const porque = A.rango !== B.rango ? `porque está en un frente mejor (${e.pob[g].rango + 1})` : `porque los dos están en el frente ${A.rango + 1} y tiene mayor apiñamiento`;
      return `en el torneo ${k + 1} compiten ${a} y ${b} y gana ${g}, ${porque}`;
    });
    const cr = e.cruza ? `Con α = ${num(e.alfa, 2)}, el cruce aritmético da dos hijos que son combinaciones de los pesos de los padres.` : "No hay cruce, y los hijos son copias de los padres.";
    const mu = e.mutados.map((c, k) => (c.length ? `el hijo ${k + 1} muta ${c.length === 1 ? "un peso" : `${c.length} pesos`}` : `el hijo ${k + 1} no muta`)).join(" y ");
    return cab(`Generación ${e.gen} · hijos`) + `${t.join("; ")}. ${cr} Después ${mu}. Los hijos son los triángulos negros.`;
  }
  const tam = e.frentes.map((f) => f.length);
  if (e.tipo === "frentes")
    return cab(`Generación ${e.gen} · frentes`) + `Los ${e.R.length} portafolios de R = P ∪ Q se reparten en ${tam.length} frentes, de ${tam.join(", ")} portafolios. Un portafolio está en el frente k + 1 si solo lo dominan portafolios de los frentes 1 a k.`;
  const c = e.corte;
  let txt = "";
  if (!c) txt = `Los frentes completos llenan exactamente los ${par.N} cupos.`;
  else {
    const completos = c.frente, ocupados = par.N - c.entran.length;
    txt = (completos === 1 ? `El frente 1 entra completo, con ${ocupados} portafolios. ` : completos === 2 ? `Los frentes 1 y 2 entran completos, con ${ocupados} portafolios. ` : completos > 2 ? `Los frentes 1 a ${completos} entran completos, con ${ocupados} portafolios. ` : "") +
      (c.entran.length ? `El frente ${c.frente + 1} tiene ${c.miembros.length} portafolios y solo caben ${c.entran.length}, así que entran los de mayor distancia de apiñamiento. Los rectángulos muestran, para cada portafolio interior del frente, el espacio hasta sus dos vecinos; los extremos tienen apiñamiento infinito y siempre entran.`
        : `Con eso ya se completan los ${par.N} cupos, y el frente ${c.frente + 1} y los siguientes salen enteros.`);
  }
  return cab(`Generación ${e.gen} · selección`) + txt;
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["N", "G", "pc", "pm", "sigma", "semilla"]) $(id).addEventListener("change", recalcular);
$("adelante").addEventListener("click", () => { detener(); adelante(); pintar(); });
$("atras").addEventListener("click", () => { detener(); atras(); pintar(); });
$("reiniciar").addEventListener("click", () => { detener(); s = 0; pintar(); });
$("reproducir").addEventListener("click", reproducir);
const fijarModo = (f) => { porGeneracion = f; $("por-paso").setAttribute("aria-pressed", !f); $("por-generacion").setAttribute("aria-pressed", f); };
$("por-paso").addEventListener("click", () => fijarModo(false));
$("por-generacion").addEventListener("click", () => fijarModo(true));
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
