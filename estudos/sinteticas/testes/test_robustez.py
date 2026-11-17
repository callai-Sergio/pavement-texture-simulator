"""Etapa 7: variantes de preparo."""
import numpy as np

from robustez import preparar_variante


def test_variantes():
    q = np.random.default_rng(0).normal(size=(256, 256)).cumsum(axis=1) * 0.01
    z, dx, f = preparar_variante(q, "malha128")
    assert z.shape == (128, 128) and abs(dx - 0.176) < 1e-12 and abs(z.mean()) < 1e-12 and 0 < f < 1
    z, dx, f = preparar_variante(q, "espelho512")
    assert z.shape == (512, 512) and f is None and abs(z.mean()) < 1e-12
    assert np.allclose(z[:, 255], z[:, 256]) and np.allclose(z[:, 0], z[:, -1])      # bordas espelhadas: sem salto
    z, dx, f = preparar_variante(q, "polinomio")
    assert z.shape == (256, 256) and abs(dx - 0.088) < 1e-12
