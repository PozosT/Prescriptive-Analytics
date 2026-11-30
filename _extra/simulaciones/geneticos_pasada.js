// geneticos_pasada.js — página «Algoritmo genético, generación por generación» (taller de flujo).
import {generador, num, avisarAltura} from "./comun.js";
import {FLUJO_20x5} from "./instancias.js";
import {TallerFlujo, algoritmoGenetico, CRUCES, MUTACIONES} from "./flujo.js";
import {graficoLineas, gantt, COLORES_TRABAJOS} from "./graficos.js";

const prob = new TallerFlujo(FLUJO_20x5.slice(0, 6)), OPTIMO = 588;
const $ = (id) => document.getElementById(id);
const VELOCIDADES = [1, 2, 4, 8, 15, 30];
let pasos = [], par = null, yMax = 760, s = 0, porGeneracion = false, reloj = null;

function leer() {
  const ent = (id, a, b, d) => Math.min(Math.max(Math.round(Number($(id).value) || d), a), b);
  const real = (id, d) => { const v = Number($(id).value); return Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : d; };
  let tam = ent("tam", 4, 12, 6); if (tam % 2) tam++;
  return {tam, pc: real("pc", 0.9), pm: real("pm", 0.3), cruce: $("cruce").value, mutacion: $("mutacion").value,
    elitismo: $("elitismo").checked, G: ent("G", 2, 40, 10), semilla: Math.max(1, Math.round(Number($("semilla").value) || 1))};
}

function recalcular() {
  detener();
  par = leer();
  pasos = [];
  algoritmoGenetico(prob, {tam: par.tam, pc: par.pc, pm: par.pm, cruce: par.cruce, mutacion: par.mutacion, elitismo: par.elitismo,
    presupuesto: 1e9, azar: generador(par.semilla), generaciones: par.G, traza: pasos});
  yMax = Math.max(...pasos.filter((p) => p.tipo === "inicio" || p.tipo === "reemplazo").map((p) => p.poblacion.reduce((a, i) => a + i.c, 0) / p.poblacion.length)) + 10;
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
function adelante() {
  if (s >= pasos.length - 1) return false;
  if (!porGeneracion) { s++; return true; }
  do s++; while (s < pasos.length - 1 && pasos[s].tipo !== "reemplazo");
  return true;
}
function atras() {
  if (s === 0) return false;
  if (!porGeneracion) { s--; return true; }
  do s--; while (s > 0 && pasos[s].tipo !== "reemplazo");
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
const color = (j) => COLORES_TRABAJOS[j % COLORES_TRABAJOS.length];
function cromosoma(x, {tramo = null, mutadas = [], atenuar = []} = {}) {
  return `<span class="cromosoma">${x.map((j, k) => {
    const clases = ["gen"];
    if (tramo && k >= tramo[0] && k <= tramo[1]) clases.push("tramo");
    if (mutadas.includes(k)) clases.push("mutado");
    if (atenuar.includes(k)) clases.push("atenuado");
    return `<span class="${clases.join(" ")}" style="background:${color(j)}">${j}</span>`;
  }).join("")}</span>`;
}
const posiciones = (n) => `<span class="posiciones">${Array.from({length: n}, (_, k) => `<span>${k}</span>`).join("")}</span>`;
const mejorHasta = () => { let m = pasos[0].mejor; for (let r = 0; r <= s; r++) if (pasos[r].mejor && pasos[r].mejor.c <= m.c) m = pasos[r].mejor; return m; };

function pintar() {
  const e = pasos[s], mejor = mejorHasta();
  $("i-gen").textContent = e.gen === 0 ? "0" : `${e.gen} de ${par.G}`;
  $("i-paso").textContent = {inicio: "población inicial", seleccion: "selección", cruce: "cruce", mutacion: "mutación y evaluación", reemplazo: "reemplazo"}[e.tipo];
  $("i-mejor").textContent = mejor.c;
  const activas = {inicio: [0], seleccion: [4], cruce: [e.cruza ? 5 : 6], mutacion: [7], reemplazo: [8]}[e.tipo];
  if (s === pasos.length - 1) activas.push(9);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));

  pintarPoblacion(e);
  pintarCruce(e);
  $("narracion").innerHTML = narrar(e, mejor);

  // Programa: el primer hijo recién evaluado, o el mejor individuo encontrado
  const sel = e.tipo === "mutacion" && e.mutados.length ? {x: e.mutados[0].x, c: e.mutados[0].c, t: "del primer hijo recién evaluado"} : {x: mejor.x, c: mejor.c, t: "del mejor individuo encontrado"};
  const {inicios} = prob.programa(sel.x);
  gantt($("gantt"), {
    barras: sel.x.flatMap((j) => prob.p[j].map((d, m) => ({maquina: m, inicio: inicios[j][m], duracion: d, trabajo: j, etiqueta: `${j}`}))),
    M: prob.M, horizonte: Math.max(sel.c, OPTIMO) * 1.08, referencias: [{x: sel.c, texto: `Cmax = ${sel.c}`, clase: "referencia-cmax"}, {x: OPTIMO, texto: `óptimo ${OPTIMO}`, arriba: true}],
    infoBarra: (b) => `<div class="info-x">Trabajo ${b.trabajo}</div><div>máquina ${b.maquina}, de ${b.inicio} a ${b.inicio + b.duracion}</div>`,
  });
  $("titulo-gantt").textContent = `Programa ${sel.t}`;

  const mejorG = [], mediaG = [];
  for (let r = 0; r <= s; r++) {
    const p = pasos[r];
    if (p.tipo === "inicio" || p.tipo === "reemplazo") {
      mejorG.push([p.gen, Math.min(...p.poblacion.map((i) => i.c))]);
      mediaG.push([p.gen, p.poblacion.reduce((a, i) => a + i.c, 0) / p.poblacion.length]);
    }
  }
  const g = graficoLineas($("g-evolucion"), {
    series: [{nombre: "Media de la población", color: "#9a9893", puntos: mediaG, ancho: 1.5}, {nombre: "Mejor de la población", color: "#1a1a2e", puntos: mejorG}],
    alto: 200, x: {etiqueta: "generación", dominio: [0, par.G]}, y: {etiqueta: "Cmax", dominio: [OPTIMO - 10, yMax]},
    referencias: [{y: OPTIMO, texto: `óptimo ${OPTIMO}`}], formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 1 : 0),
  });
  g.marcarX(e.gen);
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= pasos.length - 1;
}

function pintarPoblacion(e) {
  const pob = e.tipo === "reemplazo" ? e.poblacion : e.poblacion;
  const comp = e.tipo === "seleccion" ? e.torneos.flatMap((t, k) => t.competidores.map((c) => [c, k])) : [];
  const ganadores = e.tipo === "seleccion" ? e.torneos.map((t) => t.ganador) : e.tipo === "cruce" ? e.indices : [];
  $("titulo-poblacion").textContent = e.tipo === "reemplazo" ? `Población de la generación ${e.gen}` : `Población de la generación ${Math.max(e.gen - 1, 0)}`;
  $("poblacion").innerHTML = pob.map((ind, k) => {
    let marca = "";
    const enTorneos = comp.filter(([c]) => c === k).map(([, t]) => t + 1);
    if (enTorneos.length) marca = `torneo ${enTorneos.join(" y ")}` + (ganadores.includes(k) ? ", gana" : "");
    else if (ganadores.includes(k)) marca = `padre ${ganadores.indexOf(k) + 1}`;
    if (e.tipo === "reemplazo" && e.elite && e.elite.reemplaza === k) marca = "élite: el mejor padre";
    const clase = ganadores.includes(k) ? "ganador" : enTorneos.length ? "competidor" : "";
    return `<tr class="${clase}"><td>${k}</td><td>${cromosoma(ind.x)}</td><td class="cifra-celda">${ind.c}</td><td class="marca-texto">${marca}</td></tr>`;
  }).join("");
  const hijos = e.hijos || (e.tipo === "reemplazo" ? [] : []);
  $("hijos").innerHTML = hijos.length
    ? hijos.map((h, k) => `<tr><td>${k}</td><td>${cromosoma(h.x)}</td><td class="cifra-celda">${h.c}</td><td></td></tr>`).join("")
    : `<tr><td class="marca-texto">${e.tipo === "reemplazo" ? "Los hijos pasaron a ser la población." : "Todavía no hay hijos en esta generación."}</td></tr>`;
}

function pintarCruce(e) {
  const v = $("cruce-vista"), n = prob.n;
  if (e.tipo === "cruce") {
    const t = e.corte;
    const filas = [
      ["", posiciones(n), ""],
      ["Padre 1", cromosoma(e.padres[0], {tramo: t}), `C<sub>max</sub> = ${prob.costo(e.padres[0])}`],
      ["Padre 2", cromosoma(e.padres[1], {tramo: t}), `C<sub>max</sub> = ${prob.costo(e.padres[1])}`],
      ["Hijo 1", cromosoma(e.hijosCruce[0], {tramo: t}), e.cruza ? "tramo del padre 1; el resto, en el orden del padre 2" : "copia del padre 1"],
      ["Hijo 2", cromosoma(e.hijosCruce[1], {tramo: t}), e.cruza ? "tramo del padre 2; el resto, en el orden del padre 1" : "copia del padre 2"],
    ];
    v.innerHTML = filas.map(([r, c, d]) => `<div class="fila-cromosoma"><span class="rotulo">${r}</span>${c}<span class="nota">${d}</span></div>`).join("") +
      (e.cruza ? `<p class="nota">El tramo de las posiciones ${t[0]} a ${t[1]}, con borde negro, pasa sin cambios del padre al hijo.</p>` : "");
  } else if (e.tipo === "mutacion") {
    v.innerHTML = [`<div class="fila-cromosoma"><span class="rotulo"></span>${posiciones(n)}<span></span></div>`, ...e.mutados.map((m, k) => {
      const cambiadas = m.x.map((j, q) => (j !== m.antes[q] ? q : -1)).filter((q) => q >= 0);
      return `<div class="fila-cromosoma"><span class="rotulo">Hijo ${k + 1} antes</span>${cromosoma(m.antes)}<span></span></div>` +
        `<div class="fila-cromosoma"><span class="rotulo">Hijo ${k + 1} después</span>${cromosoma(m.x, {mutadas: cambiadas})}<span class="nota">${m.pos ? `${MUTACIONES[par.mutacion].nombre} en las posiciones ${m.pos[0]} y ${m.pos[1]}` : "no muta"}; C<sub>max</sub> = ${m.c}</span></div>`;
    })].join("");
  } else v.innerHTML = `<p class="nota">El cruce y la mutación aparecen aquí cuando se forma cada par de hijos.</p>`;
}

function narrar(e, mejor) {
  const cab = (t) => `<span class="fase">${t}</span>`;
  if (e.tipo === "inicio") return cab("Inicio") + `La población inicial tiene ${e.poblacion.length} secuencias al azar. La mejor tiene C<sub>max</sub> = ${e.mejor.c}.`;
  if (e.tipo === "seleccion") {
    const t = e.torneos.map((tr, k) => { const [a, b] = tr.competidores; return `en el torneo ${k + 1} compiten los individuos ${a} (${e.poblacion[a].c}) y ${b} (${e.poblacion[b].c}) y gana el ${tr.ganador}`; });
    return cab(`Generación ${e.gen} · selección`) + `Para formar el par de hijos ${e.hijos.length / 2 + 1}, ${t.join("; ")}. Gana el de menor C<sub>max</sub>, y un individuo puede ganar los dos torneos.`;
  }
  if (e.tipo === "cruce") {
    if (!e.cruza) return cab(`Generación ${e.gen} · cruce`) + `El número sorteado no quedó por debajo de p<sub>c</sub> = ${num(par.pc, 1)}, así que no hay cruce y los hijos son copias de los padres.`;
    const [i, j] = e.corte;
    const txt = par.cruce === "ox"
      ? `Con OX, cada hijo conserva el tramo de su padre y llena las otras posiciones, empezando en la ${j + 1 < prob.n ? j + 1 : 0} y dando la vuelta, con los trabajos que le faltan en el orden en que aparecen en el otro padre a partir de esa misma posición.`
      : `Con PMX, cada hijo conserva el tramo de su padre; los trabajos del otro padre que caen en el tramo y quedarían por fuera se ubican siguiendo la correspondencia entre los dos tramos, y el resto se copia del otro padre en la misma posición.`;
    return cab(`Generación ${e.gen} · cruce`) + `Se sortean las posiciones ${i} y ${j}. ${txt}`;
  }
  if (e.tipo === "mutacion") {
    const t = e.mutados.map((m, k) => `el hijo ${k + 1} ${m.pos ? "muta" : "no muta"} y tiene C<sub>max</sub> = ${m.c}`).join("; ");
    return cab(`Generación ${e.gen} · mutación`) + `Cada hijo muta con probabilidad ${num(par.pm, 1)}: ${t}. ` +
      (e.mutados.some((m) => m.c === mejor.c && m.c < Math.min(...e.poblacion.map((i) => i.c))) ? "Uno de ellos es mejor que todos los individuos de la población. " : "") +
      `La generación lleva ${e.hijos.length} de ${par.tam} hijos.`;
  }
  const el = e.elite;
  let txt = `Los ${par.tam} hijos forman la nueva población. `;
  if (!par.elitismo) txt += "Sin elitismo, el mejor padre se pierde si ningún hijo lo iguala.";
  else if (el.reemplaza !== null) txt += `El mejor padre, con C<sub>max</sub> = ${e.anterior[el.padre].c}, es mejor que todos los hijos, así que reemplaza al peor hijo, que tenía ${el.cPeor}.`;
  else txt += `Algún hijo es al menos tan bueno como el mejor padre, así que el elitismo no cambia nada.`;
  return cab(`Generación ${e.gen} · reemplazo`) + txt;
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["tam", "pc", "pm", "cruce", "mutacion", "G", "semilla", "elitismo"]) $(id).addEventListener("change", recalcular);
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
$("leyenda-trabajos").innerHTML = Array.from({length: prob.n}, (_, j) => `<span><span class="muestra" style="background:${color(j)}"></span>trabajo ${j}</span>`).join("");

mostrarVelocidad();
recalcular();
avisarAltura();
