/* Funciones de pozo para pruebas de bombeo.
   - W(u) de Theis (1935) = E1(u)
   - W(u, r/L) de Hantush y Jacob (1955)
   - Solución de Neuman (1974) para acuífero libre (piezómetro que penetra todo el espesor), en Laplace + Stehfest (1970)
   - K0 de Bessel modificada, Stehfest
   Funciona en el navegador (window.Pozo) y en Node (module.exports). */
(function (raiz) {
  "use strict";
  var EULER = 0.57721566490153286061;

  /* ---------- E1(x) = W(u) de Theis ---------- */
  function E1(x) {
    if (!(x > 0)) return x === 0 ? Infinity : NaN;
    if (x <= 1) {
      // serie: E1 = -γ - ln x - Σ (-x)^k / (k k!)
      var suma = 0, termino = 1;
      for (var k = 1; k < 60; k++) {
        termino *= -x / k;
        var d = termino / k;
        suma += d;
        if (Math.abs(d) < 1e-17 * Math.abs(suma)) break;
      }
      return -EULER - Math.log(x) - suma;
    }
    if (x > 745) return 0;
    // fracción continua (Lentz modificado), Press et al., Numerical Recipes §6.3
    var TINY = 1e-300, b = x + 1, c = 1 / TINY, dd = 1 / b, h = dd;
    for (var i = 1; i < 500; i++) {
      var an = -i * i;
      b += 2;
      dd = 1 / (an * dd + b);
      c = b + an / c;
      var del = c * dd;
      h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return h * Math.exp(-x);
  }

  /* ---------- K0(x) de Bessel modificada ----------
     x <= 2: serie; x > 2: K0(x) = ∫0^∞ exp(-x cosh t) dt con la regla del trapecio,
     que converge de forma exponencial para este integrando analítico.
     K0e devuelve e^x K0(x). */
  function I0serie(x) {
    var y = x * x / 4, t = 1, s = 1;
    for (var k = 1; k < 60; k++) { t *= y / (k * k); s += t; if (t < 1e-17 * s) break; }
    return s;
  }
  function K0serie(x) {
    var y = x * x / 4, t = 1, H = 0, s = 0;
    for (var k = 1; k < 60; k++) { t *= y / (k * k); H += 1 / k; s += t * H; if (t * H < 1e-17 * Math.abs(s)) break; }
    return -(Math.log(x / 2) + EULER) * I0serie(x) + s;
  }
  function K0e(x) {
    if (!(x > 0)) return x === 0 ? Infinity : NaN;
    if (x <= 2) return K0serie(x) * Math.exp(x);
    // paso proporcional al ancho del integrando (~1/√x) para que la regla del trapecio siga siendo exacta
    var h = Math.min(0.25, 0.45 / Math.sqrt(x)), s = 0.5; // t = 0: exp(0) = 1, peso 1/2
    for (var k = 1; k < 400; k++) {
      var t = k * h, a = x * (Math.cosh(t) - 1);
      var v = Math.exp(-a);
      s += v;
      if (v < 1e-18 * s) break;
    }
    return h * s;
  }
  function K0(x) { return x > 700 ? 0 : (x <= 2 ? K0serie(x) : K0e(x) * Math.exp(-x)); }

  /* ---------- Stehfest (1970) ---------- */
  var cacheV = {};
  function pesosStehfest(N) {
    if (cacheV[N]) return cacheV[N];
    function fact(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }
    var M = N / 2, V = [];
    for (var i = 1; i <= N; i++) {
      var s = 0;
      for (var k = Math.floor((i + 1) / 2); k <= Math.min(i, M); k++) {
        s += Math.pow(k, M) * fact(2 * k) / (fact(M - k) * fact(k) * fact(k - 1) * fact(i - k) * fact(2 * k - i));
      }
      V.push(((i + M) % 2 === 0 ? 1 : -1) * s);
    }
    cacheV[N] = V;
    return V;
  }
  function stehfest(F, t, N) {
    N = N || 12;
    var V = pesosStehfest(N), a = Math.LN2 / t, s = 0;
    for (var i = 1; i <= N; i++) s += V[i - 1] * F(i * a);
    return s * a;
  }

  /* ---------- Hantush y Jacob (1955): W(u, B), B = r/L ----------
     W = ∫_u^∞ exp(-y - B²/(4y)) / y dy. Con y = e^τ el integrando es suave;
     Gauss-Legendre de 10 puntos por tramos de ancho 0.5 en τ. */
  var GLx = [-0.9739065285171717, -0.8650633666889845, -0.6794095682990244, -0.4333953941292472, -0.1488743389816312,
    0.1488743389816312, 0.4333953941292472, 0.6794095682990244, 0.8650633666889845, 0.9739065285171717];
  var GLw = [0.0666713443086881, 0.1494513491505806, 0.2190863625159820, 0.2692667193099963, 0.2955242247147529,
    0.2955242247147529, 0.2692667193099963, 0.2190863625159820, 0.1494513491505806, 0.0666713443086881];
  function hantushW(u, B) {
    if (!(u > 0)) return NaN;
    if (!(B > 0)) return E1(u);
    var b2 = B * B / 4;
    var a = Math.log(u);
    var ymax = Math.max(u, B / 2) + 50;
    var bfin = Math.log(ymax);
    if (bfin <= a) return 0;
    var n = Math.max(4, Math.ceil((bfin - a) / 0.5)), h = (bfin - a) / n, s = 0;
    for (var j = 0; j < n; j++) {
      var c = a + (j + 0.5) * h;
      for (var g = 0; g < 10; g++) {
        var tau = c + 0.5 * h * GLx[g], y = Math.exp(tau);
        s += GLw[g] * Math.exp(-y - b2 / y);
      }
    }
    return s * 0.5 * h;
  }

  /* ---------- Neuman (1974): acuífero libre, pozo y piezómetro que penetran todo el espesor ----------
     Transformada de Laplace (respecto de ts = T t /(S r²)) del descenso adimensional sD = 4πT s / Q,
     promediado en el espesor saturado:
       s̄D(p) = (2/p) Σ_{n≥0} K0( sqrt(p + β εn²) ) · 2 sin²εn / [εn (εn + sinεn cosεn)]
     con εn tan εn = p / (σ β), σ = S/Sy, β = Kz r² / (Kr b²).
     Derivación y comprobaciones en la pestaña Metodología. */
  function raizEps(n, a) {
    // raíz de g(ε) = ε sinε - a cosε en (nπ, nπ + π/2) (n = 0: (0, π/2)); equivale a ε tan ε = a
    var lo = n * Math.PI, hi = lo + Math.PI / 2, sg = (n % 2 === 0) ? 1 : -1;
    function f(x) { return sg * (x * Math.sin(x) - a * Math.cos(x)); }
    function df(x) { return sg * ((1 + a) * Math.sin(x) + x * Math.cos(x)); }
    // valor inicial: a pequeño → ε ≈ nπ + a/(nπ) (n=0: √a); a grande → ε ≈ hi − hi/(a+1)
    var x;
    if (n === 0) x = a < 0.5 ? Math.sqrt(a / (1 + a / 3)) : hi - hi / (a + 1 + hi);
    else x = a < lo ? lo + a / lo : hi - hi / (a + 1);
    if (!(x > lo && x < hi)) x = 0.5 * (lo + hi);
    for (var it = 0; it < 200; it++) {
      var fx = f(x);
      if (fx === 0) return x;
      if (fx < 0) lo = x; else hi = x;
      var xn = x - fx / df(x);
      if (!(xn > lo && xn < hi)) xn = 0.5 * (lo + hi);
      if (Math.abs(xn - x) <= 2e-16 * Math.max(1, Math.abs(x)) || hi - lo <= 2e-16 * Math.max(1, hi)) return xn;
      x = xn;
    }
    return x;
  }
  var config = { N: 16, tol: 1e-16 }; // precisión de Stehfest y corte de la serie; el ajuste usa una más rápida mientras itera
  function neumanLaplace(p, sigma, beta, tol) {
    tol = tol || config.tol;
    var a = p / (sigma * beta), suma = 0;
    for (var n = 0; n < 20000; n++) {
      var e = raizEps(n, a), s = Math.sin(e), c = Math.cos(e);
      var coef = e < 1e-7 ? 1 : 2 * s * s / (e * (e + s * c));
      var arg = Math.sqrt(p + beta * e * e);
      var termino = coef * K0(arg);
      suma += termino;
      if (n > 2 && (termino < tol * suma || arg > 700)) break;
    }
    return 2 * suma / p;
  }
  function neumanSD(ts, sigma, beta, N) {
    if (!(ts > 0)) return 0;
    // Se invierte la diferencia con Theis (cuya transformada es 2K0(√p)/p) y se suma E1 exacta:
    // la diferencia es más suave a tiempos cortos y Stehfest la invierte con menos error.
    return E1(1 / (4 * ts)) + stehfest(function (p) { return neumanLaplace(p, sigma, beta) - 2 * K0(Math.sqrt(p)) / p; }, ts, N || config.N);
  }

  /* ---------- Descensos dimensionales ----------
     Unidades coherentes (p. ej. m y d). p: {T, S, ...}. */
  function descensoTheis(t, r, Q, T, S) {
    if (!(t > 0)) return 0;
    return Q / (4 * Math.PI * T) * E1(r * r * S / (4 * T * t));
  }
  function descensoHantush(t, r, Q, T, S, L) {
    if (!(t > 0)) return 0;
    return Q / (4 * Math.PI * T) * hantushW(r * r * S / (4 * T * t), r / L);
  }
  function descensoNeuman(t, r, Q, T, S, Sy, kd, b) {
    if (!(t > 0)) return 0;
    var ts = T * t / (S * r * r), beta = kd * r * r / (b * b), sigma = S / Sy;
    return Q / (4 * Math.PI * T) * neumanSD(ts, sigma, beta);
  }

  var api = {
    config: config, EULER: EULER, E1: E1, K0: K0, K0e: K0e, stehfest: stehfest, pesosStehfest: pesosStehfest,
    hantushW: hantushW, neumanLaplace: neumanLaplace, neumanSD: neumanSD, raizEps: raizEps,
    descensoTheis: descensoTheis, descensoHantush: descensoHantush, descensoNeuman: descensoNeuman
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Pozo = api;
})(this);
