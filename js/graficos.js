/* Gráficos SVG (escalas logarítmicas o lineales) y exportación a SVG y PNG. */
(function (raiz) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(n, a, padre) { var e = document.createElementNS(NS, n); for (var k in a) if (a[k] !== undefined) e.setAttribute(k, a[k]); if (padre) padre.appendChild(e); return e; }
  function fmt(v) {
    if (v === 0) return "0";
    var a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) { var e = Math.floor(Math.log10(a)); var m = v / Math.pow(10, e); return (Math.abs(m - 1) < 1e-9 ? "" : (+m.toPrecision(3)) + "·") + "10" + sup(e); }
    return String(+v.toPrecision(4)).replace(".", ",");
  }
  function sup(e) { var m = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }; return String(e).split("").map(function (c) { return m[c]; }).join(""); }
  function rango(series, eje, log) {
    var lo = Infinity, hi = -Infinity;
    series.forEach(function (s) { if (s.sinRango) return; s.datos.forEach(function (p) { var v = p[eje]; if (!isFinite(v) || (log && !(v > 0))) return; if (v < lo) lo = v; if (v > hi) hi = v; }); });
    if (!isFinite(lo)) { lo = log ? 1 : 0; hi = log ? 10 : 1; }
    if (log) { lo = Math.pow(10, Math.floor(Math.log10(lo) + 1e-9)); hi = Math.pow(10, Math.ceil(Math.log10(hi) - 1e-9)); if (hi <= lo) hi = lo * 10; }
    else { var d = (hi - lo) || Math.abs(hi) || 1; lo -= d * 0.05; hi += d * 0.05; }
    return [lo, hi];
  }
  function marcasLin(lo, hi) {
    var paso = Math.pow(10, Math.floor(Math.log10((hi - lo) / 5))), m = (hi - lo) / paso;
    if (m > 12) paso *= 2.5; if (m > 25) paso *= 2; if (m < 5) paso /= 2;
    var out = []; for (var v = Math.ceil(lo / paso) * paso; v <= hi + paso * 1e-9; v += paso) out.push(Math.abs(v) < paso * 1e-9 ? 0 : v);
    return out;
  }
  /* opciones: {ancho, alto, x:{log, titulo, rango}, y:{log, titulo, rango, invertido}, series:[{tipo, datos, clase, etiqueta, hueco, r}], guiasX:[{x, clase, texto}], leyenda} */
  function dibujar(cont, o) {
    var W = o.ancho || 720, H = o.alto || 440, m = { izq: 66, der: 16, sup: 14, inf: 50 };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, class: "grafico", role: "img", "aria-label": o.titulo || "gráfico" });
    if (o.titulo) { var tt = el("title", {}, svg); tt.textContent = o.titulo; }
    var rx = o.x.rango || rango(o.series, 0, o.x.log), ry = o.y.rango || rango(o.series, 1, o.y.log);
    var pw = W - m.izq - m.der, ph = H - m.sup - m.inf;
    function X(v) { return m.izq + (o.x.log ? (Math.log10(v) - Math.log10(rx[0])) / (Math.log10(rx[1]) - Math.log10(rx[0])) : (v - rx[0]) / (rx[1] - rx[0])) * pw; }
    function Y(v) { var f = o.y.log ? (Math.log10(v) - Math.log10(ry[0])) / (Math.log10(ry[1]) - Math.log10(ry[0])) : (v - ry[0]) / (ry[1] - ry[0]); return o.y.invertido ? m.sup + f * ph : m.sup + (1 - f) * ph; }
    var gr = el("g", {}, svg);
    function marcas(eje, log, r, pos) {
      var mayores = [], menores = [];
      if (log) {
        for (var e = Math.floor(Math.log10(r[0])); e <= Math.ceil(Math.log10(r[1])); e++) {
          var b = Math.pow(10, e); if (b >= r[0] * 0.999 && b <= r[1] * 1.001) mayores.push(b);
          for (var k = 2; k < 10; k++) { var v = k * b; if (v > r[0] && v < r[1]) menores.push(v); }
        }
        var dec = Math.log10(r[1] / r[0]);
        if (dec > 8) mayores = mayores.filter(function (v, i) { return i % 2 === 0; });
      } else mayores = marcasLin(r[0], r[1]);
      menores.forEach(function (v) {
        if (eje === "x") el("line", { x1: X(v), x2: X(v), y1: m.sup, y2: m.sup + ph, class: "rejilla", opacity: 0.45 }, gr);
        else el("line", { y1: Y(v), y2: Y(v), x1: m.izq, x2: m.izq + pw, class: "rejilla", opacity: 0.45 }, gr);
      });
      mayores.forEach(function (v) {
        if (eje === "x") {
          el("line", { x1: X(v), x2: X(v), y1: m.sup, y2: m.sup + ph, class: "rejilla" }, gr);
          el("text", { x: X(v), y: m.sup + ph + 17, class: "marca", "text-anchor": "middle" }, gr).textContent = fmt(v);
        } else {
          el("line", { y1: Y(v), y2: Y(v), x1: m.izq, x2: m.izq + pw, class: "rejilla" }, gr);
          el("text", { x: m.izq - 7, y: Y(v) + 4, class: "marca", "text-anchor": "end" }, gr).textContent = fmt(v);
        }
      });
    }
    marcas("x", o.x.log, rx); marcas("y", o.y.log, ry);
    el("rect", { x: m.izq, y: m.sup, width: pw, height: ph, class: "marco" }, svg);
    if (o.x.titulo) el("text", { x: m.izq + pw / 2, y: H - 8, class: "etiqueta", "text-anchor": "middle" }, svg).textContent = o.x.titulo;
    if (o.y.titulo) el("text", { x: 14, y: m.sup + ph / 2, class: "etiqueta", "text-anchor": "middle", transform: "rotate(-90 14 " + (m.sup + ph / 2) + ")" }, svg).textContent = o.y.titulo;
    var clip = "rec" + Math.random().toString(36).slice(2, 8);
    var defs = el("defs", {}, svg), cp = el("clipPath", { id: clip }, defs);
    el("rect", { x: m.izq, y: m.sup, width: pw, height: ph }, cp);
    var area = el("g", { "clip-path": "url(#" + clip + ")" }, svg);
    (o.guiasX || []).forEach(function (g) {
      if (!(g.x >= rx[0] && g.x <= rx[1])) return;
      el("line", { x1: X(g.x), x2: X(g.x), y1: m.sup, y2: m.sup + ph, class: "guia " + (g.clase || "") }, area);
      if (g.texto) el("text", { x: X(g.x) + 4, y: m.sup + 13, class: "etiqueta chica" }, area).textContent = g.texto;
    });
    (o.franjas || []).forEach(function (f) {
      var a = Math.max(f[0], rx[0]), b = Math.min(f[1], rx[1]); if (!(b > a)) return;
      el("rect", { x: X(a), y: m.sup, width: X(b) - X(a), height: ph, class: "franja" }, area);
    });
    function ok(p) { return isFinite(p[0]) && isFinite(p[1]) && (!o.x.log || p[0] > 0) && (!o.y.log || p[1] > 0); }
    o.series.forEach(function (s) {
      if (s.tipo === "linea") {
        var d = "", pluma = false;
        s.datos.forEach(function (p) { if (!ok(p)) { pluma = false; return; } d += (pluma ? "L" : "M") + X(p[0]).toFixed(2) + " " + Y(p[1]).toFixed(2); pluma = true; });
        if (d) el("path", { d: d, class: "linea " + (s.clase || "") }, area);
      } else {
        var g = el("g", { class: s.clase || "" }, area);
        s.datos.forEach(function (p) {
          if (!ok(p)) return;
          if (s.forma === "triangulo") { var x = X(p[0]), y = Y(p[1]), rr = s.r || 3.6; el("path", { d: "M" + x + " " + (y - rr) + "L" + (x + rr) + " " + (y + rr * 0.8) + "L" + (x - rr) + " " + (y + rr * 0.8) + "Z", class: "punto" + (s.hueco ? " hueco" : "") }, g); }
          else el("circle", { cx: X(p[0]), cy: Y(p[1]), r: s.r || 3.4, class: "punto" + (s.hueco ? " hueco" : "") }, g);
        });
      }
    });
    if (o.leyenda !== false) {
      var items = o.series.filter(function (s) { return s.etiqueta; });
      if (items.length) {
        var lx = m.izq + 10, ly = m.sup + 10, alto = items.length * 18 + 8, anchoL = Math.min(320, 26 + 7.2 * Math.max.apply(null, items.map(function (s) { return s.etiqueta.length; })));
        if (o.leyendaAbajo) ly = m.sup + ph - alto - 8;
        if (o.leyendaDerecha) lx = m.izq + pw - anchoL - 10;
        el("rect", { x: lx, y: ly, width: anchoL, height: alto, rx: 6, class: "fondo-leyenda" }, svg);
        items.forEach(function (s, i) {
          var y = ly + 16 + i * 18, g = el("g", { class: s.clase || "" }, svg);
          if (s.tipo === "linea") el("line", { x1: lx + 8, x2: lx + 24, y1: y - 4, y2: y - 4, class: "linea " + (s.clase || "") }, g);
          else el("circle", { cx: lx + 16, cy: y - 4, r: 3.6, class: "punto" + (s.hueco ? " hueco" : "") }, g);
          el("text", { x: lx + 30, y: y, class: "etiqueta chica" }, svg).textContent = s.etiqueta;
        });
      }
    }
    if (cont) { cont.innerHTML = ""; cont.appendChild(svg); }
    return svg;
  }

  /* exportación: copia el SVG con los colores resueltos en línea */
  var PROPS = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-family", "font-weight"];
  function svgEnLinea(svg) {
    var copia = svg.cloneNode(true), orig = svg.querySelectorAll("*"), dest = copia.querySelectorAll("*");
    for (var i = 0; i < orig.length; i++) {
      var cs = getComputedStyle(orig[i]), est = "";
      PROPS.forEach(function (p) { var v = cs.getPropertyValue(p); if (v) est += p + ":" + v + ";"; });
      dest[i].setAttribute("style", est);
    }
    copia.setAttribute("xmlns", NS);
    var vb = svg.viewBox.baseVal, fondo = document.createElementNS(NS, "rect");
    fondo.setAttribute("x", 0); fondo.setAttribute("y", 0); fondo.setAttribute("width", vb.width); fondo.setAttribute("height", vb.height);
    fondo.setAttribute("fill", getComputedStyle(document.body).getPropertyValue("--panel") || "#fff");
    copia.insertBefore(fondo, copia.firstChild);
    copia.setAttribute("width", vb.width); copia.setAttribute("height", vb.height);
    return new XMLSerializer().serializeToString(copia);
  }
  function descargar(nombre, contenido, tipo) {
    var b = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || "text/plain" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportarSVG(svg, nombre) { descargar(nombre, svgEnLinea(svg), "image/svg+xml"); }
  function exportarPNG(svg, nombre) {
    var texto = svgEnLinea(svg), vb = svg.viewBox.baseVal, esc = 2.5;
    var img = new Image();
    img.onload = function () {
      var c = document.createElement("canvas"); c.width = vb.width * esc; c.height = vb.height * esc;
      var ctx = c.getContext("2d"); ctx.scale(esc, esc); ctx.drawImage(img, 0, 0);
      c.toBlob(function (b) { descargar(nombre, b); }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(texto);
  }
  raiz.Graficos = { dibujar: dibujar, exportarSVG: exportarSVG, exportarPNG: exportarPNG, descargar: descargar, fmt: fmt };
})(this);
