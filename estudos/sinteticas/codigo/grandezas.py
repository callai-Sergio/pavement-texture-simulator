"""Grandezas das superfícies e do contato (PLANO.md 3.7)."""
import numpy as np


def _q(ny, nx, dx, dy=None):
    dy = dx if dy is None else dy
    fy = np.fft.fftfreq(ny, dy)[:, None]
    fx = np.fft.fftfreq(nx, dx)[None, :]
    return 2 * np.pi * fx, 2 * np.pi * fy


def inclinacao_rms(z, dx, dy=None):
    """h′rms pela derivada espectral: média de |∇z|² = Σ |q|² |Ẑ|² / n²."""
    ny, nx = z.shape
    qx, qy = _q(ny, nx, dx, dy)
    Z = np.fft.fft2(z - z.mean())
    return float(np.sqrt(np.sum((qx ** 2 + qy ** 2) * np.abs(Z) ** 2) / (z.size ** 2)))
