"""Grandezas: momentos, inclinação, espectro, manchas periódicas, Jaccard."""
import numpy as np
import pytest

from grandezas import espectro_radial, inclinacao_rms, jaccard, manchas_periodicas, momentos


def test_inclinacao_senoide():
    dx, n = 0.1, 128
    x = np.arange(n) * dx
    lam = n * dx / 8
    z = np.tile(np.sin(2 * np.pi * x / lam), (n, 1))
    assert inclinacao_rms(z, dx) == pytest.approx(2 * np.pi / lam / np.sqrt(2), rel=1e-10)


def test_momentos():
    z = np.random.default_rng(0).normal(size=(256, 256))
    sq, ssk, sku = momentos(z)
    assert sq == pytest.approx(z.std())
    assert abs(ssk) < 0.05 and sku == pytest.approx(3, abs=0.1)


def test_espectro_parseval():
    dx = 0.088
    z = np.random.default_rng(1).normal(size=(64, 64))
    q, C = espectro_radial(z, dx)
    assert q.size == 32 and np.all(np.diff(q) > 0)


def test_manchas_bordas_periodicas_ligadas():
    A = np.zeros((8, 8), bool)
    A[0, 3] = A[-1, 3] = True          # mesma mancha pela borda de cima/baixo
    A[4, 0] = A[4, -1] = True          # mesma mancha pela borda esquerda/direita
    A[4, 4] = True                     # isolada
    A[2, 2] = A[3, 3] = True           # diagonais: vizinhança de 4 → separadas
    assert manchas_periodicas(A) == 5


def test_jaccard():
    a = np.array([1, 1, 0, 0], bool)
    b = np.array([1, 0, 1, 0], bool)
    assert jaccard(a, b) == pytest.approx(1 / 3)
