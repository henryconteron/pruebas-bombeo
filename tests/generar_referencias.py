"""Valores de referencia independientes para las pruebas (Python 3, mpmath y scipy).
Uso: python3 tests/generar_referencias.py  → escribe tests/referencias.json
- E1(u) y K0(x): mpmath con 30 dígitos (y scipy como segunda fuente).
- W(u, r/L) de Hantush y Jacob: integral por cuadratura de mpmath.
- Neuman (1974): misma transformada de Laplace que la página, pero evaluada en alta precisión
  (raíces con findroot, besselk de mpmath) e invertida con Stehfest de grado 24 a 50 dígitos.
  Comprueba la inversión numérica y la programación, no la derivación (eso lo hace neuman_tiempo.py)."""
import json, math, os, sys
import mpmath as mp
from scipy import special

mp.mp.dps = 30
ref = {"E1": [], "K0": [], "hantush": [], "neuman": []}
for x in [1e-12, 1e-8, 1e-5, 1e-3, 0.01, 0.1, 0.3, 0.5, 0.9, 1.0, 1.1, 1.5, 2, 3, 5, 8, 12, 20, 40, 80, 150, 400, 700]:
    ref["E1"].append([x, float(mp.e1(x)), float(special.exp1(x))])
for x in [1e-8, 1e-4, 0.01, 0.1, 0.5, 1, 1.9, 2, 2.1, 3, 5, 10, 20, 50, 100, 300, 600]:
    ref["K0"].append([x, float(mp.besselk(0, x)), float(special.k0(x))])
def hW(u, B):
    u = mp.mpf(u); B = mp.mpf(B)
    f = lambda y: mp.exp(-y - B * B / (4 * y)) / y
    return mp.quad(f, [u, u * 10, u * 100, 1, 10, 100, mp.inf]) if u < 1 else mp.quad(f, [u, u + 10, u + 100, mp.inf])
for u in [1e-6, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.5, 1, 2, 5]:
    for B in [0.001, 0.01, 0.05, 0.1, 0.5, 1, 2, 5]:
        ref["hantush"].append([u, B, float(hW(u, B))])

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
mp.mp.dps = 50
def raiz(n, a):
    lo = n * mp.pi; hi = lo + mp.pi / 2
    return mp.findroot(lambda x: x * mp.sin(x) - a * mp.cos(x), (lo, hi), solver='illinois')
def lap(p, sig, beta):
    a = p / (sig * beta); s = 0
    for n in range(0, 20000):
        e = raiz(n, a); sn, cn = mp.sin(e), mp.cos(e)
        t = 2 * sn * sn / (e * (e + sn * cn)) * mp.besselk(0, mp.sqrt(p + beta * e * e))
        s += t
        if n > 3 and abs(t) < mp.mpf(10) ** (-35) * abs(s): break
    return 2 * s / p
salida = os.path.join(os.path.dirname(os.path.abspath(__file__)), "referencias.json")
previo = json.load(open(salida))["neuman"] if os.path.exists(salida) else []
hechos = {(c[0], c[1], c[2]) for c in previo}
ref["neuman"] = previo
casos = []
for sig in [1e-2, 1e-3]:
    for beta in [0.01, 0.1, 1.0]:
        for ts in [0.1, 1, 10, 1e2, 1e3, 1e4, 1e5]:
            casos.append((ts, sig, beta))
casos += [(1e6, 1e-3, 0.01), (0.5, 0.1, 4.0), (5, 0.1, 4.0)]
for ts, sig, beta in casos:
    if (ts, sig, beta) in hechos: continue
    v = mp.invertlaplace(lambda p: lap(p, mp.mpf(sig), mp.mpf(beta)), ts, method='stehfest', degree=24)
    ref["neuman"].append([ts, sig, beta, float(v)])
    print(ts, sig, beta, float(v), flush=True)
    json.dump(ref, open(salida, "w"), indent=0)  # se guarda tras cada caso (el cálculo es lento)
json.dump(ref, open(salida, "w"), indent=0)
print("listo")
