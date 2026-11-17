"""Pré-processamento (PLANO.md 3.1 e 3.3): plano, polinômio de 2ª ordem, passa-baixa gaussiano, periodização."""
import numpy as np
from scipy import fft as sfft
from scipy import ndimage

ALPHA = np.sqrt(np.log(2.0) / np.pi)          # ISO 16610-61: 0,4697
SIGMA_POR_LC = ALPHA / np.sqrt(2 * np.pi)     # σ = 0,1874·λc


def _ajuste(z, grau):
    ny, nx = z.shape
    y, x = np.mgrid[0:ny, 0:nx].astype(np.float64)
    x = (x - x.mean()) / nx
    y = (y - y.mean()) / ny
    colunas = [np.ones_like(x), x, y]
    if grau == 2:
        colunas += [x * x, x * y, y * y]
    M = np.stack([c.ravel() for c in colunas], axis=1)
    coef, *_ = np.linalg.lstsq(M, z.ravel(), rcond=None)
    return z - (M @ coef).reshape(ny, nx)


def remover_plano(z):
    """Tira o plano de mínimos quadrados (a + b·x + c·y)."""
    return _ajuste(np.asarray(z, np.float64), 1)


def remover_polinomio2(z):
    """Tira o polinômio de 2ª ordem de mínimos quadrados."""
    return _ajuste(np.asarray(z, np.float64), 2)


def passa_baixa(z, lc_mm, dx_mm):
    """Gaussiano ISO 16610-61 de corte λc, no mapa inteiro, bordas `nearest` (PLANO.md 3.1)."""
    return ndimage.gaussian_filter(np.asarray(z, np.float64), SIGMA_POR_LC * lc_mm / dx_mm, mode="nearest")


def moisan(u):
    """Decomposição periódica + suave (Moisan, 2011). Devolve (p, s) com u = p + s."""
    u = np.asarray(u, np.float64)
    M, N = u.shape
    v = np.zeros_like(u)
    v[0, :] += u[-1, :] - u[0, :]
    v[-1, :] += u[0, :] - u[-1, :]
    v[:, 0] += u[:, -1] - u[:, 0]
    v[:, -1] += u[:, 0] - u[:, -1]
    k = np.arange(N)[None, :]
    l = np.arange(M)[:, None]
    den = 2 * np.cos(2 * np.pi * k / N) + 2 * np.cos(2 * np.pi * l / M) - 4
    den[0, 0] = 1.0
    S = sfft.fft2(v, workers=1) / den
    S[0, 0] = 0.0
    s = sfft.ifft2(S, workers=1).real
    return u - s, s


def razao_saltos(a):
    """Desvio dos saltos entre bordas opostas / desvio dos saltos entre vizinhos do interior."""
    borda = np.concatenate([a[0, :] - a[-1, :], a[:, 0] - a[:, -1]])
    interior = np.concatenate([np.diff(a, axis=0).ravel(), np.diff(a, axis=1).ravel()])
    return float(borda.std() / interior.std())


def preparar(recorte, periodizar=True):
    """Plano → Moisan → média zero. Devolve (S0, fração da variância na componente suave)."""
    u = remover_plano(recorte)
    if not periodizar:
        return u - u.mean(), 0.0
    p, s = moisan(u)
    return p - p.mean(), float(s.var() / u.var())


def razao_forma(recorte):
    """Só para a bruta: Sq depois do plano / Sq depois do polinômio de 2ª ordem."""
    return float(remover_plano(recorte).std() / remover_polinomio2(recorte).std())
