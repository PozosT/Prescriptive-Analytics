# Simulaciones interactivas

Las páginas están en `_extra/simulaciones/`, que el libro publica en `simulaciones/`, y se incrustan en los capítulos con un `iframe` de clase `simulacion`. Son HTML y JavaScript sin dependencias externas.

- `generar_instancias.py` escribe `_extra/simulaciones/instancias.js` (las ciudades de los capítulos 1 a 6, con `np.random.seed(42)`) y `referencias_python.json`, con costos y cambios de costo calculados en Python.
- `prueba_recocido.mjs` compara el JavaScript con esas referencias y revisa las invariantes de las simulaciones del recocido.

```bash
python generar_instancias.py ../../_extra/simulaciones/instancias.js referencias_python.json
node prueba_recocido.mjs ../../_extra/simulaciones referencias_python.json
```
