"""
test_escoamento.py – Escoamento de filme fino (src/escoamento.js) contra soluções exatas.

  - folga uniforme h0: T = h0³ nas duas direções (placas paralelas);
  - folga variando só ao longo de x (faixas transversais): ao longo de x as faixas ficam em série, T_x = média
    harmônica de h³; através (y) ficam em paralelo, T_y = média aritmética de h³;
  - uma linha de contato atravessando a célula bloqueia o escoamento que a cruza (T = 0) e não o paralelo;
  - girar a folga 90° troca T_x e T_y; resultado independe da escala de h (T ∝ h³).
"""
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

JS = Path(__file__).resolve().parent.parent / "src" / "escoamento.js"
PRELUDIO = "const f = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"


def resolver(h: np.ndarray, dx: float, dy: float) -> dict:
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js para rodar escoamento.js")
    corpo = """
      const h = Float64Array.from(e.h), r = (d) => { const s = f.resolverEscoamento(h, e.nx, e.ny, e.dx, e.dy, d); return {T: s.T, it: s.iteracoes, res: s.residuo}; };
      console.log(JSON.stringify({x: r('x'), y: r('y')}));"""
    ny, nx = h.shape
    r = subprocess.run([exe, "-e", PRELUDIO + corpo, str(JS)], input=json.dumps({"h": h.ravel().tolist(), "nx": nx, "ny": ny, "dx": dx, "dy": dy}),
                       capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_placas_paralelas():
    h0 = 0.07
    r = resolver(np.full((16, 32), h0), 0.4, 0.5)
    assert r["x"]["T"] == pytest.approx(h0 ** 3, rel=1e-12)
    assert r["y"]["T"] == pytest.approx(h0 ** 3, rel=1e-12)


def test_faixas_em_serie_e_em_paralelo():
    nx, ny = 64, 8
    x = np.arange(nx)
    h = np.tile(0.05 * (1 + 0.8 * np.sin(2 * np.pi * x / nx)) + 0.002 * (x % 3), (ny, 1))
    r = resolver(h, 0.4, 0.5)
    h3 = h[0] ** 3
    assert r["x"]["T"] == pytest.approx(1 / np.mean(1 / h3), rel=1e-8)            # série: média harmônica
    assert r["y"]["T"] == pytest.approx(np.mean(h3), rel=1e-8)                    # paralelo: média aritmética
    assert r["x"]["T"] < r["y"]["T"]


def test_linha_de_contato_bloqueia():
    h = np.full((12, 40), 0.05)
    h[:, 17] = 0.0                                                                # contato de ponta a ponta em y
    r = resolver(h, 0.4, 0.4)
    assert r["x"]["T"] == pytest.approx(0.0, abs=1e-15)
    assert r["y"]["T"] == pytest.approx(0.05 ** 3 * 39 / 40, rel=1e-10)          # uma coluna a menos


def test_giro_troca_direcoes_e_escala_cubica():
    rng = np.random.default_rng(4)
    z = rng.normal(0, 1, (32, 32))
    for _ in range(4):
        z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    h = np.clip(0.03 + 0.02 * z / z.std(), 0, None)                              # alguns contatos (h = 0)
    assert (h == 0).any()
    a, b, c = resolver(h, 0.5, 0.5), resolver(h.T.copy(), 0.5, 0.5), resolver(2 * h, 0.5, 0.5)
    assert a["x"]["res"] < 1e-8 and a["y"]["res"] < 1e-8
    assert b["y"]["T"] == pytest.approx(a["x"]["T"], rel=1e-7)
    assert b["x"]["T"] == pytest.approx(a["y"]["T"], rel=1e-7)
    assert c["x"]["T"] == pytest.approx(8 * a["x"]["T"], rel=1e-7)


def test_outflow_placas_paralelas_tempo_analitico():
    """Folga uniforme h0 sob o anel: T = h0³ (resolvido pelo próprio escoamento) e o tempo entre as marcas tem forma fechada.
    Conferido contra a fórmula e contra a integração numérica de A·dh/dt = −Q(h) com SciPy."""
    from scipy.integrate import solve_ivp
    h0, ri, anel, Ac, h1, h2, mu, rho, g = 0.2, 25.0, 12.0, np.pi * 25 ** 2, 150.0, 50.0, 1.0e-3, 998.0, 9.81
    def rodar(corpo, entrada):
        exe = shutil.which("node")
        if not exe:
            pytest.skip("sem Node.js")
        r = subprocess.run([exe, "-e", "const E = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n" + corpo, str(JS)],
                           input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
        assert r.returncode == 0, r.stderr
        return json.loads(r.stdout)

    js = rodar("""const r = E.resolverEscoamento(new Float64Array(16 * 32).fill(e.h0), 32, 16, 0.4, 0.5, "x");
      console.log(JSON.stringify({ T: r.T, t: E.tempoOutflow(r.T, { r_i_mm: e.ri, anel_mm: e.anel, area_cilindro_mm2: e.Ac, h1_mm: e.h1, h2_mm: e.h2 }),
        zero: E.tempoOutflow(0), dobro: E.tempoOutflow(8 * r.T), base: E.tempoOutflow(r.T), largo: E.tempoOutflow(r.T, { anel_mm: 24 }) }));""",
              {"h0": h0, "ri": ri, "anel": anel, "Ac": Ac, "h1": h1, "h2": h2})
    T = (h0 * 1e-3) ** 3
    k = 2 * np.pi * T * rho * g / (12 * mu * np.log((ri + anel) / ri))           # Q = k·h (SI)
    analitico = Ac * 1e-6 / k * np.log(h1 / h2)
    sol = solve_ivp(lambda t, h: -k * h / (Ac * 1e-6), (0, 10 * analitico), [h1 * 1e-3], events=lambda t, h: h[0] - h2 * 1e-3, rtol=1e-10, atol=1e-14)
    assert js["T"] == pytest.approx(h0 ** 3, rel=1e-10)
    assert js["t"] == pytest.approx(analitico, rel=1e-9) and js["t"] == pytest.approx(sol.t_events[0][0], rel=1e-6)
    assert js["zero"] is None                                                    # nada passa: tempo infinito (JSON: null)
    assert js["dobro"] == pytest.approx(js["base"] / 8) and js["largo"] > js["base"]     # folga dobrada (T × 8): 8× mais rápido; anel largo: mais lento
