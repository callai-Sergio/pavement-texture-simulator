"""
test_pendulo.py – Sapata do pêndulo (src/pendulo.js) rodando em Node.js.

Casos de validação:
  - borracha elástica (tan δ = 0): a cota da sapata em cada passo é a solução exata do contato de molas (Winkler) na
    janela, e o atrito de histerese médio sobre um perfil simétrico é nulo;
  - Kelvin–Voigt em contato total sobre uma senoide: μ_h tem solução fechada, μ_h = k·τ·v·Σ z′²·Δx·b / F;
  - tendências físicas: mais amortecimento → mais atrito; borracha mais mole → mais contato;
  - ajuste linear com previsão "deixando um de fora" contra NumPy.
"""
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

SRC = Path(__file__).resolve().parent.parent / "src"
PRELUDIO = ("const P = require(process.argv[1] + '/pendulo.js'), B = require(process.argv[1] + '/borracha.js');\n"
            "const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n")


def node(corpo: str, entrada: dict):
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js para rodar pendulo.js")
    r = subprocess.run([exe, "-e", PRELUDIO + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def _rugoso(n, passo, seed=0):
    rng = np.random.default_rng(seed)
    z = rng.normal(0, 1, n)
    for _ in range(8):
        z = (z + np.roll(z, 1) + np.roll(z, -1)) / 3
    return (z / z.std() * 0.15).tolist()


def test_elastico_e_o_contato_de_winkler_exato():
    passo = 0.05
    z = _rugoso(3000, passo)
    js = node("""
      const pf = {z: Float64Array.from(e.z), passo: e.passo};
      const s = P.criarPendulo(pf, {E_MPa: 4, tan_delta: 0, percurso_mm: 60});
      const out = [];
      for (let k = 0; k < 40; k++) {
        s.avancar(17);
        const w = Float64Array.from(pf.z.subarray(s.inicio, s.inicio + s.m));
        const alvo = 22.2 / (s.k * e.passo * 76.2) / s.m;                      // penetração média na janela
        out.push({c: s.c, ref: B.cotaDaBorracha(B.prepararContato(Float64Array.from(w).sort()), alvo)});
      }
      const r = P.simularPendulo(pf, {E_MPa: 4, tan_delta: 0, percurso_mm: 120});
      console.log(JSON.stringify({out, mu: r.mu_h}));""", {"z": z, "passo": passo})
    for o in js["out"]:
        assert o["c"] == pytest.approx(o["ref"], abs=1e-9)
    assert abs(js["mu"]) < 0.01                                                    # sem amortecimento, sem histerese


def test_kelvin_voigt_em_contato_total_tem_solucao_fechada():
    """z = h·sin(qx) com a sapata afundada (contato total) e janela com número inteiro de períodos:
    Σ p·z′ = k·τ·v·Σ z′² e Σ p·Δx·b = F  →  μ_h = k·τ·v·Σ z′²·Δx·b / F (z′ = diferença central)."""
    passo, lam, h, n = 0.05, 2.0, 0.02, 4000                                     # 40 amostras por período
    x = np.arange(n) * passo
    z = h * np.sin(2 * np.pi * x / lam)
    E, tau, F, b, Lc, v = 4.0, 1e-4, 22.2, 76.2, 10.0, 2900.0
    js = node("""
      const s = P.criarPendulo({z: Float64Array.from(e.z), passo: e.passo},
                               {E_MPa: e.E, tau_s: e.tau, contato_mm: e.Lc, forca_N: e.F, largura_mm: e.b, v_mm_s: e.v, percurso_mm: 50});
      s.avancar(1e9);
      console.log(JSON.stringify({mu: s.hist.mu, frac: s.hist.frac, k: s.k, m: s.m}));""",
              {"z": z.tolist(), "passo": passo, "E": E, "tau": tau, "Lc": Lc, "F": F, "b": b, "v": v})
    m, k = js["m"], js["k"]
    zp_amp = h * np.sin(2 * np.pi * passo / lam) / passo                         # amplitude da diferença central
    soma_zp2 = m * zp_amp ** 2 / 2                                               # m = 200: 5 períodos inteiros
    esperado = k * tau * v * soma_zp2 * passo * b / F
    assert min(js["frac"]) == 1.0                                                # contato total em todos os passos
    assert np.allclose(js["mu"], esperado, rtol=1e-6)
    assert esperado > 0.005                                                      # o caso tem atrito apreciável


def test_tendencias_fisicas():
    passo = 0.044
    z = _rugoso(3200, passo, seed=3)
    js = node("""
      const pf = {z: Float64Array.from(e.z), passo: e.passo};
      const r = (E, t) => P.simularPendulo(pf, {E_MPa: E, tan_delta: t});
      console.log(JSON.stringify({t0: r(4, 0), t1: r(4, 0.15), t3: r(4, 0.4), mole: r(2, 0.3), duro: r(10, 0.3)}));""",
              {"z": z, "passo": passo})
    assert js["t0"]["mu_h"] < js["t1"]["mu_h"] < js["t3"]["mu_h"]
    assert js["mole"]["frac_contato"] > js["duro"]["frac_contato"]
    assert js["t0"]["energia_mJ"] > 0


def test_ajuste_linear_e_deixando_um_de_fora():
    rng = np.random.default_rng(9)
    x = rng.normal(0, 1, 15)
    y = 50 + 6 * x + rng.normal(0, 3, 15)
    js = node("console.log(JSON.stringify(P.ajusteLinear(e.x, e.y)));", {"x": x.tolist(), "y": y.tolist()})
    b, a = np.polyfit(x, y, 1)
    assert js["a"] == pytest.approx(a) and js["b"] == pytest.approx(b)
    assert js["r"] == pytest.approx(np.corrcoef(x, y)[0, 1])
    loo = []
    for i in range(15):
        m = np.arange(15) != i
        bb, aa = np.polyfit(x[m], y[m], 1)
        loo.append(aa + bb * x[i])
    assert np.allclose(js["loo"], loo)
    assert js["rmse_loo"] == pytest.approx(np.sqrt(np.mean((np.array(loo) - y) ** 2)))
