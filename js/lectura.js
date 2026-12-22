/* Lectura de tiempo y descenso pegados desde una hoja o un archivo. Navegador: window.Lectura; Node: module.exports. */
(function (raiz) {
  "use strict";
  var N = (typeof module === "object" && module.exports) ? require("../vendor/nucleo/nucleo.js") : raiz.Nucleo;

  /** Usa las dos primeras columnas. Devuelve {filas: [[t, s]] ordenadas, saltadas: [línea], miles: [texto], invertido}.
      `miles` son tiempos como «1.200» que rompen la serie si se leen como 1,2: se saltan y se avisa. */
  function leerTexto(texto) {
    var filas = [], saltadas = [], miles = [], anterior = null;
    String(texto || "").split(/\r\n|\r|\n/).forEach(function (l, i) {
      l = l.trim(); if (!l) return;
      // «0,5,1,2» no dice qué comas son decimales
      var c = /^[+-]?\d+(,[+-]?\d+){2,}$/.test(l) ? [] : N.columnas(l) || [], t = N.numero(c[0]), s = N.numero(c[1]);
      if (!isFinite(t) || !isFinite(s)) { saltadas.push(i + 1); return; }
      if (anterior !== null && t < anterior && t * 1000 > anterior && N.pareceMiles(c[0])) { saltadas.push(i + 1); miles.push(c[0]); return; }
      anterior = t; filas.push([t, s]);
    });
    var neg = filas.filter(function (f) { return f[1] < 0; }).length, invertido = false;
    if (filas.length && neg > 0.6 * filas.length) { filas = filas.map(function (f) { return [f[0], -f[1]]; }); invertido = true; }
    filas.sort(function (x, y) { return x[0] - y[0]; });
    return { filas: filas, saltadas: saltadas, miles: miles, invertido: invertido };
  }

  var X = { leerTexto: leerTexto };
  if (typeof module === "object" && module.exports) module.exports = X; else raiz.Lectura = X;
})(typeof self !== "undefined" ? self : this);
