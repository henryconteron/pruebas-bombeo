# Análisis de pruebas de bombeo

Herramienta web para interpretar pruebas de bombeo a caudal constante. Cargas el tiempo y el descenso de uno o varios pozos y la página estima la transmisividad, el almacenamiento y, si los datos lo sostienen, la filtración desde un acuitardo o el drenaje diferido de un acuífero libre, con su incertidumbre.

Página: https://henryconteron.github.io/pruebas-bombeo/

## Fichas e informe

El inicio tiene cuatro fichas: el bombeo, las medidas, el acuífero y la recta. Cada una hace una pregunta y responde al momento, con un dibujo del pozo y del nivel del agua que sale de tus datos. **Más detalle** abre la misma parte en las secciones completas, que siguen el mismo orden y colores, y **Menos detalle** regresa.

El informe se arma con lo que haya, incluso un solo dato, y sale en PDF o como texto. El nombre del estudio, el sitio, el autor y las notas se guardan en el navegador y no van en los enlaces.

## Qué hace

- **Gráfico de diagnóstico** log-log con la derivada de Bourdet et al. (1989) y guía de lectura (Renard et al., 2009).
- **Ajuste de curvas** por mínimos cuadrados (Levenberg-Marquardt en logaritmos) a todos los pozos a la vez:
  - Theis (1935), acuífero confinado.
  - Hantush y Jacob (1955), semiconfinado: da L y la resistencia del acuitardo c = L²/T.
  - Neuman (1974), libre con drenaje diferido: da S, Sy y Kz/Kr (necesita el espesor saturado).
- **Incertidumbre:** intervalo del 95 % linealizado y otro corregido por la autocorrelación de los residuos (AR(1)); avisos de parámetros no acotados o muy correlacionados; comparación de modelos con AICc.
- **Línea recta de Cooper-Jacob (1946)** con ventana automática por u ≤ 0,01 o 0,05, y **recuperación de Theis (1935)** con el cociente S′/S.
- Recuperación también dentro del ajuste, por superposición.
- Unidades de tiempo, descenso, distancia y caudal a elegir. Lee archivos CSV, TSV o de texto.
- Exporta el gráfico en PNG o SVG, los resultados en CSV, un informe para imprimir o guardar en PDF y un enlace con los datos.
- Seis pruebas publicadas como ejemplo (Oude Korendijk, Dalem, Fetter, Hall, Lohman y Hardinxveld).

La pestaña **Metodología** tiene las ecuaciones, la derivación de la solución de Neuman usada, la verificación y las referencias con DOI.

## Verificación

```
node tests/pruebas.js                         # 337 pruebas, ~40 s
python3 tests/generar_referencias.py          # vuelve a calcular las referencias (mpmath, scipy; lento)
python3 tests/comparar_ttim.py tests/ttim_neuman.json   # comparación con TTim (pip install ttim)
npx http-server -p 8125 . && NODE_PATH=… node tests/interfaz.js   # interfaz en Chrome sin ventana (puppeteer)
```

- W(u), K₀ y W(u, r/L) contra mpmath (error relativo < 10⁻¹²).
- Neuman contra la misma transformada en alta precisión (< 5·10⁻⁵), contra la integral en el tiempo de Neuman (1974) y contra TTim con 40 capas (< 0,6 %).
- Oude Korendijk (Theis) y Dalem (Hantush) reproducen los ajustes publicados de AQTESOLV y de Yang (2020) en 4 a 5 cifras; Fetter y Hall, los de hytool y los libros; Lohman (Neuman) da T y Sy iguales a AQTESOLV y Kz/Kr un 18 % menor.

Lo que no se pudo verificar está en la sección 9 de la metodología.

## Archivos

```
index.html            página
js/funciones.js       W(u), Hantush, Neuman (Laplace + Stehfest), K0
js/ajuste.js          ajuste, incertidumbre, Cooper-Jacob, recuperación, derivada de Bourdet
js/trabajador.js      ajuste en segundo plano (Web Worker)
js/ejemplos.js        pruebas publicadas
js/graficos.js        gráficos SVG y exportación
js/estado.js          revisión del estado que llega por enlace o guardado
js/app.js             interfaz
js/fichas.js          preguntas, dibujos e informe
js/marco.js           inicio, fichas e informe: piezas comunes con mis otras herramientas
js/metodologia.js     pestaña de metodología
vendor/katex/         KaTeX para las ecuaciones (MIT)
vendor/nucleo/        geo-nucleo, funciones comunes con mis otras herramientas (MIT; no se edita aquí)
tests/                pruebas y scripts de referencia
vendor/letras/        Fredoka y Nunito Sans (SIL OFL 1.1)
```

## Licencia

Código bajo licencia [MIT](LICENSE). KaTeX bajo su propia licencia MIT. Los datos de los ejemplos son mediciones publicadas en las obras citadas, tal como las transcriben TTim (Bakker, MIT) y hytool (Renard, MIT).

Las letras Fredoka y Nunito Sans van en `vendor/letras/` con su licencia SIL OFL 1.1.

## Límites

No modela almacenamiento ni pérdidas del pozo, penetración parcial, bordes, caudal variable, doble porosidad ni acuitardos con almacenamiento. S que sale del pozo de bombeo no es fiable. En acuíferos libres con descensos grandes conviene corregir antes con s − s²/(2b).

## Citar y cambios

Los datos para citar están en [CITATION.cff](CITATION.cff) (GitHub los muestra en «Cite this repository») y los cambios, en [CHANGELOG.md](CHANGELOG.md). Cada cambio corre las pruebas de cálculo y `node tests/pagina.mjs`, que abre la página en Chrome y recorre pestañas, fichas e informe. Los `.js` y `.css` se piden con `?v=` y una huella de su contenido: después de cambiarlos, `node tests/version.cjs --poner` (necesita Node 22, sin instalar nada más).
