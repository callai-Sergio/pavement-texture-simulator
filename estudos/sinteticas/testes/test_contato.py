"""Etapa 1: solver em Python (codigo/contato.py) contra o contato.js de referência, Hertz, equilíbrio, κ autoafim
e reaproveitamento da solução anterior. Parâmetros dos testes: decisão D9 de PLANO_DE_ANALISE.md."""
import json
import shutil
import subprocess
import time
from pathlib import Path

import numpy as np
import pytest

from contato import Contato, resolver_cargas
from grandezas import inclinacao_rms

CONTATO_JS = Path(__file__).resolve().parents[3] / "src" / "contato.js"
PRELUDIO = "const c = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
CARGAS = [0.008, 0.016, 0.032]


def node(corpo, entrada):
    exe = shutil.which("node")
    if not exe:
        pytest.fail("sem Node.js: a comparação com contato.js é portão da etapa 1")
    r = subprocess.run([exe, "-e", PRELUDIO + corpo, str(CONTATO_JS)], input=json.dumps(entrada),
                       capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def campo_lei_de_potencia(n, H, lam_min, lam_max, semente, d=1.0, sq=1.0):
    """Campo gaussiano periódico n × n com espectro ∝ q^−2(1+H) entre λ = lam_min e lam_max (em mm), zero fora."""
    rng = np.random.default_rng(semente)
    fx, fy = np.fft.fftfreq(n, d)[None, :], np.fft.fftfreq(n, d)[:, None]
    q = 2 * np.pi * np.hypot(fx, fy)
    qs = np.where(q > 0, q, 1.0)
    amp = qs ** (-(H + 1)) * (q >= 2 * np.pi / lam_max) * (q <= 2 * np.pi / lam_min)
    z = np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n))) * amp).real
    return z * (sq / z.std())


# ------------------------------------------------------------------ igual ao contato.js

def test_igual_ao_contato_js():
    """64 × 64, três pressões em sequência (reaproveitando), tolerância 1e-5 nos dois."""
    n, d = 64, 0.088
    z = campo_lei_de_potencia(n, 0.8, 4 * d, 32 * d, semente=1, d=d, sq=0.25)
    E = 1.0
    Es = E / (1 - 0.25)
    ps = [c * Es for c in CARGAS]
    js = node("""const s = c.criarContato({ z: Float64Array.from(e.z), nx: e.n, ny: e.n, dx: e.d, dy: e.d, E_MPa: e.E });
      console.log(JSON.stringify(e.ps.map((p) => { s.definir(p, e.E); s.iterar(3000, 1e-5); const f = s.campos();
        return { p: Array.from(s.p), r: f.resumo }; })));""", {"z": z.ravel().tolist(), "n": n, "d": d, "E": E, "ps": ps})
    s = Contato(z, d, E=E)
    for P, ref in zip(ps, js):
        s.definir(P)
        s.iterar(3000, 1e-5)
        f = s.campos()
        pj = np.array(ref["p"]).reshape(n, n)
        assert s.convergiu and ref["r"]["convergiu"]
        assert np.abs(s.p - pj).max() < 1e-3 * pj.max()
        assert abs(f["resumo"]["fracao_contato"] - ref["r"]["fracao_contato"]) <= 2 / n ** 2
        assert f["resumo"]["iteracoes"] == ref["r"]["iteracoes"]       # mesmo algoritmo: mesmo número de passos


# ------------------------------------------------------------------ Hertz

def test_hertz_esfera():
    """Parâmetros de tests/test_contato.py: a = (3FR/4E*)^(1/3), p_max = 3F/(2πa²), 3 %."""
    n, d, R, E, P, nu = 128, 0.5, 50.0, 10.0, 0.05, 0.5
    L = n * d
    x = (np.arange(n) - n // 2) * d
    z = -(x[None, :] ** 2 + x[:, None] ** 2) / (2 * R)
    s = Contato(z, d, E=E, nu=nu).definir(P)
    s.iterar(3000, 1e-5)
    f = s.campos()["resumo"]
    F = P * L * L
    a = (3 * F * R / (4 * E / (1 - nu ** 2))) ** (1 / 3)
    assert s.convergiu
    assert f["fracao_contato"] * L * L == pytest.approx(np.pi * a * a, rel=0.03)
    assert f["pressao_max"] == pytest.approx(3 * F / (2 * np.pi * a * a), rel=0.03)


# ------------------------------------------------------------------ equilíbrio

@pytest.mark.parametrize("carga", CARGAS)
def test_equilibrio(carga):
    n, d = 128, 0.088
    z = campo_lei_de_potencia(n, 0.8, 8 * d, 64 * d, semente=2, d=d, sq=0.25)
    s = Contato(z, d).definir(carga * 4 / 3)
    s.iterar(3000, 1e-5)
    f = s.campos()
    assert s.convergiu
    assert abs(s.p.mean() - s.pressao) <= 1e-9 * s.pressao
    assert (s.p >= 0).all()
    fora = ~f["contato"]
    assert f["folga"][fora].min() >= -1e-6 * z.std()


# ------------------------------------------------------------------ κ autoafim

def test_kappa_autoafim():
    """256 × 256, H = 0,8, λ de 8 a 64 malhas; p/(E*·h′rms) = 0,005; 0,01; 0,02; κ em [1,55; 2,6] nas três."""
    n = 256
    z = campo_lei_de_potencia(n, 0.8, 8, 64, semente=11, d=1.0, sq=0.05)
    hp = inclinacao_rms(z, 1.0)
    Es = 4 / 3
    cargas = [0.005 * hp, 0.01 * hp, 0.02 * hp]
    res = resolver_cargas(z, 1.0, cargas)
    kappa = []
    for c, f in res:
        assert f["resumo"]["convergiu"]
        kappa.append(f["resumo"]["fracao_contato"] * hp / c)
    print("κ autoafim:", [round(k, 3) for k in kappa], "variação máx/mín", round(max(kappa) / min(kappa), 3))
    assert all(1.55 <= k <= 2.6 for k in kappa), kappa


# ------------------------------------------------------------------ reaproveitar = partir do zero

def test_reaproveitar_igual_a_partir_do_zero():
    n, d = 128, 0.088
    z = campo_lei_de_potencia(n, 0.8, 8 * d, 64 * d, semente=3, d=d, sq=0.25)
    seq = dict(resolver_cargas(z, d, CARGAS))
    for c in CARGAS:
        s = Contato(z, d).definir(c * 4 / 3)
        s.iterar(3000, 1e-5)
        f0 = s.campos()
        # mesmo critério da comparação com o contato.js
        assert abs(seq[c]["resumo"]["fracao_contato"] - f0["resumo"]["fracao_contato"]) <= 2 / n ** 2
        assert np.abs(seq[c]["p"] - f0["p"]).max() < 1e-3 * f0["p"].max()


# ------------------------------------------------------------------ tempo (relatado, não é portão)

def test_tempo_256(capsys):
    n, d = 256, 0.088
    z = campo_lei_de_potencia(n, 0.8, 8 * d, 64 * d, semente=4, d=d, sq=0.25)
    s = Contato(z, d)
    linhas = []
    for c in CARGAS:
        t0 = time.perf_counter()
        s.definir(c * 4 / 3)
        s.iterar(3000, 1e-5)
        dt = time.perf_counter() - t0
        linhas.append(f"p/E*={c}: {dt:.2f} s, {s.iteracoes} iterações, convergiu={s.convergiu}, "
                      f"A/A0={s.campos()['resumo']['fracao_contato']:.4f}")
    with capsys.disabled():
        print("\n" + "\n".join(linhas))
