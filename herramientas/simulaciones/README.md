# Simulaciones interactivas

Las páginas están en `_extra/simulaciones/`, que el libro publica en `simulaciones/`, y se incrustan en los capítulos con un `iframe` de clase `simulacion`. Son HTML y JavaScript sin dependencias externas.

- `generar_instancias.py` escribe `_extra/simulaciones/instancias.js` (las ciudades de los capítulos 1 a 6, con `np.random.seed(42)`) y `referencias_python.json`, con costos y cambios de costo calculados en Python.
- `prueba_recocido.mjs` compara el JavaScript con esas referencias y revisa las invariantes de las simulaciones del recocido.
- `referencias_taller.py`, `referencias_flujo.py` y `referencias_hormigas.py` toman el código de los capítulos 6, 8, 9 y 10 (evaluación de los talleres, VND, cruces, mutaciones, elección y feromona de la colonia) y guardan casos con los sorteos fijados; `prueba_vns.mjs`, `prueba_ag.mjs` y `prueba_hormigas.mjs` comprueban que `taller.js`, `flujo.js` y `hormigas.js` dan los mismos resultados y revisan sus invariantes.
- `generar_instancias.py` también escribe los talleres del capítulo 8 (con sus óptimos, por ramificación y acotamiento) y las mochilas del capítulo 10 (con sus óptimos, por programación dinámica).
- `referencias_nsga2.py` toma el código de NSGA-II del capítulo 14 (objetivos, frentes, apiñamiento, torneo, cruce y mutación, con los sorteos fijados); `prueba_nsga2.mjs` lo compara con `nsga2.js` y revisa el frente exacto del portafolio, que `generar_instancias.py` calcula resolviendo, para cada rendimiento, el problema de mínima varianza en cada soporte posible.
- `referencias_pso.py` toma `Particula_VRP` del capítulo 11 (decodificación, costo, velocidad con los números aleatorios fijados y posición); `prueba_pso.mjs` lo compara con `pso.js`. `generar_instancias.py` calcula el óptimo del ruteo de 8 clientes con Held-Karp por subconjunto y programación dinámica sobre las particiones.
- `referencias_lns.py` toma `LNS_Flowshop` del capítulo 8 (destrucción con las posiciones fijadas y reparación voraz); `prueba_lns.mjs` lo compara con el LNS de `flujo.js`.
- `referencias_tabu.py` ejecuta la función `busqueda_tabu` del cuaderno del capítulo 5, con el orden de los vecinos fijo, y guarda sus trayectorias en `referencias_tabu.json`; `prueba_tabu.mjs` comprueba que `tabu.js` las reproduce iteración por iteración y revisa las invariantes de las simulaciones de la búsqueda tabú.

```bash
python generar_instancias.py ../../_extra/simulaciones/instancias.js referencias_python.json
node prueba_recocido.mjs ../../_extra/simulaciones referencias_python.json
python referencias_tabu.py ../../05_Tabu/busqueda_tabu.ipynb referencias_tabu.json
node prueba_tabu.mjs ../../_extra/simulaciones referencias_tabu.json
python referencias_taller.py ../../08_LNS/busqueda_vecindarios_grandes.ipynb ../../06_VNS/busqueda_vecindad_variable.ipynb referencias_taller.json
node prueba_vns.mjs ../../_extra/simulaciones referencias_taller.json
python referencias_flujo.py ../../08_LNS/busqueda_vecindarios_grandes.ipynb ../../09_Geneticos/algoritmos_geneticos.ipynb referencias_flujo.json
node prueba_ag.mjs ../../_extra/simulaciones referencias_flujo.json
python referencias_hormigas.py ../../10_Colonia_hormigas/colonia_hormigas.ipynb referencias_hormigas.json
node prueba_hormigas.mjs ../../_extra/simulaciones referencias_hormigas.json
python referencias_nsga2.py ../../14_Multiobjetivo/optimizacion_multiobjetivo.ipynb referencias_nsga2.json
node prueba_nsga2.mjs ../../_extra/simulaciones referencias_nsga2.json
python referencias_pso.py ../../11_PSO/enjambre_particulas.ipynb referencias_pso.json
node prueba_pso.mjs ../../_extra/simulaciones referencias_pso.json
python referencias_lns.py ../../08_LNS/busqueda_vecindarios_grandes.ipynb referencias_lns.json
node prueba_lns.mjs ../../_extra/simulaciones referencias_lns.json
```

Las simulaciones evitan funciones como `Math.log` o `Math.cos` en los cálculos que se repiten, porque pueden diferir en el último decimal entre motores de JavaScript y, con la misma semilla, dar corridas distintas en navegadores distintos. Por eso la mutación gaussiana de NSGA-II usa la suma de 12 uniformes menos 6, una aproximación de la normal estándar.
