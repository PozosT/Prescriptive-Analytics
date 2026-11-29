// ajustar_marcos.js — ajusta el alto de los marcos de las simulaciones al de su contenido.
window.addEventListener("message", (ev) => {
  const datos = ev.data;
  if (!datos || typeof datos.alto !== "number") return;
  for (const marco of document.querySelectorAll("iframe.simulacion"))
    if (marco.contentWindow === ev.source) marco.style.height = `${Math.ceil(datos.alto) + 4}px`;
});
