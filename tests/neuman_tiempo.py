"""Integral en el tiempo de Neuman (1974) para el descenso promediado (sD = 4πTs/Q), calculada aparte de la forma de Laplace de la página.
Uso: python3 tests/neuman_tiempo.py  (lento: unos minutos por punto)."""
# Integral en el tiempo de Neuman (1974) para piezómetro promediado (sD = 4πTs/Q), independiente de la forma de Laplace.
import numpy as np, sys
from scipy import integrate, optimize, special
def gam0(y, sig):
    f=lambda g: sig*g*np.sinh(g)-(y*y-g*g)*np.cosh(g)
    # f(0) = -y² <0 ; f(y) = sig*y*sinh(y) > 0
    if y==0: return 0.0
    # usar forma con tanh para evitar overflow
    f2=lambda g: sig*g*np.tanh(g)-(y*y-g*g)
    return optimize.brentq(f2, 0.0, y, xtol=1e-15, rtol=1e-15, maxiter=500)
def gamn(n, y, sig):
    f=lambda g: sig*g*np.sin(g)+(y*y+g*g)*np.cos(g)
    a=(2*n-1)*np.pi/2; b=n*np.pi
    return optimize.brentq(f, a, b, xtol=1e-15, rtol=1e-15, maxiter=500)
def integrando(y, ts, sig, beta, nmax):
    if y==0: return 0.0
    g0=gam0(y,sig)
    den0=(y*y+(1+sig)*g0*g0-(y*y-g0*g0)**2/sig)*g0
    u0=-np.expm1(-ts*beta*(y*y-g0*g0))*np.tanh(g0)/den0 if g0>1e-12 else 0.0
    if g0<=1e-12:
        # límite g0→0 : tanh(g0)/g0 → 1
        den=(y*y - y**4/sig)
        u0=-np.expm1(-ts*beta*y*y)/den
    s=u0
    for n in range(1,nmax+1):
        gn=gamn(n,y,sig)
        un=-np.expm1(-ts*beta*(y*y+gn*gn))*np.tan(gn)/((y*y-(1+sig)*gn*gn-(y*y+gn*gn)**2/sig)*gn)
        s+=un
        if abs(un)<1e-14*abs(s) and n>5: break
    return 4*y*special.j0(y*np.sqrt(beta))*s
def sD(ts, sig, beta, nmax=400, Y=None):
    # integrar por tramos entre ceros de J0
    zeros=special.jn_zeros(0, 4000)/np.sqrt(beta)
    pts=np.concatenate(([0.0],zeros))
    tot=0.0; prev=None
    for i in range(len(pts)-1):
        v,_=integrate.quad(integrando, pts[i], pts[i+1], args=(ts,sig,beta,nmax), limit=100, epsabs=1e-11, epsrel=1e-9)
        tot+=v
        if i>20 and abs(v)<1e-11: break
    return tot
if __name__=="__main__":
    for ts,sig,beta in [(10,1e-3,0.1),(1e3,1e-3,0.1),(1.0,1e-2,1.0),(100,1e-2,1.0)]:
        print(ts,sig,beta, sD(ts,sig,beta))
