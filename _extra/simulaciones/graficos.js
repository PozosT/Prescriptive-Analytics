// graficos.js — gráficos SVG sencillos para las simulaciones: líneas con banda,
// marcas de referencia, cursor con información al pasar el mouse y puntos por grupo.

const NS = "http://www.w3.org/2000/svg";
export function el(nombre, atributos = {}, padre = null) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (padre) padre.appendChild(e);
  return e;
}

/** Marcas «redondas» para un eje lineal. */
export function marcasLineales(min, max, cuantas = 5) {
  if (max === min) { max = min + 1; }
  const paso0 = (max - min) / cuantas, mag = 10 ** Math.floor(Math.log10(paso0));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= paso0);
  const marcas = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + paso * 1e-9; v += paso) marcas.push(Number(v.toFixed(10)));
  return marcas;
}
function marcasLog(min, max) {
  const marcas = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) {
    const v = 10 ** e;
    if (v >= min * 0.999 && v <= max * 1.001) marcas.push(v);
  }
  return marcas;
}
const formatoLog = (v) => {
  const e = Math.round(Math.log10(v));
  if (e >= 0 && e <= 3) return String(10 ** e);
  if (e < 0 && e >= -2) return (10 ** e).toFixed(-e).replace(".", ",");
  return "10" + String(e).replace("-", "⁻").replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]);
};

/**
 * Gráfico de líneas. `series`: [{nombre, color, puntos: [[x, y]], ancho, guion, banda: [[x, yBajo, yAlto]]}].
 * Devuelve un objeto con `marcarX(x)` para la línea vertical de la iteración actual.
 */
export function graficoLineas(contenedor, opciones) {
  const {series, alto = 190, x = {}, y = {}, referencias = [], margen = {}, formatoX = String, formatoY = String, leyenda = true} = opciones;
  contenedor.replaceChildren();
  contenedor.classList.add("grafico");
  const ancho = Math.max(260, contenedor.clientWidth || 600);
  const m = {izq: 52, der: 14, arr: 10, aba: 34, ...margen};
  const visibles = series.filter((s) => s.puntos.length);

  // Dominios
  let xs = [], ys = [];
  for (const s of visibles) {
    for (const [px, py] of s.puntos) if (py !== null && Number.isFinite(py)) { xs.push(px); ys.push(py); }
    for (const [px, lo, hi] of s.banda || []) { xs.push(px); ys.push(lo, hi); }
  }
  for (const r of referencias) if (r.y !== undefined) ys.push(r.y);
  const [x0, x1] = x.dominio || [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = y.dominio || [Math.min(...ys), Math.max(...ys)];
  if (!y.dominio && !y.log) { const h = (y1 - y0) * 0.06 || 1; y0 -= h; y1 += h; if (y.desdeCero) y0 = 0; }
  if (y.log) { y0 = Math.max(y0, 1e-6); if (y1 <= y0) y1 = y0 * 10; }

  const X = (v) => m.izq + (x1 === x0 ? 0 : ((v - x0) / (x1 - x0)) * (ancho - m.izq - m.der));
  const Y = y.log
    ? (v) => m.arr + (1 - (Math.log10(Math.max(v, y0)) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0))) * (alto - m.arr - m.aba)
    : (v) => m.arr + (1 - (v - y0) / (y1 - y0 || 1)) * (alto - m.arr - m.aba);

  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto, role: "img", "aria-label": opciones.descripcion || ""}, contenedor);

  // Rejilla y ejes
  const gEjes = el("g", {class: "ejes"}, svg);
  const marcasY = y.log ? marcasLog(y0, y1) : marcasLineales(y0, y1, 4);
  for (const v of marcasY) {
    el("line", {x1: m.izq, x2: ancho - m.der, y1: Y(v), y2: Y(v), class: "rejilla"}, gEjes);
    el("text", {x: m.izq - 6, y: Y(v) + 4, "text-anchor": "end", class: "marca"}, gEjes).textContent = y.log ? formatoLog(v) : formatoY(v);
  }
  for (const v of marcasLineales(x0, x1, Math.max(3, Math.floor(ancho / 110)))) {
    el("line", {x1: X(v), x2: X(v), y1: alto - m.aba, y2: alto - m.aba + 4, class: "eje"}, gEjes);
    el("text", {x: X(v), y: alto - m.aba + 16, "text-anchor": "middle", class: "marca"}, gEjes).textContent = formatoX(v);
  }
  el("line", {x1: m.izq, x2: ancho - m.der, y1: alto - m.aba, y2: alto - m.aba, class: "eje"}, gEjes);
  if (x.etiqueta) el("text", {x: ancho - m.der, y: alto - 3, "text-anchor": "end", class: "etiqueta-eje"}, gEjes).textContent = x.etiqueta;

  // Referencias horizontales
  for (const r of referencias) {
    el("line", {x1: m.izq, x2: ancho - m.der, y1: Y(r.y), y2: Y(r.y), class: "referencia"}, svg);
    el("text", {x: ancho - m.der - 4, y: Y(r.y) - 4, "text-anchor": "end", class: "texto-referencia"}, svg).textContent = r.texto;
  }

  // Bandas y líneas, recortadas al área del gráfico si el dominio de y es fijo
  const idRecorte = "recorte-" + Math.random().toString(36).slice(2);
  const defs = el("defs", {}, svg), cp = el("clipPath", {id: idRecorte}, defs);
  el("rect", {x: m.izq, y: m.arr - 1, width: ancho - m.izq - m.der, height: alto - m.arr - m.aba + 2}, cp);
  const gDatos = el("g", {"clip-path": `url(#${idRecorte})`}, svg);
  for (const s of visibles) {
    if (s.banda && s.banda.length) {
      const arriba = s.banda.map(([px, , hi]) => `${X(px)},${Y(hi)}`), abajo = s.banda.map(([px, lo]) => `${X(px)},${Y(lo)}`).reverse();
      el("polygon", {points: [...arriba, ...abajo].join(" "), fill: s.color, "fill-opacity": 0.13, stroke: "none"}, gDatos);
    }
    const tramos = [];
    let actual = [];
    for (const [px, py] of s.puntos) {
      if (py === null || !Number.isFinite(py)) { if (actual.length) tramos.push(actual); actual = []; continue; }
      actual.push(`${X(px).toFixed(1)},${Y(py).toFixed(1)}`);
    }
    if (actual.length) tramos.push(actual);
    for (const t of tramos)
      el("polyline", {points: t.join(" "), fill: "none", stroke: s.color, "stroke-width": s.ancho || 2, "stroke-dasharray": s.guion, "stroke-linejoin": "round", "stroke-linecap": "round"}, gDatos);
  }

  // Línea vertical de la posición actual
  const marca = el("line", {y1: m.arr, y2: alto - m.aba, class: "marca-x", visibility: "hidden"}, svg);

  // Leyenda en HTML, encima del gráfico
  if (leyenda && visibles.length > 1) {
    const ley = document.createElement("div");
    ley.className = "leyenda";
    for (const s of visibles) {
      const item = document.createElement("span");
      item.innerHTML = `<svg width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" stroke="${s.color}" stroke-width="${Math.max(2, s.ancho || 2)}" ${s.guion ? `stroke-dasharray="${s.guion}"` : ""} stroke-linecap="round"/></svg>${s.nombre}`;
      ley.appendChild(item);
    }
    contenedor.insertBefore(ley, svg);
  }
  if (y.etiqueta) {
    const t = document.createElement("div");
    t.className = "titulo-eje-y";
    t.textContent = y.etiqueta;
    contenedor.insertBefore(t, contenedor.firstChild);
  }

  // Cursor con información
  const info = document.createElement("div");
  info.className = "info-cursor";
  contenedor.appendChild(info);
  const cruz = el("line", {y1: m.arr, y2: alto - m.aba, class: "cursor", visibility: "hidden"}, svg);
  const zona = el("rect", {x: m.izq, y: m.arr, width: ancho - m.izq - m.der, height: alto - m.arr - m.aba, fill: "transparent"}, svg);
  const todosX = [...new Set(visibles.flatMap((s) => s.puntos.map((p) => p[0])))].sort((a, b) => a - b);
  zona.addEventListener("pointermove", (ev) => {
    const caja = svg.getBoundingClientRect();
    const px = ((ev.clientX - caja.left) / caja.width) * ancho;
    const xv = x0 + ((px - m.izq) / (ancho - m.izq - m.der)) * (x1 - x0);
    let cercano = todosX[0];
    for (const v of todosX) if (Math.abs(v - xv) < Math.abs(cercano - xv)) cercano = v;
    cruz.setAttribute("x1", X(cercano)); cruz.setAttribute("x2", X(cercano)); cruz.setAttribute("visibility", "visible");
    const filas = visibles.map((s) => {
      const p = s.puntos.find((q) => q[0] === cercano);
      return p && p[1] !== null ? `<div><span class="muestra" style="background:${s.color}"></span>${s.nombre}: <b>${formatoY(p[1], true)}</b></div>` : "";
    }).join("");
    info.innerHTML = `<div class="info-x">${x.etiqueta ? x.etiqueta + ": " : ""}${formatoX(cercano, true)}</div>${filas}`;
    info.style.display = "block";
    const izquierda = (X(cercano) / ancho) * caja.width;
    info.style.left = izquierda > caja.width * 0.6 ? `${izquierda - info.offsetWidth - 10}px` : `${izquierda + 10}px`;
    info.style.top = `${svg.offsetTop + 8}px`;
  });
  zona.addEventListener("pointerleave", () => { info.style.display = "none"; cruz.setAttribute("visibility", "hidden"); });

  return {
    marcarX(v) {
      if (v === null || v === undefined) { marca.setAttribute("visibility", "hidden"); return; }
      marca.setAttribute("x1", X(v)); marca.setAttribute("x2", X(v)); marca.setAttribute("visibility", "visible");
    },
    X, Y, svg,
  };
}

/**
 * Puntos por grupo (una fila por configuración) con la mediana marcada.
 * `grupos`: [{nombre, color, valores: [{valor, etiqueta}]}].
 */
export function graficoPuntos(contenedor, {grupos, formato = String, etiquetaX = "", referencias = []}) {
  contenedor.replaceChildren();
  contenedor.classList.add("grafico");
  const ancho = Math.max(260, contenedor.clientWidth || 600), filaAlto = 30;
  const m = {izq: 150, der: 16, arr: 8, aba: 34};
  const alto = m.arr + m.aba + filaAlto * grupos.length;
  const vals = grupos.flatMap((g) => g.valores.map((v) => v.valor)).concat(referencias.map((r) => r.x));
  let [x0, x1] = [Math.min(...vals), Math.max(...vals)];
  const h = (x1 - x0) * 0.06 || 1; x0 -= h; x1 += h;
  const X = (v) => m.izq + ((v - x0) / (x1 - x0)) * (ancho - m.izq - m.der);
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto}, contenedor);
  for (const v of marcasLineales(x0, x1, Math.max(3, Math.floor(ancho / 110)))) {
    el("line", {x1: X(v), x2: X(v), y1: m.arr, y2: alto - m.aba, class: "rejilla"}, svg);
    el("text", {x: X(v), y: alto - m.aba + 16, "text-anchor": "middle", class: "marca"}, svg).textContent = formato(v);
  }
  el("text", {x: ancho - m.der, y: alto - 3, "text-anchor": "end", class: "etiqueta-eje"}, svg).textContent = etiquetaX;
  for (const r of referencias) {
    el("line", {x1: X(r.x), x2: X(r.x), y1: m.arr, y2: alto - m.aba, class: "referencia"}, svg);
    el("line", {x1: X(r.x), x2: X(r.x), y1: alto - m.aba, y2: alto - m.aba + 4, class: "eje"}, svg);
    el("text", {x: X(r.x), y: alto - 3, "text-anchor": "middle", class: "texto-referencia"}, svg).textContent = r.texto;
  }
  const info = document.createElement("div");
  info.className = "info-cursor";
  contenedor.appendChild(info);
  grupos.forEach((g, k) => {
    const yc = m.arr + filaAlto * (k + 0.5);
    el("text", {x: m.izq - 10, y: yc + 4, "text-anchor": "end", class: "nombre-grupo"}, svg).textContent = g.nombre;
    const ordenados = g.valores.map((v) => v.valor).sort((a, b) => a - b);
    const med = ordenados.length % 2 ? ordenados[(ordenados.length - 1) / 2] : (ordenados[ordenados.length / 2 - 1] + ordenados[ordenados.length / 2]) / 2;
    el("line", {x1: X(med), x2: X(med), y1: yc - 11, y2: yc + 11, stroke: "var(--tinta)", "stroke-width": 2}, svg);
    for (const v of g.valores) {
      const c = el("circle", {cx: X(v.valor), cy: yc + (v.dy || 0), r: 5, fill: g.color, "fill-opacity": 0.75, stroke: "var(--superficie)", "stroke-width": 2}, svg);
      c.addEventListener("pointerenter", () => {
        info.innerHTML = `<div class="info-x">${g.nombre}</div><div>${v.etiqueta}: <b>${formato(v.valor)}</b></div>`;
        info.style.display = "block";
        const caja = svg.getBoundingClientRect(), izq = (X(v.valor) / ancho) * caja.width;
        info.style.left = izq > caja.width * 0.6 ? `${izq - info.offsetWidth - 12}px` : `${izq + 12}px`;
        info.style.top = `${svg.offsetTop + (yc / alto) * caja.height - 10}px`;
      });
      c.addEventListener("pointerleave", () => { info.style.display = "none"; });
    }
  });
}

/**
 * Mapa de un recorrido. `coord`: [[x, y]] de las ciudades; `ruta`: orden de visita.
 * Opcionales: `sale` y `entra` (pares de ciudades), `mejor` (ruta), `extremos` (ciudades
 * resaltadas) y `etiquetas` (números de ciudad dentro de los círculos).
 */
export function mapaRecorrido(contenedor, coord, {ruta, sale = [], entra = [], prohibidos = [], mejor = null, extremos = [], etiquetas = true, radio = 11, lado = 400}) {
  contenedor.replaceChildren();
  const xs = coord.map((c) => c[0]), ys = coord.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min(1, 1) * (lado - 2 * (radio + 8)) / Math.max(x1 - x0, y1 - y0);
  const ancho = (x1 - x0) * escala + 2 * (radio + 8), alto = (y1 - y0) * escala + 2 * (radio + 8);
  const P = (k) => [radio + 8 + (coord[k][0] - x0) * escala, alto - (radio + 8) - (coord[k][1] - y0) * escala];
  const svg = el("svg", {viewBox: `0 0 ${ancho.toFixed(1)} ${alto.toFixed(1)}`, role: "img", "aria-label": "Mapa del recorrido"}, contenedor);
  const linea = (a, b, clase) => { const [xa, ya] = P(a), [xb, yb] = P(b); el("line", {x1: xa, y1: ya, x2: xb, y2: yb, class: clase}, svg); };
  const n = ruta.length;
  if (mejor) for (let k = 0; k < n; k++) linea(mejor[k], mejor[(k + 1) % n], "arco-mejor");
  const esSale = (a, b) => sale.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  for (let k = 0; k < n; k++) {
    const a = ruta[k], b = ruta[(k + 1) % n];
    linea(a, b, esSale(a, b) ? "arco-sale" : "arco");
  }
  for (const [a, b] of prohibidos) linea(a, b, "arco-tabu");
  for (const [a, b] of entra) linea(a, b, "arco-entra");
  coord.forEach((_, k) => {
    const [x, y] = P(k), g = el("g", {class: "ciudad" + (extremos.includes(k) ? " extremo" : "")}, svg);
    el("circle", {cx: x, cy: y, r: etiquetas ? radio : 4}, g);
    if (etiquetas) el("text", {x, y}, g).textContent = k;
  });
  return svg;
}

/** Colores de los trabajos en los diagramas de Gantt (paleta validada; cada barra lleva su etiqueta). */
export const COLORES_TRABAJOS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];

/**
 * Diagrama de Gantt. `barras`: [{maquina, inicio, duracion, trabajo, etiqueta, resaltada}].
 * Opcionales: `horizonte` (eje fijo), `referencias` [{x, texto}], `colores` (por trabajo o una función).
 */
export function gantt(contenedor, {barras, M, horizonte, referencias = [], color = (b) => COLORES_TRABAJOS[b.trabajo % COLORES_TRABAJOS.length], etiquetaMaquina = (m) => `M${m}`, alto = null, infoBarra = null}) {
  contenedor.replaceChildren();
  contenedor.classList.add("grafico");
  const ancho = Math.max(260, contenedor.clientWidth || 600), fila = 26;
  const m = {izq: 34, der: 12, arr: 6, aba: 30};
  const H = alto || m.arr + m.aba + fila * M;
  const fin = horizonte || Math.max(1, ...barras.map((b) => b.inicio + b.duracion));
  const X = (v) => m.izq + (v / fin) * (ancho - m.izq - m.der);
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${H}`, width: ancho, height: H, role: "img", "aria-label": "Diagrama de Gantt"}, contenedor);
  for (const v of marcasLineales(0, fin, Math.max(3, Math.floor(ancho / 90)))) {
    el("line", {x1: X(v), x2: X(v), y1: m.arr, y2: H - m.aba, class: "rejilla"}, svg);
    el("text", {x: X(v), y: H - m.aba + 15, "text-anchor": "middle", class: "marca"}, svg).textContent = v;
  }
  el("text", {x: ancho - m.der, y: H - 3, "text-anchor": "end", class: "etiqueta-eje"}, svg).textContent = "tiempo";
  for (let k = 0; k < M; k++)
    el("text", {x: m.izq - 6, y: m.arr + fila * (k + 0.5) + 4, "text-anchor": "end", class: "marca"}, svg).textContent = etiquetaMaquina(k);
  const info = document.createElement("div");
  info.className = "info-cursor";
  contenedor.appendChild(info);
  for (const b of barras) {
    const x0 = X(b.inicio), w = Math.max(1, X(b.inicio + b.duracion) - x0), y0 = m.arr + fila * b.maquina + 3;
    const g = el("g", {}, svg);
    el("rect", {x: x0 + 1, y: y0, width: Math.max(1, w - 2), height: fila - 6, rx: 3, fill: color(b), "fill-opacity": b.atenuada ? 0.25 : 0.85,
      stroke: b.resaltada ? "#1a1a2e" : "none", "stroke-width": b.resaltada ? 2.5 : 0}, g);
    if (w > 16) el("text", {x: x0 + w / 2, y: y0 + (fila - 6) / 2 + 4, "text-anchor": "middle", class: "texto-barra"}, g).textContent = b.etiqueta;
    if (infoBarra) {
      g.addEventListener("pointerenter", () => {
        info.innerHTML = infoBarra(b);
        info.style.display = "block";
        const caja = svg.getBoundingClientRect(), izq = ((x0 + w) / ancho) * caja.width;
        info.style.left = izq > caja.width * 0.65 ? `${(x0 / ancho) * caja.width - info.offsetWidth - 6}px` : `${izq + 6}px`;
        info.style.top = `${svg.offsetTop + (y0 / H) * caja.height}px`;
      });
      g.addEventListener("pointerleave", () => { info.style.display = "none"; });
    }
  }
  for (const r of referencias) {
    el("line", {x1: X(r.x), x2: X(r.x), y1: m.arr - 2, y2: H - m.aba, class: r.clase || "referencia"}, svg);
    const cerca = X(r.x) > ancho - m.der - 75;
    el("text", {x: cerca ? X(r.x) - 3 : X(r.x) + 3, y: r.arriba ? m.arr + 9 : H - m.aba - 3, "text-anchor": cerca ? "end" : "start", class: "texto-referencia"}, svg).textContent = r.texto;
  }
  return svg;
}

/** Color de una escala secuencial azul, de claro (0) a oscuro (1). */
export function azulSecuencial(t) {
  const a = [242, 246, 252], b = [28, 79, 156], u = Math.min(Math.max(t, 0), 1);
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * u)).join(",")})`;
}

/**
 * Mapa de calor: una fila por elemento y una columna por iteración.
 * `valores[c][f]` es el valor de la fila f en la columna c, entre 0 y `maximo`.
 */
export function mapaCalor(contenedor, {valores, maximo = 1, etiquetaFila = (f) => f, etiquetaColumnas = "iteración", marcar = null, formato = (v) => v.toFixed(2), titulo = ""}) {
  contenedor.replaceChildren();
  contenedor.classList.add("grafico");
  const C = valores.length, F = valores[0].length;
  const ancho = Math.max(260, contenedor.clientWidth || 600), m = {izq: 34, der: 8, arr: 4, aba: 30};
  const celdaAlto = Math.max(6, Math.min(18, Math.floor(320 / F)));
  const alto = m.arr + m.aba + celdaAlto * F, w = (ancho - m.izq - m.der) / C;
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto, role: "img", "aria-label": titulo}, contenedor);
  const info = document.createElement("div");
  info.className = "info-cursor";
  contenedor.appendChild(info);
  for (let c = 0; c < C; c++) for (let f = 0; f < F; f++) {
    const r = el("rect", {x: m.izq + c * w, y: m.arr + f * celdaAlto, width: Math.max(w - (w > 4 ? 1 : 0), 1), height: celdaAlto - (celdaAlto > 8 ? 1 : 0), fill: valores[c][f] === null ? "#f7f7f5" : azulSecuencial(valores[c][f] / maximo)}, svg);
    if (valores[c][f] === null) continue;
    r.addEventListener("pointerenter", () => {
      info.innerHTML = `<div class="info-x">${etiquetaColumnas} ${c}</div><div>${etiquetaFila(f)}: <b>${formato(valores[c][f])}</b></div>`;
      info.style.display = "block";
      const caja = svg.getBoundingClientRect(), izq = ((m.izq + (c + 1) * w) / ancho) * caja.width;
      info.style.left = izq > caja.width * 0.65 ? `${((m.izq + c * w) / ancho) * caja.width - info.offsetWidth - 6}px` : `${izq + 6}px`;
      info.style.top = `${svg.offsetTop + ((m.arr + f * celdaAlto) / alto) * caja.height}px`;
    });
    r.addEventListener("pointerleave", () => { info.style.display = "none"; });
  }
  const paso = Math.max(1, Math.round(F / 12));
  for (let f = 0; f < F; f += paso) el("text", {x: m.izq - 5, y: m.arr + (f + 0.5) * celdaAlto + 3.5, "text-anchor": "end", class: "marca"}, svg).textContent = etiquetaFila(f);
  for (const v of marcasLineales(0, C - 1, Math.max(3, Math.floor(ancho / 90)))) if (Number.isInteger(v))
    el("text", {x: m.izq + (v + 0.5) * w, y: alto - m.aba + 15, "text-anchor": "middle", class: "marca"}, svg).textContent = v;
  el("text", {x: ancho - m.der, y: alto - 3, "text-anchor": "end", class: "etiqueta-eje"}, svg).textContent = etiquetaColumnas;
  if (marcar !== null) el("rect", {x: m.izq + marcar * w, y: m.arr - 1, width: w, height: celdaAlto * F + 2, fill: "none", stroke: "#1a1a2e", "stroke-width": 1.5}, svg);
  return svg;
}

/**
 * Diagrama de dispersión con marcas de dos formas, anillos, cruces, rectángulos y una curva de referencia.
 * `puntos`: [{x, y, color, forma: "circulo" | "triangulo", anillo, tachado, hueco, info}].
 */
export function dispersion(contenedor, {puntos, curva = null, rectangulos = [], dominio, etiquetaX = "", etiquetaY = "", formatoX = String, formatoY = String, alto = 340}) {
  contenedor.replaceChildren();
  contenedor.classList.add("grafico");
  const ancho = Math.max(260, contenedor.clientWidth || 600), m = {izq: 56, der: 14, arr: 10, aba: 36};
  const [[x0, x1], [y0, y1]] = dominio;
  const X = (v) => m.izq + ((v - x0) / (x1 - x0)) * (ancho - m.izq - m.der);
  const Y = (v) => m.arr + (1 - (v - y0) / (y1 - y0)) * (alto - m.arr - m.aba);
  if (etiquetaY) { const t = document.createElement("div"); t.className = "titulo-eje-y"; t.textContent = etiquetaY; contenedor.appendChild(t); }
  const svg = el("svg", {viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto}, contenedor);
  for (const v of marcasLineales(y0, y1, 5)) {
    el("line", {x1: m.izq, x2: ancho - m.der, y1: Y(v), y2: Y(v), class: "rejilla"}, svg);
    el("text", {x: m.izq - 6, y: Y(v) + 4, "text-anchor": "end", class: "marca"}, svg).textContent = formatoY(v);
  }
  for (const v of marcasLineales(x0, x1, Math.max(3, Math.floor(ancho / 100)))) {
    el("line", {x1: X(v), x2: X(v), y1: m.arr, y2: alto - m.aba, class: "rejilla"}, svg);
    el("text", {x: X(v), y: alto - m.aba + 16, "text-anchor": "middle", class: "marca"}, svg).textContent = formatoX(v);
  }
  el("line", {x1: m.izq, x2: ancho - m.der, y1: alto - m.aba, y2: alto - m.aba, class: "eje"}, svg);
  el("text", {x: ancho - m.der, y: alto - 3, "text-anchor": "end", class: "etiqueta-eje"}, svg).textContent = etiquetaX;
  const idRecorte = "rec-" + Math.random().toString(36).slice(2);
  el("rect", {x: m.izq, y: m.arr, width: ancho - m.izq - m.der, height: alto - m.arr - m.aba}, el("clipPath", {id: idRecorte}, el("defs", {}, svg)));
  const g = el("g", {"clip-path": `url(#${idRecorte})`}, svg);
  for (const r of rectangulos)
    el("rect", {x: Math.min(X(r.x0), X(r.x1)), y: Math.min(Y(r.y0), Y(r.y1)), width: Math.abs(X(r.x1) - X(r.x0)), height: Math.abs(Y(r.y1) - Y(r.y0)),
      fill: r.color || "#eda100", "fill-opacity": r.opacidad ?? 0.12, stroke: r.color || "#eda100", "stroke-width": 1.2, "stroke-dasharray": "3 2"}, g);
  if (curva) el("polyline", {points: curva.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" "), fill: "none", stroke: "#1a1a2e", "stroke-width": 1.5, "stroke-dasharray": "5 3"}, g);
  const info = document.createElement("div");
  info.className = "info-cursor";
  contenedor.appendChild(info);
  for (const p of puntos) {
    const cx = X(p.x), cy = Y(p.y), grupo = el("g", {}, g);
    if (p.anillo) el("circle", {cx, cy, r: 10, fill: "none", stroke: "#1a1a2e", "stroke-width": 2}, grupo);
    const relleno = p.hueco ? "#ffffff" : p.color;
    if (p.forma === "triangulo") el("path", {d: `M${cx},${cy - 7} L${cx + 6.5},${cy + 5} L${cx - 6.5},${cy + 5} Z`, fill: relleno, stroke: p.hueco ? p.color : "#ffffff", "stroke-width": p.hueco ? 2 : 1.5}, grupo);
    else el("circle", {cx, cy, r: 5.5, fill: relleno, stroke: p.hueco ? p.color : "#ffffff", "stroke-width": p.hueco ? 2 : 1.5}, grupo);
    if (p.tachado) { el("line", {x1: cx - 6, y1: cy - 6, x2: cx + 6, y2: cy + 6, stroke: "#b42318", "stroke-width": 2}, grupo); el("line", {x1: cx - 6, y1: cy + 6, x2: cx + 6, y2: cy - 6, stroke: "#b42318", "stroke-width": 2}, grupo); }
    if (p.etiqueta !== undefined) el("text", {x: cx + 8, y: cy - 6, class: "marca"}, grupo).textContent = p.etiqueta;
    if (p.info) {
      grupo.addEventListener("pointerenter", () => {
        info.innerHTML = p.info; info.style.display = "block";
        const caja = svg.getBoundingClientRect(), izq = (cx / ancho) * caja.width;
        info.style.left = izq > caja.width * 0.6 ? `${izq - info.offsetWidth - 12}px` : `${izq + 12}px`;
        info.style.top = `${svg.offsetTop + (cy / alto) * caja.height - 10}px`;
      });
      grupo.addEventListener("pointerleave", () => { info.style.display = "none"; });
    }
  }
  return {svg, X, Y};
}
