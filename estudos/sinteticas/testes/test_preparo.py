"""Etapa 2: plano, passa-baixa e periodização de Moisan."""
import numpy as np
import pytest

from preparo import moisan, passa_baixa, preparar, remover_plano, remover_polinomio2


def _campo(n, semente, suav=4, forma=None):
    rng = np.random.default_rng(semente)
    z = rng.normal(size=forma or (n, n))
    from scipy import ndimage
    return ndimage.gaussian_filter(z, suav, mode="wrap")


def test_plano_inclinado_volta_ao_original_e_sq_nao_muda():
    z0 = remover_plano(_campo(128, 0))
    y, x = np.mgrid[0:128, 0:128]
    zi = z0 + 0.3 + 0.01 * x - 0.02 * y
    r = remover_plano(zi)
    assert np.abs(r - z0).max() < 1e-10
    assert r.std() == pytest.approx(z0.std(), rel=1e-12)


def test_polinomio2_tira_parabola():
    z0 = remover_polinomio2(_campo(128, 1))
    y, x = np.mgrid[0:128, 0:128] / 128.0
    assert np.abs(remover_polinomio2(z0 + 2 * x * x - x * y + 0.5 * y) - z0).max() < 1e-10


def test_passa_baixa_ganho_meio_em_lambda_c():
    dx, lc = 0.088, 0.7
    x = np.arange(4096) * dx
    z = np.tile(np.sin(2 * np.pi * x / lc), (16, 1))
    f = passa_baixa(z, lc, dx)
    centro = f[8, 512:-512]
    ganho = np.sqrt(2) * centro.std()
    print("ganho em λc:", ganho)
    assert ganho == pytest.approx(0.5, abs=0.01)


def test_moisan_entrada_periodica_suave_nula():
    u = _campo(128, 2)                                   # periódica (filtro com mode="wrap")
    p, s = moisan(u)
    assert np.abs(s).max() < 1e-10
    assert np.abs(p + s - u).max() < 1e-12


def test_moisan_soma_devolve_entrada():
    u = _campo(256, 3, forma=(256, 256)) + np.linspace(0, 3, 256)[None, :]
    p, s = moisan(u)
    assert np.abs(p + s - u).max() < 1e-12


def test_moisan_saltos_de_borda_como_no_interior():
    """Recorte não periódico de um campo maior: os saltos entre bordas opostas de p têm a mesma distribuição dos
    saltos entre vizinhos do interior (razão dos desvios entre 0,7 e 1,4); na entrada original são muito maiores."""
    grande = _campo(1024, 4, suav=6)
    u = grande[100:356, 300:556]
    p, _ = moisan(u)

    def razao(a):
        borda = np.concatenate([a[0, :] - a[-1, :], a[:, 0] - a[:, -1]])
        interior = np.concatenate([np.diff(a, axis=0).ravel(), np.diff(a, axis=1).ravel()])
        return borda.std() / interior.std()

    rp, ru = razao(p), razao(u)
    print("razão dos saltos: periódica", rp, "original", ru)
    assert 0.7 <= rp <= 1.4
    assert ru > 5


def test_preparar_media_zero_e_fracao_suave():
    u = _campo(1024, 5, suav=6)[0:256, 0:256]
    s0, frac = preparar(u)
    assert abs(s0.mean()) < 1e-12
    assert 0 < frac < 1
