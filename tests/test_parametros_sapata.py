"""
test_parametros_sapata.py – Faixas normativas (derivadas) da borracha da sapata e o Zener calibrado
(src/parametros_sapata.js) rodando em Node.js.

  - Gent: Shore A 50 / 55 / 60 → ≈ 2,46 / 2,97 / 3,61 MPa;
  - resiliência ↔ tan δ, ida e volta (73 % → 0,100; 66 % → 0,132);
  - Zener: tan δ contra a fórmula analítica (r − 1)x/(1 + r·x²) e contra o módulo complexo calculado em NumPy;
    calibrado, atinge o alvo em f_reb; E(ω → 0) = E0 e E(ω → ∞) = r·E0; pico (r − 1)/(2√r) em x = 1/√r;
  - os padrões ficam dentro das faixas.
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
    pre = "const S = require(process.argv[1] + '/parametros_sapata.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_gent_shore_50_55_60():
    r = node("console.log(JSON.stringify([50, 55, 60].map(S.moduloGent)));", {})
    assert r == pytest.approx([2.46, 2.97, 3.61], abs=0.05)


def test_resiliencia_e_tan_delta_ida_e_volta():
    r = node("""console.log(JSON.stringify({ t73: S.tanDeltaDaResiliencia(0.73), t66: S.tanDeltaDaResiliencia(0.66),
      volta: [0.66, 0.70, 0.73].map((R) => S.resilienciaDeTanDelta(S.tanDeltaDaResiliencia(R))) }));""", {})
    assert r["t73"] == pytest.approx(0.100, abs=0.001) and r["t66"] == pytest.approx(0.132, abs=0.001)
    assert r["volta"] == pytest.approx([0.66, 0.70, 0.73], rel=1e-12)


def test_zener_tan_delta_analitico_e_modulo_complexo_em_numpy():
    E0, r, tau = 3.0, 10.0, 2e-4
    w = np.logspace(0, 6, 25)
    js = node("""const tm = [{ E: (e.r - 1) * e.E0, tau: e.tau }];
      console.log(JSON.stringify(e.w.map((w) => { const m = S.moduloProny(w, e.E0, tm); return [m.re, m.im, S.tanDeltaProny(w, e.E0, tm)]; })));""",
              {"E0": E0, "r": r, "tau": tau, "w": w.tolist()})
    js = np.array(js)
    ec = E0 + (r - 1) * E0 * (1j * w * tau) / (1 + 1j * w * tau)                 # módulo complexo direto
    assert np.allclose(js[:, 0], ec.real, rtol=1e-12) and np.allclose(js[:, 1], ec.imag, rtol=1e-12)
    x = w * tau
    assert np.allclose(js[:, 2], (r - 1) * x / (1 + r * x * x), rtol=1e-12)        # tan δ analítico do sólido linear padrão
    pico = node("console.log(S.tanDeltaProny(1 / (e.tau * Math.sqrt(e.r)), e.E0, [{ E: (e.r - 1) * e.E0, tau: e.tau }]));",
                {"E0": E0, "r": r, "tau": tau})
    assert pico == pytest.approx((r - 1) / (2 * np.sqrt(r)), rel=1e-12) and js[:, 2].max() <= pico + 1e-12
    assert js[0, 0] == pytest.approx(E0, rel=1e-6) and js[-1, 0] == pytest.approx(r * E0, rel=1e-3)


def test_zener_calibrado_atinge_a_faixa_em_f_reb_e_padroes_dentro_das_faixas():
    r = node("""
      const cantos = [];
      for (const E of S.FAIXA_E_MPA) for (const t of S.FAIXA_TAN) for (const f of [10, 30, 100]) for (const rz of [3, 10, 100]) {
        const b = S.borrachaSapata({ E_MPa: E, tan_delta: t, f_reb_Hz: f, razao: rz }), w = 2 * Math.PI * f;
        cantos.push([t, S.tanDeltaProny(w, b.E0, b.termos), E, S.moduloProny(1e-9, b.E0, b.termos).re, b.tau * w, 1 / Math.sqrt(rz)]);
      }
      const p = S.borrachaSapata();
      console.log(JSON.stringify({ cantos, fe: S.FAIXA_E_MPA, ft: S.FAIXA_TAN, E: p.E0, tan: p.tan,
        tan_em_f: S.tanDeltaProny(2 * Math.PI * p.f_reb_Hz, p.E0, p.termos), alto: S.tauZener(5, 30, 10), wlf: S.SAPATA.fator_wlf, T: S.SAPATA.temperatura_C }));
    """, {})
    for alvo, obtido, E, E_baixa, x, x_pico in r["cantos"]:
        assert obtido == pytest.approx(alvo, rel=1e-10) and E_baixa == pytest.approx(E, rel=1e-9)
        assert x < x_pico                                   # ramo de baixa frequência, antes do pico de tan δ
    assert r["fe"] == pytest.approx([2.46, 3.61], abs=0.05) and r["ft"] == pytest.approx([0.100, 0.132], abs=0.001)
    assert r["fe"][0] <= r["E"] <= r["fe"][1] and r["ft"][0] <= r["tan"] <= r["ft"][1]
    assert r["tan_em_f"] == pytest.approx(r["tan"], rel=1e-10)
    assert r["alto"] is None                                # alvo acima do pico do Zener: não há calibração
    assert r["wlf"] == 1 and r["T"] == 20                   # sem deslocamento de temperatura nesta versão
