/* Ajuste de pruebas de bombeo: modelos de Theis, Hantush-Jacob y Neuman por mínimos cuadrados
   (Levenberg-Marquardt en parámetros logarítmicos), métodos de línea recta de Cooper-Jacob y de
   recuperación de Theis, derivada de Bourdet. Unidades internas: m y días (Q en m³/d).
   Navegador: window.Ajuste; Node: module.exports. */
(function (raiz) {
  "use strict";
  var Pozo = (typeof module !== "undefined" && module.exports) ? require("./funciones.js") : raiz.Pozo;
  var LN10 = Math.LN10;

  /* ---------------- utilidades numéricas ---------------- */
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; var h = d;
    for (var m = 1; m <= 300; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-16) break;
    }
    return h;
  }
  function betai(a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  // F de la t de Student y cuantil (bisección): tQuantil(0.975, gl)
  function tCDF(t, gl) { var x = gl / (gl + t * t), p = 0.5 * betai(gl / 2, 0.5, x); return t >= 0 ? 1 - p : p; }
  function tQuantil(p, gl) {
    if (!(gl > 0)) return NaN;
    var lo = 0, hi = 1e3;
    for (var i = 0; i < 200; i++) { var m = 0.5 * (lo + hi); if (tCDF(m, gl) < p) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
  }
  function resolver(A, b) { // Gauss con pivoteo parcial; A n×n
    var n = b.length, M = A.map(function (f, i) { return f.slice().concat([b[i]]); });
    for (var k = 0; k < n; k++) {
      var p = k; for (var i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      var tmp = M[k]; M[k] = M[p]; M[p] = tmp;
      if (Math.abs(M[k][k]) < 1e-300) return null;
      for (i = k + 1; i < n; i++) { var f = M[i][k] / M[k][k]; for (var j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
    }
    var x = new Array(n);
    for (k = n - 1; k >= 0; k--) { var s = M[k][n]; for (j = k + 1; j < n; j++) s -= M[k][j] * x[j]; x[k] = s / M[k][k]; }
    return x;
  }
  function inversa(A) {
    var n = A.length, inv = [];
    for (var j = 0; j < n; j++) { var e = []; for (var i = 0; i < n; i++) e.push(i === j ? 1 : 0); var c = resolver(A, e); if (!c) return null; inv.push(c); }
    return inv[0].map(function (_, i) { return inv.map(function (c) { return c[i]; }); });
  }
  function regresionLineal(x, y) {
    var n = x.length, mx = 0, my = 0;
    for (var i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
    var sxx = 0, sxy = 0; for (i = 0; i < n; i++) { sxx += (x[i] - mx) * (x[i] - mx); sxy += (x[i] - mx) * (y[i] - my); }
    var m = sxy / sxx, a = my - m * mx, ssr = 0;
    for (i = 0; i < n; i++) { var r = y[i] - a - m * x[i]; ssr += r * r; }
    var s2 = n > 2 ? ssr / (n - 2) : NaN;
    return { a: a, m: m, n: n, mx: mx, sxx: sxx, s2: s2, se_m: Math.sqrt(s2 / sxx), se_a: Math.sqrt(s2 * (1 / n + mx * mx / sxx)), cov_am: -mx * s2 / sxx, r2: 1 - ssr / y.reduce(function (s, v) { return s + (v - my) * (v - my); }, 0) };
  }

  /* ---------------- modelos ---------------- */
  // Descenso por bombeo a caudal constante Q desde t = 0 hasta tp (si hay); después, superposición (Theis, 1935).
  function conRecuperacion(f, t, tp) {
    if (!(t > 0)) return 0;
    if (tp > 0 && t > tp) return f(t) - f(t - tp);
    return f(t);
  }
  var MODELOS = {
    theis: {
      nombre: "Theis (1935)", params: ["T", "S"],
      descenso: function (t, r, Q, p) { return Pozo.descensoTheis(t, r, Q, p.T, p.S); },
      limites: { T: [1e-6, 1e8], S: [1e-9, 0.7] }
    },
    hantush: {
      nombre: "Hantush y Jacob (1955)", params: ["T", "S", "L"],
      descenso: function (t, r, Q, p) { return Pozo.descensoHantush(t, r, Q, p.T, p.S, p.L); },
      limites: { T: [1e-6, 1e8], S: [1e-9, 0.7], L: [0.05, 1e7] }
    },
    neuman: {
      nombre: "Neuman (1974)", params: ["T", "S", "Sy", "kd"], necesitaB: true,
      descenso: function (t, r, Q, p, b) { return Pozo.descensoNeuman(t, r, Q, p.T, p.S, p.Sy, p.kd, b); },
      limites: { T: [1e-6, 1e8], S: [1e-9, 0.5], Sy: [1e-4, 0.6], kd: [1e-5, 100] }
    }
  };

  function puntos(pozos, opciones) {
    var lista = [];
    pozos.forEach(function (w, iw) {
      if (w.usar === false) return;
      w.datos.forEach(function (d) {
        var t = d[0], s = d[1];
        if (!(t > 0) || !isFinite(s)) return;
        if (opciones && opciones.tmin && t < opciones.tmin) return;
        if (opciones && opciones.tmax && t > opciones.tmax) return;
        if (opciones && opciones.soloBombeo && opciones.tp > 0 && t > opciones.tp) return;
        lista.push({ t: t, s: s, r: w.r, iw: iw });
      });
    });
    return lista;
  }

  function descensoModelo(modelo, t, r, prueba, p) {
    var M = MODELOS[modelo];
    return conRecuperacion(function (tt) { return M.descenso(tt, r, prueba.Q, p, prueba.b); }, t, prueba.tp);
  }

  /* ---------------- Levenberg-Marquardt ---------------- */
  function levenbergMarquardt(fres, x0, lims, opts) {
    opts = opts || {};
    var n = x0.length, x = x0.slice(), lam = 1e-3, maxIt = opts.maxIt || 100;
    function acotar(v) { return v.map(function (vi, i) { return Math.min(lims[i][1], Math.max(lims[i][0], vi)); }); }
    x = acotar(x);
    var r = fres(x), f = ssq(r), evals = 1;
    function ssq(v) { var s = 0; for (var i = 0; i < v.length; i++) s += v[i] * v[i]; return s; }
    function jac(x, r0) {
      var J = [], h = 1e-5;
      for (var k = 0; k < n; k++) {
        var xp = x.slice(), xm = x.slice();
        xp[k] += h; xm[k] -= h;
        var rp = fres(xp), rm = fres(xm); evals += 2;
        J.push(rp.map(function (v, i) { return (v - rm[i]) / (2 * h); }));
      }
      return r0.map(function (_, i) { return J.map(function (c) { return c[i]; }); }); // m×n
    }
    var J = jac(x, r), it, convergio = false;
    for (it = 0; it < maxIt; it++) {
      var JtJ = [], Jtr = [];
      for (var a = 0; a < n; a++) {
        JtJ.push([]); var g = 0;
        for (var b = 0; b < n; b++) { var s = 0; for (var i = 0; i < r.length; i++) s += J[i][a] * J[i][b]; JtJ[a].push(s); }
        for (i = 0; i < r.length; i++) g += J[i][a] * r[i];
        Jtr.push(g);
      }
      var mejoro = false;
      for (var intento = 0; intento < 30; intento++) {
        var A = JtJ.map(function (f2, i) { return f2.map(function (v, j) { return i === j ? v + lam * Math.max(v, 1e-12) : v; }); });
        var dx = resolver(A, Jtr.map(function (v) { return -v; }));
        if (!dx) { lam *= 10; continue; }
        var xn = acotar(x.map(function (v, i) { return v + dx[i]; }));
        var rn = fres(xn), fn = ssq(rn); evals++;
        if (fn < f) {
          var paso = Math.max.apply(null, xn.map(function (v, i) { return Math.abs(v - x[i]); }));
          var rel = (f - fn) / Math.max(f, 1e-300);
          x = xn; r = rn; f = fn; lam = Math.max(lam / 5, 1e-12); mejoro = true;
          if (rel < 1e-12 || paso < 1e-9) convergio = true;
          break;
        }
        lam *= 8;
      }
      if (!mejoro) { convergio = true; break; }
      if (convergio) break;
      J = jac(x, r);
    }
    J = jac(x, r);
    return { x: x, r: r, f: f, J: J, it: it, evals: evals, convergio: convergio };
  }

  /* ---------------- estimación inicial (Cooper-Jacob con la segunda mitad de los datos) ---------------- */
  function inicialCJ(pozos, prueba) {
    var Ts = [], Ss = [];
    pozos.forEach(function (w) {
      if (w.usar === false) return;
      var d = w.datos.filter(function (q) { return q[0] > 0 && q[1] > 0 && !(prueba.tp > 0 && q[0] > prueba.tp); });
      if (d.length < 3) return;
      var mitad = d.slice(Math.floor(d.length / 2));
      var rl = regresionLineal(mitad.map(function (q) { return Math.log10(q[0]); }), mitad.map(function (q) { return q[1]; }));
      if (!(rl.m > 0)) return;
      var T = 2.302585 * prueba.Q / (4 * Math.PI * rl.m);
      var t0 = Math.pow(10, -rl.a / rl.m);
      Ts.push(T); Ss.push(Math.min(0.3, Math.max(1e-7, 2.25 * T * t0 / (w.r * w.r))));
    });
    if (!Ts.length) return { T: 100, S: 1e-4 };
    function gmedia(v) { return Math.exp(v.reduce(function (s, x) { return s + Math.log(x); }, 0) / v.length); }
    return { T: gmedia(Ts), S: gmedia(Ss) };
  }

  /* ---------------- ajuste por mínimos cuadrados ---------------- */
  function ajustar(modelo, prueba, pozos, opciones) {
    opciones = opciones || {};
    var M = MODELOS[modelo];
    if (M.necesitaB && !(prueba.b > 0)) throw new Error("El modelo de Neuman necesita el espesor saturado b.");
    var pts = puntos(pozos, opciones);
    var k = M.params.length;
    if (pts.length <= k) throw new Error("Hacen falta más de " + k + " datos para ajustar " + M.nombre + ".");
    var fijos = opciones.fijos || {};
    var libres = M.params.filter(function (n) { return !(n in fijos); });
    var lims = libres.map(function (n) { return M.limites[n].map(Math.log); });
    function aParams(x) {
      var p = {}; M.params.forEach(function (n) { p[n] = fijos[n]; });
      libres.forEach(function (n, i) { p[n] = Math.exp(x[i]); });
      return p;
    }
    function fres(x) {
      var p = aParams(x);
      return pts.map(function (q) { return descensoModelo(modelo, q.t, q.r, prueba, p) - q.s; });
    }
    var ini = inicialCJ(pozos, prueba);
    var arranques = [];
    if (opciones.inicial) arranques.push(opciones.inicial);
    var base = { T: ini.T, S: ini.S };
    if (modelo === "theis") { arranques.push(base); arranques.push({ T: ini.T * 3, S: ini.S / 10 }); }
    if (modelo === "hantush") {
      var rmed = Math.exp(pts.reduce(function (s, q) { return s + Math.log(q.r); }, 0) / pts.length);
      [1, 10, 100].forEach(function (f) { arranques.push({ T: ini.T, S: ini.S, L: rmed * f }); });
    }
    if (modelo === "neuman") {
      [[0.05, 0.1], [0.2, 0.01], [0.1, 1]].forEach(function (q) { arranques.push({ T: ini.T, S: Math.min(ini.S, 0.01) / 10, Sy: q[0], kd: q[1] }); });
    }
    var mejor = null, rapido = modelo === "neuman";
    var cfg0 = { N: Pozo.config.N, tol: Pozo.config.tol };
    if (rapido) { Pozo.config.N = 12; Pozo.config.tol = 1e-11; }
    try {
      // cada arranque itera un poco; sigue solo el mejor
      var parciales = arranques.map(function (a) {
        var x0 = libres.map(function (n) { return Math.log(a[n] > 0 ? a[n] : 1); });
        return levenbergMarquardt(fres, x0, lims, { maxIt: arranques.length > 1 ? 8 : (opciones.maxIt || 80) });
      });
      parciales.sort(function (u, v) { return u.f - v.f; });
      mejor = arranques.length > 1 ? levenbergMarquardt(fres, parciales[0].x, lims, { maxIt: opciones.maxIt || 80 }) : parciales[0];
      if (mejor.f > parciales[0].f) mejor = parciales[0];
    } finally { Pozo.config.N = cfg0.N; Pozo.config.tol = cfg0.tol; }
    if (rapido) mejor = levenbergMarquardt(fres, mejor.x, lims, { maxIt: 6 }); // pulido con la precisión completa
    return resumen(modelo, prueba, pozos, pts, mejor, libres, aParams, fijos, opciones);
  }

  function autocorrelacion(pts, r) {
    // correlación de rezago 1 de los residuos, dentro de cada pozo y en orden de tiempo
    var grupos = {};
    pts.forEach(function (q, i) { (grupos[q.iw] = grupos[q.iw] || []).push({ t: q.t, e: r[i] }); });
    var num = 0, den = 0, media = r.reduce(function (s, v) { return s + v; }, 0) / r.length;
    Object.keys(grupos).forEach(function (g) {
      var a = grupos[g].sort(function (x, y) { return x.t - y.t; });
      for (var i = 0; i < a.length; i++) { den += (a[i].e - media) * (a[i].e - media); if (i > 0) num += (a[i].e - media) * (a[i - 1].e - media); }
    });
    return den > 0 ? num / den : 0;
  }

  function resumen(modelo, prueba, pozos, pts, res, libres, aParams, fijos, opciones) {
    var n = pts.length, k = libres.length, gl = n - k;
    var s2 = res.f / gl, rmse = Math.sqrt(res.f / n);
    var JtJ = [];
    for (var a = 0; a < k; a++) { JtJ.push([]); for (var b = 0; b < k; b++) { var s = 0; for (var i = 0; i < n; i++) s += res.J[i][a] * res.J[i][b]; JtJ[a].push(s); } }
    var inv = inversa(JtJ);
    var tq = tQuantil(0.975, gl);
    var rho = autocorrelacion(pts, res.r);
    var inflar = rho > 0 ? Math.sqrt((1 + rho) / (1 - rho)) : 1;
    var p = aParams(res.x), ic = {}, icAR = {}, sdLog = {}, corr = null;
    libres.forEach(function (nm, i) {
      var v = inv ? inv[i][i] * s2 : NaN, sd = Math.sqrt(v);
      sdLog[nm] = sd;
      ic[nm] = [p[nm] * Math.exp(-tq * sd), p[nm] * Math.exp(tq * sd)];
      icAR[nm] = [p[nm] * Math.exp(-tq * sd * inflar), p[nm] * Math.exp(tq * sd * inflar)];
    });
    if (inv) {
      corr = libres.map(function (_, i) { return libres.map(function (_, j) { return inv[i][j] / Math.sqrt(inv[i][i] * inv[j][j]); }); });
    }
    var M = MODELOS[modelo];
    var enLimite = libres.filter(function (nm, i) {
      var l = M.limites[nm]; return Math.abs(Math.log(p[nm]) - Math.log(l[0])) < 1e-3 || Math.abs(Math.log(p[nm]) - Math.log(l[1])) < 1e-3;
    });
    // El AICc cuenta también la varianza de los residuos, que se estima con los datos (Hurvich y Tsai, 1989).
    var ka = k + 1, aicc = n * Math.log(res.f / n) + 2 * ka + (n - ka - 1 > 0 ? 2 * ka * (ka + 1) / (n - ka - 1) : Infinity);
    var derivados = {};
    if (prueba.b > 0) { derivados.K = p.T / prueba.b; derivados.Ss = p.S / prueba.b; }
    if (modelo === "hantush") { derivados.c = p.L * p.L / p.T; if (prueba.b > 0) derivados.K = p.T / prueba.b; }
    if (modelo === "neuman") { derivados.sigma = p.S / p.Sy; derivados.Kz = p.kd * p.T / prueba.b; }
    // intervalos de los derivados que dependen de un solo parámetro
    var icDer = {};
    if (prueba.b > 0 && ic.T) icDer.K = [ic.T[0] / prueba.b, ic.T[1] / prueba.b];
    if (modelo === "hantush" && inv && libres.indexOf("L") >= 0 && libres.indexOf("T") >= 0) {
      var iL = libres.indexOf("L"), iT = libres.indexOf("T");
      var vc = s2 * (4 * inv[iL][iL] + inv[iT][iT] - 4 * inv[iL][iT]); // ln c = 2 ln L − ln T
      var sdc = Math.sqrt(vc);
      icDer.c = [derivados.c * Math.exp(-tq * sdc), derivados.c * Math.exp(tq * sdc)];
    }
    return {
      modelo: modelo, nombre: M.nombre, params: p, libres: libres, fijos: fijos, ic: ic, icAR: icAR, sdLog: sdLog, corr: corr,
      derivados: derivados, icDerivados: icDer, n: n, k: k, ssr: res.f, rmse: rmse, sigma: Math.sqrt(s2), rho1: rho, inflar: inflar,
      aicc: aicc, enLimite: enLimite, convergio: res.convergio, iteraciones: res.it, evaluaciones: res.evals,
      residuos: pts.map(function (q, i) { return { iw: q.iw, t: q.t, s: q.s, e: res.r[i] }; }),
      tq: tq
    };
  }

  function curvaModelo(resultado, prueba, r, tmin, tmax, npts) {
    npts = npts || 120;
    var out = [];
    for (var i = 0; i < npts; i++) {
      var t = Math.exp(Math.log(tmin) + (Math.log(tmax) - Math.log(tmin)) * i / (npts - 1));
      out.push([t, descensoModelo(resultado.modelo, t, r, prueba, resultado.params)]);
    }
    return out;
  }

  /* ---------------- Cooper-Jacob (1946) ---------------- */
  // datos: [[t, s]] de la fase de bombeo. Ventana automática: puntos con u = r²S/(4Tt) ≤ umax (se itera).
  function cooperJacob(datos, r, Q, opciones) {
    opciones = opciones || {};
    var umax = opciones.umax || 0.01;
    var d = datos.filter(function (q) { return q[0] > 0 && isFinite(q[1]); }).sort(function (a, b) { return a[0] - b[0]; });
    function ajustarVentana(v) {
      var rl = regresionLineal(v.map(function (q) { return Math.log10(q[0]); }), v.map(function (q) { return q[1]; }));
      var T = 2.302585093 * Q / (4 * Math.PI * rl.m);
      var t0 = Math.pow(10, -rl.a / rl.m);
      var S = 2.25 * T * t0 / (r * r);
      return { rl: rl, T: T, S: S, t0: t0 };
    }
    var ventana, res, manual = opciones.tmin || opciones.tmax;
    if (manual) {
      ventana = d.filter(function (q) { return (!opciones.tmin || q[0] >= opciones.tmin) && (!opciones.tmax || q[0] <= opciones.tmax); });
      if (ventana.length < 3) throw new Error("La ventana elegida tiene menos de 3 datos.");
      res = ajustarVentana(ventana);
    } else {
      ventana = d.slice(Math.floor(d.length / 2));
      if (ventana.length < 3) ventana = d.slice(-3);
      if (ventana.length < 3) throw new Error("Hacen falta al menos 3 datos.");
      for (var it = 0; it < 20; it++) {
        res = ajustarVentana(ventana);
        var tcrit = r * r * res.S / (4 * res.T * umax);
        var nueva = d.filter(function (q) { return q[0] >= tcrit; });
        if (nueva.length < 3) { nueva = d.slice(-3); }
        if (nueva.length === ventana.length && nueva[0][0] === ventana[0][0]) break;
        ventana = nueva;
      }
      res = ajustarVentana(ventana);
    }
    if (!(res.rl.m > 0)) throw new Error("En la ventana elegida el descenso no crece con el tiempo (pendiente " + res.rl.m.toPrecision(3) + " m por ciclo), y la recta daría una T negativa o infinita. Revisa si el nivel ya se estabilizó, si hubo recarga o si el caudal cambió, o elige otra ventana.");
    var rl = res.rl, n = rl.n, gl = n - 2, tq = gl > 0 ? tQuantil(0.975, gl) : NaN;
    // ln T = cte − ln m ; ln S = ln(2.25 T/r²) + ln t0, ln t0 = −(a/m) ln10
    var sdLnT = rl.se_m / rl.m;
    // var(ln S) por el método delta con g = −ln m − (a/m) ln10
    var dgdm = -1 / rl.m + rl.a / (rl.m * rl.m) * LN10, dgda = -LN10 / rl.m;
    var vLnS = dgdm * dgdm * rl.se_m * rl.se_m + dgda * dgda * rl.se_a * rl.se_a + 2 * dgdm * dgda * rl.cov_am;
    var sdLnS = Math.sqrt(Math.max(vLnS, 0));
    var uInicio = r * r * res.S / (4 * res.T * ventana[0][0]);
    return {
      T: res.T, S: res.S, t0: res.t0, pendiente: rl.m, intercepto: rl.a, r2: rl.r2, n: n,
      icT: [res.T * Math.exp(-tq * sdLnT), res.T * Math.exp(tq * sdLnT)],
      icS: [res.S * Math.exp(-tq * sdLnS), res.S * Math.exp(tq * sdLnS)],
      tmin: ventana[0][0], tmax: ventana[ventana.length - 1][0], uInicio: uInicio, umax: umax, manual: !!manual,
      valido: uInicio <= Math.max(umax, 0.05) + 1e-12
    };
  }

  /* ---------------- recuperación de Theis (1935) ---------------- */
  // datos con t desde el inicio del bombeo; tp = duración del bombeo. s' = descenso residual.
  function recuperacionTheis(datos, Q, tp, opciones) {
    opciones = opciones || {};
    var d = datos.filter(function (q) { return q[0] > tp && isFinite(q[1]); }).map(function (q) {
      var tt = q[0] - tp; return { t: q[0], tt: tt, x: Math.log10(q[0] / tt), s: q[1] };
    }).sort(function (a, b) { return a.x - b.x; });
    if (d.length < 3) throw new Error("Hacen falta al menos 3 datos de recuperación (t > tp).");
    var ventana;
    if (opciones.xmax) ventana = d.filter(function (q) { return q.x <= opciones.xmax; });
    else ventana = d.slice(0, Math.max(3, Math.ceil(d.length / 2))); // la mitad más tardía (t/t' pequeño)
    if (ventana.length < 3) throw new Error("La ventana elegida tiene menos de 3 datos.");
    var rl = regresionLineal(ventana.map(function (q) { return q.x; }), ventana.map(function (q) { return q.s; }));
    if (!(rl.m > 0)) throw new Error("En la ventana elegida el descenso residual no disminuye con el tiempo (pendiente " + rl.m.toPrecision(3) + " m por ciclo), y la recta daría una T negativa o infinita. Revisa la duración del bombeo y los datos, o elige otra ventana.");
    var T = 2.302585093 * Q / (4 * Math.PI * rl.m);
    var gl = rl.n - 2, tq = gl > 0 ? tQuantil(0.975, gl) : NaN, sd = rl.se_m / rl.m;
    // corte en t/t' = 1: s'0 = (2.3Q/4πT) log10(S'/S)
    var cociente = Math.pow(10, rl.a / rl.m);
    var icA = [rl.a - tq * rl.se_a, rl.a + tq * rl.se_a];
    return {
      T: T, icT: [T * Math.exp(-tq * sd), T * Math.exp(tq * sd)], pendiente: rl.m, intercepto: rl.a, icIntercepto: icA,
      cocienteSprimaS: cociente, r2: rl.r2, n: rl.n, xmax: ventana[ventana.length - 1].x,
      puntos: d
    };
  }

  /* ---------------- derivada de Bourdet et al. (1989) ---------------- */
  // ds/d ln t con suavizado L (en unidades de ln t). Devuelve [[t, d]].
  function derivadaBourdet(datos, L) {
    L = L === undefined ? 0.2 : L;
    var d = datos.filter(function (q) { return q[0] > 0 && isFinite(q[1]); }).sort(function (a, b) { return a[0] - b[0]; });
    var X = d.map(function (q) { return Math.log(q[0]); }), out = [];
    for (var i = 1; i < d.length - 1; i++) {
      var j = i - 1; while (j > 0 && X[i] - X[j] < L) j--;
      var k = i + 1; while (k < d.length - 1 && X[k] - X[i] < L) k++;
      var dxl = X[i] - X[j], dxr = X[k] - X[i];
      if (!(dxl > 0 && dxr > 0)) continue;
      var dl = (d[i][1] - d[j][1]) / dxl, dr = (d[k][1] - d[i][1]) / dxr;
      out.push([d[i][0], (dl * dxr + dr * dxl) / (dxl + dxr)]);
    }
    return out;
  }

  var api = {
    MODELOS: MODELOS, ajustar: ajustar, curvaModelo: curvaModelo, descensoModelo: descensoModelo,
    cooperJacob: cooperJacob, recuperacionTheis: recuperacionTheis, derivadaBourdet: derivadaBourdet,
    tQuantil: tQuantil, regresionLineal: regresionLineal, levenbergMarquardt: levenbergMarquardt, inicialCJ: inicialCJ
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Ajuste = api;
})(this);
