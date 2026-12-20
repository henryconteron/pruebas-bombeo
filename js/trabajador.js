/* Cálculo en segundo plano (Web Worker) para que la página no se congele con Neuman. */
importScripts("funciones.js", "ajuste.js");
self.onmessage = function (ev) {
  var m = ev.data;
  try {
    var r = Ajuste.ajustar(m.modelo, m.prueba, m.pozos, m.opciones);
    self.postMessage({ id: m.id, ok: true, resultado: r });
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, error: String(e && e.message || e) });
  }
};
