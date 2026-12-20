"""Comparación independiente de la solución de Neuman con TTim (Bakker, 2013; MIT), que resuelve el
acuífero libre como muchas capas con flujo vertical entre ellas y una capa superior delgada con
rendimiento específico (como en el benchmark 'ttim_neuman_comparison' de TTim).
Uso: python3 tests/comparar_ttim.py  (necesita: pip install ttim). Imprime sD de TTim promediado en el espesor."""
import json, sys, numpy as np, ttim
def sD_ttim(sig, beta, ts, nlay=40):
    b, r, k, Sy = 10.0, 10.0, 1.0, 0.1
    kd = beta * b * b / (r * r)
    T = k * b; S = sig * Sy; Ss = S / b
    dz = b / nlay
    z = np.concatenate(([b + 0.01], b - dz * np.arange(nlay + 1)))
    kaq = np.ones(nlay + 1) * k
    Saq = np.concatenate(([Sy], np.ones(nlay) * Ss))
    t = np.array(ts) * S * r * r / T
    ml = ttim.Model3D(kaq=kaq, z=z, Saq=Saq, kzoverkh=kd, phreatictop=True, tmin=t.min() / 2, tmax=t.max() * 2, M=20)
    ttim.DischargeWell(ml, xw=0, yw=0, rw=0.05, tsandQ=[(0, dz * 1.0)], layers=np.arange(1, nlay + 1))
    ml.solve(silent=True)
    h = ml.head(r, 0, t)[1:]  # capas del acuífero
    Q = dz * nlay
    return list(-h.mean(axis=0) * 4 * np.pi * T / Q)
if __name__ == "__main__":
    casos = [(1e-2, 1.0), (1e-2, 0.1), (1e-3, 0.1), (1e-1, 4.0)]
    ts = [0.1, 1, 10, 100, 1e3, 1e4, 1e5]
    out = []
    for sig, beta in casos:
        v = sD_ttim(sig, beta, ts)
        out.append({"sigma": sig, "beta": beta, "ts": ts, "sD": v})
        print(sig, beta, ["%.5g" % x for x in v], flush=True)
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else "ttim_neuman.json", "w"), indent=0)
