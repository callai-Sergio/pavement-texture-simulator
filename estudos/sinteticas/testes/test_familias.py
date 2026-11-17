"""Etapa 2: famílias S1, S2, S3."""
import numpy as np
import pytest
from scipy import ndimage

from familias import erro_espectro, s1, s2, s3
from grandezas import momentos


def _gauss(n, semente, suav=3):
    z = ndimage.gaussian_filter(np.random.default_rng(semente).normal(size=(n, n)), suav, mode="wrap")
    return (z - z.mean()) / z.std()


def _assimetrica(n, semente):
    """Ssk ≈ −2: vales estreitos (como as superfícies SMA)."""
    g = _gauss(n, semente)
    z = -np.exp(1.0 * g)
    return z - z.mean()


def test_s1_espectro_identico_e_ssk_trocado():
    z = _assimetrica(128, 0)
    a = np.abs(np.fft.fft2(z))
    b = np.abs(np.fft.fft2(s1(z)))
    assert np.abs(a - b).max() <= 1e-12 * a.max()
    assert momentos(s1(z))[1] == pytest.approx(-momentos(z)[1], rel=1e-12)


def test_s2_real_amplitudes_media_e_sementes():
    z = _assimetrica(128, 1)
    c = s2(z, np.random.default_rng(5), complexo=True)
    assert np.abs(c.imag).max() < 1e-10 * np.abs(c.real).max()
    x = c.real
    A0, A = np.abs(np.fft.fft2(z)), np.abs(np.fft.fft2(x))
    A0[0, 0] = A[0, 0] = 0
    assert np.abs(A - A0).max() <= 1e-10 * A0.max()
    assert abs(x.mean()) < 1e-12
    assert not np.allclose(s2(z, np.random.default_rng(1)), s2(z, np.random.default_rng(2)))
    assert np.array_equal(s2(z, np.random.default_rng(7)), s2(z, np.random.default_rng(7)))


def test_s2_ssk_medio_compativel_com_zero():
    z = _assimetrica(128, 2)
    print("Ssk da entrada:", momentos(z)[1])
    rng = np.random.default_rng(9)
    ssk = np.array([momentos(s2(z, rng))[1] for _ in range(200)])
    print("Ssk médio de 200 S2:", ssk.mean(), "±", ssk.std(ddof=1) / np.sqrt(200))
    assert abs(ssk.mean()) < 3 * ssk.std(ddof=1) / np.sqrt(200)


def test_s3_gaussiana():
    z = _gauss(128, 3)
    s, it, err, estavel = s3(z, np.random.default_rng(1))
    print("S3 gaussiana: iterações", it, "erro espectro", err, "ordem estável", estavel)
    assert np.array_equal(np.sort(s.ravel()), np.sort(z.ravel()))
    assert err < 0.01
    assert it <= 200


def test_s3_assimetrica_relatada():
    z = _assimetrica(128, 4)
    s, it, err, estavel = s3(z, np.random.default_rng(2))
    print("S3 assimétrica (Ssk", round(momentos(z)[1], 2), "): iterações", it, "erro espectro", err,
          "ordem estável", estavel)
    assert np.array_equal(np.sort(s.ravel()), np.sort(z.ravel()))
    assert it <= 200
    assert erro_espectro(s, np.abs(np.fft.fft2(z))) == pytest.approx(err)


def test_s2b_forma_media_espectro_e_sementes():
    from familias import espectro_aneis, s2b
    dx = 0.088
    grande = ndimage.gaussian_filter(np.random.default_rng(5).normal(size=(1024, 1024)), 4, mode="wrap")
    from preparo import preparar
    z0, _ = preparar(grande[:256, :256])
    esp = espectro_aneis(z0, dx)
    x, frac = s2b(z0, dx, np.random.default_rng(1), esp)
    assert x.shape == z0.shape and abs(x.mean()) < 1e-12 and 0 < frac < 1
    assert np.array_equal(x, s2b(z0, dx, np.random.default_rng(1), esp)[0])
    assert not np.allclose(x, s2b(z0, dx, np.random.default_rng(2), esp)[0])
    var = np.mean([s2b(z0, dx, np.random.default_rng(10 + i), esp)[0].var() for i in range(30)])
    print("S2b: variância média / variância da S0:", var / z0.var())
    assert abs(var / z0.var() - 1) < 0.15
