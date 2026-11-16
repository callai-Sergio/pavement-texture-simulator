"""
test_contato.py – Contato elástico (src/contato.js) rodando em Node.js e conferido contra referências independentes:
FFT do NumPy, solução analítica de Hertz (esfera) e o problema completo como programa quadrático do SciPy.
"""
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

CONTATO_JS = Path(__file__).resolve().parent.parent / "src" / "contato.js"

NODE_PRELUDIO = "const c = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"


def node(corpo: str, entrada: dict) -> dict:
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js para rodar contato.js")
    r = subprocess.run([exe, "-e", NODE_PRELUDIO + corpo, str(CONTATO_JS)], input=json.dumps(entrada),
                       capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_fft2d_bate_com_numpy():
    rng = np.random.default_rng(0)
    ny, nx = 8, 16
    re, im = rng.normal(size=(ny, nx)), rng.normal(size=(ny, nx))
    js = node("""
      const f = c.criarFFT2D(e.ny, e.nx), re = Float64Array.from(e.re), im = Float64Array.from(e.im);
      f(re, im, false); const dre = Array.from(re), dim = Array.from(im);
      f(re, im, true);
      console.log(JSON.stringify({dre, dim, vre: Array.from(re), vim: Array.from(im)}));""",
              {"ny": ny, "nx": nx, "re": re.ravel().tolist(), "im": im.ravel().tolist()})
    esperado = np.fft.fft2(re + 1j * im)
    direta = (np.array(js["dre"]) + 1j * np.array(js["dim"])).reshape(ny, nx)
    assert np.allclose(direta, esperado, atol=1e-9)
    assert np.allclose(np.array(js["vre"]).reshape(ny, nx), re, atol=1e-12)        # ida e volta
    assert np.allclose(np.array(js["vim"]).reshape(ny, nx), im, atol=1e-12)


def _resolver(z, dx, dy, E, P, tol=1e-9, max_it=3000):
    ny, nx = z.shape
    js = node("""
      const s = c.criarContato({z: Float64Array.from(e.z), nx: e.nx, ny: e.ny, dx: e.dx, dy: e.dy, E_MPa: e.E});
      s.definir(e.P, e.E); s.iterar(e.max, e.tol);
      const f = s.campos();
      console.log(JSON.stringify({p: Array.from(s.p), u: Array.from(f.u), c: f.c, resumo: f.resumo}));""",
              {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "dx": dx, "dy": dy, "E": E, "P": P, "tol": tol, "max": max_it})
    return np.array(js["p"]).reshape(ny, nx), np.array(js["u"]).reshape(ny, nx), js["c"], js["resumo"]


def test_hertz_esfera():
    """Esfera rígida (raio R) sobre meio-espaço: raio de contato a = (3 F R / 4 E*)^(1/3), pressão máxima 3F/(2π a²)."""
    n, d, R, E, P, nu = 128, 0.5, 50.0, 10.0, 0.05, 0.5
    L = n * d
    x = (np.arange(n) - n // 2) * d
    r2 = x[None, :] ** 2 + x[:, None] ** 2
    z = -r2 / (2 * R)
    p, u, c, res = _resolver(z, d, d, E, P, tol=1e-7)
    F = P * L * L
    Eef = E / (1 - nu ** 2)
    a = (3 * F * R / (4 * Eef)) ** (1 / 3)
    assert a / L < 0.15                                                          # contato pequeno frente à célula periódica
    assert res["fracao_contato"] * L * L == pytest.approx(np.pi * a * a, rel=0.03)
    assert res["pressao_max_MPa"] == pytest.approx(3 * F / (2 * np.pi * a * a), rel=0.03)
    assert p.mean() == pytest.approx(P, rel=1e-12)                                 # equilíbrio de força exato


def test_bate_com_programa_quadratico_do_scipy():
    """KKT: p ≥ 0, g = K p − z + c ≥ 0, p g = 0, p médio = P. Resolvido de outro jeito (SLSQP) numa grade 8 × 8."""
    optimize = pytest.importorskip("scipy.optimize")
    ny = nx = 8
    dx = dy = 1.0
    rng = np.random.default_rng(4)
    z = rng.normal(0, 0.3, (ny, nx))
    for _ in range(2):
        z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    E, nu, P = 5.0, 0.5, 0.4
    fy, fx = np.fft.fftfreq(ny, dy), np.fft.fftfreq(nx, dx)
    q = 2 * np.pi * np.hypot(fy[:, None], fx[None, :])
    kern = np.where(q > 0, 2 * (1 - nu ** 2) / (E * np.where(q > 0, q, 1)), 0.0)
    n = ny * nx
    K = np.zeros((n, n))
    for j in range(n):
        e = np.zeros(n); e[j] = 1.0
        K[:, j] = np.real(np.fft.ifft2(np.fft.fft2(e.reshape(ny, nx)) * kern)).ravel()
    zv = z.ravel()
    sol = optimize.minimize(lambda p: 0.5 * p @ K @ p - zv @ p, np.full(n, P), jac=lambda p: K @ p - zv,
                            bounds=[(0, None)] * n, constraints={"type": "eq", "fun": lambda p: p.sum() - n * P},
                            method="SLSQP", options={"ftol": 1e-14, "maxiter": 2000})
    assert sol.success
    p_js, _, _, res = _resolver(z, dx, dy, E, P)
    assert 0.05 < res["fracao_contato"] < 0.95                                     # o caso tem contato parcial
    assert np.abs(p_js.ravel() - sol.x).max() < 2e-4 * max(1.0, sol.x.max())
    assert (p_js > 1e-9).sum() == (sol.x > 1e-7).sum()


def test_tendencias_fisicas():
    """Mais pressão → mais contato; borracha mais rígida → menos contato; pressão média sempre igual à imposta."""
    rng = np.random.default_rng(2)
    z = rng.normal(0, 1, (32, 64))
    for _ in range(3):
        z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    areas = {}
    for E, P in [(10, 0.1), (10, 0.3), (10, 1.0), (3, 0.3), (30, 0.3)]:
        p, _, _, res = _resolver(z, 0.4, 0.4, E, P, tol=1e-6, max_it=1500)
        assert p.mean() == pytest.approx(P, rel=1e-9) and (p >= 0).all()
        areas[(E, P)] = res["fracao_contato"]
    assert areas[(10, 0.1)] < areas[(10, 0.3)] < areas[(10, 1.0)]
    assert areas[(30, 0.3)] < areas[(10, 0.3)] < areas[(3, 0.3)]


def test_reamostragem():
    z = np.arange(8 * 12, dtype=np.float64).reshape(8, 12)
    js = node("""
      const a = c.reamostrarMedia(Float64Array.from(e.z), 8, 12, 4, 3);       // blocos 2 × 4 exatos
      const b = c.reamostrarMedia(Float64Array.from(e.z), 8, 12, 5, 7);       // razão não inteira
      const g = c.interpolarGrade(Float32Array.from(a), 4, 3, 8, 12, new Float32Array(96));
      console.log(JSON.stringify({a: Array.from(a), b: Array.from(b), g: Array.from(g)}));""", {"z": z.ravel().tolist()})
    esperado = z.reshape(4, 2, 3, 4).mean(axis=(1, 3))
    assert np.allclose(np.array(js["a"]).reshape(4, 3), esperado, atol=1e-5)
    assert np.mean(js["b"]) == pytest.approx(z.mean(), rel=1e-6)                   # a média global se conserva
    g = np.array(js["g"]).reshape(8, 12)
    assert g.min() >= esperado.min() - 1e-4 and g.max() <= esperado.max() + 1e-4    # interpolar não extrapola


# ------------------------------------------------------------------ (*) camada finita e referência autoafim

def test_fator_da_camada_finita_limites():
    """S(qh) nos três limites que sustentam a fórmula: meio-espaço, Winkler com módulo confinado, camada incompressível."""
    r = node("""const f = c.fatorCamada;
      console.log(JSON.stringify({ inf: [f(30, 0.5), f(30, 0.3), f(1e3, 0.5)], w: [1e-2, 3e-2].map((x) => f(x, 0.3) / x), inc: [1e-2, 3e-2].map((x) => f(x, 0.5) / (x * x * x)),
        mono: [0.01, 0.1, 0.5, 1, 2, 5, 20].map((x) => f(x, 0.5)), cont: [f(0.999e-3, 0.5) / f(1.001e-3, 0.5), f(0.999e-3, 0.3) / f(1.001e-3, 0.3)] }));""", {})
    assert r["inf"] == pytest.approx([1, 1, 1], abs=1e-9)                                  # h → ∞: Boussinesq
    nu = 0.3
    assert r["w"] == pytest.approx([(1 - 2 * nu) / (2 * (1 - nu) ** 2)] * 2, rel=2e-3)     # ν < ½: u = h·p/M
    assert r["inc"] == pytest.approx([2 / 3] * 2, rel=2e-3)                                # ν = ½: û = h³q²p̂/E
    assert all(b > a for a, b in zip(r["mono"], r["mono"][1:])) and r["mono"][-1] <= 1 + 1e-12
    assert r["cont"] == pytest.approx([0.997 ** 1 * 1.0, 1.0], abs=0.01)                   # contínuo na troca para a série


def test_camada_fina_compressivel_tende_ao_winkler_e_grossa_ao_meio_espaco():
    rng = np.random.default_rng(3)
    ny = nx = 32
    z = rng.normal(size=(ny, nx))
    for _ in range(6):
        z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    z = (z / z.std() * 0.05).ravel()
    E, nu, P, d = 10.0, 0.3, 0.2, 2.0                                            # λ mínimo = 4 mm ≫ h = 0,05 mm
    js = node("""
      const rodar = (h) => { const s = c.criarContato({ z: Float64Array.from(e.z), nx: 32, ny: 32, dx: e.d, dy: e.d, E_MPa: e.E, nu: e.nu, espessura_mm: h });
        s.definir(e.P, e.E); s.iterar(3000, 1e-9); return { f: s.campos().resumo.fracao_contato, p: Array.from(s.p) }; };
      console.log(JSON.stringify({ fina: rodar(0.05), grossa: rodar(1e4), meio: rodar(undefined) }));""",
              {"z": z.tolist(), "E": E, "nu": nu, "P": P, "d": d})
    M = E * (1 - nu) / ((1 + nu) * (1 - 2 * nu))
    k = M / 0.05                                                                 # Winkler equivalente
    # Winkler: p = k·(z − c)+ com média P (o modo q = 0 fica livre nos dois modelos)
    from scipy.optimize import brentq
    c = brentq(lambda c: np.clip(k * (z - c), 0, None).mean() - P, z.min() - P / k - 1, z.max())
    pw = np.clip(k * (z - c), 0, None)
    assert np.abs(np.array(js["fina"]["p"]) - pw).max() < 0.03 * pw.max()
    assert js["fina"]["f"] == pytest.approx((pw > 0).mean(), abs=0.02)
    assert np.allclose(js["grossa"]["p"], js["meio"]["p"], atol=1e-6)            # h enorme = meio-espaço


def test_referencia_autoafim_area_proporcional_a_pressao():
    """Superfície autoafim sintética (periódica), sem adesão, baixa pressão. Teoria de Persson: A/A0 = erf(√2·p/(E*·h′))
    → inclinação κ = (A/A0)·E*·h′/p = √(8/π) ≈ 1,60; soluções numéricas (Contact-Mechanics Challenge, Müser et al. 2017)
    dão κ ≈ 2. Confere-se a proporcionalidade A ∝ p e κ entre os dois valores (a superfície de referência do desafio
    não está disponível offline)."""
    n, H, d = 256, 0.8, 1.0
    rng = np.random.default_rng(11)
    fx, fy = np.fft.fftfreq(n, d)[None, :], np.fft.fftfreq(n, d)[:, None]
    q = 2 * np.pi * np.hypot(fx, fy)
    q[0, 0] = 1
    amp = q ** (-(H + 1)) * (q >= 2 * np.pi / 64) * (q <= 2 * np.pi / 8)          # λ de 8 a 64 malhas: bem resolvida
    zh = np.fft.fft2(rng.normal(size=(n, n))) * amp
    z = np.fft.ifft2(zh).real
    z *= 0.05 / z.std()
    zh = np.fft.fft2(z)
    hp = np.sqrt(np.mean(np.fft.ifft2(1j * 2 * np.pi * fx * zh).real ** 2 + np.fft.ifft2(1j * 2 * np.pi * fy * zh).real ** 2))   # inclinação rms
    E, nu = 10.0, 0.5
    Es = E / (1 - nu * nu)
    ps = [0.01 * Es * hp, 0.02 * Es * hp, 0.04 * Es * hp]
    js = node("""const s = c.criarContato({ z: Float64Array.from(e.z), nx: e.n, ny: e.n, dx: 1, dy: 1, E_MPa: e.E, nu: 0.5 });
      console.log(JSON.stringify(e.ps.map((p) => { s.definir(p, e.E); s.iterar(4000, 1e-6); return s.campos().resumo.fracao_contato; })));""",
              {"z": z.ravel().tolist(), "n": n, "E": E, "ps": ps})
    kappa = [a * Es * hp / p for a, p in zip(js, ps)]
    assert all(1.55 < k < 2.6 for k in kappa), kappa
    assert max(kappa) / min(kappa) < 1.2                                         # A ∝ p na baixa pressão
    assert js[0] < js[1] < js[2] < 0.12
