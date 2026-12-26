/* Preguntas, dibujos e informe de una prueba de bombeo. Las piezas comunes (vistas, controles, informe) están en js/marco.js. */
/* global Marco, Bombeo, Ajuste, Metodologia */
(function () {
  "use strict";
  Marco.conComa();
  var B = Bombeo, M = Marco, D = M.D, sig = M.sig, esc = M.esc, sel = 0;
  var COLOR = { bombeo: "#8fd4f5", medidas: "#ffd166", acuifero: "#8be0b4", recta: "#ffa98f" };
  var UQ = [["Ls", "L/s"], ["m3h", "m³/h"], ["m3d", "m³/día"], ["gpm", "gal/min"]], UT = [["s", "segundos"], ["min", "minutos"], ["h", "horas"], ["d", "días"]];
  var ACUIFERO = { theis: "Confinado", hantush: "Con filtración", neuman: "Libre" };
  var EXPLICA = { theis: "El agua está encerrada bajo una capa que no deja pasar.", hantush: "Una capa vecina deja pasar algo de agua.", neuman: "El agua tiene nivel libre y se drena despacio." };
  function S() { return B.estado(); }
  function n(v) { return M.leer(v === null || v === undefined ? "" : v); }
  function pozo() { sel = Math.min(sel, S().pozos.length - 1); return S().pozos[sel]; }
  function conDatos() { return B.interno().pozos.filter(function (w) { return w.datos.length && w.usar; }); }
  function maximo(w) { return w.datos.reduce(function (m, q) { return Math.max(m, q[1]); }, 0); }
  function R() { var m = B.mejor(); return m ? B.resultados()[m] : null; }
  function dur(d) { return d >= 1 ? sig(d, 2) + (sig(d, 2) === "1" ? " día" : " días") : d * 24 >= 1 ? sig(d * 24, 2) + " h" : sig(d * 1440, 2) + " min"; }
  function listos() { var I = B.interno(), w = conDatos(); return I.prueba.Q > 0 && w.length > 0 && w.every(function (z) { return z.r > 0; }); }
  function falta() { var I = B.interno(), l = [], w = conDatos(); if (!(I.prueba.Q > 0)) l.push("el caudal"); if (!w.length) l.push("los datos de un pozo"); else if (w.some(function (z) { return !(z.r > 0); })) l.push("la distancia al pozo de bombeo"); return l; }
  function rectas() {
    var I = B.interno(), o = []; if (!(I.prueba.Q > 0)) return o;
    I.pozos.forEach(function (w) { var f = B.fase(w, I.prueba); if (f.length < 3 || !(w.r > 0)) return; try { o.push({ w: w, f: f, c: Ajuste.cooperJacob(f, w.r, I.prueba.Q, { umax: B.umax() }) }); } catch (e) { o.push({ w: w, f: f, error: e.message }); } });
    return o;
  }
  function recuperaciones() { var I = B.interno(), o = []; if (!(I.prueba.tp > 0 && I.prueba.Q > 0)) return o; I.pozos.forEach(function (w) { try { o.push({ w: w, c: Ajuste.recuperacionTheis(w.datos, I.prueba.Q, I.prueba.tp, {}) }); } catch (e) { /* sin recuperación */ } }); return o; }
  // T en palabras: clases de Krásný (1993), de diez en diez en m²/día.
  function palabra(T) { return T >= 1000 ? "muy alta" : T >= 100 ? "alta" : T >= 10 ? "moderada" : T >= 1 ? "baja" : "muy baja"; }

  // ---------------------------------------------------------------- dibujo: corte del acuífero con el cono de descenso
  /* o: w, h, letra, pozos [{r, s, nombre}], tipo (modelo), q (0–1, tamaño del chorro), curva(r) -> descenso en m, sel, sinTexto */
  function corte(o) {
    var u = o.letra, g = o.h * 0.3, base = o.h * 0.93, x0 = o.w * 0.24, l = o.pozos || [], rmax = Math.max.apply(null, l.map(function (p) { return p.r; }).concat([1])) * 1.35, smax = Math.max.apply(null, l.map(function (p) { return p.s; }).concat([0]));
    var X = function (r) { return x0 + Math.pow(r / rmax, 0.6) * (o.w - x0 - u * 1.5); }, inv = function (x) { return rmax * Math.pow(Math.max(0, Math.abs(x - x0)) / (o.w - x0 - u * 1.5), 1 / 0.6); };
    var capa = o.tipo === "neuman" ? g + (base - g) * 0.12 : g + (base - g) * 0.2, H = (base - capa) * 0.66, f = o.curva, cero = f ? f(rmax * 0.012 + 0.05) : 1;
    var alto = f ? Math.max(smax, Math.min(cero, smax * 2.4 || cero)) : 1, Y = function (s) { return capa + Math.min(1.08, s / (alto || 1)) * H; };
    var h = D.rect(0, 0, o.w, o.h, "#cdeefb") + D.rect(0, g, o.w, o.h - g, "#e8c27c");
    if (o.tipo && o.tipo !== "neuman") { h += D.rect(0, g + (base - g) * 0.06, o.w, capa - g - (base - g) * 0.06, "#8a6a56"); for (var i = 0; i < o.w / (u * 2.2); i++) h += D.trazo([[i * u * 2.2 + u * 0.4, (g + capa) / 2 + u * 0.2], [i * u * 2.2 + u * 1.5, (g + capa) / 2 + u * 0.2]], o.tipo === "hantush" ? "#8fd4f5" : "#6f5242", u * 0.16, o.tipo === "hantush" ? "stroke-dasharray='" + D.n(u * 0.2) + " " + D.n(u * 0.35) + "'" : ""); }
    // Agua: el borde de arriba es el nivel, que baja hacia el pozo.
    var p = [], x; for (x = 0; x <= o.w + 4; x += 4) p.push([x, f ? Y(f(Math.max(inv(x), rmax * 0.012))) : capa]);
    h += D.forma(p.concat([[o.w + 4, base], [0, base]]), "#3aa7d8") + D.trazo(p, D.tinta, u * 0.2);
    for (x = u; x < o.w; x += u * 2.6) for (var k = 1; k < 4; k++) h += D.circ(x + (k % 2) * u * 1.3, base - k * (base - capa) * 0.17, u * 0.17, "#2b87b5");
    if (f) h += D.trazo([[0, capa], [o.w, capa]], D.tinta, u * 0.13, "stroke-dasharray='" + D.n(u * 0.5) + " " + D.n(u * 0.4) + "' opacity='.6'");
    h += D.rect(0, base, o.w, o.h - base, "#6b5a78") + D.rect(0, g - u * 0.25, o.w, u * 0.5, "#5fae4b");
    // Pozo de bombeo y su chorro
    var pw = u * 1.1, q = o.q || 0; h += D.rect(x0 - pw / 2, g - u * 1.5, pw, base - g + u * 1.3, "#fff", D.borde(u * 0.18)); for (k = 0; k < 6; k++) h += D.trazo([[x0 - pw * 0.28, base - u * (0.7 + k * 0.6)], [x0 + pw * 0.28, base - u * (0.7 + k * 0.6)]], D.tinta, u * 0.12);
    h += D.rect(x0 - pw * 2.6, g - u * 2, pw * 3.1, u * 0.95, "#ff7a59", D.borde(u * 0.18) + " rx='" + D.n(u * 0.3) + "'");
    if (q > 0) { var c = u * (0.3 + 1.15 * q), xq = x0 - pw * 2.6; h += "<path d='M" + D.n(xq) + " " + D.n(g - u * 1.8) + "C" + D.n(xq - u * 1.6) + " " + D.n(g - u * 1.8) + " " + D.n(xq - u * 1.8) + " " + D.n(g - u) + " " + D.n(xq - u * 1.8) + " " + D.n(g - u * 0.1) + "' fill='none' stroke='#3aa7d8' stroke-width='" + D.n(c) + "' stroke-linecap='round'/>"; }
    l.forEach(function (z, j) {
      if (!(z.r > 0) || z.bombeo) return; var a = X(z.r), y = Y(z.s), v = pw * 0.6;
      h += D.rect(a - v / 2, g - u * 0.9, v, (capa + H * 1.2) - g + u * 0.9, "#fff", D.borde(u * 0.15)) + D.rect(a - v / 2 + u * 0.08, y, v - u * 0.16, capa + H * 1.2 - y - u * 0.08, "#3aa7d8");
      if (!o.sinTexto) h += D.letra(a, g - u * 1.35 - (l.length > 2 && j % 2 ? u * 1.1 : 0), u * 0.86, z.nombre, { halo: "#cdeefb" });
      if (!o.sinTexto && (j === o.sel || l.length === 1) && z.s > 0) h += D.placa(a, (capa + y) / 2 + u * 0.35, u * 0.92, "baja " + sig(z.s) + " m", o);
    });
    return D.svg(o, h, "Corte del acuífero con el pozo de bombeo y el nivel del agua");
  }
  function pozosDibujo() { return B.interno().pozos.map(function (w) { return { r: w.r, s: maximo(w), nombre: w.nombre, bombeo: w.bombeo }; }).filter(function (z) { return z.r > 0; }); }
  // Curva del nivel: la del modelo ajustado si ya está; si no, una logarítmica que pasa por lo medido, solo para dibujar.
  function perfil(l) {
    var r = R(), I = B.interno(), w = conDatos();
    if (r && w.length) { var t = w[0].datos.filter(function (q) { return !(I.prueba.tp > 0 && q[0] > I.prueba.tp); }).slice(-1)[0]; t = t ? t[0] : 1; var memo = {}; return function (x) { var k = x.toPrecision(3); if (memo[k] === undefined) { var c = Ajuste.curvaModelo(r, I.prueba, +k, t, t * 1.0001, 2); memo[k] = c[0][1]; } return memo[k]; }; }
    var p = l.filter(function (z) { return z.s > 0 && !z.bombeo; }).sort(function (a, b) { return a.r - b.r; }); if (!p.length) return null;
    var a = p[0], b = p[p.length - 1], m = p.length > 1 && a.s > b.s ? (a.s - b.s) / Math.log(b.r / a.r) : a.s / 3; return function (x) { return Math.max(0, a.s - m * Math.log(x / a.r)); };
  }
  function caudalRel() { var q = B.interno().prueba.Q; return q > 0 ? Math.max(0.08, Math.min(1, Math.log10(q / 5) / 3.3)) : 0; }
  function escena(o, tipo) { var l = pozosDibujo(); o.pozos = l; o.curva = perfil(l); o.q = caudalRel(); o.tipo = tipo; o.sel = sel; return corte(o); }

  var F = {
    bombeo: {
      nombre: "El bombeo", da: "Cuánta agua sale del pozo", panel: "datos", banda: "Caudal, duración, espesor y unidades.",
      pregunta: function () { return "¿Cuánta agua sacas?"; },
      estado: function () { var q = B.interno().prueba.Q; return { hay: q > 0, texto: String(S().Q).replace(".", ",") + " " + (UQ.concat([["m3s", "m³/s"]]).filter(function (z) { return z[0] === S().u.Q; })[0] || ["", ""])[1], falta: "Poner" }; },
      datos: function () { return M.control("q") + M.chips("uq", UQ, S().u.Q, "Unidad") + "<div>" + M.et("¿Apagaste la bomba y seguiste midiendo?") + M.dos(M.campo("tp", "Se apagó a los", S().tp > 0 ? S().tp : "", B.NT[S().u.t]), M.campo("b", "Espesor con agua", S().b > 0 ? S().b : "", S().u.r === "ft" ? "pies" : "m")) + "</div>" + M.pista("Los dos son opcionales. El espesor sirve para la conductividad y para acuíferos libres."); },
      escena: function (o) { return escena(o, R() ? B.mejor() : "theis"); }, ejemplo: esEj,
      resultado: function () { var q = B.interno().prueba.Q; if (!(q > 0)) return { tit: "El bombeo", vacio: "Pon el caudal", nota: "Mídelo con un balde y un cronómetro, un vertedero o el medidor del pozo." }; return { tit: "En un día salen", valor: sig(q), u: "m³", nota: "Son " + sig(q * 1000 / 86400) + " litros por segundo. El método supone que el caudal no cambió durante la prueba." }; },
      acciones: { uq: function (v) { B.cambiar(function (s) { s.u.Q = v; }); }, tp: function (t) { var x = M.leer(t); B.cambiar(function (s) { s.tp = x > 0 ? x : null; }); }, b: function (t) { var x = M.leer(t); B.cambiar(function (s) { s.b = x > 0 ? x : null; }); } },
      arte: function (o) { o.pozos = []; o.q = 0.9; o.tipo = "theis"; o.curva = function (r) { return Math.max(0, 1 - 0.32 * Math.log(r / 0.02)); }; return corte(o); }
    },
    medidas: {
      nombre: "Las medidas", da: "Cómo bajó el agua en cada pozo", panel: "medidas", banda: "Tiempo y descenso de cada pozo, y su gráfico de diagnóstico.",
      pregunta: function () { return "¿Cómo bajó el agua?"; },
      estado: function () { var w = conDatos(); return { hay: w.length > 0 && w.every(function (z) { return z.r > 0; }), parcial: w.length > 0, texto: w.length ? M.plural(w.length, "pozo", "pozos") + (w.some(function (z) { return !(z.r > 0); }) ? ", falta la distancia" : ", bajó " + sig(Math.max.apply(null, w.map(maximo))) + " m") : "", falta: "Pegar datos" }; },
      datos: function () {
        var s = S(), p = pozo();
        return M.pestanas("cual", s.pozos.map(function (q, i) { return q.nombre || "Pozo " + (i + 1); }), sel, ["otro", "Otro pozo"], s.pozos.length > 1 ? ["quita", "Quitar"] : null) +
          M.dos(M.campo("r", p.bombeo ? "Radio del pozo" : "Distancia al que bombea", p.r, s.u.r === "ft" ? "pies" : "m"), M.lista("bombeo", "Este pozo", [["no", "Solo mide"], ["si", "Es el que bombea"]], p.bombeo ? "si" : "no")) +
          M.et("Dos columnas: tiempo desde que prendiste la bomba, y cuánto bajó.") + M.pega("texto", p.texto, "1  0,23\n5  0,50\n10  0,60\n…", 5, "Tiempo y descenso") +
          "<div class='f-chips'>" + M.archivo("archivo-ficha") + "</div>" + M.dos(M.lista("ut", "Tiempo en", UT, s.u.t), M.lista("us", "Descenso en", [["m", "metros"], ["cm", "centímetros"], ["ft", "pies"]], s.u.s));
      },
      escena: function (o) { return escena(o, R() ? B.mejor() : "theis"); }, ejemplo: esEj,
      resultado: function () {
        var p = pozo(), w = B.interno().pozos[sel], l = w.lectura, av = [];
        if (!w.datos.length) return { tit: esc(w.nombre), vacio: (p.texto || "").trim() ? "No entiendo los datos" : "Sin datos", nota: "Pega el tiempo y el descenso desde una hoja de cálculo, o abre un archivo." };
        if (l.saltadas.length) av.push("No se leyó " + (l.saltadas.length === 1 ? "la fila " : "las filas ") + M.unir(l.saltadas.slice(0, 5)) + ".");
        if (l.miles.length) av.push("«" + l.miles[0] + "» parece llevar separador de miles: escríbelo sin él."); if (l.invertido) av.push("Los descensos venían negativos y se les cambió el signo.");
        if (!(w.r > 0)) av.push(p.bombeo ? "Falta el radio del pozo." : "Falta la distancia al pozo que bombea.");
        return { tit: "En " + esc(w.nombre) + " el agua bajó", valor: sig(maximo(w)), u: "m", nota: M.plural(w.datos.length, "medida", "medidas") + ", hasta " + dur(w.datos[w.datos.length - 1][0]) + ".", aviso: av.join(" ") };
      },
      acciones: {
        cual: function (v) { sel = +v; }, otro: function () { B.cambiar(function (s) { s.pozos.push({ nombre: "Pozo " + (s.pozos.length + 1), r: "", bombeo: false, usar: true, texto: "" }); }); sel = S().pozos.length - 1; }, quita: function () { B.cambiar(function (s) { s.pozos.splice(sel, 1); }); sel = 0; },
        r: function (t) { var x = M.leer(t); if (t.trim() && !(x > 0)) return "Debe ser un número mayor que cero."; B.cambiar(function (s) { s.pozos[sel].r = x > 0 ? x : ""; }); }, bombeo: function (v) { B.cambiar(function (s) { s.pozos[sel].bombeo = v === "si"; }); },
        texto: function (t) { if (t !== pozo().texto) B.cambiar(function (s) { s.pozos[sel].texto = t; }); }, ut: function (v) { B.cambiar(function (s) { s.u.t = v; }); }, us: function (v) { B.cambiar(function (s) { s.u.s = v; }); }
      },
      arte: function (o) { o.pozos = [{ r: 25, s: 0.62, nombre: "" }, { r: 70, s: 0.3, nombre: "" }]; o.q = 0.7; o.tipo = "theis"; o.curva = function (r) { return Math.max(0, 0.62 - 0.31 * Math.log(r / 25)); }; return corte(o); }
    },
    acuifero: {
      nombre: "El acuífero", da: "Qué tan bien deja pasar el agua", panel: "ajuste", banda: "Ajuste de curvas de Theis, Hantush y Neuman, con su incertidumbre.",
      pregunta: function () { return "¿Qué tan bien pasa el agua?"; },
      alAbrir: function () { if (listos() && !R() && !B.ajustando() && !B.fallo()) B.ajustar(); },
      estado: function () { var r = R(); return { hay: !!r, texto: r ? "T de " + sig(r.params.T) + " m²/día" : "" }; },
      datos: function () {
        var s = S(), sinB = !(n(s.b) > 0), r = B.resultados(), hechos = ["theis", "hantush", "neuman"].filter(function (k) { return r[k]; });
        return M.et("Se prueban estos tipos y gana el que mejor explica tus datos sin complicarse de más.") + "<div class='f-opciones'>" + ["theis", "hantush", "neuman"].map(function (k) { return M.chip("modelo", k, ACUIFERO[k] + "<small>" + (k === "neuman" && sinB ? "Necesita el espesor con agua" : EXPLICA[k]) + "</small>", s.modelos[k] && !(k === "neuman" && sinB), k === "neuman" && sinB ? " disabled" : ""); }).join("") + "</div>" +
          (hechos.length > 1 ? M.et("Con cada uno: " + hechos.map(function (k) { return ACUIFERO[k].toLowerCase() + ", " + sig(r[k].params.T) + " m²/día"; }).join("; ") + ".") : "");
      },
      escena: function (o) { return escena(o, R() ? B.mejor() : "theis"); }, ejemplo: esEj,
      resultado: function () {
        var f = falta(), m = B.mejor(), r = R(); if (f.length) return { tit: "El acuífero", vacio: "Falta " + M.unir(f), nota: "Con eso se calcula solo." };
        if (B.ajustando()) return { tit: "El acuífero", vacio: "Calculando…", nota: "Busca los valores que mejor siguen tus medidas." };
        if (!r) return { tit: "El acuífero", vacio: "No se pudo ajustar", aviso: B.fallo() };
        var ic = r.icAR.T || r.ic.T, bombea = conDatos().every(function (w) { return w.bombeo; });
        return { tit: ACUIFERO[m] + ". Transmisividad " + palabra(r.params.T), valor: sig(r.params.T), u: "m²/día", filas: bombea ? null : [["S", sig(r.params.S, 2), ""]], nota: "Entre " + sig(ic[0]) + " y " + sig(ic[1]) + " con 95 %. " + (bombea ? "Es el pozo que bombea: S no se puede confiar." : "S es el agua que suelta por cada metro que baja."),
          avisoHtml: r.rho1 > 0.5 && m !== "theis" && B.resultados().theis ? "Ojo: con el tipo confinado da " + sig(B.resultados().theis.params.T) + ", y estos datos no bastan para estar seguros del tipo. <button type='button' data-detalle>Ver la comparación</button>" : r.enLimite.length ? "Los datos no acotan " + esc(M.unir(r.enLimite)) + ". <button type='button' data-detalle>Ver el detalle</button>" : "" };
      },
      acciones: { modelo: function (k) { var s = S(), v = !s.modelos[k]; if (!v && ["theis", "hantush", "neuman"].filter(function (z) { return s.modelos[z]; }).length < 2) return "Deja al menos un tipo."; B.cambiar(function (e) { e.modelos[k] = v; }); F.acuifero.alAbrir(); } },
      arte: function (o) { o.pozos = [{ r: 40, s: 0.5, nombre: "" }]; o.q = 0.5; o.tipo = "neuman"; o.curva = function (r) { return Math.max(0, 0.5 - 0.27 * Math.log(r / 40)); }; return corte(o); }
    },
    recta: {
      nombre: "La recta", da: "Una segunda opinión, rápida", panel: "recta", banda: "Cooper y Jacob, y la recuperación de Theis.",
      pregunta: function () { return "¿Lo confirma el método de la recta?"; },
      estado: function () { var l = rectas().filter(function (z) { return z.c; }); return { hay: l.length > 0, texto: l.length ? "T de " + sig(l[0].c.T) + " m²/día" : "" }; },
      datos: function () {
        var l = rectas().filter(function (z) { return z.c; }), q = recuperaciones();
        return M.et("Pasado un rato, el descenso crece en línea recta si el tiempo va en potencias de diez. La pendiente da la transmisividad.") + (l.length + q.length ? "<div class='f-lista'>" + l.map(function (z) { return "<div class='f-dato'><b>" + sig(z.c.T) + " m²/día</b><span>" + esc(z.w.nombre) + "</span></div>"; }).join("") + q.map(function (z) { return "<div class='f-dato'><b>" + sig(z.c.T) + " m²/día</b><span>" + esc(z.w.nombre) + ", al recuperarse</span></div>"; }).join("") + "</div>" : "") + M.pista("Si mediste cómo subió el agua al apagar la bomba, esa parte es la más confiable en el pozo que bombea.");
      },
      escena: function (o) { return semilog(o); }, ejemplo: esEj,
      resultado: function () {
        var f = falta(); if (f.length) return { tit: "La recta", vacio: "Falta " + M.unir(f) }; var l = rectas(), z = l.filter(function (q) { return q.c; }), r = R();
        if (!z.length) return { tit: "La recta", vacio: "No se puede trazar", aviso: l.length ? l[0].error : "Hacen falta al menos 3 medidas durante el bombeo." };
        var T = z.map(function (q) { return q.c.T; }), a = Math.min.apply(null, T), b = Math.max.apply(null, T), d = r ? Math.max(b / r.params.T, r.params.T / a) : 0;
        return { tit: "Con la recta sale", valor: sig(a) === sig(b) ? sig(a) : sig(a) + " a " + sig(b), u: "m²/día", nota: r ? d < 1.3 ? "Coincide con el ajuste de curvas (" + sig(r.params.T) + ")." : "" : "Ábrela junto con El acuífero para comparar.", aviso: r && d >= 1.3 ? "El ajuste de curvas da " + sig(r.params.T) + ". La recta falla si hay filtración o si el tiempo fue corto." : z.some(function (q) { return !q.c.valido; }) ? "En algún pozo el tiempo fue corto para este método." : "" };
      },
      arte: function (o) { return semilog(o, [{ f: [0.5, 1, 2, 4, 8, 16, 32, 64, 128].map(function (t) { return [t, 0.2 + 0.24 * Math.log(t + 0.6)]; }), c: { pendiente: 0.55, intercepto: 0.2, tmin: 4, t0: 0.44 } }]); }
    }
  };
  // Medidas en papel semilogarítmico, con la recta.
  function semilog(o, l) {
    var u = o.letra, x0 = u * (o.sinTexto ? 1 : 2.6), x1 = o.w - u, y0 = u * 1.2, y1 = o.h - u * (o.sinTexto ? 1 : 2.4), h = D.rect(0, 0, o.w, o.h, "#fff"); l = l || rectas().filter(function (z) { return z.c; });
    if (!l.length) l = [{ f: [], c: null }];
    var t = [], s = []; l.forEach(function (z) { z.f.forEach(function (q) { if (q[0] > 0) { t.push(q[0]); s.push(q[1]); } }); }); if (!t.length) { t = [1, 1000]; s = [0, 1]; }
    var a = Math.floor(Math.log10(Math.min.apply(null, t)) + 1e-9), b = Math.ceil(Math.log10(Math.max.apply(null, t)) - 1e-9), m = Math.max.apply(null, s) * 1.1; if (b <= a) b = a + 1;
    var X = function (v) { return x0 + (Math.log10(v) - a) / (b - a) * (x1 - x0); }, Y = function (v) { return y0 + v / m * (y1 - y0); }, C = ["#2b6fd6", "#c04a12", "#23803a", "#7d3fc4"];
    for (var e = a; e < b; e++) for (var k = 1; k < 10; k++) h += D.trazo([[X(k * Math.pow(10, e)), y0], [X(k * Math.pow(10, e)), y1]], k === 1 ? "#b9c9d3" : "#e4ebef", u * (k === 1 ? 0.12 : 0.07));
    h += D.trazo([[x0, y1], [x0, y0], [x1, y0]], D.tinta, u * 0.2);
    l.forEach(function (z, i) { if (z.c) { var A = Math.max(Math.pow(10, a), z.c.t0), Z = Math.min(Math.pow(10, b), Math.pow(10, (m - z.c.intercepto) / z.c.pendiente)); h += D.trazo([[X(A), Y(Math.max(0, z.c.intercepto + z.c.pendiente * Math.log10(A)))], [X(Z), Y(Math.min(m, z.c.intercepto + z.c.pendiente * Math.log10(Z)))]], "#ff5a3c", u * 0.3); } z.f.forEach(function (q) { if (q[0] > 0) h += D.circ(X(q[0]), Y(q[1]), u * 0.3, C[i % 4], D.borde(u * 0.1)); }); });
    if (!o.sinTexto) h += D.letra((x0 + x1) / 2, o.h - u * 0.7, u * 0.9, "tiempo, en potencias de diez", { halo: false, peso: 600 }) + "<g transform='translate(" + D.n(u * 1.3) + " " + D.n((y0 + y1) / 2) + ") rotate(-90)'>" + D.letra(0, 0, u * 0.9, "cuánto bajó", { halo: false, peso: 600 }) + "</g>";
    return D.svg(o, h, "Descenso contra tiempo en escala logarítmica, con la recta de Cooper y Jacob");
  }
  function esEj() { return !!S().ejemplo; }

  // ---------------------------------------------------------------- informe
  function informe(ancho) {
    var s = S(), I = B.interno(), Q = I.prueba.Q, w = conDatos(), r = R(), m = B.mejor(), rec = rectas().filter(function (z) { return z.c; }), rq = recuperaciones(), cif = [], sec = [], sup = [], fal = [], rev = [], refs = [], bien = [];
    if (listos() && !r && !B.ajustando() && !B.fallo()) setTimeout(B.ajustar, 0);
    if (Q > 0) cif.push(["bombeo", "Caudal", sig(Q * 1000 / 86400), "L/s"]); if (w.length) cif.push(["medidas", "Descenso máximo", sig(Math.max.apply(null, w.map(maximo))), "m"]);
    if (r) { cif.push(["acuifero", "Transmisividad", sig(r.params.T), "m²/día"]); if (!w.every(function (z) { return z.bombeo; })) cif.push(["acuifero", "Almacenamiento", sig(r.params.S, 2), ""]); } else if (rec.length) cif.push(["recta", "Transmisividad, por la recta", sig(rec[0].c.T), "m²/día"]);
    var l = []; if (Q > 0) l.push(["Caudal", sig(Q) + " m³/día"]); if (I.prueba.tp > 0) l.push(["Duración del bombeo", dur(I.prueba.tp)]); if (I.prueba.b > 0) l.push(["Espesor con agua", sig(I.prueba.b) + " m"]); if (l.length) { var dd = M.dl(l); sec.push({ t: "El bombeo", html: dd.html, txt: dd.txt }); }
    if (w.length) {
      var t = M.tabla([["Pozo"], ["Distancia (m)", 1], ["Medidas", 1], ["Hasta"], ["Bajó (m)", 1]], w.map(function (z) { return [z.nombre + (z.bombeo ? " (bombeo)" : ""), z.r > 0 ? sig(z.r) : "falta", z.datos.length, dur(z.datos[z.datos.length - 1][0]), sig(maximo(z))]; }));
      sec.push({ t: "Las medidas", html: M.figura(escena(M.caja(ancho, 330), m || "theis"), r ? "Nivel del agua según el modelo ajustado. Las distancias no están a escala." : "Nivel dibujado entre los pozos medidos, solo como guía. Las distancias no están a escala.") + t.html, txt: t.txt });
    }
    if (r) {
      var N = { T: "Transmisividad (m²/día)", S: "Almacenamiento, S", L: "Factor de filtración (m)", Sy: "Rendimiento específico, Sy", kd: "Permeabilidad vertical entre horizontal" }, f = r.libres.map(function (k) { return [N[k], sig(r.params[k]), r.ic[k] ? sig(r.ic[k][0]) + " a " + sig(r.ic[k][1]) : "—", r.icAR[k] ? sig(r.icAR[k][0]) + " a " + sig(r.icAR[k][1]) : "—"]; });
      if (r.derivados.K !== undefined) f.push(["Conductividad, K (m/día)", sig(r.derivados.K), r.icDerivados.K ? sig(r.icDerivados.K[0]) + " a " + sig(r.icDerivados.K[1]) : "—", "—"]); if (r.derivados.c !== undefined) f.push(["Resistencia de la capa vecina (días)", sig(r.derivados.c), r.icDerivados.c ? sig(r.icDerivados.c[0]) + " a " + sig(r.icDerivados.c[1]) : "—", "—"]);
      t = M.tabla([["Valor"], [ACUIFERO[m], 1], ["95 %", 1], ["95 % con autocorrelación", 1]], f);
      var otros = ["theis", "hantush", "neuman"].filter(function (k) { return B.resultados()[k]; });
      sec.push({ t: "El acuífero", html: "<p>" + ACUIFERO[m] + ", con transmisividad " + palabra(r.params.T) + ". " + EXPLICA[m] + "</p><div class='grafico-cont' id='n-ajuste'></div><p class='nota'>Puntos: medidas. Líneas: modelo de " + esc(r.nombre) + ". Los triángulos y la línea fina son la derivada. Error típico de " + sig(r.rmse, 2) + " m.</p>" + t.html, txt: [ACUIFERO[m] + ", modelo de " + r.nombre].concat(t.txt) });
      if (otros.length > 1) { var min = B.resultados()[m].aicc; t = M.tabla([["Tipo"], ["T (m²/día)", 1], ["Error típico (m)", 1], ["ΔAICc", 1]], otros.map(function (k) { var z = B.resultados()[k]; return [ACUIFERO[k] + ", " + B.NOMBRE[k], sig(z.params.T), sig(z.rmse, 2), sig(z.aicc - min, 2)]; })); sec.push({ t: "Los modelos comparados", html: t.html + "<p class='nota'>El de ΔAICc cero gana. Una diferencia menor que 2 no distingue.</p>", txt: t.txt }); refs.push("Hurvich"); }
      refs.push("Theis", "Marquardt", "Bourdet"); if (m === "hantush" || B.resultados().hantush) refs.push("Hantush"); if (B.resultados().neuman) refs.push("Neuman, S. P. (1972)", "Neuman, S. P. (1974)", "Stehfest");
      if (r.enLimite.length) rev.push("Los datos no acotan " + M.unir(r.enLimite) + ": quedó en el borde de lo permitido."); if (r.rho1 > 0.3) rev.push("Las diferencias con el modelo van en racha (ρ₁ = " + sig(r.rho1, 2) + "). Usa el intervalo con autocorrelación."); if (r.rho1 > 0.5 && m !== "theis" && B.resultados().theis) rev.push("Con el tipo confinado (Theis) la transmisividad sería " + sig(B.resultados().theis.params.T) + " m²/día. Las diferencias van en racha y así la comparación entre tipos exagera: confírmalo con la derivada."); if (!r.convergio) rev.push("El ajuste no terminó de converger.");
      if (w.some(function (z) { return z.bombeo; })) rev.push("Hay datos del pozo que bombea: sus pérdidas alteran el descenso, así que S no es confiable.");
    } else if (listos()) fal.push(B.fallo() || "El ajuste de curvas todavía está en marcha.");
    if (rec.length || rq.length) {
      t = M.tabla([["Pozo"], ["Método"], ["T (m²/día)", 1], ["95 %", 1], ["S", 1]], rec.map(function (z) { return [z.w.nombre, "Cooper-Jacob", sig(z.c.T), sig(z.c.icT[0]) + " a " + sig(z.c.icT[1]), z.w.bombeo ? "—" : sig(z.c.S, 2)]; }).concat(rq.map(function (z) { return [z.w.nombre, "Recuperación", sig(z.c.T), sig(z.c.icT[0]) + " a " + sig(z.c.icT[1]), "—"]; })));
      sec.push({ t: "La recta", html: (rec.length ? M.figura(semilog(M.caja(ancho, 300), rec)) : "") + t.html, txt: t.txt }); if (rec.length) refs.push("Cooper"); if (rq.length) refs.push("Theis");
      rec.forEach(function (z) { if (!z.c.valido) rev.push("En " + z.w.nombre + " el tiempo fue corto para la recta (u = " + sig(z.c.uInicio, 2) + ")."); });
      if (r && rec.length) { var a = Math.min.apply(null, rec.map(function (z) { return z.c.T; })), b = Math.max.apply(null, rec.map(function (z) { return z.c.T; })), d = Math.max(b / r.params.T, r.params.T / a); if (d < 1.3) bien.push("La recta y el ajuste de curvas dan casi lo mismo: " + sig(a) + (sig(a) === sig(b) ? "" : " a " + sig(b)) + " y " + sig(r.params.T) + " m²/día."); else rev.push("La recta da " + sig(a) + (sig(a) === sig(b) ? "" : " a " + sig(b)) + " m²/día y el ajuste de curvas " + sig(r.params.T) + ". La recta supone un acuífero confinado y tiempos largos."); }
    }
    w.forEach(function (z) { if (z.lectura.saltadas.length) rev.push("En " + z.nombre + " no se leyeron " + M.plural(z.lectura.saltadas.length, "fila.", "filas.")); });
    if (r || rec.length) { sup.push("El acuífero es parejo, muy extenso y de espesor constante.", "El pozo atraviesa todo el acuífero y el caudal no cambió.", "No se cuentan las pérdidas ni el agua guardada en el pozo."); if (m === "neuman") sup.push("El descenso es pequeño comparado con el espesor con agua."); refs.push("Kruseman, G. P. y de Ridder"); if (r) refs.push("Krásný"); }
    falta().forEach(function (z) { fal.push(z.charAt(0).toUpperCase() + z.slice(1) + "."); }); if (r && !(I.prueba.b > 0)) fal.push("El espesor con agua, para saber la conductividad y probar un acuífero libre."); if (w.length === 1) fal.push("Otro pozo de observación, para comprobar que el resultado se repite."); if (w.length && !(I.prueba.tp > 0)) fal.push("Medidas después de apagar la bomba: la recuperación es una comprobación aparte.");
    return { nombre: "Prueba de bombeo", tipo: "Informe de prueba de bombeo", ejemplo: s.ejemplo ? "Datos de un ejemplo publicado: " + EJEMPLOS.filter(function (e) { return e.id === s.ejemplo; })[0].titulo + "." : "", cifras: cif, secciones: sec, bien: bien, revisar: rev, supuesto: sup, falta: fal, refs: M.referencias(Metodologia.HTML, refs), pie: "Hecho con Pruebas de bombeo. Los valores son un promedio de la zona que alcanzó la prueba.",
      despues: function (papel) { if (r && M.$("n-ajuste")) B.dibujarAjuste(M.$("n-ajuste"), papel); } };
  }

  // Un solo campo de archivo para el pozo que esté abierto en la ficha.
  document.body.insertAdjacentHTML("beforeend", "<input type='file' id='archivo-ficha' accept='.csv,.txt,.tsv,.dat' hidden>");
  M.$("archivo-ficha").addEventListener("change", function () { var f = this.files[0], yo = this; if (!f) return; var l = new FileReader(); l.onload = function () { B.cambiar(function (s) { s.pozos[sel].texto = String(l.result); }); yo.value = ""; M.armar(); }; l.readAsText(f); });

  M.iniciar({
    clave: "pruebas-bombeo-v1", color: COLOR, orden: ["bombeo", "medidas", "acuifero", "recta"], datos: ["bombeo", "medidas"], fichas: F, paneles: ["datos", "medidas", "ajuste", "recta", "metodologia"], metodo: "metodologia", abrirPanel: B.abrirPanel,
    tuEstudio: "Tu prueba", ejNombre: "Por ejemplo, Pozo de la comunidad", ejSitio: "Por ejemplo, Archidona", pregunta: "¿Qué mediste al bombear?", sub: "Con el caudal y cómo bajó el agua se sabe qué tan bueno es el acuífero.", conQue: "Pon el caudal o pega las medidas de un pozo.",
    controles: { q: { et: "Caudal", ayuda: "el agua que sale por la tubería", get u() { return (UQ.concat([["m3s", "m³/s"]]).filter(function (z) { return z[0] === S().u.Q; })[0] || ["", ""])[1]; }, get min() { return 5 / B.FQ[S().u.Q]; }, get max() { return 10000 / B.FQ[S().u.Q]; }, get tope() { return [1e-6, 1e7]; }, get base() { return 400 / B.FQ[S().u.Q]; }, log: true, leer: function () { return n(S().Q); }, poner: function (x) { B.cambiar(function (s) { s.Q = x; }); } } },
    hayDatos: function () { return B.interno().prueba.Q > 0 || conDatos().length > 0; }, ejemplo: { es: esEj, abrir: B.ejemplo, texto: "Son datos de una prueba publicada, para probar la página." }, informe: informe
  });
})();
