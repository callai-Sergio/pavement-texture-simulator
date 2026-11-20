"""
test_sinteticas.py – Gêmeos sintéticos (src/sinteticas.js) rodando em Node.js, contra NumPy:

  - FFT de tamanho qualquer (Bluestein) igual à numpy.fft, ida e volta exata;
  - componente periódica de Moisan: u = p + s, s suave, e p sem os saltos de borda;
  - S2 (fases aleatórias): mesmo |FFT| da componente periódica, saída real, assimetria ≈ 0, mesma semente = mesma superfície;
  - S3 (IAAFT): exatamente as mesmas alturas e |FFT| perto do original; a assimetria do original fica.
"""
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

SRC = Path(__file__).resolve().parent.parent / "src"


def node(corpo: str, entrada: dict):
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js")
    pre = "const S = require(process.argv[1] + '/sinteticas.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=180)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


@pytest.mark.parametrize("ny,nx", [(13, 7), (24, 40), (37, 64), (182, 568)])
def test_fft2d_de_tamanho_qualquer_igual_numpy(ny, nx):
    rng = np.random.default_rng(1)
    a = rng.normal(size=(ny, nx)) + 1j * rng.normal(size=(ny, nx))
    r = node("""const re = Float64Array.from(e.re), im = Float64Array.from(e.im), f = S.criarFFT2DQualquer(e.ny, e.nx);
      f(re, im, false); const Fr = Array.from(re), Fi = Array.from(im); f(re, im, true);
      console.log(JSON.stringify({ Fr, Fi, re: Array.from(re), im: Array.from(im) }));""",
             {"re": a.real.ravel().tolist(), "im": a.imag.ravel().tolist(), "ny": ny, "nx": nx})
    F = np.fft.fft2(a)
    assert np.allclose(np.array(r["Fr"]) + 1j * np.array(r["Fi"]), F.ravel(), atol=1e-8 * np.abs(F).max())
    assert np.allclose(np.array(r["re"]) + 1j * np.array(r["im"]), a.ravel(), atol=1e-10)


def superficie_assimetrica(ny=60, nx=90, seed=3):
    """Platôs com vales fundos (Ssk < 0) sobre um plano inclinado: como um pavimento, não periódica nas bordas."""
    rng = np.random.default_rng(seed)
    base = np.fft.ifft2(np.fft.fft2(rng.normal(size=(ny, nx))) * np.exp(-np.hypot(*np.meshgrid(np.fft.fftfreq(nx), np.fft.fftfreq(ny))) * 25)).real
    z = -np.exp(-3 * base / base.std())
    return z + 0.004 * np.arange(nx)[None, :] + 0.002 * np.arange(ny)[:, None]


def test_componente_periodica_de_moisan():
    z = superficie_assimetrica()
    ny, nx = z.shape
    r = node("""const f = S.criarFFT2DQualquer(e.ny, e.nx), p = S.componentePeriodica(Float64Array.from(e.z), e.nx, e.ny, f);
      console.log(JSON.stringify(Array.from(p)));""", {"z": z.ravel().tolist(), "ny": ny, "nx": nx})
    p = np.array(r).reshape(ny, nx)
    s = z - p
    salto = lambda u: np.abs(u[0] - u[-1]).mean() + np.abs(u[:, 0] - u[:, -1]).mean()
    assert salto(p) < 0.35 * salto(z)                                   # bordas "fecham"
    lap = lambda u: np.abs(np.roll(u, 1, 0) + np.roll(u, -1, 0) + np.roll(u, 1, 1) + np.roll(u, -1, 1) - 4 * u)
    assert lap(s)[2:-2, 2:-2].max() < 1e-8 * np.abs(z).max() + 1e-12   # s é harmônica no interior (suave)


def gemeo(z, tipo, semente=1):
    ny, nx = z.shape
    return node("""const g = S.gemeoSintetico(Float64Array.from(e.z), e.nx, e.ny, e.tipo, e.semente);
      console.log(JSON.stringify({ z: Array.from(g.z), ref: Array.from(g.referencia), it: g.iteracoes, erro: g.erroEspectro }));""",
                {"z": z.ravel().tolist(), "ny": ny, "nx": nx, "tipo": tipo, "semente": semente})


def assimetria(u):
    u = u - u.mean()
    return (u ** 3).mean() / (u ** 2).mean() ** 1.5


def test_s2_mesmo_espectro_fases_aleatorias():
    z = superficie_assimetrica()
    ny, nx = z.shape
    g = gemeo(z, "S2")
    s2, ref = np.array(g["z"]).reshape(ny, nx), np.array(g["ref"]).reshape(ny, nx)
    A, B = np.abs(np.fft.fft2(ref)), np.abs(np.fft.fft2(s2))
    A[0, 0] = B[0, 0] = 0
    assert np.allclose(B, A, rtol=1e-4, atol=1e-6 * A.max())          # espectro exato (float32 na saída)
    assert abs(s2.mean()) < 1e-6 and np.isclose(s2.std(), ref.std(), rtol=1e-4)
    assert assimetria(ref) < -1 and abs(assimetria(s2)) < 0.3            # a gaussiana perde a assimetria
    assert np.array_equal(gemeo(z, "S2")["z"], g["z"])                  # semente fixa
    assert not np.allclose(gemeo(z, "S2", semente=2)["z"], g["z"])


def test_s3_iaaft_mesmas_alturas_e_espectro_proximo():
    z = superficie_assimetrica()
    ny, nx = z.shape
    g = gemeo(z, "S3")
    s3, ref = np.array(g["z"]).reshape(ny, nx), np.array(g["ref"]).reshape(ny, nx)
    assert np.allclose(np.sort(s3.ravel()), np.sort(ref.ravel()).astype(np.float32), atol=1e-6)   # mesmas alturas
    A, B = np.abs(np.fft.fft2(ref)), np.abs(np.fft.fft2(s3))
    A[0, 0] = B[0, 0] = 0
    erro = np.sqrt(((B - A) ** 2).sum() / (A ** 2).sum())
    assert erro < 0.1 and np.isclose(erro, g["erro"], rtol=1e-3, atol=1e-4)
    assert 1 <= g["it"] <= 12
    assert np.isclose(assimetria(s3), assimetria(ref), atol=1e-4)
    assert np.corrcoef(s3.ravel(), ref.ravel())[0, 1] < 0.5            # é outra superfície, não uma cópia
