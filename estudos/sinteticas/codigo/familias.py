"""Famílias de superfícies (PLANO.md 3.4): S1 invertida, S2 fases aleatórias, S3 IAAFT 2D, e S2b (emenda da
Parada 2): gaussiana com o espectro da S0 que passa pelo mesmo recorte e pela mesma periodização do real."""
import numpy as np
from scipy import fft as sfft

from preparo import preparar


def s1(z):
    return -np.asarray(z, np.float64)


def s2(z, rng, complexo=False):
    """Amplitudes de Fourier de z; fases da FFT 2D de um ruído branco gaussiano real; modo zero nulo."""
    A = np.abs(sfft.fft2(z, workers=1))
    W = sfft.fft2(rng.standard_normal(z.shape), workers=1)
    X = A * np.exp(1j * np.angle(W))
    X[0, 0] = 0.0
    out = sfft.ifft2(X, workers=1)
    return out if complexo else out.real


def erro_espectro(s, A0):
    A = np.abs(sfft.fft2(s, workers=1))
    return float(np.sum((A - A0) ** 2) / np.sum(A0 ** 2))


def s3(z, rng, max_iter=200):
    """IAAFT 2D (Schreiber & Schmitz, 1996, em 2D). Termina num passo de postos, quando a ordem para de mudar ou
    em `max_iter` iterações. Devolve (superfície, iterações, erro do espectro Σ(A − A0)²/ΣA0², parou_por_ordem)."""
    z = np.asarray(z, np.float64)
    forma = z.shape
    A0 = np.abs(sfft.fft2(z, workers=1))
    ordenado = np.sort(z.ravel())
    s = rng.permutation(z.ravel()).reshape(forma)
    postos_ant = None
    estavel = False
    it = 0
    for it in range(1, max_iter + 1):
        X = sfft.fft2(s, workers=1)
        s = sfft.ifft2(A0 * np.exp(1j * np.angle(X)), workers=1).real
        ordem = np.argsort(s.ravel(), kind="stable")
        postos = np.empty_like(ordem)
        postos[ordem] = np.arange(ordem.size)
        s = ordenado[postos].reshape(forma)
        if postos_ant is not None and np.array_equal(postos, postos_ant):
            estavel = True
            break
        postos_ant = postos
    return s, it, erro_espectro(s, A0), estavel


# ---------------------------------------------------------------- S2b (emenda da Parada 2) e campo do controle (D6)

def espectro_aneis(z, dx):
    """C(q) = dx²/n·|Ẑ|² médio em anéis de largura Δq = 2π/(n_lado·dx). Devolve (q dos anéis, C)."""
    n = z.shape[0]
    f = np.fft.fftfreq(n, dx)
    q = 2 * np.pi * np.hypot(f[None, :], f[:, None])
    dq = 2 * np.pi / (n * dx)
    anel = np.rint(q / dq).astype(int).ravel()
    C = (dx * dx / z.size) * np.abs(np.fft.fft2(z)).ravel() ** 2
    soma = np.bincount(anel, C)
    cont = np.bincount(anel)
    ok = (cont > 0) & (np.arange(cont.size) > 0)
    return (np.arange(cont.size) * dq)[ok], soma[ok] / cont[ok]


def campo_gaussiano(qa, Ca, n, dx, rng):
    """Campo periódico n × n com espectro C(q) interpolado em log-log; patamar abaixo do 1º anel; modo zero nulo."""
    f = np.fft.fftfreq(n, dx)
    q = 2 * np.pi * np.hypot(f[None, :], f[:, None])
    lq = np.log(np.where(q > 0, q, qa[0]))
    C = np.exp(np.interp(lq, np.log(qa), np.log(np.maximum(Ca, 1e-300))))    # extremos: valor do anel da ponta
    C[0, 0] = 0.0
    W = np.fft.fft2(rng.standard_normal((n, n)))
    return np.fft.ifft2(W * np.sqrt(C) / dx).real


def s2b(z0, dx, rng, espectro=None, normalizar_inclinacao=False):
    """Campo gaussiano 2n × 2n com o espectro radial de z0, recorte n × n no canto, plano + Moisan.
    `espectro` = (qa, Ca) já calculado de z0, para não refazer a cada sintética. Devolve (superfície, frac_suave)."""
    n = z0.shape[0]
    qa, Ca = espectro if espectro is not None else espectro_aneis(z0, dx)
    campo = campo_gaussiano(qa, Ca, 2 * n, dx, rng)
    x, frac = preparar(campo[:n, :n])
    if normalizar_inclinacao:                      # DIAGNÓSTICO (não aprovado): iguala h′rms ao de z0
        from grandezas import inclinacao_rms
        x = x * (inclinacao_rms(z0, dx) / inclinacao_rms(x, dx))
    return x, frac
