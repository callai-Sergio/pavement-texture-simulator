"""
test_parametros_sapata.py – Faixas normativas (derivadas) da borracha da sapata e o Zener calibrado
(src/parametros_sapata.js) rodando em Node.js.

  - Gent: Shore A 50 / 55 / 60 → ≈ 2,46 / 2,97 / 3,61 MPa;
  - resiliência ↔ tan δ, ida e volta (73 % → 0,100; 66 % → 0,132);
  - Zener: tan δ contra a fórmula analítica (r − 1)x/(1 + r·x²) e contra o módulo complexo calculado em NumPy;
    calibrado, atinge o alvo em f_reb; E(ω → 0) = E0 e E(ω → ∞) = r·E0; pico (r − 1)/(2√r) em x = 1/√r;
  - os padrões ficam dentro das faixas;
  - Zener fracionário (padrão): tabela da norma ↔ WLF, ajuste aos 5 pontos, módulo de Cole–Cole contra NumPy,
    série de Prony equivalente contra o modelo exato e tendências com Tg, f_reb e a posição na faixa.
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


def test_zener1_calibrado_atinge_a_faixa_em_f_reb_e_padroes_dentro_das_faixas():
    r = node("""
      const cantos = [];
      for (const E of S.FAIXA_E_MPA) for (const t of S.FAIXA_TAN) for (const f of [10, 30, 100]) for (const rz of [3, 10, 100]) {
        const b = S.borrachaSapata({ modelo: "zener1", E_MPa: E, tan_delta: t, f_reb_Hz: f, razao: rz }), w = 2 * Math.PI * f;
        cantos.push([t, S.tanDeltaProny(w, b.E0, b.termos), E, S.moduloProny(1e-9, b.E0, b.termos).re, b.tau * w, 1 / Math.sqrt(rz)]);
      }
      const p = S.borrachaZener1();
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


TAB_T = [0, 10, 20, 30, 40]
TAB_MIN = [0.43, 0.58, 0.66, 0.71, 0.74]
TAB_MAX = [0.49, 0.65, 0.73, 0.77, 0.79]


def _log_at(T, tg, C1=17.44, C2=51.6):
    return -C1 * (T - tg) / (C2 + T - tg)


def test_tabela_da_norma_wlf_e_posicao_na_faixa():
    r = node("""
      const t = S.TABELA_RESILIENCIA, f = t.T_C.map((T) => S.freqEquivalente(T, 30, -55));
      const pts = (tan) => S.pontosDaNorma(tan).map((p) => p.R);
      console.log(JSON.stringify({ T: t.T_C, min: t.min, max: t.max, f, s73: S.posicaoNaFaixa(S.tanDeltaDaResiliencia(0.73)),
        s66: S.posicaoNaFaixa(S.tanDeltaDaResiliencia(0.66)), lo: pts(S.FAIXA_TAN[1]), hi: pts(S.FAIXA_TAN[0]), meio: pts(S.TAN_PADRAO) }));
    """, {})
    assert r["T"] == TAB_T and r["min"] == TAB_MIN and r["max"] == TAB_MAX
    esperado = [30 * 10 ** (_log_at(T, -55) - _log_at(20, -55)) for T in TAB_T]
    assert r["f"] == pytest.approx(esperado, rel=1e-12)
    assert r["f"][2] == pytest.approx(30) and all(a > b for a, b in zip(r["f"], r["f"][1:]))   # mais frio = mais rápido
    assert r["s73"] == pytest.approx(1) and r["s66"] == pytest.approx(0, abs=1e-12)
    assert r["lo"] == pytest.approx(TAB_MIN) and r["hi"] == pytest.approx(TAB_MAX)
    assert all(lo < m < hi for lo, m, hi in zip(TAB_MIN, r["meio"], TAB_MAX))


def test_modulo_fracionario_contra_numpy_e_limites():
    p = {"E0": 2.97, "E_inf": 4300.0, "alpha": 0.3, "tau0": 1e-13}
    w = np.logspace(-2, 12, 57)
    js = np.array(node("console.log(JSON.stringify(e.w.map((w) => { const m = S.moduloFracionario(w, e.p); return [m.re, m.im]; })));",
                       {"w": w.tolist(), "p": p}))
    z = (1j * w * p["tau0"]) ** p["alpha"]
    ec = p["E0"] + (p["E_inf"] - p["E0"]) * z / (1 + z)
    assert np.allclose(js[:, 0], ec.real, rtol=1e-10) and np.allclose(js[:, 1], ec.imag, rtol=1e-10)
    lim = node("const a = S.moduloFracionario(0, e.p), b = S.moduloFracionario(1e30, e.p); console.log(JSON.stringify([a.re, b.re]));", {"p": p})
    assert lim[0] == pytest.approx(p["E0"]) and lim[1] == pytest.approx(p["E_inf"], rel=1e-3)


def test_fracionario_padrao_reproduz_a_norma_e_prony_reproduz_o_exato():
    r = node("""
      const b = S.borrachaSapata(), fr = { E0: b.E0, E_inf: b.E_inf_MPa, alpha: b.alpha, tau0: b.tau0 }, cmp = [];
      for (let lf = -1; lf <= 7.0001; lf += 0.1) { const w = 2 * Math.PI * Math.pow(10, lf), e = S.moduloFracionario(w, fr), p = S.moduloProny(w, b.E0, b.termos);
        cmp.push([e.re, e.im, p.re, p.im]); }
      const k = (f) => { const p = S.moduloProny(2 * Math.PI * f, b.E0, b.termos); return [p.im / p.re, p.re]; };
      console.log(JSON.stringify({ modelo: b.modelo, n: b.termos.length, erro: b.erro_rms_log, alpha: b.alpha, pontos: b.pontos, cmp,
        E0: S.moduloProny(1e-9, b.E0, b.termos).re, base: b.E0, k2900: k(2900), k30: k(30), positivos: b.termos.every((t) => t.E > 0 && t.tau > 0),
        de_novo: S.borrachaSapata().termos }));
    """, {})
    assert r["modelo"] == "fracionario" and r["positivos"] and 15 <= r["n"] <= 30
    assert r["erro"] < 0.15 and 0.1 < r["alpha"] < 0.6
    for p in r["pontos"]:
        assert p["tan_modelo"] == pytest.approx(p["tan"], rel=0.2)          # cada ponto da norma dentro de 20 %
    c = np.array(r["cmp"])
    assert np.max(np.abs(c[:, 2] / c[:, 0] - 1)) < 0.01                     # Prony ≈ exato: E′
    assert np.max(np.abs((c[:, 3] / c[:, 2]) / (c[:, 1] / c[:, 0]) - 1)) < 0.01   # e tan δ
    assert r["E0"] == pytest.approx(r["base"], rel=1e-6)
    assert 0.2 < r["k2900"][0] < 0.35 and 5 < r["k2900"][1] < 9              # 2,9 kHz: faixa do levantamento (Xiao: ≈ 0,32)
    assert r["k30"][0] == pytest.approx(0.116, rel=0.2)


def test_fracionario_tendencias():
    r = node("""
      const t = (o, f) => { const b = S.borrachaSapata(o), p = S.moduloProny(2 * Math.PI * f, b.E0, b.termos); return p.im / p.re; };
      const E = (o, f) => { const b = S.borrachaSapata(o); return S.moduloProny(2 * Math.PI * f, b.E0, b.termos).re; };
      console.log(JSON.stringify({ perda: [t({ tan_delta: S.FAIXA_TAN[0] }, 2900), t({ tan_delta: S.FAIXA_TAN[1] }, 2900)],
        tg: [t({ tg_C: -70 }, 2900), t({ tg_C: -40 }, 2900)], freb: [t({ f_reb_Hz: 10 }, 2900), t({ f_reb_Hz: 100 }, 2900)],
        Einf: [t({ E_inf_MPa: 900 }, 2900), t({ E_inf_MPa: 4300 }, 2900)], duro: [E({ E_MPa: 2.5 }, 2900), E({ E_MPa: 3.6 }, 2900)],
        sobe: [30, 300, 2900, 29000].map((f) => t({}, f)) }));
    """, {})
    assert r["perda"][1] > r["perda"][0]            # mais perda na norma, mais perda em kHz
    assert r["freb"][0] > r["freb"][1]              # f_reb maior: extrapolação mais curta, menos perda a 2,9 kHz
    assert all(a < b for a, b in zip(r["sobe"], r["sobe"][1:]))   # tan δ sobe com a frequência até dezenas de kHz
    assert r["duro"][1] > r["duro"][0]
    for a, b in (r["tg"], r["Einf"]):
        assert 0.15 < a < 0.4 and 0.15 < b < 0.4 and abs(a / b - 1) < 0.4   # suposições restantes mudam pouco


def test_ajuste_fracionario_e_otimo_contra_scipy():
    optimize = pytest.importorskip("scipy.optimize")
    r = node("const b = S.borrachaSapata(); console.log(JSON.stringify({ a: b.alpha, lt: Math.log10(b.tau0), e: b.erro_rms_log, E0: b.E0 }));", {})
    t20 = 0.5 * (-np.log(0.73) - np.log(0.66)) / np.pi               # padrão: tan δ no centro da faixa a 20 °C
    s = (np.exp(-np.pi * t20) - 0.66) / (0.73 - 0.66)
    R = np.array(TAB_MIN) + s * (np.array(TAB_MAX) - np.array(TAB_MIN))
    tan = -np.log(R) / np.pi
    w = 2 * np.pi * 30 * 10 ** (np.array([_log_at(T, -55) for T in TAB_T]) - _log_at(20, -55))

    def res(x):
        z = (1j * w * 10 ** x[1]) ** x[0]
        e = r["E0"] + (4300 - r["E0"]) * z / (1 + z)
        return np.log(e.imag / e.real) - np.log(tan)
    melhor = min((optimize.least_squares(res, x0, bounds=([0.02, -25], [0.98, 0])) for x0 in ([r["a"], r["lt"]], [0.3, -12], [0.5, -8])),
                 key=lambda o: np.sum(o.fun ** 2))
    e_scipy = np.sqrt(np.mean(melhor.fun ** 2))
    assert np.sqrt(np.mean(res([r["a"], r["lt"]]) ** 2)) == pytest.approx(r["e"], rel=1e-6)
    assert r["e"] <= e_scipy + 0.002
