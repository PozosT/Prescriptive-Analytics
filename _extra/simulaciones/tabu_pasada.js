// tabu_pasada.js — página «Búsqueda tabú, iteración por iteración».
import {viajero10, num, avisarAltura} from "./comun.js";
import {OPTIMO_10} from "./instancias.js";
import {trazarTabu, canonica} from "./tabu.js";
import {graficoLineas, mapaRecorrido} from "./graficos.js";

const prob = viajero10();
const $ = (id) => document.getElementById(id);
const FASES = ["Evaluación del vecindario", "Elección", "Actualización"];
const ULTIMA = FASES.length - 1;
const VELOCIDADES = [1, 2, 4, 8, 15, 30];

let traza = null, par = null, primeraVisita = [], t = 0, fase = ULTIMA, porFase = true, reloj = null;

function leerParametros() {
  const permanencia = Math.min(Math.max(Math.round(Number($("permanencia").value) || 0), 0), 50);
  const iteraciones = Math.min(Math.max(Math.round(Number($("N").value) || 25), 5), 200);
  const semilla = Math.max(Math.round(Number($("semilla").value) || 1), 1);
  return {permanencia, iteraciones, semilla};
}

function recalcular() {
  detener();
  par = leerParametros();
  traza = trazarTabu(prob, par);
  // Primera iteración en que se visitó cada recorrido, para señalar las repeticiones
  const vistos = new Map([[canonica(traza.inicial.x), 0]]);
  primeraVisita = traza.registros.map((r) => {
    const k = canonica(r.despues.x);
    if (vistos.has(k)) return vistos.get(k);
    vistos.set(k, r.t);
    return null;
  });
  t = 0; fase = ULTIMA;
  pintar();
}

// ----------------------------------------------------------------------
// Navegación
// ----------------------------------------------------------------------
const N = () => traza.registros.length;
function adelante() {
  if (t === 0) { t = 1; fase = porFase ? 0 : ULTIMA; return true; }
  if (porFase && fase < ULTIMA) { fase++; return true; }
  if (t >= N()) return false;
  t++; fase = porFase ? 0 : ULTIMA; return true;
}
function atras() {
  if (t === 0) return false;
  if (porFase && fase > 0) { fase--; return true; }
  if (t === 1) { t = 0; fase = ULTIMA; return true; }
  t--; fase = ULTIMA; return true;
}
function detener() { if (reloj) { clearInterval(reloj); reloj = null; } $("reproducir").textContent = "Reproducir"; }
function reproducir() {
  if (reloj) { detener(); return; }
  if (t >= N() && fase === ULTIMA) { t = 0; fase = ULTIMA; }
  $("reproducir").textContent = "Pausa";
  reloj = setInterval(() => { if (!adelante()) detener(); pintar(); }, 1000 / VELOCIDADES[$("velocidad").value]);
}

// ----------------------------------------------------------------------
// Dibujo
// ----------------------------------------------------------------------
const arco = (p, q) => `${p}–${q}`;
const mismoArco = (u, v) => (u.a === v.a && u.b === v.b) || (u.a === v.b && u.b === v.a);

function estado() {
  if (t === 0) return {r: null, ...traza.inicial};
  const r = traza.registros[t - 1];
  return {r, ...(fase === ULTIMA ? r.despues : r.antes)};
}

function pintar() {
  const s = estado(), r = s.r;
  const elegido = r && r.elegido >= 0 ? r.vecinos[r.elegido] : null;
  let sale = [], entra = [], extremos = [];
  if (elegido && fase === 1) {
    const {a, b, c, e} = elegido.ext;
    sale = [[a, b], [c, e]]; entra = [[a, c], [b, e]]; extremos = [a, b, c, e];
  } else if (elegido && fase === ULTIMA) {
    const {a, b, c, e} = elegido.ext;
    entra = [[a, c], [b, e]];
  }
  mapaRecorrido($("mapa"), prob.coord, {ruta: s.x, sale, entra, extremos, prohibidos: s.tabu.map((u) => [u.a, u.b])});

  $("i-iter").textContent = `${t} de ${N()}`;
  $("i-fase").textContent = t > 0 ? `fase: ${FASES[fase].toLowerCase()}` : "antes de empezar";
  $("i-tabu").textContent = s.tabu.length;
  $("i-f").textContent = num(s.fx);
  $("i-mejor").textContent = num(s.fMejor);

  const activas = t === 0 ? [0] : fase === 0 ? [2, 3, 4, 5] : fase === 1 ? [6] : [7, 8, 9];
  if (t === N() && fase === ULTIMA) activas.push(10);
  [...$("seudocodigo").children].forEach((li, k) => li.classList.toggle("activa", activas.includes(k)));

  $("narracion").innerHTML = narrar(s);
  pintarVecinos(s);
  pintarLista(s);
  pintarTrayectoria();
  $("atras").disabled = t === 0;
  $("adelante").disabled = t >= N() && fase === ULTIMA;
}

function narrar(s) {
  const r = s.r;
  if (!r) return `<span class="fase">Inicio</span>Se parte de un recorrido aleatorio de longitud ${num(s.fx)}, que es también la mejor solución conocida. La lista tabú está vacía. Avance para ver la primera iteración.`;
  const encabezado = `<span class="fase">Iteración ${r.t} · ${FASES[fase]}</span>`;
  const mejoran = r.vecinos.filter((v) => v.dE < -1e-9).length;
  const tabu = r.vecinos.filter((v) => v.tabu), aspiran = tabu.filter((v) => v.aspira);
  if (fase === 0) {
    let texto = `Se evalúan los ${r.vecinos.length} vecinos 2-opt del recorrido actual, de los cuales ${mejoran} lo acortan. `;
    if (!tabu.length) texto += r.antes.tabu.length ? "Ninguno vuelve a poner un arco prohibido, así que todos son admisibles." : "Como la lista tabú está vacía, todos son admisibles.";
    else texto += `${tabu.length} ${tabu.length === 1 ? "es tabú porque volvería" : "son tabú porque volverían"} a poner un arco prohibido` +
      (aspiran.length ? `, y ${aspiran.length === 1 ? "uno de ellos cumple" : `${aspiran.length} de ellos cumplen`} el criterio de aspiración, porque daría un recorrido más corto que el mejor encontrado, de ${num(r.antes.fMejor)}.` : ", y ninguno cumple el criterio de aspiración.");
    return encabezado + texto;
  }
  const v = r.vecinos[r.elegido];
  if (!v) return encabezado + "Todos los vecinos son tabú y ninguno cumple el criterio de aspiración, así que la búsqueda se queda en el mismo recorrido.";
  const {a, b, c, e} = v.ext;
  if (fase === 1) {
    let texto = `El mejor vecino admisible es (${v.mov[0]}, ${v.mov[1]}), que quita ${arco(a, b)} y ${arco(c, e)} y pone ${arco(a, c)} y ${arco(b, e)}, con ΔE = ${num(v.dE)}. `;
    const mejoresTabu = r.vecinos.filter((w) => w.tabu && !w.aspira && w.dE < v.dE - 1e-9);
    if (v.aspira) texto += `Es tabú, pero se admite por aspiración, porque da ${num(r.antes.fx + v.dE)}, menos que el mejor encontrado. `;
    if (mejoresTabu.length) texto += `${mejoresTabu.length === 1 ? "Había un vecino mejor, pero está prohibido" : `Había ${mejoresTabu.length} vecinos mejores, pero están prohibidos`}. `;
    if (v.dE > 1e-9) texto += "Ningún vecino admisible acorta el recorrido, así que la búsqueda pasa a uno más largo en lugar de detenerse.";
    else if (v.dE > -1e-9) texto += "El vecino elegido tiene la misma longitud.";
    return encabezado + texto;
  }
  const h = r.t + par.permanencia;
  let texto = `El recorrido pasa a medir ${num(r.despues.fx)}. `;
  texto += par.permanencia > 0
    ? `Los arcos ${arco(a, b)} y ${arco(c, e)} quedan prohibidos hasta la iteración ${h}, inclusive: no pueden volver a entrar en ${par.permanencia === 1 ? "la iteración siguiente" : `las ${par.permanencia} iteraciones siguientes`}. `
    : `Con permanencia 0, los arcos ${arco(a, b)} y ${arco(c, e)} no se prohíben. `;
  if (r.nuevoMejor) texto += "Es el mejor recorrido encontrado hasta ahora. ";
  if (Math.abs(r.despues.fx - OPTIMO_10) < 0.005) texto += "Este recorrido es el óptimo. ";
  const previa = primeraVisita[r.t - 1];
  if (previa !== null) texto += `<span class="rechaza">Este recorrido ya se había visitado</span> ${previa === 0 ? "al comienzo" : `en la iteración ${previa}`}.`;
  return encabezado + texto;
}

function pintarVecinos(s) {
  const r = s.r;
  if (!r) { $("vecinos").innerHTML = `<tr><td colspan="5" style="text-align:left;color:var(--tinta-2)">Todavía no hay iteraciones.</td></tr>`; return; }
  const filas = r.vecinos.map((v, k) => ({v, k})).sort((p, q) => p.v.dE - q.v.dE);
  $("vecinos").innerHTML = filas.map(({v, k}) => {
    const {a, b, c, e} = v.ext, esElegido = k === r.elegido && fase >= 1;
    let estadoTexto = "admisible";
    if (v.tabu) estadoTexto = `tabú (${v.prohibidos.map((u) => `${arco(u.a, u.b)} prohibido hasta ${u.h}`).join("; ")})` + (v.aspira ? ", admitido por aspiración" : "");
    if (esElegido) estadoTexto = "elegido" + (v.aspira ? " por aspiración" : "");
    const clase = esElegido ? "elegido" : v.tabu ? "tabu" : "";
    return `<tr class="${clase}"><td>(${v.mov[0]}, ${v.mov[1]})</td><td>${arco(a, c)}, ${arco(b, e)}</td><td>${num(v.dE)}</td><td>${num(r.antes.fx + v.dE)}</td><td>${estadoTexto}</td></tr>`;
  }).join("");
  const fila = $("vecinos").querySelector("tr.elegido");
  if (fila) {
    const cont = $("contenedor-vecinos");
    cont.scrollTop = Math.max(0, fila.offsetTop - cont.clientHeight / 2);
  } else $("contenedor-vecinos").scrollTop = 0;
}

function pintarLista(s) {
  const nuevos = s.r && fase === ULTIMA ? s.r.prohibe : [];
  const lista = [...s.tabu].sort((u, v) => u.h - v.h);
  $("lista-tabu").innerHTML = lista.length
    ? lista.map((u) => `<tr class="${nuevos.some((w) => mismoArco(u, w)) ? "actual" : ""}"><td>${arco(u.a, u.b)}</td><td>${u.h - par.permanencia + 1}</td><td>${u.h}</td></tr>`).join("")
    : `<tr><td colspan="3" style="text-align:left;color:var(--tinta-2)">Vacía.</td></tr>`;
  const prox = t === 0 ? 1 : fase === ULTIMA ? t + 1 : t;
  $("nota-tabu").textContent = `Arcos que no pueden volver a entrar en la iteración ${prox}. Las filas resaltadas son los arcos que se acaban de prohibir.`;
}

function pintarTrayectoria() {
  const hasta = fase === ULTIMA ? t : t - 1;
  const act = [[0, traza.inicial.fx]], mej = [[0, traza.inicial.fMejor]];
  for (let k = 0; k < hasta; k++) { const r = traza.registros[k]; act.push([r.t, r.despues.fx]); mej.push([r.t, r.despues.fMejor]); }
  const todos = [traza.inicial.fx, ...traza.registros.map((r) => r.despues.fx), OPTIMO_10];
  const g = graficoLineas($("g-costo"), {
    series: [
      {nombre: "Longitud actual f(x)", color: "#9a9893", puntos: act, ancho: 1.5},
      {nombre: "Mejor longitud f(x*)", color: "#1a1a2e", puntos: mej, ancho: 2},
    ],
    alto: 210, x: {etiqueta: "iteración t", dominio: [0, N()]}, y: {etiqueta: "Longitud del recorrido", dominio: [Math.min(...todos) - 10, Math.max(...todos) + 10]},
    referencias: [{y: OPTIMO_10, texto: "óptimo 223,07"}],
    formatoX: (v) => num(v, 0), formatoY: (v, info) => num(v, info ? 2 : 0),
  });
  g.marcarX(t);
  const repetidos = primeraVisita.slice(0, hasta).filter((p) => p !== null).length;
  $("nota-repetidos").textContent = hasta > 0
    ? `En las ${hasta} iteraciones completadas, la búsqueda volvió ${repetidos === 1 ? "una vez" : `${repetidos} veces`} a un recorrido que ya había visitado.`
    : "";
}

// ----------------------------------------------------------------------
// Eventos
// ----------------------------------------------------------------------
for (const id of ["permanencia", "N", "semilla"]) $(id).addEventListener("change", recalcular);
$("adelante").addEventListener("click", () => { detener(); adelante(); pintar(); });
$("atras").addEventListener("click", () => { detener(); atras(); pintar(); });
$("reiniciar").addEventListener("click", () => { detener(); t = 0; fase = ULTIMA; pintar(); });
$("reproducir").addEventListener("click", reproducir);
const fijarModo = (f) => { porFase = f; $("por-fase").setAttribute("aria-pressed", f); $("por-iteracion").setAttribute("aria-pressed", !f); if (!f && t > 0) fase = ULTIMA; pintar(); };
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
window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - anchoPrevio) > 20) { anchoPrevio = window.innerWidth; pintar(); } });
if (window.parent === window) $("abrir").style.display = "none";

mostrarVelocidad();
recalcular();
avisarAltura();
