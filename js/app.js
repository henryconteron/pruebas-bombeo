/* Interfaz de la herramienta de pruebas de bombeo. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var CLAVE = "pruebas-bombeo-v1";
  var FT = { s: 1 / 86400, min: 1 / 1440, h: 1 / 24, d: 1 };               // a días
  var FL = { m: 1, cm: 0.01, ft: 0.3048 };                                 // a metros
  var FQ = { Ls: 86.4, m3h: 24, m3d: 1, m3s: 86400, gpm: 5.450992969 };    // a m³/d
  var NT = { s: "s", min: "min", h: "h", d: "d" };
  var MODELOS = ["theis", "hantush", "neuman"];
  var NOMBRE = { theis: "Theis", hantush: "Hantush-Jacob", neuman: "Neuman" };
  var estado, resultados = {}, modeloVisto = null, cjOpc = {}, recOpc = {};

  /* ---------------- estado ---------------- */
  function desdeEjemplo(ej) {
    return {
      v: 2, ejemplo: ej.id, u: { t: ej.u.t, s: ej.u.s, r: ej.u.r, Q: ej.u.Q }, Q: ej.Q, tp: ej.tp, b: ej.b,
      pozos: ej.pozos.map(function (p) { return { nombre: p.nombre, r: p.r, bombeo: !!p.bombeo, usar: true, texto: p.datos }; }),
      modelos: { theis: true, hantush: ej.id !== "lohman", neuman: ej.id === "lohman" }, eje: "t", L: 0.2
    };
  }
  function vacio() { return { v: 2, ejemplo: "", u: { t: "min", s: "m", r: "m", Q: "Ls" }, Q: null, tp: null, b: null, pozos: [{ nombre: "Piezómetro 1", r: "", bombeo: false, usar: true, texto: "" }], modelos: { theis: true, hantush: true, neuman: false }, eje: "t", L: 0.2 }; }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* sin espacio */ } }
  function cargar() {
    var h = location.hash.match(/^#d=(.+)$/);
    if (h) { try { estado = Estado.normalizar(JSON.parse(decodeURIComponent(escape(atob(h[1]))))); if (!estado) throw new Error("sin pozos"); estado.v = 2; llegoEnlace = true; return; } catch (e) { aviso("El enlace no se pudo leer."); } }
    try { var g = Estado.normalizar(JSON.parse(localStorage.getItem(CLAVE))); 
      // La versión anterior guardaba sola el ejemplo inicial: si sigue ahí, no son datos de la persona.
      if (g && !(g.v !== 2 && g.ejemplo)) { estado = g; estado.v = 2; return; } } catch (e) { /* nada */ }
    estado = vacio();
  }
  var llegoEnlace = false;
  function aviso(t) { var n = $("nota-estado"); n.textContent = t; n.classList.remove("oculta"); clearTimeout(aviso.t); aviso.t = setTimeout(function () { n.classList.add("oculta"); }, 4000); }

  /* ---------------- lectura de datos ---------------- */
  function num(v) { return v === "" || v === null || v === undefined ? NaN : Number(String(v).replace(",", ".")); }
  var leerTexto = Lectura.leerTexto;
  // prueba y pozos en unidades internas (m, d, m³/d)
  function interno() {
    var u = estado.u, prueba = { Q: num(estado.Q) * FQ[u.Q], tp: num(estado.tp) > 0 ? num(estado.tp) * FT[u.t] : 0, b: num(estado.b) > 0 ? num(estado.b) * FL[u.r] : 0 };
    var pozos = estado.pozos.map(function (p, i) {
      var l = leerTexto(p.texto);
      return { i: i, nombre: p.nombre || ("Pozo " + (i + 1)), r: num(p.r) * FL[u.r], bombeo: p.bombeo, usar: p.usar !== false,
        datos: l.filas.map(function (f) { return [f[0] * FT[u.t], f[1] * FL[u.s]]; }).filter(function (f) { return f[0] > 0; }), lectura: l };
    });
    return { prueba: prueba, pozos: pozos };
  }

  /* ---------------- formato ---------------- */
  function f3(v, d) { if (!isFinite(v)) return "—"; var a = Math.abs(v); d = d || 3; if (a !== 0 && (a < 1e-3 || a >= 1e5)) { var e = Math.floor(Math.log10(a)); return (v / Math.pow(10, e)).toFixed(d - 1).replace(".", ",") + "·10" + sup(e); } return Number(v.toPrecision(d)).toLocaleString("es", { maximumSignificantDigits: d }); }
  function sup(e) { var m = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }; return String(e).split("").map(function (c) { return m[c]; }).join(""); }
  function ic(par) { return par ? f3(par[0]) + " – " + f3(par[1]) : "—"; }
  var esc = Nucleo.esc;
  function utxt() { return NT[estado.u.t]; }

  /* ---------------- pestañas ---------------- */
  var pestanaActiva = "datos";
  function abrirPanel(id, sinPaso) {
    document.querySelectorAll(".pestanas button").forEach(function (x) { var si = x.dataset.panel === id; x.classList.toggle("activa", si); x.setAttribute("aria-selected", si); });
    document.querySelectorAll(".panel").forEach(function (p) { p.classList.toggle("activo", p.id === id); });
    pestanaActiva = id; Marco.detalle(id, sinPaso);
    if (id === "medidas") dibujarDiagnostico();
    if (id === "ajuste" && resultados._contexto) mostrarAjuste();
    if (id === "recta") dibujarRecta();
    if (id === "metodologia") Metodologia.mostrar($("metodologia"));
  }
  document.querySelectorAll(".pestanas button").forEach(function (b) { b.addEventListener("click", function () { abrirPanel(b.dataset.panel); }); });

  /* ---------------- formulario ---------------- */
  function pintarFormulario() {
    $("q").value = estado.Q === null || estado.Q === undefined ? "" : estado.Q;
    $("tp").value = estado.tp > 0 ? estado.tp : "";
    $("b").value = estado.b > 0 ? estado.b : "";
    $("u-q").value = estado.u.Q; $("u-t").value = estado.u.t; $("u-s").value = estado.u.s; $("u-r").value = estado.u.r;
    $("d-eje").value = estado.eje || "t"; $("d-L").value = String(estado.L || 0.2);
    MODELOS.forEach(function (m) { $("m-" + m).checked = !!(estado.modelos || {})[m]; });
    $("ejemplo").value = estado.ejemplo || "";
    var ej = EJEMPLOS.filter(function (e) { return e.id === estado.ejemplo; })[0];
    $("fuente-ejemplo").textContent = ej ? "Fuente: " + ej.fuente : "";
    unidadesDinamicas();
    pintarPozos();
  }
  function unidadesDinamicas() {
    $("u-tp-et").dataset.u = utxt(); $("u-b-et").dataset.u = estado.u.r === "ft" ? "pies" : "m";
    document.querySelectorAll(".u-t-dyn").forEach(function (e) { e.dataset.u = utxt(); });
    var nb = $("nota-neuman"), sinB = !(num(estado.b) > 0);
    $("m-neuman").disabled = sinB;
    nb.textContent = sinB ? "Neuman necesita el espesor saturado b (sección El bombeo)." : "";
    if (sinB) $("m-neuman").checked = false;
  }
  function pintarPozos() {
    var c = $("pozos"); c.innerHTML = "";
    estado.pozos.forEach(function (p, i) {
      var d = document.createElement("div"); d.className = "sitio";
      d.innerHTML = '<div class="sitio-cab"><span class="punto-color s-p' + (i % 6) + '"></span><input type="text" aria-label="Nombre" value="' + esc(p.nombre || "") + '" data-k="nombre">' +
        '<button type="button" class="boton suave mini" data-quitar>Quitar</button></div>' +
        '<div class="fila"><label class="campo">Distancia al pozo de bombeo r<span class="con-unidad" data-u="' + (estado.u.r === "ft" ? "pies" : "m") + '"><input type="number" step="any" min="0" value="' + (p.r === undefined ? "" : esc(p.r)) + '" data-k="r"></span></label>' +
        '<label class="check"><input type="checkbox" data-k="bombeo"' + (p.bombeo ? " checked" : "") + '> Es el pozo de bombeo (r = radio del pozo)</label>' +
        '<label class="check"><input type="checkbox" data-k="usar"' + (p.usar !== false ? " checked" : "") + '> Usar en el ajuste</label></div>' +
        '<textarea rows="6" spellcheck="false" aria-label="Tiempo y descenso" data-k="texto">' + esc(p.texto || "") + '</textarea>' +
        '<div class="fila"><label class="boton suave mini">Abrir archivo<input type="file" accept=".csv,.txt,.tsv,.dat" hidden data-archivo></label><span class="nota" data-info></span></div>';
      d.querySelectorAll("[data-k]").forEach(function (inp) {
        inp.addEventListener(inp.type === "checkbox" ? "change" : "input", function () {
          var k = inp.dataset.k; p[k] = inp.type === "checkbox" ? inp.checked : inp.value;
          estado.ejemplo = ""; cambio(k === "texto" ? d : null);
        });
      });
      d.querySelector("[data-quitar]").addEventListener("click", function () {
        if (estado.pozos.length === 1) { aviso("Hace falta al menos un pozo."); return; }
        estado.pozos.splice(i, 1); pintarPozos(); cambio();
      });
      d.querySelector("[data-archivo]").addEventListener("change", function (ev) {
        var f = ev.target.files[0]; if (!f) return;
        var lr = new FileReader(); lr.onload = function () { p.texto = String(lr.result); d.querySelector("textarea").value = p.texto; cambio(d); }; lr.readAsText(f);
      });
      c.appendChild(d);
      infoPozo(d, p);
    });
  }
  function infoPozo(d, p) {
    var l = leerTexto(p.texto), t = l.filas.length + " datos";
    if (l.saltadas.length) t += " · no entendí " + (l.saltadas.length === 1 ? "la fila " : "las filas ") + l.saltadas.slice(0, 5).join(", ") + (l.saltadas.length > 5 ? " y " + (l.saltadas.length - 5) + " más" : "");
    if (l.miles.length) t += " · «" + l.miles[0] + "» parece llevar separador de miles: escríbelo sin él";
    if (l.invertido) t += " · los descensos venían negativos (niveles); se cambió el signo";
    d.querySelector("[data-info]").textContent = t;
  }
  function cambio(pozoDiv) {
    if (pozoDiv) { var i = Array.prototype.indexOf.call($("pozos").children, pozoDiv); infoPozo(pozoDiv, estado.pozos[i]); }
    resultados = {}; $("ajuste-res").classList.add("oculto"); $("ajuste-vacio").classList.remove("oculto"); $("t-comparacion").classList.add("oculto");
    $("ajuste-estado").textContent = ""; vez++; guardar(); dibujarDiagnostico();
    if (pestanaActiva === "recta") dibujarRecta();
  }
  [["q", "Q"], ["tp", "tp"], ["b", "b"]].forEach(function (par) {
    $(par[0]).addEventListener("input", function () { estado[par[1]] = this.value === "" ? null : num(this.value); estado.ejemplo = ""; unidadesDinamicas(); cambio(); });
  });
  [["u-q", "Q"], ["u-t", "t"], ["u-s", "s"], ["u-r", "r"]].forEach(function (par) {
    $(par[0]).addEventListener("change", function () { estado.u[par[1]] = this.value; estado.ejemplo = ""; unidadesDinamicas(); pintarPozos(); cambio(); });
  });
  $("d-eje").addEventListener("change", function () { estado.eje = this.value; guardar(); dibujarDiagnostico(); });
  $("d-L").addEventListener("change", function () { estado.L = num(this.value); guardar(); dibujarDiagnostico(); });
  MODELOS.forEach(function (m) { $("m-" + m).addEventListener("change", function () { estado.modelos = estado.modelos || {}; estado.modelos[m] = this.checked; guardar(); }); });
  $("agregar-pozo").addEventListener("click", function () { estado.pozos.push({ nombre: "Pozo " + (estado.pozos.length + 1), r: "", usar: true, texto: "" }); pintarPozos(); cambio(); });
  EJEMPLOS.forEach(function (e) { var o = document.createElement("option"); o.value = e.id; o.textContent = e.titulo; $("ejemplo").appendChild(o); });
  $("ejemplo").addEventListener("change", function () {
    var e = EJEMPLOS.filter(function (x) { return x.id === this.value; }, this)[0]; if (!e) return;
    estado = desdeEjemplo(e); cjOpc = {}; recOpc = {}; pintarFormulario(); cambio(); aviso("Ejemplo cargado: " + e.titulo);
  });

  /* ---------------- diagnóstico ---------------- */
  function faseBombeo(w, prueba) { return w.datos.filter(function (q) { return !(prueba.tp > 0 && q[0] > prueba.tp); }); }
  function dibujarDiagnostico() {
    var I = interno(), series = [], tr2 = estado.eje === "tr2", res = [];
    I.pozos.forEach(function (w, i) {
      if (!w.datos.length) return;
      var fx = tr2 ? 1 / (w.r * w.r) : 1, tconv = 1 / FT[estado.u.t];
      var fb = faseBombeo(w, I.prueba);
      var der = Ajuste.derivadaBourdet(fb, estado.L || 0.2);
      series.push({ tipo: "puntos", datos: w.datos.map(function (q) { return [q[0] * (tr2 ? fx : tconv), q[1]]; }), clase: "s-p" + (i % 6), etiqueta: w.nombre });
      series.push({ tipo: "puntos", forma: "triangulo", hueco: true, datos: der.map(function (q) { return [q[0] * (tr2 ? fx : tconv), q[1]]; }), clase: "s-p" + (i % 6) });
      if (der.length >= 3 && I.prueba.Q > 0) {
        var ult = der.slice(-Math.max(3, Math.floor(der.length / 4)));
        var md = ult.reduce(function (s, q) { return s + q[1]; }, 0) / ult.length;
        res.push({ nombre: w.nombre, T: I.prueba.Q / (4 * Math.PI * md), bombeo: w.bombeo });
      }
    });
    var tituloX = tr2 ? "t / r²  (d/m²)" : "Tiempo (" + utxt() + ")";
    if (!series.length) { $("g-diag").innerHTML = '<p class="nota">Sin datos.</p>'; $("d-resumen").innerHTML = ""; return; }
    Graficos.dibujar($("g-diag"), { titulo: "Gráfico de diagnóstico", x: { log: true, titulo: tituloX }, y: { log: true, titulo: "Descenso y derivada (m)" }, series: series, leyendaAbajo: true, leyendaDerecha: true });
    $("d-resumen").innerHTML = res.length ? '<p class="nota">Si la derivada tardía es la meseta del flujo radial, T ≈ Q/(4π·ds/d ln t): ' +
      res.map(function (r) { return esc(r.nombre) + " " + f3(r.T) + " m²/d"; }).join(" · ") + '. Es solo una referencia rápida; el ajuste está en El acuífero.</p>' : "";
  }

  /* ---------------- ajuste ---------------- */
  var trabajador = null, pendientes = {}, idTrab = 0;
  try { trabajador = new Worker("js/trabajador.js"); trabajador.onmessage = function (ev) { var cb = pendientes[ev.data.id]; delete pendientes[ev.data.id]; if (cb) cb(ev.data); }; trabajador.onerror = function () { trabajador = null; }; } catch (e) { trabajador = null; }
  function ajustarModelo(modelo, prueba, pozos, opciones, cb) {
    if (trabajador) { var id = ++idTrab; pendientes[id] = cb; trabajador.postMessage({ id: id, modelo: modelo, prueba: prueba, pozos: pozos, opciones: opciones }); return; }
    setTimeout(function () { try { cb({ ok: true, resultado: Ajuste.ajustar(modelo, prueba, pozos, opciones) }); } catch (e) { cb({ ok: false, error: e.message }); } }, 20);
  }
  var vez = 0; // cambia con los datos: un ajuste que termina tarde no se muestra
  $("ajustar").addEventListener("click", function () {
    var mia = ++vez, I = interno();
    if (!(I.prueba.Q > 0)) { $("ajuste-estado").textContent = "Falta el caudal Q."; return; }
    var malos = I.pozos.filter(function (w) { return w.usar && !(w.r > 0); });
    if (malos.length) { $("ajuste-estado").textContent = "Falta la distancia r de " + malos.map(function (w) { return w.nombre; }).join(", ") + "."; return; }
    var usados = I.pozos.filter(function (w) { return w.usar && w.datos.length; });
    if (!usados.length) { $("ajuste-estado").textContent = "No hay datos marcados para usar."; return; }
    var mods = MODELOS.filter(function (m) { return $("m-" + m).checked && !$("m-" + m).disabled; });
    if (!mods.length) { $("ajuste-estado").textContent = "Elige al menos un modelo."; return; }
    var ft = FT[estado.u.t], opciones = { tmin: num($("a-tmin").value) > 0 ? num($("a-tmin").value) * ft : 0, tmax: num($("a-tmax").value) > 0 ? num($("a-tmax").value) * ft : 0, soloBombeo: $("a-rec").value === "no", tp: I.prueba.tp };
    var pozosAj = I.pozos.map(function (w) { return { r: w.r, usar: w.usar && w.datos.length > 0, datos: w.datos }; });
    resultados = {}; var faltan = mods.length, btn = $("ajustar"); btn.disabled = true;
    $("ajuste-estado").textContent = "Ajustando " + mods.map(function (m) { return NOMBRE[m]; }).join(", ") + "…";
    var errores = [];
    mods.forEach(function (m) {
      ajustarModelo(m, I.prueba, pozosAj, opciones, function (r) {
        if (r.ok) resultados[m] = r.resultado; else errores.push(NOMBRE[m] + ": " + r.error);
        if (--faltan === 0) {
          btn.disabled = false; if (mia !== vez) { resultados = {}; Marco.refrescar(); return; }
          $("ajuste-estado").textContent = errores.join(" · ");
          resultados._contexto = { prueba: I.prueba, pozos: I.pozos, opciones: opciones };
          modeloVisto = mejorModelo();
          mostrarAjuste(); Marco.refrescar();
        }
      });
    });
  });
  function mejorModelo() { var m = MODELOS.filter(function (k) { return resultados[k]; }); m.sort(function (a, b) { return resultados[a].aicc - resultados[b].aicc; }); return m[0] || null; }
  function mostrarAjuste() {
    var mods = MODELOS.filter(function (k) { return resultados[k]; });
    if (!mods.length) return;
    $("ajuste-vacio").classList.add("oculto"); $("ajuste-res").classList.remove("oculto"); $("t-comparacion").classList.remove("oculto");
    var chips = $("chips-modelo"); chips.innerHTML = "";
    mods.forEach(function (m) { var b = document.createElement("button"); b.type = "button"; b.textContent = NOMBRE[m]; b.className = m === modeloVisto ? "activa" : ""; b.onclick = function () { modeloVisto = m; mostrarAjuste(); }; chips.appendChild(b); });
    dibujarAjuste(); tablaParametros(); comparacion();
  }
  function dibujarAjuste(caja, ancho) {
    var R = resultados[modeloVisto], C = resultados._contexto, tconv = 1 / FT[estado.u.t], series = [], resid = [];
    C.pozos.forEach(function (w, i) {
      if (!w.usar || !w.datos.length) return;
      var cl = "s-p" + (i % 6);
      series.push({ tipo: "puntos", datos: w.datos.map(function (q) { return [q[0] * tconv, q[1]]; }), clase: cl, etiqueta: w.nombre });
      var fb = faseBombeo(w, C.prueba), der = Ajuste.derivadaBourdet(fb, estado.L || 0.2);
      series.push({ tipo: "puntos", forma: "triangulo", hueco: true, r: 3, datos: der.map(function (q) { return [q[0] * tconv, q[1]]; }), clase: cl });
      var t0 = w.datos[0][0] / 1.5, t1 = w.datos[w.datos.length - 1][0] * 1.2;
      var curva = Ajuste.curvaModelo(R, C.prueba, w.r, t0, t1, 140);
      series.push({ tipo: "linea", datos: curva.map(function (q) { return [q[0] * tconv, q[1]]; }), clase: cl });
      var curvaB = curva.filter(function (q) { return !(C.prueba.tp > 0 && q[0] > C.prueba.tp); });
      var dm = [];
      for (var k = 1; k < curvaB.length - 1; k++) dm.push([curvaB[k][0] * tconv, (curvaB[k + 1][1] - curvaB[k - 1][1]) / Math.log(curvaB[k + 1][0] / curvaB[k - 1][0])]);
      series.push({ tipo: "linea", datos: dm, clase: cl + " fina" });
    });
    R.residuos.forEach(function (q) { resid.push({ i: q.iw, p: [q.t * tconv, -q.e] }); });
    Graficos.dibujar(caja || $("g-ajuste"), { ancho: ancho, alto: ancho ? 320 : 0, titulo: "Ajuste " + R.nombre, x: { log: true, titulo: "Tiempo (" + utxt() + ")" }, y: { log: true, titulo: "Descenso (m)" }, series: series, leyendaAbajo: true, leyendaDerecha: true });
    if (caja) return;
    var sr = [];
    C.pozos.forEach(function (w, i) { var d = resid.filter(function (q) { return q.i === i; }).map(function (q) { return q.p; }); if (d.length) sr.push({ tipo: "puntos", datos: d, clase: "s-p" + (i % 6), r: 3 }); });
    var ext = R.residuos.reduce(function (m, q) { return Math.max(m, Math.abs(q.e)); }, 0) * 1.15 || 0.01;
    sr.push({ tipo: "linea", datos: [[1e-30, 0], [1e30, 0]], clase: "s-obs", sinRango: true });
    Graficos.dibujar($("g-residuos"), { titulo: "Residuos", alto: 220, x: { log: true, titulo: "Tiempo (" + utxt() + ")" }, y: { log: false, titulo: "Observado − modelo (m)", rango: [-ext, ext] }, series: sr, leyenda: false });
  }
  var NOMBRE_PARAM = { T: "T, transmisividad (m²/d)", S: "S, coeficiente de almacenamiento", L: "L, factor de filtración (m)", Sy: "Sy, rendimiento específico", kd: "Kz/Kr, anisotropía vertical" };
  function tablaParametros() {
    var R = resultados[modeloVisto], C = resultados._contexto, h = "";
    h += '<p class="resumen en-linea"><b>' + R.nombre + '</b> · n = ' + R.n + ' datos · RMSE = ' + f3(R.rmse) + ' m · ' + (R.convergio ? "convergió" : "<span class='aviso-txt'>no convergió del todo</span>") + '</p>';
    h += '<div class="tabla"><table><thead><tr><th>Parámetro</th><th class="num">Valor</th><th class="num">IC 95 %</th><th class="num">IC 95 % con autocorrelación</th></tr></thead><tbody>';
    R.libres.forEach(function (n) { h += "<tr><td>" + NOMBRE_PARAM[n] + "</td><td class='num'>" + f3(R.params[n]) + "</td><td class='num'>" + ic(R.ic[n]) + "</td><td class='num'>" + ic(R.icAR[n]) + "</td></tr>"; });
    var d = R.derivados;
    if (d.K !== undefined) h += "<tr><td>K = T/b (m/d)</td><td class='num'>" + f3(d.K) + " <small>(" + f3(d.K / 86400) + " m/s)</small></td><td class='num'>" + ic(R.icDerivados.K) + "</td><td class='num'>—</td></tr>";
    h += "<tr><td>T (m²/s)</td><td class='num'>" + f3(R.params.T / 86400) + "</td><td class='num'>" + ic(R.ic.T && [R.ic.T[0] / 86400, R.ic.T[1] / 86400]) + "</td><td class='num'>—</td></tr>";
    if (d.Ss !== undefined) h += "<tr><td>Ss = S/b (1/m)</td><td class='num'>" + f3(d.Ss) + "</td><td class='num'>—</td><td class='num'>—</td></tr>";
    if (d.c !== undefined) h += "<tr><td>c = L²/T, resistencia del acuitardo (d)</td><td class='num'>" + f3(d.c) + "</td><td class='num'>" + ic(R.icDerivados.c) + "</td><td class='num'>—</td></tr>";
    if (R.modelo === "hantush") C.pozos.forEach(function (w) { if (w.usar && w.datos.length) h += "<tr><td>r/L en " + esc(w.nombre) + "</td><td class='num'>" + f3(w.r / R.params.L) + "</td><td></td><td></td></tr>"; });
    if (d.sigma !== undefined) h += "<tr><td>σ = S/Sy</td><td class='num'>" + f3(d.sigma) + "</td><td></td><td></td></tr><tr><td>Kz (m/d)</td><td class='num'>" + f3(d.Kz) + "</td><td></td><td></td></tr>";
    if (R.modelo === "neuman") C.pozos.forEach(function (w) { if (w.usar && w.datos.length) h += "<tr><td>β = Kz r²/(Kr b²) en " + esc(w.nombre) + "</td><td class='num'>" + f3(R.params.kd * w.r * w.r / (C.prueba.b * C.prueba.b)) + "</td><td></td><td></td></tr>"; });
    h += "</tbody></table></div>";
    var avisos = [];
    if (R.rho1 > 0.3) avisos.push("Los residuos están correlacionados en el tiempo (ρ₁ = " + f3(R.rho1, 2) + "), algo normal en pruebas de bombeo: el modelo no sigue todos los detalles. El intervalo de la columna derecha lo corrige con un modelo AR(1) y es el que conviene informar.");
    R.enLimite.forEach(function (n) { avisos.push(n + " quedó en el borde del rango permitido: los datos no lo acotan." + (n === "L" ? " Con L tan grande la filtración no se nota y Hantush equivale a Theis." : "")); });
    if (R.corr) R.libres.forEach(function (a, i) { R.libres.forEach(function (b, j) { if (j > i && Math.abs(R.corr[i][j]) > 0.95) avisos.push(a + " y " + b + " están muy correlacionados (r = " + f3(R.corr[i][j], 2) + "): los datos no los separan bien."); }); });
    C.pozos.forEach(function (w) { if (w.usar && w.bombeo) avisos.push(esc(w.nombre) + " es el pozo de bombeo: sus pérdidas de carga y el almacenamiento del pozo alteran el descenso, así que S y los parámetros de forma salen sesgados. T de la parte tardía o de la recuperación es más fiable."); });
    h += avisos.map(function (a) { return '<p class="aviso">' + a + "</p>"; }).join("");
    $("tabla-params").innerHTML = h;
  }
  function comparacion() {
    var mods = MODELOS.filter(function (k) { return resultados[k]; });
    var min = Math.min.apply(null, mods.map(function (m) { return resultados[m].aicc; }));
    var pesos = mods.map(function (m) { return Math.exp(-0.5 * (resultados[m].aicc - min)); }), sp = pesos.reduce(function (a, b) { return a + b; }, 0);
    var h = '<div class="tabla"><table><thead><tr><th>Modelo</th><th class="num">T (m²/d)</th><th class="num">S</th><th class="num">RMSE (m)</th><th class="num">ΔAICc</th><th class="num">Peso</th></tr></thead><tbody>';
    mods.forEach(function (m, i) { var R = resultados[m]; h += "<tr><td>" + NOMBRE[m] + "</td><td class='num'>" + f3(R.params.T) + "</td><td class='num'>" + f3(R.params.S) + "</td><td class='num'>" + f3(R.rmse) + "</td><td class='num'>" + f3(R.aicc - min, 2) + "</td><td class='num'>" + f3(pesos[i] / sp, 2) + "</td></tr>"; });
    h += "</tbody></table></div>";
    var mejor = mejorModelo(), txt = [];
    var th = resultados.theis;
    if (mejor) {
      var R = resultados[mejor], acotado = R.enLimite.length === 0;
      if (mejor === "theis") txt.push("Theis basta: los modelos con más parámetros no mejoran el ajuste lo suficiente para justificarlos.");
      else if (!th) txt.push(NOMBRE[mejor] + " es el mejor de los que ajustaste. Ajusta también Theis para ver si el parámetro extra se justifica.");
      else {
        var d = th.aicc - R.aicc;
        if (d >= 4 && acotado) txt.push(NOMBRE[mejor] + " mejora claramente a Theis (ΔAICc = " + f3(d, 2) + ") y sus parámetros quedan acotados: los datos sostienen " + (mejor === "hantush" ? "la filtración" : "el drenaje diferido") + ".");
        else if (d >= 2) txt.push(NOMBRE[mejor] + " mejora a Theis, pero poco (ΔAICc = " + f3(d, 2) + ")" + (acotado ? "" : " y algún parámetro queda en el borde") + ". Úsalo con cautela y míralo junto con la derivada.");
        else txt.push("La mejora sobre Theis es pequeña (ΔAICc = " + f3(d, 2) + "); Theis es la opción más simple que explica los datos.");
      }
    }
    if (mejor && resultados[mejor].rho1 > 0.5) txt.push("Ojo: los residuos están muy correlacionados (ρ₁ = " + f3(resultados[mejor].rho1, 2) + "), y así el AICc exagera las diferencias. Confirma con la derivada: la filtración la hace caer al final y el drenaje diferido le hace un valle.");
    txt.push("El AICc (Hurvich y Tsai, 1989) premia el ajuste y castiga cada parámetro extra; una diferencia menor que 2 no distingue modelos. Supone residuos independientes, que en estas pruebas rara vez lo son, así que tómalo como guía junto con la forma de la derivada y la geología.");
    $("comparacion").innerHTML = h + txt.map(function (t) { return '<p class="nota">' + t + "</p>"; }).join("");
  }

  /* ---------------- línea recta y recuperación ---------------- */
  function dibujarRecta() {
    var I = interno(), tconv = 1 / FT[estado.u.t], umax = num($("cj-umax").value), cont = $("cj-pozos"); cont.innerHTML = "";
    if (!(I.prueba.Q > 0)) { cont.innerHTML = '<p class="nota">Falta el caudal Q.</p>'; }
    else I.pozos.forEach(function (w, i) {
      var fb = faseBombeo(w, I.prueba); if (fb.length < 3 || !(w.r > 0)) return;
      var o = cjOpc[i] || {}, div = document.createElement("div"); div.className = "res-sitio";
      var res, err = "";
      try { res = Ajuste.cooperJacob(fb, w.r, I.prueba.Q, { umax: umax, tmin: o.tmin ? o.tmin * FT[estado.u.t] : 0, tmax: o.tmax ? o.tmax * FT[estado.u.t] : 0 }); } catch (e) { err = e.message; }
      div.innerHTML = "<h3>" + esc(w.nombre) + "</h3>" +
        '<div class="fila"><label class="campo">Ventana desde<span class="con-unidad" data-u="' + utxt() + '"><input type="number" step="any" min="0" data-v="tmin" placeholder="automática" value="' + (o.tmin || "") + '"></span></label>' +
        '<label class="campo">hasta<span class="con-unidad" data-u="' + utxt() + '"><input type="number" step="any" min="0" data-v="tmax" placeholder="automática" value="' + (o.tmax || "") + '"></span></label></div>' +
        '<div class="grafico-cont"></div><div class="cj-res"></div>';
      cont.appendChild(div);
      div.querySelectorAll("[data-v]").forEach(function (inp) { inp.addEventListener("change", function () { cjOpc[i] = cjOpc[i] || {}; cjOpc[i][inp.dataset.v] = num(inp.value) > 0 ? num(inp.value) : 0; dibujarRecta(); }); });
      var series = [{ tipo: "puntos", datos: fb.map(function (q) { return [q[0] * tconv, q[1]]; }), clase: "s-p" + (i % 6), etiqueta: "Datos" }];
      if (res) {
        var tb = fb[fb.length - 1][0] * 2;
        series.push({ tipo: "linea", sinRango: true, datos: [[res.t0 * tconv, 0], [tb * tconv, res.intercepto + res.pendiente * Math.log10(tb)]], clase: "s-mod", etiqueta: "Recta de Cooper-Jacob" });
      }
      var ys = fb.map(function (q) { return q[1]; });
      Graficos.dibujar(div.querySelector(".grafico-cont"), { titulo: "Cooper-Jacob " + w.nombre, alto: 330, x: { log: true, titulo: "Tiempo (" + utxt() + ")" }, y: { log: false, titulo: "Descenso (m)", rango: [0, Math.max.apply(null, ys) * 1.08] },
        series: series, franjas: res ? [[res.tmin * tconv, res.tmax * tconv]] : [], leyendaAbajo: true, leyendaDerecha: true });
      var r = div.querySelector(".cj-res");
      if (err) { r.innerHTML = '<p class="error">' + esc(err) + "</p>"; return; }
      var h = '<div class="cifras"><div class="cifra destacada"><span>T</span><b>' + f3(res.T) + '</b> <small>m²/d</small><span>IC 95 %: ' + ic(res.icT) + '</span></div>';
      h += w.bombeo ? '<div class="cifra"><span>S</span><b>—</b><span>no se estima en el pozo de bombeo</span></div>' : '<div class="cifra"><span>S</span><b>' + f3(res.S) + '</b><span>IC 95 %: ' + ic(res.icS) + '</span></div>';
      h += '<div class="cifra"><span>Δs por ciclo log</span><b>' + f3(res.pendiente) + '</b> <small>m</small><span>' + res.n + ' datos, R² = ' + f3(res.r2, 4) + '</span></div></div>';
      h += '<p class="nota">Ventana sombreada: ' + f3(res.tmin * tconv) + ' – ' + f3(res.tmax * tconv) + ' ' + utxt() + (res.manual ? " (elegida a mano)" : " (automática)") + '. u al inicio de la ventana = ' + f3(res.uInicio, 2) + '.</p>';
      if (!w.bombeo && res.uInicio > umax * 1.0001) h += '<p class="aviso">u al inicio de la ventana es mayor que ' + f3(umax, 2) + ': la recta todavía no es válida ahí y T sale sesgada. Mueve el inicio a un tiempo mayor.</p>';
      r.innerHTML = h;
    });
    // recuperación
    var rc = $("rec-pozos"); rc.innerHTML = "";
    if (!(I.prueba.tp > 0)) { rc.innerHTML = '<p class="nota">Pon el tiempo de fin del bombeo en El bombeo para analizar la recuperación.</p>'; return; }
    var alguno = false;
    I.pozos.forEach(function (w, i) {
      var rec = w.datos.filter(function (q) { return q[0] > I.prueba.tp; }); if (rec.length < 3) return;
      alguno = true;
      var o = recOpc[i] || {}, div = document.createElement("div"), res, err = ""; div.className = "res-sitio";
      try { res = Ajuste.recuperacionTheis(w.datos, I.prueba.Q, I.prueba.tp, { xmax: o.xmax ? Math.log10(o.xmax) : 0 }); } catch (e) { err = e.message; }
      div.innerHTML = "<h3>" + esc(w.nombre) + '</h3><div class="fila"><label class="campo">Usar t/t′ hasta<input type="number" step="any" min="1" data-v="xmax" placeholder="mitad más tardía" value="' + (o.xmax || "") + '"></label></div><div class="grafico-cont"></div><div class="cj-res"></div>';
      rc.appendChild(div);
      div.querySelector("[data-v]").addEventListener("change", function () { recOpc[i] = { xmax: num(this.value) > 1 ? num(this.value) : 0 }; dibujarRecta(); });
      if (err) { div.querySelector(".cj-res").innerHTML = '<p class="error">' + esc(err) + "</p>"; return; }
      var pts = res.puntos.map(function (q) { return [Math.pow(10, q.x), q.s]; });
      var xmx = Math.max.apply(null, pts.map(function (q) { return q[0]; }));
      var series = [{ tipo: "puntos", datos: pts, clase: "s-p" + (i % 6), etiqueta: "Descenso residual" },
        { tipo: "linea", datos: [[1, res.intercepto], [xmx * 1.5, res.intercepto + res.pendiente * Math.log10(xmx * 1.5)]], clase: "s-mod", etiqueta: "Recta de Theis" }];
      Graficos.dibujar(div.querySelector(".grafico-cont"), { titulo: "Recuperación " + w.nombre, alto: 330, x: { log: true, titulo: "t / t′", rango: [1, Math.pow(10, Math.ceil(Math.log10(xmx * 1.2)))] }, y: { log: false, titulo: "Descenso residual s′ (m)", rango: [Math.min(0, res.intercepto * 1.2), Math.max.apply(null, pts.map(function (q) { return q[1]; })) * 1.1] },
        series: series, franjas: [[1, Math.pow(10, res.xmax)]], leyendaAbajo: true, leyendaDerecha: true });
      var h = '<div class="cifras"><div class="cifra destacada"><span>T</span><b>' + f3(res.T) + '</b> <small>m²/d</small><span>IC 95 %: ' + ic(res.icT) + '</span></div>' +
        '<div class="cifra"><span>S′/S (corte en t/t′ = 1)</span><b>' + f3(res.cocienteSprimaS, 3) + '</b><span>corte ' + f3(res.intercepto) + ' m</span></div>' +
        '<div class="cifra"><span>Δs′ por ciclo log</span><b>' + f3(res.pendiente) + '</b> <small>m</small><span>' + res.n + ' datos, R² = ' + f3(res.r2, 4) + '</span></div></div>';
      if (res.icIntercepto[0] > 0 || res.icIntercepto[1] < 0) h += '<p class="nota">La recta no pasa por el origen: S′/S ≠ 1. Si es mayor que 1 suele indicar recarga o un acuífero que se llena distinto de como se vació; si es menor, aire atrapado, compactación o un borde. Kruseman y de Ridder (1994, cap. 13) lo discuten.</p>';
      div.querySelector(".cj-res").innerHTML = h;
    });
    if (!alguno) rc.innerHTML = '<p class="nota">No hay datos después del fin del bombeo.</p>';
  }
  $("cj-umax").addEventListener("change", dibujarRecta);

  /* ---------------- exportación ---------------- */
  function graficoVisible() { var p = document.querySelector(".panel.activo"); return p ? p.querySelector("svg.grafico") : null; }
  function cerrarMenu() { document.querySelector(".menu-informe").removeAttribute("open"); }
  $("x-png").onclick = function () { var s = graficoVisible(); cerrarMenu(); if (!s) { aviso("No hay un gráfico en esta pestaña."); return; } Graficos.exportarPNG(s, "prueba-bombeo.png"); };
  $("x-svg").onclick = function () { var s = graficoVisible(); cerrarMenu(); if (!s) { aviso("No hay un gráfico en esta pestaña."); return; } Graficos.exportarSVG(s, "prueba-bombeo.svg"); };
  $("x-csv").onclick = function () {
    cerrarMenu();
    var l = ["metodo,pozo,T_m2d,T_ic95_min,T_ic95_max,S,S_ic95_min,S_ic95_max,L_m,Sy,Kz_Kr,K_md,RMSE_m,AICc"];
    MODELOS.forEach(function (m) { var R = resultados[m]; if (!R) return; l.push([R.nombre, "todos", R.params.T, R.icAR.T[0], R.icAR.T[1], R.params.S, R.icAR.S[0], R.icAR.S[1], R.params.L || "", R.params.Sy || "", R.params.kd || "", R.derivados.K || "", R.rmse, R.aicc].join(",")); });
    var I = interno();
    I.pozos.forEach(function (w) { var fb = faseBombeo(w, I.prueba); if (fb.length < 3 || !(w.r > 0) || !(I.prueba.Q > 0)) return; try { var c = Ajuste.cooperJacob(fb, w.r, I.prueba.Q, { umax: num($("cj-umax").value) }); l.push(["Cooper-Jacob", '"' + w.nombre + '"', c.T, c.icT[0], c.icT[1], w.bombeo ? "" : c.S, w.bombeo ? "" : c.icS[0], w.bombeo ? "" : c.icS[1], "", "", "", I.prueba.b ? c.T / I.prueba.b : "", "", ""].join(",")); } catch (e) { /* sin datos */ } });
    Graficos.descargar("resultados-prueba-bombeo.csv", l.join("\n") + "\n", "text/csv");
  };
  $("x-enlace").onclick = function () {
    cerrarMenu();
    var url = location.origin + location.pathname + "#d=" + btoa(unescape(encodeURIComponent(JSON.stringify(estado))));
    if (url.length > 60000) { aviso("Los datos son demasiado largos para un enlace; usa el CSV."); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { aviso("Enlace copiado."); }, function () { prompt("Copia el enlace:", url); });
  };
  $("x-borrar").onclick = function () { cerrarMenu(); estado = vacio(); cjOpc = {}; recOpc = {}; pintarFormulario(); cambio(); try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } Marco.borrar(); aviso("Datos borrados."); };
  /* ---------------- lo que usan las fichas y el informe ---------------- */
  window.Bombeo = {
    estado: function () { return estado; }, interno: interno, f3: f3, ic: ic, abrirPanel: abrirPanel, NOMBRE: NOMBRE, FT: FT, FL: FL, FQ: FQ, NT: NT, leerTexto: leerTexto, fase: faseBombeo,
    resultados: function () { return resultados; }, mejor: mejorModelo, ajustando: function () { return $("ajustar").disabled; }, fallo: function () { return $("ajuste-estado").textContent; },
    ajustar: function () { modeloVisto = null; $("ajustar").click(); }, dibujarAjuste: function (caja, ancho) { modeloVisto = mejorModelo(); dibujarAjuste(caja, ancho); },
    cambiar: function (hacer) { estado.ejemplo = ""; hacer(estado); pintarFormulario(); cambio(); },
    ejemplo: function () { estado = desdeEjemplo(EJEMPLOS[0]); cjOpc = {}; recOpc = {}; pintarFormulario(); cambio(); }, umax: function () { return num($("cj-umax").value); }
  };

  /* ---------------- inicio ---------------- */
  cargar();
  pintarFormulario();
  if (llegoEnlace) { guardar(); history.replaceState(null, "", "#medidas"); }
})();
