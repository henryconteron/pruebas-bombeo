/* Revisión del estado de la página que llega de un enlace o del guardado del navegador.
   Un enlace lo puede haber escrito cualquiera: solo pasan los campos conocidos, con su tipo,
   y lo que no se entiende queda vacío o en el valor habitual.
   Navegador: window.Estado; Node: module.exports. */
(function (raiz) {
  "use strict";
  var UNIDADES = { t: ["min", "s", "h", "d"], s: ["m", "cm", "ft"], r: ["m", "ft"], Q: ["Ls", "m3h", "m3d", "m3s", "gpm"] }; // la primera es la habitual
  var EJES = ["t", "tr2"], SUAVIZADOS = [0.1, 0.2, 0.3, 0.5], MODELOS = ["theis", "hantush", "neuman"];

  function esObjeto(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function texto(v, largo) { return typeof v === "string" ? v.slice(0, largo) : ""; }
  // Número, o texto que es un número (con punto o coma); si no, el valor vacío.
  function numero(v, vacio) {
    if (typeof v === "number") return isFinite(v) ? v : vacio;
    return typeof v === "string" && /^\s*[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?\s*$/i.test(v) ? v : vacio;
  }
  function elegir(v, lista) { return lista.indexOf(v) >= 0 ? v : lista[0]; }

  /** Devuelve un estado válido, o null si no hay pozos que leer. */
  function normalizar(o) {
    if (!esObjeto(o) || !Array.isArray(o.pozos)) return null;
    var pozos = o.pozos.filter(esObjeto).map(function (p) {
      return { nombre: texto(p.nombre, 200), r: numero(p.r, ""), bombeo: p.bombeo === true, usar: p.usar !== false, texto: texto(p.texto, 5e6) };
    });
    if (!pozos.length) return null;
    var u = esObjeto(o.u) ? o.u : {}, m = esObjeto(o.modelos) ? o.modelos : { theis: true, hantush: true }, modelos = {};
    MODELOS.forEach(function (k) { modelos[k] = m[k] === true; });
    return {
      ejemplo: typeof o.ejemplo === "string" && /^[a-z0-9-]{1,40}$/i.test(o.ejemplo) ? o.ejemplo : "",
      u: { t: elegir(u.t, UNIDADES.t), s: elegir(u.s, UNIDADES.s), r: elegir(u.r, UNIDADES.r), Q: elegir(u.Q, UNIDADES.Q) },
      Q: numero(o.Q, null), tp: numero(o.tp, null), b: numero(o.b, null),
      v: o.v === 2 ? 2 : undefined, pozos: pozos, modelos: modelos, eje: elegir(o.eje, EJES), L: SUAVIZADOS.indexOf(o.L) >= 0 ? o.L : 0.2
    };
  }

  var api = { normalizar: normalizar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Estado = api;
})(this);
