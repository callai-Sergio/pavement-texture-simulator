"""Etapa 2: plano, passa-baixa e periodização de Moisan."""
import numpy as np
import pytest

from preparo import moisan, passa_baixa, preparar, razao_saltos, remover_plano, remover_polinomio2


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


def test_moisan_bordas_opostas_iguais_suave_nula():
    """Desvio do plano aprovado (DIARIO, etapa 2): a componente suave só é nula quando v = 0, isto é, quando as
    bordas opostas são iguais. (O teste original, "entrada periódica → s nula", contradiz a matemática do método.)"""
    u = _campo(128, 2)
    u[-1, :] = u[0, :]
    u[:, -1] = u[:, 0]
    p, s = moisan(u)
    assert np.abs(s).max() < 1e-10
    assert np.abs(p + s - u).max() < 1e-12


def test_moisan_igual_a_solucao_independente_do_teorema_1():
    """Teorema 1 de Moisan (2011): (p, s) minimiza F = Σ_borda (p(x) − p(y))² + Σ_interior (s(x) − s(y))², u = p + s,
    média de s nula. Resolvido aqui por mínimos quadrados densos, numa grade 6 × 8."""
    M, N = 6, 8
    u = np.random.default_rng(0).normal(size=(M, N))
    idx = lambda i, j: i * N + j
    linhas, lado = [], []
    for j in range(N):                                   # p(M−1, j) − p(0, j), com p = u − s
        r = np.zeros(M * N); r[idx(M - 1, j)], r[idx(0, j)] = -1, 1
        linhas.append(r); lado.append(-(u[M - 1, j] - u[0, j]))
    for i in range(M):
        r = np.zeros(M * N); r[idx(i, N - 1)], r[idx(i, 0)] = -1, 1
        linhas.append(r); lado.append(-(u[i, N - 1] - u[i, 0]))
    for i in range(M):
        for j in range(N):
            if i + 1 < M:
                r = np.zeros(M * N); r[idx(i + 1, j)], r[idx(i, j)] = 1, -1
                linhas.append(r); lado.append(0.0)
            if j + 1 < N:
                r = np.zeros(M * N); r[idx(i, j + 1)], r[idx(i, j)] = 1, -1
                linhas.append(r); lado.append(0.0)
    linhas.append(np.full(M * N, 10.0)); lado.append(0.0)  # média de s nula
    s_ref = np.linalg.lstsq(np.array(linhas), np.array(lado), rcond=None)[0].reshape(M, N)
    _, s = moisan(u)
    assert np.abs(s - s_ref).max() < 1e-12


def test_moisan_soma_devolve_entrada():
    u = _campo(256, 3, forma=(256, 256)) + np.linspace(0, 3, 256)[None, :]
    p, s = moisan(u)
    assert np.abs(p + s - u).max() < 1e-12


def test_moisan_saltos_de_borda_como_no_interior():
    """Recorte não periódico de um campo maior. Critério alterado antes de qualquer contato com dado real (DIARIO,
    etapa 2): Moisan minimiza os saltos de borda, então a costura fica mais lisa que o interior; exige-se que a razão
    (desvio dos saltos de borda / desvio dos saltos entre vizinhos do interior) de p seja ≤ 0,5 · a de u."""
    grande = _campo(1024, 4, suav=6)
    u = grande[100:356, 300:556]
    p, _ = moisan(u)

    rp, ru = razao_saltos(p), razao_saltos(u)
    print("razão dos saltos: periódica", rp, "original", ru)
    assert rp <= 0.5 * ru


def test_preparar_media_zero_e_fracao_suave():
    u = _campo(1024, 5, suav=6)[0:256, 0:256]
    s0, frac = preparar(u)
    assert abs(s0.mean()) < 1e-12
    assert 0 < frac < 1
