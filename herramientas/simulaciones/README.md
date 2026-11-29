# Simulaciones interactivas

Las páginas están en `_extra/simulaciones/`, que el libro publica en `simulaciones/`, y se incrustan en los capítulos con un `iframe` de clase `simulacion`. Son HTML y JavaScript sin dependencias externas.

- `generar_instancias.py` escribe `_extra/simulaciones/instancias.js` (las ciudades de los capítulos 1 a 6, con `np.random.seed(42)`) y `referencias_python.json`, con costos y cambios de costo calculados en Python.
- `prueba_recocido.mjs` compara el JavaScript con esas referencias y revisa las invariantes de las simulaciones del recocido.
- `referencias_tabu.py` ejecuta la función `busqueda_tabu` del cuaderno del capítulo 5, con el orden de los vecinos fijo, y guarda sus trayectorias en `referencias_tabu.json`; `prueba_tabu.mjs` comprueba que `tabu.js` las reproduce iteración por iteración y revisa las invariantes de las simulaciones de la búsqueda tabú.

```bash
python generar_instancias.py ../../_extra/simulaciones/instancias.js referencias_python.json
node prueba_recocido.mjs ../../_extra/simulaciones referencias_python.json
python referencias_tabu.py ../../05_Tabu/busqueda_tabu.ipynb referencias_tabu.json
node prueba_tabu.mjs ../../_extra/simulaciones referencias_tabu.json
```
