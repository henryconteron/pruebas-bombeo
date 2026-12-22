/* Pruebas de la herramienta de pruebas de bombeo. Uso: node tests/pruebas.js (Node 18+).
   Las referencias de alta precisión salen de tests/generar_referencias.py (mpmath/scipy) y
   tests/comparar_ttim.py (TTim); los resultados publicados están citados en cada caso. */
"use strict";
var path = require("path");
var P = require(path.join(__dirname, "../js/funciones.js"));
var A = require(path.join(__dirname, "../js/ajuste.js"));
var EJ = require(path.join(__dirname, "../js/ejemplos.js"));
var REF = require(path.join(__dirname, "referencias.json"));
var TTIM = require(path.join(__dirname, "ttim_neuman.json"));
var total = 0, fallas = 0;
function ok(c, m) { total++; if (!c) { fallas++; console.log("FALLA: " + m); } }
function rel(a, b, tol, m) { ok(Math.abs(a - b) <= tol * Math.abs(b), m + " (" + a + " vs " + b + ", dif. rel. " + (Math.abs(a - b) / Math.abs(b)).toExponential(2) + ")"); }
function seccion(t) { console.log("· " + t); }
var FT = { s: 1 / 86400, min: 1 / 1440, h: 1 / 24, d: 1 }, FL = { m: 1, cm: 0.01, ft: 0.3048 }, FQ = { Ls: 86.4, m3h: 24, m3d: 1, m3s: 86400, gpm: 5.450992969 };
function ejemplo(id) {
  var e = EJ.filter(function (x) { return x.id === id; })[0];
  return {
    prueba: { Q: e.Q * FQ[e.u.Q], b: e.b ? e.b * FL[e.u.r] : 0, tp: e.tp ? e.tp * FT[e.u.t] : 0 },
    pozos: e.pozos.map(function (p) { return { r: p.r * FL[e.u.r], datos: p.datos.split("\n").map(function (l) { var v = l.trim().split(/\s+/).map(Number); return [v[0] * FT[e.u.t], v[1] * FL[e.u.s]]; }) }; })
  };
}

seccion("W(u) = E1(u) contra mpmath (30 dígitos)");
REF.E1.forEach(function (f) { rel(P.E1(f[0]), f[1], 2e-14, "E1(" + f[0] + ")"); });
seccion("K0 contra mpmath");
REF.K0.forEach(function (f) { rel(P.K0(f[0]), f[1], 2e-14, "K0(" + f[0] + ")"); });
seccion("Stehfest con la transformada de Theis: L{E1(1/(4t))} = 2K0(√p)/p");
[0.5, 5, 50, 5000].forEach(function (t) { rel(P.stehfest(function (p) { return 2 * P.K0(Math.sqrt(p)) / p; }, t, 16), P.E1(1 / (4 * t)), 1e-5, "Theis por Stehfest, tD = " + t); });

seccion("W(u, r/L) de Hantush y Jacob contra cuadratura de mpmath");
REF.hantush.forEach(function (f) { rel(P.hantushW(f[0], f[1]), f[2], 1e-12, "W(" + f[0] + ", " + f[1] + ")"); });
[0.01, 0.1, 1, 3].forEach(function (B) { rel(P.hantushW(1e-12, B), 2 * P.K0(B), 1e-6, "W(u→0, B) = 2K0(B), B = " + B); });
[1e-4, 0.1, 2].forEach(function (u) { rel(P.hantushW(u, 1e-6), P.E1(u), 1e-8, "W(u, B→0) = E1(u), u = " + u); });

seccion("Neuman: transformada de Laplace e inversión contra mpmath (alta precisión)");
REF.neuman.forEach(function (f) { rel(P.neumanSD(f[0], f[1], f[2]), f[3], 1e-4, "sD(ts=" + f[0] + ", σ=" + f[1] + ", β=" + f[2] + ")"); });
seccion("Neuman: límites");
[1, 0.1].forEach(function (beta) {
  // σ grande (Sy → 0): el nivel freático no aporta y la solución vuelve a Theis con S
  [1, 10, 100].forEach(function (ts) { rel(P.neumanSD(ts, 1e8, beta), P.E1(1 / (4 * ts)), 1e-4, "σ → ∞ da Theis, β=" + beta + " ts=" + ts); });
  // tiempo largo: Theis con S + Sy (Neuman, 1972)
  var sig = 1e-2, ty = 1e6 * sig; // ty = T t/(Sy r²)
  rel(P.neumanSD(ty / sig, sig, beta), P.E1(1 / (4 * ty * (1 + sig) / 1)) , 3e-3, "tiempo largo ≈ Theis con S + Sy, β=" + beta);
});
seccion("Neuman: comparación con TTim (40 capas y capa freática delgada; Bakker, 2013)");
TTIM.forEach(function (c) { c.ts.forEach(function (ts, k) { rel(P.neumanSD(ts, c.sigma, c.beta), c.sD[k], 6e-3, "TTim σ=" + c.sigma + " β=" + c.beta + " ts=" + ts); }); });
seccion("Neuman: integral en el tiempo de Neuman (1974), calculada aparte con scipy");
rel(P.neumanSD(1, 0.01, 1), 0.3046066807389663, 1e-5, "sD(1, 0.01, 1)");
rel(P.neumanSD(100, 0.01, 1), 1.1264218270248496, 1e-5, "sD(100, 0.01, 1)");

seccion("Recuperación por superposición");
(function () {
  var p = { Q: 1000, tp: 0.5 }, par = { T: 300, S: 1e-4 };
  var s = A.descensoModelo("theis", 0.8, 40, p, par);
  rel(s, P.descensoTheis(0.8, 40, 1000, 300, 1e-4) - P.descensoTheis(0.3, 40, 1000, 300, 1e-4), 1e-14, "s'(t) = s(t) − s(t − tp)");
})();

seccion("Ajuste con datos sintéticos: recupera los parámetros");
(function () {
  function sint(modelo, par, prueba, rs) {
    return rs.map(function (r) { var d = []; for (var i = 0; i < 40; i++) { var t = 1e-4 * Math.pow(10, i * 0.12); d.push([t, A.descensoModelo(modelo, t, r, prueba, par)]); } return { r: r, datos: d }; });
  }
  var pr = { Q: 1500, b: 20 };
  var r1 = A.ajustar("theis", pr, sint("theis", { T: 850, S: 3e-4 }, pr, [25, 80]));
  rel(r1.params.T, 850, 1e-6, "Theis T"); rel(r1.params.S, 3e-4, 1e-5, "Theis S");
  var r2 = A.ajustar("hantush", pr, sint("hantush", { T: 850, S: 3e-4, L: 400 }, pr, [25, 80]));
  rel(r2.params.T, 850, 1e-5, "Hantush T"); rel(r2.params.L, 400, 1e-4, "Hantush L");
  var pr2 = { Q: 1500, b: 20 };
  var d3 = sint("neuman", { T: 850, S: 2e-3, Sy: 0.1, kd: 0.3 }, pr2, [15]);
  d3[0].datos = d3[0].datos.filter(function (q, i) { return i % 2 === 0; });
  var r3 = A.ajustar("neuman", pr2, d3);
  rel(r3.params.T, 850, 2e-3, "Neuman T"); rel(r3.params.Sy, 0.1, 5e-3, "Neuman Sy"); rel(r3.params.S, 2e-3, 2e-2, "Neuman S"); rel(r3.params.kd, 0.3, 2e-2, "Neuman Kz/Kr");
})();

seccion("Validación con pruebas publicadas");
(function () {
  var e = ejemplo("oude");
  var r = A.ajustar("theis", e.prueba, e.pozos);
  // AQTESOLV, ambos piezómetros (Yang, 2020, en la documentación de TTim): K = 66.086 m/d, Ss = 2.541e-5 1/m, RMSE = 0.05006 m
  rel(r.params.T / 7, 66.086, 2e-4, "Oude Korendijk K contra AQTESOLV"); rel(r.params.S / 7, 2.541e-5, 5e-4, "Oude Korendijk Ss contra AQTESOLV"); rel(r.rmse, 0.05006, 2e-4, "Oude Korendijk RMSE contra AQTESOLV");
  var d = ejemplo("dalem");
  var h = A.ajustar("hantush", d.prueba, d.pozos);
  // Ajuste de Hantush en la comparación de Yang (2020): K = 45.332 m/d, Ss = 4.762e-5 1/m, c = 331.141 d, RMSE = 0.005917 m
  rel(h.params.T / 37, 45.332, 2e-4, "Dalem K (Hantush)"); rel(h.params.S / 37, 4.762e-5, 5e-4, "Dalem Ss (Hantush)"); rel(h.derivados.c, 331.141, 1e-3, "Dalem c (Hantush)"); rel(h.rmse, 0.005917, 5e-4, "Dalem RMSE");
  var f = ejemplo("fetter");
  var ft = A.ajustar("theis", f.prueba, f.pozos);
  // hytool (Renard, 2017): T = 1.4e-3 m²/s, S = 2.1e-5 (dos cifras)
  rel(ft.params.T / 86400, 1.4e-3, 0.04, "Fetter T contra hytool"); rel(ft.params.S, 2.1e-5, 0.03, "Fetter S contra hytool");
  var cj = A.cooperJacob(f.pozos[0].datos.slice(2), 250, f.prueba.Q, { tmin: f.pozos[0].datos[2][0] });
  // Fetter (2001, p. 174-175), recta: T = 1.5e-3 m²/s, S = 1.7e-5
  rel(cj.T / 86400, 1.5e-3, 0.04, "Fetter Cooper-Jacob T"); rel(cj.S, 1.7e-5, 0.03, "Fetter Cooper-Jacob S");
  var hl = ejemplo("hall");
  var hh = A.ajustar("hantush", hl.prueba, hl.pozos);
  // hytool: T = 1.4e-4 m²/s, S = 1e-4
  rel(hh.params.T / 86400, 1.4e-4, 0.04, "Hall T contra hytool"); rel(hh.params.S, 1.0e-4, 0.03, "Hall S contra hytool");
  var lo = ejemplo("lohman");
  var n = A.ajustar("neuman", lo.prueba, lo.pozos);
  // AQTESOLV (en la documentación de TTim): T = 22980 ft²/d, Sy = 0.15, S = 0.008166, Kz/Kr = 0.25
  var Tft = n.params.T / (0.3048 * 0.3048);
  rel(Tft, 22980, 0.01, "Lohman T contra AQTESOLV"); rel(n.params.Sy, 0.15, 0.01, "Lohman Sy contra AQTESOLV"); rel(n.params.S, 0.008166, 0.06, "Lohman S contra AQTESOLV"); rel(n.params.kd, 0.25, 0.2, "Lohman Kz/Kr contra AQTESOLV (dentro de 20 %)");
  var th = A.ajustar("theis", lo.prueba, lo.pozos);
  ok(n.aicc < th.aicc - 10, "Lohman: AICc prefiere Neuman a Theis");
  var K1 = th.k + 1; rel(th.aicc, th.n * Math.log(th.ssr / th.n) + 2 * K1 + 2 * K1 * (K1 + 1) / (th.n - K1 - 1), 1e-12, "el AICc cuenta la varianza como parámetro");
  var hx = ejemplo("hardinxveld");
  var rc = A.recuperacionTheis(hx.pozos[0].datos, hx.prueba.Q, hx.prueba.tp);
  // MLU (Carlson y Randall, 2012, con dos capas y resistencia de pozo): K = 51.53 m/d → T = 1391 m²/d con b = 27 m
  rel(rc.T, 1391, 0.1, "Hardinxveld T por recuperación contra MLU (dentro de 10 %)");
})();

seccion("Cooper-Jacob y recuperación con datos sintéticos exactos");
(function () {
  var d = []; for (var i = 0; i < 30; i++) { var t = 1e-3 * Math.pow(10, i * 0.15); d.push([t, P.descensoTheis(t, 20, 1000, 500, 2e-4)]); }
  var c = A.cooperJacob(d, 20, 1000, { umax: 0.01 });
  ok(c.uInicio <= 0.01, "ventana automática con u ≤ 0,01"); rel(c.T, 500, 0.01, "Cooper-Jacob T con u ≤ 0,01"); rel(c.S, 2e-4, 0.05, "Cooper-Jacob S con u ≤ 0,01");
  // descenso que baja o se queda quieto: no hay T que calcular
  [d.map(function (q) { return [q[0], 5 - q[1]]; }), d.map(function (q) { return [q[0], 2]; })].forEach(function (malos, i) {
    var err = ""; try { A.cooperJacob(malos, 20, 1000, { umax: 0.01 }); } catch (e) { err = e.message; }
    ok(/no crece con el tiempo/.test(err), "Cooper-Jacob rechaza una pendiente " + (i ? "nula" : "negativa"));
    err = ""; try { A.cooperJacob(malos, 20, 1000, { tmin: 0.01, tmax: 1 }); } catch (e) { err = e.message; }
    ok(/no crece con el tiempo/.test(err), "también con ventana manual (" + i + ")");
  });
  var tp = 1, dr = [];
  for (i = 1; i < 40; i++) { var tt = tp + 1e-3 * Math.pow(10, i * 0.1); dr.push([tt, P.descensoTheis(tt, 20, 1000, 500, 2e-4) - P.descensoTheis(tt - tp, 20, 1000, 500, 2e-4)]); }
  var rc = A.recuperacionTheis(dr, 1000, tp);
  var mal = ""; try { A.recuperacionTheis(dr.map(function (q) { return [q[0], 3 - q[1]]; }), 1000, tp); } catch (e) { mal = e.message; }
  ok(/no disminuye con el tiempo/.test(mal), "la recuperación rechaza una pendiente negativa");
  rel(rc.T, 500, 0.01, "recuperación de Theis T"); rel(rc.cocienteSprimaS, 1, 0.02, "S′/S = 1 cuando no cambia el almacenamiento");
})();

seccion("Derivada de Bourdet");
(function () {
  var d = []; for (var i = 0; i < 60; i++) { var t = Math.pow(10, -2 + i * 0.1); d.push([t, 3 + 0.7 * Math.log(t)]); }
  A.derivadaBourdet(d, 0.2).forEach(function (q) { rel(q[1], 0.7, 1e-12, "derivada de a + b ln t = b"); });
})();

seccion("Estado recibido por enlace o guardado");
(function () {
  var N = require(path.join(__dirname, "../js/estado.js")).normalizar, MALO = '"><img src=q onerror="alert(1)">';
  function base() { var e = EJ[0]; return JSON.parse(JSON.stringify({ ejemplo: e.id, u: e.u, Q: e.Q, tp: e.tp, b: e.b, pozos: e.pozos.map(function (p) { return { nombre: p.nombre, r: p.r, bombeo: false, usar: true, texto: p.datos }; }), modelos: { theis: true, hantush: true, neuman: false }, eje: "t", L: 0.2 })); }
  ok(JSON.stringify(N(base())) === JSON.stringify(base()), "un estado válido no cambia");
  var b = base(); b.pozos[0].r = "30,5"; ok(N(b).pozos[0].r === "30,5", "r escrita como texto con coma se conserva");
  b = base(); b.pozos[0].r = ""; ok(N(b).pozos[0].r === "", "r vacía se conserva");
  b = base(); b.pozos[0].r = MALO; ok(N(b).pozos[0].r === "", "r que no es un número queda vacía");
  b = base(); b.Q = MALO; b.tp = {}; b.b = [1]; var n = N(b); ok(n.Q === null && n.tp === null && n.b === null, "Q, tp y b que no son números quedan vacíos");
  b = base(); b.u = { t: MALO, s: "constructor", r: null, Q: "__proto__" }; n = N(b); ok(n.u.t === "min" && n.u.s === "m" && n.u.r === "m" && n.u.Q === "Ls", "unidades desconocidas pasan a las habituales");
  b = base(); b.eje = MALO; b.L = MALO; b.modelos = MALO; b.ejemplo = MALO; n = N(b); ok(n.eje === "t" && n.L === 0.2 && n.modelos.theis === true && n.ejemplo === "", "opciones desconocidas pasan a las de la página");
  b = base(); b.pozos = [null, 3, { nombre: 5, r: 10, texto: 7 }]; n = N(b); ok(n.pozos.length === 1 && n.pozos[0].nombre === "" && n.pozos[0].texto === "" && n.pozos[0].usar === true, "pozos incompletos se completan o se descartan");
  b = base(); b.extra = MALO; b.pozos[0].extra = MALO; ok(JSON.stringify(N(b)).indexOf("onerror") < 0, "los campos desconocidos no pasan");
  ok([null, 3, "x", [], {}, { pozos: [] }, { pozos: "x" }].every(function (x) { return N(x) === null; }), "sin pozos legibles no hay estado");
})();

seccion("Utilidades");
rel(A.tQuantil(0.975, 10), 2.228138852, 1e-8, "t de Student 0,975 con 10 gl");
rel(A.tQuantil(0.975, 3), 3.182446305, 1e-8, "t de Student 0,975 con 3 gl");

// Tiempo y descenso pegados
(function () {
  var leer = require(path.join(__dirname, "../js/lectura.js")).leerTexto;
  function f(t) { return JSON.stringify(leer(t).filas); }
  ok(f("0.5, 0.10\n1, 0.22\n1.5, 0.31\n2, 0.40") === "[[0.5,0.1],[1,0.22],[1.5,0.31],[2,0.4]]", "CSV con coma y espacio: " + f("0.5, 0.10\n1, 0.22\n1.5, 0.31\n2, 0.40"));
  ["0,5; 1,2", "0,5 1,2", "0,5\t1,2", "0.5,1.2", "0.5 1.2 nota"].forEach(function (t) { ok(f(t) === "[[0.5,1.2]]", "«" + t + "»: " + f(t)); });
  ["0,5,1,2", "0,5, 1,2", "tiempo;descenso", "5", "1;2x"].forEach(function (t) { var r = leer(t); ok(!r.filas.length && r.saltadas[0] === 1, "«" + t + "» se salta"); });
  var r = leer("600;1,1\n900;1,2\n1.200;1,3\n1500;1,4"); ok(r.filas.length === 3 && r.saltadas[0] === 3 && r.miles[0] === "1.200", "miles: " + JSON.stringify(r));
  ok(leer("1.100;1\n1.200;2\n1.300;3").filas.length === 3, "decimales de tres cifras en orden");
  ok(leer("1;-0,1\n2;-0,2").invertido === true && f("2;3\n1;2") === "[[1,2],[2,3]]", "signo y orden");
})();

console.log("\n" + (total - fallas) + " de " + total + " pruebas bien" + (fallas ? ", " + fallas + " fallas" : ""));
process.exit(fallas ? 1 : 0);
