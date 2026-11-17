"""Famílias de superfícies (PLANO.md 3.4): S1 invertida, S2 fases aleatórias, S3 IAAFT 2D."""
import numpy as np
from scipy import fft as sfft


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
