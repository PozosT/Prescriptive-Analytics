// pso_pasada.js — página «PSO con llaves aleatorias, paso a paso» (ruteo de vehículos del capítulo 11).
import {generador, num, avisarAltura} from "./comun.js";
import {VRP} from "./instancias.js";
import {Ruteo, psoRuteo} from "./pso.js";
import {graficoLineas, el, COLORES_TRABAJOS} from "./graficos.js";

const $ = (id) => document.getElementById(id);
const prob = new Ruteo({...VRP, clientes: VRP.clientes.slice(0, 8), vehiculos: 3});
const OPT = VRP.optimo8;
const VELOCIDADES = [1, 2, 4, 8, 15, 30];
const colorV = (k) => COLORES_TRABAJOS[k % COLORES_TRABAJOS.length];
let par = null, vista = [], s = 0, porIteracion = false, reloj = null, alcanzable = {};

/** Mejor costo que puede dar un decodificador con algún orden de las llaves (8! órdenes). */
function mejorAlcanzable(variante) {
  let mejor = Infinity;
  const n = prob.n, orden = Array.from({length: n}, (_, i) => i), llaves = Array(n);
  const permutar = (k) => {
    if (k === n) { orden.forEach((c, i) => { llaves[c] = i / n; }); mejor = Math.min(mejor, prob.costo(prob.decodificar(llaves, {variante}).rutas)); return; }
    for (let i = k; i < n; i++) { [orden[k], orden[i]] = [orden[i], orden[k]]; permutar(k + 1); [orden[k], orden[i]] = [orden[i], orden[k]]; }
  };
  permutar(0);
  return mejor;
}

function leer() {
  const real = (id, a, b, d) => { const v = Number($(id).value); return Number.isFinite(v) ? Math.min(Math.max(v, a), b) : d; };
  const m = Math.round(real("m", 2, 12, 8));
  return {variante: $("variante").value, particulas: m, iteraciones: Math.round(real("T", 1, 60, 20)), w: real("w", 0, 1.2, 0.5), c1: real("c1", 0, 3, 1.5), c2: real("c2", 0, 3, 1.5), vmax: 0.1,
    semilla: Math.max(1, Math.round(Number($("semilla").value) || 1)), foco: Math.min(Math.round(real("foco", 0, 11, 0)), m - 1)};
}

function recalcular() {
  detener();
  par = leer();
  const traza = [];
  psoRuteo(prob, par, generador(par.semilla), {traza});
  vista = [];
  for (const e of traza) {
    if (e.tipo === "mover") vista.push({fase: "mover", e}, {fase: "decodificar", e});
    else vista.push({fase: e.tipo, e});
  }
  if (!(par.variante in alcanzable)) alcanzable[par.variante] = mejorAlcanzable(par.variante);
  const a = alcanzable[par.variante];
  $("nota-alcance").innerHTML = Math.abs(a - OPT) < 1e-6
    ? `Con este decodificador hay un orden de las llaves que da el óptimo, 317,07 (se comprobó con los 40 320 órdenes posibles).`
    : `Con este decodificador, el mejor ruteo que se obtiene con algún orden de las llaves cuesta ${num(a)}, más que el óptimo, 317,07 (se comprobó con los 40 320 órdenes posibles). Ninguna posición del enjambre puede llevar al óptimo.`;
  s = 0;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
function adelante() {
  if (s >= vista.length - 1) return false;
  if (!porIteracion) { s++; return true; }
  do s++; while (s < vista.length - 1 && vista[s].fase !== "velocidad");
  return true;
}
function atras() {
  if (s === 0) return false;
  if (!porIteracion) { s--; return true; }
  do s--; while (s > 0 && vista[s].fase !== "velocidad");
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
const vehiculoDe = (rutas) => { const v = {}; rutas.forEach((r, k) => r.forEach((c) => { v[c] = k; })); return v; };

function pintarLlaves({filas, flechas = null}) {
  const cont = $("llaves"); cont.replaceChildren(); cont.classList.add("grafico");
  const ancho = Math.max(300, cont.clientWidth || 600), m = {izq: 120, der: 16}, alto = 40 + 50 * filas.length;
  const X = (v) => m.izq + v * (ancho - m.izq - m.der);
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto}, cont);
  for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    el("line", {x1: X(v), x2: X(v), y1: 10, y2: alto - 24, class: "rejilla"}, svg);
    el("text", {x: X(v), y: alto - 8, "text-anchor": "middle", class: "marca"}, svg).textContent = num(v, 2);
  }
  filas.forEach((f, k) => {
    const y = 30 + 50 * k;
    el("text", {x: m.izq - 10, y: y + 4, "text-anchor": "end", class: "nombre-grupo"}, svg).textContent = f.nombre;
    el("line", {x1: X(0), x2: X(1), y1: y, y2: y, class: "eje"}, svg);
    const veh = vehiculoDe(prob.decodificar(f.llaves, {variante: par.variante}).rutas);
    if (flechas && f.flechas)
      f.llaves.forEach((x, c) => {
        const x0 = flechas[c];
        if (Math.abs(X(x) - X(x0)) > 2) el("line", {x1: X(x0), x2: X(x), y1: y - 12, y2: y - 12, stroke: "#52514e", "stroke-width": 1.2, "marker-end": "url(#punta)"}, svg);
      });
    f.llaves.forEach((x, c) => {
      el("circle", {cx: X(x), cy: y, r: 9, fill: colorV(veh[c]), stroke: "#fff", "stroke-width": 1.5}, svg);
      el("text", {x: X(x), y: y + 3.5, "text-anchor": "middle", class: "texto-barra"}, svg).textContent = c;
    });
  });
  const defs = el("defs", {}, svg), mk = el("marker", {id: "punta", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse"}, defs);
  el("path", {d: "M0,0 L10,5 L0,10 z", fill: "#52514e"}, mk);
}

function pintarMapa(rutas) {
  const cont = $("mapa"); cont.replaceChildren();
  const lado = 360, P = ([x, y]) => [20 + (x / 100) * (lado - 40), lado - 20 - (y / 100) * (lado - 40)];
  const svg = el("svg", {viewBox: `0 0 ${lado} ${lado}`, role: "img", "aria-label": "Rutas"}, cont);
  rutas.forEach((r, k) => {
    if (!r.length) return;
    const puntos = [prob.deposito, ...r.map((c) => prob.clientes[c]), prob.deposito].map(P);
    el("polyline", {points: puntos.map((p) => p.join(",")).join(" "), fill: "none", stroke: colorV(k), "stroke-width": 2.5, "stroke-linejoin": "round"}, svg);
  });
  const [dx, dy] = P(prob.deposito);
  el("rect", {x: dx - 7, y: dy - 7, width: 14, height: 14, fill: "#1a1a2e"}, svg);
  prob.clientes.forEach((c, i) => {
    const [x, y] = P(c);
    el("circle", {cx: x, cy: y, r: 10, fill: "#fff", stroke: "#1a1a2e", "stroke-width": 1.5}, svg);
    el("text", {x, y: y + 4, "text-anchor": "middle", class: "texto-barra"}, svg).textContent = i;
    el("text", {x: x + 12, y: y - 8, class: "marca"}, svg).textContent = `d=${c[2]}`;
  });
  const cargas = rutas.map((r) => r.reduce((a, c) => a + prob.clientes[c][2], 0));
  $("leyenda-mapa").innerHTML = rutas.map((r, k) => `<span><span class="muestra" style="background:${colorV(k)}"></span>vehículo ${k + 1}: ${r.length ? r.join(" → ") : "sin clientes"} (carga ${cargas[k]})</span>`).join("") + `<span>■ depósito; d: demanda</span>`;
}

function pintar() {
  const {fase, e} = vista[s], f = par.foco;
  const S = e.enjambre[f];
  // Llaves
  if (fase === "inicio" || fase === "global") pintarLlaves({filas: [{nombre: `x de la partícula ${f}`, llaves: S.x}, {nombre: "g (mejor global)", llaves: e.g}]});
  else if (fase === "mover" || fase === "decodificar") pintarLlaves({filas: [{nombre: `x de la partícula ${f}`, llaves: S.x, flechas: fase === "mover"}, {nombre: "p (su mejor)", llaves: S.p}, {nombre: "g (mejor global)", llaves: e.g}], flechas: e.antes[f].x});
  else pintarLlaves({filas: [{nombre: `x de la partícula ${f}`, llaves: S.x}, {nombre: "x + v nueva", llaves: S.x.map((x, i) => Math.min(Math.max(x + S.v[i], 0), 1)), flechas: true}, {nombre: "p (su mejor)", llaves: S.p}, {nombre: "g (mejor global)", llaves: e.g}], flechas: S.x});
  $("titulo-llaves").textContent = {inicio: "Llaves iniciales", mover: "Movimiento de las llaves", decodificar: "Llaves y orden de decodificación", global: "Mejor posición global", velocidad: "Hacia dónde se moverán las llaves"}[fase];

  const rutasMapa = fase === "global" || fase === "inicio" ? e.rutasG : S.rutas;
  pintarMapa(rutasMapa);
  $("titulo-mapa").textContent = fase === "global" || fase === "inicio" ? `Rutas de g · costo ${num(e.costoG)}` : `Rutas de la partícula ${f} · costo ${num(S.costo)}`;

  $("i-it").textContent = e.it === 0 ? "0" : `${e.it} de ${par.iteraciones}`;
  $("i-paso").textContent = {inicio: "enjambre inicial", mover: "mover", decodificar: "decodificar", global: "mejor global", velocidad: "velocidad"}[fase];
  $("i-g").textContent = num(e.costoG);
  const activas = {inicio: [0], mover: [2, 3], decodificar: [4, 5], global: [6], velocidad: [7]}[fase];
  if (s === vista.length - 1) activas.push(8);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));
  $("narracion").innerHTML = narrar(fase, e, f);
  pintarDetalle(fase, e, f);

  $("enjambre").innerHTML = e.enjambre.map((q, k) => {
    const marca = [k === f ? "la que se sigue" : "", e.mejoraP && fase !== "inicio" && e.mejoraP[k] && fase !== "velocidad" ? "mejoró su p" : "", fase === "global" && e.nuevoG === k ? "nuevo g" : ""].filter(Boolean).join("; ");
    return `<tr class="${k === f ? "activo" : ""}"><td>${k}</td><td>${num(q.costo)}</td><td>${num(q.costoP)}</td><td style="text-align:left">${marca}</td></tr>`;
  }).join("");
  const puntos = [];
  for (let r = 0; r <= s; r++) if (vista[r].fase === "global" || vista[r].fase === "inicio") puntos.push([vista[r].e.it, vista[r].e.costoG]);
  const g = graficoLineas($("g-mejor"), {
    series: [{nombre: "Mejor costo global", color: "#1a1a2e", puntos}],
    alto: 200, x: {etiqueta: "iteración", dominio: [0, par.iteraciones]}, y: {etiqueta: "Costo", dominio: [300, Math.max(560, ...puntos.map((p) => p[1])) + 10]},
    referencias: [{y: OPT, texto: "óptimo 317,07"}, ...(Math.abs(alcanzable[par.variante] - OPT) > 1e-6 ? [{y: alcanzable[par.variante], texto: `mejor alcanzable ${num(alcanzable[par.variante])}`}] : [])],
    formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  g.marcarX(e.it);
  $("atras").disabled = s === 0;
  $("adelante").disabled = s >= vista.length - 1;
}

function narrar(fase, e, f) {
  const cab = (t) => `<span class="fase">${t}</span>`, S = e.enjambre[f];
  if (fase === "inicio") return cab("Inicio") + `Cada partícula empieza con llaves y velocidades al azar. La mejor del enjambre cuesta ${num(e.costoG)}, y su posición es g.`;
  if (fase === "mover") return cab(`Iteración ${e.it} · mover`) + `Cada partícula suma su velocidad a sus llaves, y las que salen de [0, 1] se recortan. Una llave que cambia sin pasar a otra no altera el orden y, por tanto, no cambia las rutas.`;
  if (fase === "decodificar") {
    const d = prob.decodificar(S.x, {variante: par.variante, pasos: true});
    const que = par.variante === "carga"
      ? "Recorre los clientes en el orden de sus llaves y pone cada uno en el vehículo de menor carga que lo puede llevar, de modo que la llave decide el orden pero no el vehículo."
      : "Recorre los clientes en el orden de sus llaves y los mete en el vehículo actual mientras quepan; cuando el siguiente no cabe, pasa al vehículo siguiente.";
    return cab(`Iteración ${e.it} · decodificar`) + `${que} Para la partícula ${f}, el orden es ${d.orden.join(", ")} y el costo, ${num(S.costo)}. ` +
      (e.mejoraP[f] ? "Es mejor que su mejor posición anterior, así que p se actualiza." : `Su mejor posición sigue costando ${num(S.costoP)}.`);
  }
  if (fase === "global") return cab(`Iteración ${e.it} · mejor global`) + (e.nuevoG >= 0 ? `La partícula ${e.nuevoG} encontró rutas de costo ${num(e.costoG)}, mejores que las de g, así que su posición pasa a ser g.` : `Ninguna partícula mejoró a g, que sigue costando ${num(e.costoG)}.`);
  const c = e.componentes[f];
  const mayor = (arr) => arr.reduce((a, b) => a + Math.abs(b), 0);
  return cab(`Iteración ${e.it} · velocidad`) + `La nueva velocidad de cada llave suma la inercia (w·v), la atracción hacia p y la atracción hacia g, cada una con un número al azar, y se recorta a [−0,1; 0,1]. ` +
    `Para la partícula ${f}, el tamaño total de cada componente es ${num(mayor(c.inercia), 3)} (inercia), ${num(mayor(c.cognitiva), 3)} (hacia p) y ${num(mayor(c.social), 3)} (hacia g).`;
}

function pintarDetalle(fase, e, f) {
  const S = e.enjambre[f];
  let html = "";
  if (fase === "decodificar") {
    const d = prob.decodificar(S.x, {variante: par.variante, pasos: true});
    $("titulo-detalle").textContent = `Decodificación de la partícula ${f}`;
    html = `<table class="tabla-vecindarios"><thead><tr><th>paso</th><th>cliente</th><th>llave</th><th>demanda</th>${Array.from({length: prob.K}, (_, k) => `<th>carga V${k + 1}</th>`).join("")}<th>vehículo</th></tr></thead><tbody>` +
      d.detalle.map((p, k) => `<tr><td>${k + 1}</td><td>${p.cliente}</td><td>${num(S.x[p.cliente], 3)}</td><td>${p.demanda}</td>${p.cargasAntes.map((q, v) => `<td style="${v === p.vehiculo ? "font-weight:700" : ""}">${q}</td>`).join("")}<td><span class="muestra" style="background:${colorV(p.vehiculo)};display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px"></span>V${p.vehiculo + 1}</td></tr>`).join("") +
      `</tbody></table><p class="nota">Las cargas son las que tenía cada vehículo antes de recibir al cliente; en negrita, la del vehículo elegido.</p>`;
  } else if (fase === "velocidad") {
    const c = e.componentes[f], antes = vista[s - 1].e.enjambre[f];
    $("titulo-detalle").textContent = `Nueva velocidad de la partícula ${f}`;
    html = `<table class="tabla-vecindarios"><thead><tr><th>cliente</th><th>x</th><th>p</th><th>g</th><th>v anterior</th><th>inercia</th><th>hacia p</th><th>hacia g</th><th>v nueva</th></tr></thead><tbody>` +
      S.x.map((x, i) => `<tr><td>${i}</td><td>${num(x, 3)}</td><td>${num(S.p[i], 3)}</td><td>${num(e.g[i], 3)}</td><td>${num(antes.v[i], 3)}</td><td>${num(c.inercia[i], 3)}</td><td>${num(c.cognitiva[i], 3)}</td><td>${num(c.social[i], 3)}</td><td><b>${num(c.nueva[i], 3)}</b></td></tr>`).join("") +
      `</tbody></table><p class="nota">La velocidad nueva es la suma de las tres componentes, recortada a [−0,1; 0,1].</p>`;
  } else if (fase === "mover") {
    const A = e.antes[f];
    $("titulo-detalle").textContent = `Movimiento de la partícula ${f}`;
    html = `<table class="tabla-vecindarios"><thead><tr><th>cliente</th><th>llave antes</th><th>velocidad</th><th>llave nueva</th></tr></thead><tbody>` +
      S.x.map((x, i) => `<tr><td>${i}</td><td>${num(A.x[i], 3)}</td><td>${num(A.v[i], 3)}</td><td>${num(x, 3)}</td></tr>`).join("") + `</tbody></table>`;
  } else {
    $("titulo-detalle").textContent = "Clientes";
    html = `<table class="tabla-vecindarios"><thead><tr><th>cliente</th><th>x</th><th>y</th><th>demanda</th></tr></thead><tbody>` +
      prob.clientes.map((c, i) => `<tr><td>${i}</td><td>${c[0]}</td><td>${c[1]}</td><td>${c[2]}</td></tr>`).join("") + `</tbody></table>`;
  }
  $("detalle").innerHTML = html;
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["variante", "m", "T", "w", "c1", "c2", "semilla", "foco"]) $(id).addEventListener("change", recalcular);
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
