/* Pestaña de metodología: ecuaciones (KaTeX), supuestos, verificación y referencias. */
/* global katex */
(function (root) {
  "use strict";
  function ec(tex) { return "<div class='ecuacion' data-tex='" + tex.replace(/'/g, "&#39;") + "'></div>"; }
  function i(tex) { return "<span data-texi='" + tex.replace(/'/g, "&#39;") + "'></span>"; }
  function doi(d) { return " <a href='https://doi.org/" + d + "'>doi:" + d + "</a>"; }
  function fila(c) { return "<tr>" + c.map(function (x, k) { return "<td" + (k > 0 ? " class='num'" : "") + ">" + x + "</td>"; }).join("") + "</tr>"; }

  var HTML = [
    "<h2>Metodología</h2>",
    "<p>La página interpreta una prueba de bombeo a caudal constante con las soluciones analíticas clásicas: Theis (1935) para un acuífero confinado, Hantush y Jacob (1955) para uno semiconfinado con filtración desde un acuitardo y Neuman (1974) para uno libre con drenaje diferido del nivel freático. Ajusta cada modelo a todos los pozos a la vez por mínimos cuadrados y da los parámetros con su incertidumbre. También tiene los métodos de línea recta de Cooper y Jacob (1946) y de recuperación de Theis (1935), y el gráfico de diagnóstico con la derivada de Bourdet et al. (1989). Unidades internas: metros y días.</p>",

    "<h3>1. Supuestos comunes</h3>",
    "<ul><li>Acuífero homogéneo, de extensión lateral infinita y espesor constante; en Neuman, con anisotropía vertical " + i("K_z \\ne K_r") + ".</li>",
    "<li>Pozo de bombeo que penetra todo el espesor, de radio despreciable y sin almacenamiento propio ni pérdidas de carga.</li>",
    "<li>Caudal " + i("Q") + " constante desde " + i("t = 0") + "; si el bombeo se apaga en " + i("t_p") + ", la recuperación se calcula por superposición.</li>",
    "<li>Descenso medido en piezómetros que penetran todo el espesor (en Neuman, el descenso promediado en el espesor saturado).</li>",
    "<li>En un acuífero libre, descensos pequeños frente al espesor saturado (Neuman linealiza la condición del nivel freático).</li></ul>",

    "<h3>2. Theis (1935)</h3>",
    ec("s(r,t) = \\frac{Q}{4\\pi T}\\,W(u), \\qquad u = \\frac{r^2 S}{4 T t}, \\qquad W(u) = \\int_u^{\\infty}\\frac{e^{-y}}{y}\\,dy = E_1(u)"),
    "<p>" + i("W(u)") + " se calcula con su serie para " + i("u \\le 1") + " (" + i("W = -\\gamma - \\ln u - \\sum_{k\\ge1} (-u)^k/(k\\,k!)") + ") y con la fracción continua de Lentz para " + i("u > 1") + " (Press et al., 2007, §6.3), con error relativo menor que " + i("2\\times10^{-14}") + " frente a mpmath.</p>",

    "<h3>3. Cooper y Jacob (1946)</h3>",
    "<p>Para " + i("u") + " pequeño, " + i("W(u) \\approx -\\gamma - \\ln u") + " y el descenso crece linealmente con " + i("\\log t") + ":</p>",
    ec("s \\approx \\frac{2{,}30\\,Q}{4\\pi T}\\,\\log_{10}\\!\\frac{2{,}25\\,T t}{r^2 S} \\quad\\Rightarrow\\quad T = \\frac{2{,}30\\,Q}{4\\pi\\,\\Delta s}, \\qquad S = \\frac{2{,}25\\,T\\,t_0}{r^2}"),
    "<p>" + i("\\Delta s") + " es el descenso por ciclo logarítmico y " + i("t_0") + " el corte de la recta con " + i("s = 0") + ". La aproximación tiene un error de " + i("\\sim") + "1 % con " + i("u < 0{,}01") + " y de " + i("\\sim") + "2 % con " + i("u < 0{,}05") + " (Kruseman y de Ridder, 1994, §3.1.1). La ventana automática empieza con la mitad tardía de los datos y se mueve hasta que el primer punto cumple " + i("u \\le u_{máx}") + " con la " + i("S") + " y la " + i("T") + " de la propia recta. Los intervalos de " + i("T") + " y " + i("S") + " salen de los errores estándar de la regresión (método delta). En el pozo de bombeo la recta da " + i("T") + " pero no " + i("S") + ", porque las pérdidas del pozo la desplazan.</p>",

    "<h3>4. Recuperación de Theis (1935)</h3>",
    "<p>Tras apagar la bomba en " + i("t_p") + ", el descenso residual es la superposición de un pozo que sigue bombeando y otro que inyecta desde " + i("t_p") + ":</p>",
    ec("s'(t) = \\frac{Q}{4\\pi T}\\left[W(u) - W(u')\\right], \\qquad u' = \\frac{r^2 S'}{4 T t'}, \\quad t' = t - t_p"),
    ec("s' \\approx \\frac{2{,}30\\,Q}{4\\pi T}\\left[\\log_{10}\\frac{t}{t'} + \\log_{10}\\frac{S'}{S}\\right]"),
    "<p>La pendiente de " + i("s'") + " contra " + i("\\log_{10}(t/t')") + " en los datos tardíos (" + i("t/t'") + " cerca de 1) da " + i("T") + " sin depender de las pérdidas del pozo; el corte en " + i("t/t' = 1") + " da " + i("S'/S") + " (Kruseman y de Ridder, 1994, §13.1.1). En el ajuste de curvas, la recuperación entra con la misma superposición, " + i("s(t) = F(t) - F(t - t_p)") + ", para los tres modelos.</p>",

    "<h3>5. Hantush y Jacob (1955)</h3>",
    "<p>Acuífero semiconfinado que recibe agua de un acuitardo sin almacenamiento, de resistencia " + i("c = b'/K'") + ":</p>",
    ec("s = \\frac{Q}{4\\pi T}\\,W\\!\\left(u, \\frac{r}{L}\\right), \\qquad W(u,B) = \\int_u^{\\infty} \\frac{1}{y}\\exp\\!\\left(-y - \\frac{B^2}{4y}\\right)dy, \\qquad L = \\sqrt{T c}"),
    "<p>La integral se evalúa con el cambio " + i("y = e^{\\tau}") + ", que deja un integrando suave, y Gauss-Legendre de 10 puntos por tramos de ancho 0,5 en " + i("\\tau") + ". Frente a la cuadratura de mpmath el error relativo es menor que " + i("10^{-12}") + " en 80 combinaciones de " + i("u") + " entre " + i("10^{-6}") + " y 5 y " + i("r/L") + " entre 0,001 y 5. Cumple los límites " + i("W(u,0) = E_1(u)") + " y " + i("W(0,B) = 2K_0(B)") + ". El ajuste estima " + i("L") + " común a todos los pozos y de ahí " + i("c = L^2/T") + ".</p>",

    "<h3>6. Neuman (1974): acuífero libre</h3>",
    "<p>Flujo radial y vertical en un acuífero anisótropo de espesor " + i("b") + " con almacenamiento elástico " + i("S = S_s b") + ". En el nivel freático, " + i("K_z\\,\\partial s/\\partial z = -S_y\\,\\partial s/\\partial t") + " (drenaje instantáneo, condición linealizada); la base es impermeable. Las variables adimensionales son las de Neuman (1975):</p>",
    ec("s_D = \\frac{4\\pi T s}{Q}, \\qquad t_s = \\frac{T t}{S r^2}, \\qquad \\sigma = \\frac{S}{S_y}, \\qquad \\beta = \\frac{K_z r^2}{K_r b^2}"),
    "<p>La página usa la transformada de Laplace del descenso promediado en el espesor. Separando variables en " + i("z") + " con autofunciones " + i("\\cos(\\varepsilon_n z/b)") + " y desarrollando el caudal uniforme del pozo en esa base se obtiene:</p>",
    ec("\\bar s_D(p) = \\frac{2}{p}\\sum_{n=0}^{\\infty} K_0\\!\\left(\\sqrt{p + \\beta\\varepsilon_n^2}\\right)\\frac{2\\sin^2\\varepsilon_n}{\\varepsilon_n\\,(\\varepsilon_n + \\sin\\varepsilon_n\\cos\\varepsilon_n)}, \\qquad \\varepsilon_n \\tan\\varepsilon_n = \\frac{p}{\\sigma\\beta}"),
    "<p>con " + i("\\varepsilon_n \\in (n\\pi,\\, n\\pi + \\pi/2)") + ". Con " + i("S_y \\to 0") + " solo queda " + i("\\varepsilon_0 \\to 0") + " y la expresión se reduce a la de Theis, " + i("2K_0(\\sqrt p)/p") + ". Las raíces se buscan con Newton protegido por bisección y la serie se corta cuando el término es menor que " + i("10^{-16}") + " de la suma. " + i("K_0") + " se calcula con su serie para " + i("x \\le 2") + " y, para " + i("x > 2") + ", con la regla del trapecio sobre " + i("K_0(x) = \\int_0^\\infty e^{-x\\cosh t}dt") + ", que converge de forma exponencial.</p>",
    "<p>Para volver al tiempo se usa Stehfest (1970) con " + i("N = 16") + ", aplicado a la <b>diferencia</b> entre Neuman y Theis, a la que se suma " + i("E_1(1/4t_s)") + " exacta: la diferencia es más suave a tiempos cortos y el error baja de " + i("1{,}6\\times10^{-4}") + " a " + i("4\\times10^{-5}") + ". Mientras itera, el ajuste usa " + i("N = 12") + " y un corte de la serie más laxo para ir más rápido, y luego pule el resultado con la precisión completa.</p>",
    "<p>La derivación es propia, así que se comprobó de tres maneras independientes (sección 9): contra la misma transformada evaluada en alta precisión con mpmath, contra la integral en el tiempo que publicó Neuman (1974) calculada aparte, y contra TTim, que resuelve el mismo problema con muchas capas.</p>",

    "<h3>7. Ajuste y su incertidumbre</h3>",
    "<p>Se minimiza " + i("\\sum (s_{obs} - s_{mod})^2") + " sobre todos los pozos marcados, con los parámetros en logaritmo (siempre positivos y de escala parecida), por Levenberg-Marquardt (Marquardt, 1963) con jacobiano por diferencias centrales. Se arranca desde varios puntos (la recta de Cooper-Jacob de la mitad tardía da " + i("T") + " y " + i("S") + "; para " + i("L") + ", " + i("S_y") + " y " + i("K_z/K_r") + " se prueban valores típicos) y se sigue el mejor. Los límites permitidos son amplios (por ejemplo " + i("10^{-9} \\le S \\le 0{,}7") + "); si un parámetro queda en el borde, la página avisa de que los datos no lo acotan.</p>",
    "<p>El intervalo del 95 % sale de la covarianza linealizada " + i("\\hat\\sigma^2 (J^\\top J)^{-1}") + " en el espacio logarítmico, con " + i("\\hat\\sigma^2 = SSR/(n-k)") + " y el cuantil de la t de Student con " + i("n-k") + " grados de libertad; por eso es asimétrico en unidades físicas. Ese intervalo supone residuos independientes, y en una prueba de bombeo casi nunca lo son: el modelo sigue la tendencia pero no las ondulaciones, y los residuos vecinos se parecen. La columna \"con autocorrelación\" ensancha el intervalo con un modelo AR(1) de los residuos, multiplicando la desviación por " + i("\\sqrt{(1+\\rho_1)/(1-\\rho_1)}") + ", donde " + i("\\rho_1") + " es la correlación entre residuos consecutivos de cada pozo (la corrección clásica del tamaño de muestra efectivo). Es la que conviene informar. Ninguno de los dos incluye el error del modelo conceptual, que suele ser mayor.</p>",
    "<p>Para comparar modelos se usa el criterio de Akaike corregido para muestras pequeñas (Hurvich y Tsai, 1989):</p>",
    ec("\\mathrm{AICc} = n\\ln\\frac{SSR}{n} + 2K + \\frac{2K(K+1)}{n-K-1}, \\qquad K = k + 1"),
    "<p>" + i("k") + " es el número de parámetros del modelo que se ajustan y el uno que se suma es la varianza de los residuos, que también se estima con los datos. Una diferencia menor que 2 no distingue modelos; mayor que 4 favorece al de menor AICc. Con residuos autocorrelacionados el AICc exagera las diferencias, así que la página lo usa como guía, junto con la forma de la derivada y que los parámetros queden acotados.</p>",

    "<h3>8. Derivada de Bourdet</h3>",
    "<p>" + i("ds/d\\ln t") + " en cada punto como promedio ponderado de las pendientes a izquierda y derecha, tomando vecinos separados al menos " + i("L") + " en " + i("\\ln t") + " (Bourdet et al., 1989):</p>",
    ec("\\left(\\frac{ds}{d\\ln t}\\right)_i = \\frac{\\dfrac{\\Delta s_1}{\\Delta X_1}\\Delta X_2 + \\dfrac{\\Delta s_2}{\\Delta X_2}\\Delta X_1}{\\Delta X_1 + \\Delta X_2}, \\qquad X = \\ln t"),
    "<p>En flujo radial la derivada es constante e igual a " + i("Q/(4\\pi T)") + ". La lectura de las formas típicas sigue a Renard et al. (2009). La derivada se calcula solo en la fase de bombeo.</p>",

    "<h3>9. Verificación</h3>",
    "<p>Las pruebas automáticas (323 comprobaciones, <code>node tests/pruebas.js</code>) cubren:</p>",
    "<div class='tabla'><table><thead><tr><th>Qué</th><th>Contra qué</th><th>Diferencia</th></tr></thead><tbody>",
    fila(["W(u), 23 valores de 10⁻¹² a 700", "mpmath, 30 dígitos", "&lt; 2·10⁻¹⁴"]),
    fila(["K₀, 17 valores", "mpmath", "&lt; 2·10⁻¹⁴"]),
    fila(["W(u, r/L), 80 combinaciones", "cuadratura de mpmath", "&lt; 10⁻¹²"]),
    fila(["Neuman, 45 combinaciones de t<sub>s</sub>, σ y β", "misma transformada en mpmath (50 dígitos, Stehfest de grado 24)", "&lt; 5·10⁻⁵"]),
    fila(["Neuman, σ = 0,01, β = 1, t<sub>s</sub> = 1 y 100", "integral en el tiempo de Neuman (1974), scipy", "4·10⁻⁶ y 1·10⁻⁶"]),
    fila(["Neuman, 28 puntos (4 casos)", "TTim, 40 capas y capa freática de 1 cm", "&lt; 0,6 % (diferencia de discretización de TTim)"]),
    fila(["Neuman con σ → ∞ y a tiempo largo", "Theis con S y con S + Sy", "&lt; 10⁻⁴ y &lt; 0,3 %"]),
    fila(["Ajustes con datos sintéticos exactos", "parámetros con que se generaron", "&lt; 0,2 % (Neuman: S y Kz/Kr &lt; 2 %)"]),
    "</tbody></table></div>",
    "<p><b>Pruebas publicadas.</b> Los ejemplos de la página reproducen los resultados de otros programas con los mismos datos:</p>",
    "<div class='tabla'><table><thead><tr><th>Prueba y modelo</th><th>Publicado</th><th>Esta página</th></tr></thead><tbody>",
    fila(["Oude Korendijk, Theis, H30 y H90 juntos", "AQTESOLV: K = 66,086 m/d, Ss = 2,541·10⁻⁵ 1/m, RMSE = 0,05006 m (Yang, 2020)", "66,088 m/d; 2,5411·10⁻⁵ 1/m; 0,05006 m"]),
    fila(["Dalem, Hantush-Jacob, 4 piezómetros", "K = 45,332 m/d, Ss = 4,762·10⁻⁵ 1/m, c = 331,1 d, RMSE = 0,005917 m (Yang, 2020)", "45,332 m/d; 4,7622·10⁻⁵ 1/m; 331,1 d; 0,005917 m"]),
    fila(["Fetter (2001), Theis", "hytool: T = 1,4·10⁻³ m²/s, S = 2,1·10⁻⁵; Fetter, curva tipo: 1,5·10⁻³ y 2,4·10⁻⁵", "1,425·10⁻³ m²/s; 2,115·10⁻⁵"]),
    fila(["Fetter (2001), Cooper-Jacob desde el 3.er punto", "Fetter: T = 1,5·10⁻³ m²/s, S = 1,7·10⁻⁵", "1,550·10⁻³ m²/s; 1,70·10⁻⁵"]),
    fila(["Hall (1996), Hantush-Jacob", "hytool: T = 1,4·10⁻⁴ m²/s, S = 1·10⁻⁴", "1,446·10⁻⁴ m²/s; 9,99·10⁻⁵"]),
    fila(["Lohman (1972), Neuman", "AQTESOLV: T = 22 980 ft²/d, Sy = 0,15, S = 0,00817, Kz/Kr = 0,25", "23 107 ft²/d; 0,150; 0,00787; 0,21"]),
    fila(["Hardinxveld, recuperación de Theis en el pozo", "MLU, ajuste completo con dos capas y resistencia del pozo: T = 1391 m²/d", "1324 m²/d (IC 95 %: 1172–1496)"]),
    "</tbody></table></div>",
    "<p>Oude Korendijk y Dalem coinciden en 4 a 5 cifras, lo que confirma que la función de pozo, la superposición de varios pozos y el criterio de ajuste son los mismos. En Lohman, " + i("T") + " y " + i("S_y") + " coinciden y " + i("K_z/K_r") + " difiere un 18 %; no se sabe si AQTESOLV usó el piezómetro con penetración parcial, que cambia esa forma de la curva. En Hardinxveld la recta de recuperación es un método distinto del ajuste completo de MLU, así que se espera una diferencia de ese orden. En la comparación de Yang (2020), la fila de AQTESOLV para Dalem coincide con el ajuste de <i>Theis</i> de esta página (K = 49,286 m/d, Ss = 4,559·10⁻⁵, RMSE = 0,007245 m), por lo que no se usó para validar Hantush.</p>",
    "<p><b>Lo que no se pudo verificar.</b> No se pudo consultar el libro de Kruseman y de Ridder (1994) desde aquí, así que sus valores gráficos no se compararon directamente; los resultados de Yang (2020), AQTESOLV y MLU se tomaron de la documentación de TTim. No se comparó con tablas publicadas de las curvas de Neuman (1975), sino con tres cálculos independientes. La interfaz se probó en un Chrome sin ventana con pantalla de celular y de escritorio.</p>",

    "<h3>10. Límites</h3>",
    "<p>Las palabras de la ficha (muy alta, alta, moderada, baja, muy baja) son las clases de Krásný (1993): más de 1000, 100 a 1000, 10 a 100, 1 a 10 y menos de 1 m²/d.</p>",
    "<ul><li>No modela almacenamiento ni pérdidas del pozo, penetración parcial, bordes (recarga o barrera), caudal variable, doble porosidad ni acuitardos con almacenamiento (Hantush, 1960). Si el diagnóstico muestra esas formas, hay que recortar los datos o usar otro programa (TTim, AQTESOLV, MLU).</li>",
    "<li>En acuíferos libres con descensos grandes conviene corregir antes el descenso con " + i("s' = s - s^2/(2b)") + " (Jacob, 1944, en Kruseman y de Ridder, 1994, §5.1); la página no lo hace por ti.</li>",
    "<li>Los parámetros de un piezómetro son un promedio del volumen de acuífero que muestrea; distintos pozos suelen dar valores distintos, y ajustarlos juntos da el promedio que mejor explica todo.</li>",
    "<li>S y los parámetros de forma que salen del pozo de bombeo no son fiables.</li></ul>",

    "<h3>11. Referencias</h3>",
    "<ul class='referencias'>",
    "<li>Bakker, M. (2013). Semi-analytic modeling of transient multi-layer flow with TTim. <i>Hydrogeology Journal</i>, 21, 935–943." + doi("10.1007/s10040-013-0975-2") + "</li>",
    "<li>Bourdet, D., Ayoub, J. A. y Pirard, Y. M. (1989). Use of pressure derivative in well-test interpretation. <i>SPE Formation Evaluation</i>, 4(2), 293–302." + doi("10.2118/12777-PA") + "</li>",
    "<li>Carlson, F. y Randall, J. (2012). MLU: a Windows application for the analysis of aquifer tests and the design of well fields in layered systems. <i>Ground Water</i>, 50(4), 504–510." + doi("10.1111/j.1745-6584.2012.00945.x") + "</li>",
    "<li>Cooper, H. H. y Jacob, C. E. (1946). A generalized graphical method for evaluating formation constants and summarizing well-field history. <i>Transactions, American Geophysical Union</i>, 27(4), 526–534." + doi("10.1029/TR027i004p00526") + "</li>",
    "<li>Duffield, G. M. (2007). <i>AQTESOLV for Windows, version 4.5, user's guide</i>. HydroSOLVE, Reston, VA.</li>",
    "<li>Fetter, C. W. (2001). <i>Applied Hydrogeology</i>, 4.ª ed. Prentice Hall, Upper Saddle River.</li>",
    "<li>Hall, P. (1996). <i>Water Well and Aquifer Test Analysis</i>. Water Resources Publications.</li>",
    "<li>Hantush, M. S. y Jacob, C. E. (1955). Non-steady radial flow in an infinite leaky aquifer. <i>Transactions, American Geophysical Union</i>, 36(1), 95–100." + doi("10.1029/TR036i001p00095") + "</li>",
    "<li>Hurvich, C. M. y Tsai, C.-L. (1989). Regression and time series model selection in small samples. <i>Biometrika</i>, 76(2), 297–307." + doi("10.1093/biomet/76.2.297") + "</li>",
    "<li>Krásný, J. (1993). Classification of transmissivity magnitude and variation. <i>Ground Water</i>, 31(2), 230–236.</li>",
    "<li>Kruseman, G. P. y de Ridder, N. A. (1994). <i>Analysis and Evaluation of Pumping Test Data</i>, 2.ª ed. ILRI, publicación 47, Wageningen.</li>",
    "<li>Kruseman, G. P., de Ridder, N. A. y Verweij, J. M. (1970). <i>Analysis and Evaluation of Pumping Test Data</i>. ILRI, boletín 11, Wageningen.</li>",
    "<li>Lohman, S. W. (1972). <i>Ground-water hydraulics</i>. U.S. Geological Survey Professional Paper 708." + doi("10.3133/pp708") + "</li>",
    "<li>Marquardt, D. W. (1963). An algorithm for least-squares estimation of nonlinear parameters. <i>Journal of the Society for Industrial and Applied Mathematics</i>, 11(2), 431–441." + doi("10.1137/0111030") + "</li>",
    "<li>Neuman, S. P. (1972). Theory of flow in unconfined aquifers considering delayed response of the water table. <i>Water Resources Research</i>, 8(4), 1031–1045." + doi("10.1029/WR008i004p01031") + "</li>",
    "<li>Neuman, S. P. (1974). Effect of partial penetration on flow in unconfined aquifers considering delayed gravity response. <i>Water Resources Research</i>, 10(2), 303–312." + doi("10.1029/WR010i002p00303") + "</li>",
    "<li>Neuman, S. P. (1975). Analysis of pumping test data from anisotropic unconfined aquifers considering delayed gravity response. <i>Water Resources Research</i>, 11(2), 329–342." + doi("10.1029/WR011i002p00329") + "</li>",
    "<li>Press, W. H., Teukolsky, S. A., Vetterling, W. T. y Flannery, B. P. (2007). <i>Numerical Recipes</i>, 3.ª ed. Cambridge University Press.</li>",
    "<li>Renard, P. (2017). Hytool: an open source matlab toolbox for the interpretation of hydraulic tests using analytical solutions. <i>Journal of Open Source Software</i>, 2(19), 441." + doi("10.21105/joss.00441") + "</li>",
    "<li>Renard, P., Glenz, D. y Mejías, M. (2009). Understanding diagnostic plots for well-test interpretation. <i>Hydrogeology Journal</i>, 17, 589–600." + doi("10.1007/s10040-008-0392-0") + "</li>",
    "<li>Stehfest, H. (1970). Algorithm 368: Numerical inversion of Laplace transforms. <i>Communications of the ACM</i>, 13(1), 47–49." + doi("10.1145/361953.361969") + "</li>",
    "<li>Theis, C. V. (1935). The relation between the lowering of the piezometric surface and the rate and duration of discharge of a well using ground-water storage. <i>Transactions, American Geophysical Union</i>, 16(2), 519–524." + doi("10.1029/TR016i002p00519") + "</li>",
    "<li>Yang, X. (2020). <i>Application and comparison of different methods for aquifer test analysis using TTim</i>. Tesis de maestría, TU Delft.</li>",
    "</ul>",
    "<p class='nota'>Datos de los ejemplos: mediciones publicadas en las obras citadas, tal como las transcriben TTim (Bakker; licencia MIT) y hytool (Renard; licencia MIT).</p>"
  ].join("");

  var pintado = false;
  function mostrar(cont) {
    if (pintado) return;
    cont.innerHTML = HTML; pintado = true;
    if (typeof katex === "undefined") return;
    cont.querySelectorAll("[data-tex]").forEach(function (e) { try { katex.render(e.getAttribute("data-tex"), e, { displayMode: true, throwOnError: false }); } catch (x) { e.textContent = e.getAttribute("data-tex"); } });
    cont.querySelectorAll("[data-texi]").forEach(function (e) { try { katex.render(e.getAttribute("data-texi"), e, { throwOnError: false }); } catch (x) { e.textContent = e.getAttribute("data-texi"); } });
  }
  root.Metodologia = { mostrar: mostrar, HTML: HTML };
})(this);
