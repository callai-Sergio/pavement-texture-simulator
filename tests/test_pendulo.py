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
            "const S = require(process.argv[1] + '/parametros_sapata.js');\n"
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


# ------------------------------------------------------------------ pêndulo molhado (modelo de três zonas, Reynolds)

def test_filme_espremido_igual_a_integracao_numerica_da_equacao_de_reynolds():
    """−dh/dt = p·h³/(η·b²) integrada com passo pequeno (SciPy) contra a solução fechada."""
    from scipy.integrate import solve_ivp
    h0, p, b, eta = 0.05, 0.12, 0.8, 1.0e-9
    ts = [1e-5, 1e-4, 1e-3, 3.4e-3]
    sol = solve_ivp(lambda t, h: -p * h ** 3 / (eta * b * b), (0, ts[-1]), [h0], t_eval=ts, rtol=1e-10, atol=1e-14, method="LSODA")
    r = node("console.log(JSON.stringify(e.ts.map((t) => P.filmeEspremido(e.h0, e.p, t, e.b, e.eta))));",
             {"ts": ts, "h0": h0, "p": p, "b": b, "eta": eta})
    assert np.allclose(r, sol.y[0], rtol=1e-6)


def test_filme_mancha_larga_e_pressao_baixa_secam_devagar():
    r = node("""
      const f = (p, b) => P.filmeEspremido(0.05, p, 3.4e-3, b);
      console.log(JSON.stringify({ estreita: f(0.1, 0.5), larga: f(0.1, 3), alta: f(1, 1), baixa: f(0.1, 1), t0: P.filmeEspremido(0.05, 1, 0, 1) }));
    """, {})
    assert r["larga"] > r["estreita"] and r["baixa"] > r["alta"] and r["t0"] == 0.05
    assert r["larga"] / r["estreita"] == pytest.approx(6, rel=0.01)        # tempo longo: h ∝ b (h0 já não pesa)


def test_pendulo_molhado_frente_molhada_atras_seco_e_tendencias():
    """Uma mancha de contato só (perfil plano): o filme seca de trás para a frente; mais microtextura → mais contato seco."""
    z = _rugoso(4000, 0.044, seed=3)
    r = node("""
      const pf = { z: Float64Array.from(e.z), passo: 0.044 };
      const rodar = (agua) => P.simularPendulo(pf, { E_MPa: 4, tan_delta: 0.3, agua });
      const plano = P.criarPendulo({ z: new Float64Array(1200), passo: 0.044 }, { E_MPa: 4, agua: { hcrit_mm: 0.002 } });
      plano.avancar(50);
      console.log(JSON.stringify({
        frente: plano.seco[plano.m - 1], tras: plano.seco[0], hf_frente: plano.hf[plano.m - 1],
        seco1: rodar({ hcrit_mm: 0.001 }).frac_seco, seco3: rodar({ hcrit_mm: 0.003 }).frac_seco,
        seco_vs_contato: (() => { const x = rodar({ hcrit_mm: 0.002 }); return x.frac_seco <= x.frac_contato; })(),
        sem_agua: rodar(undefined).frac_seco === undefined,
      }));
    """, {"z": z})
    assert r["frente"] == 0 and r["hf_frente"] == pytest.approx(0.05)    # a frente acabou de entrar: filme inteiro
    assert r["seco3"] > r["seco1"] and r["seco_vs_contato"] and r["sem_agua"]


# ------------------------------------------------------------------ Zener / Prony e faixas paralelas

def test_zener_em_contato_total_tem_solucao_fechada():
    """z = h·sin(qx), contato total, regime permanente. Cada elemento vê g oscilar com ω = q·v; a pressão é
    p = k′(ω)·g + k″(ω)·ġ/ω com k* = k0 + Σ k_j·iωτ_j/(1 + iωτ_j). Então ⟨p·z′⟩ = ½·k″·h²·q e ⟨p⟩ = F/(L·b):
        μ_h = k″(ω)·h²·q·L·b / (2·F).
    A integração é exata para g linear em cada passo; com g senoidal o erro cai com (ω·Δt)²: confere-se o valor e a ordem."""
    lam, h, F, b, Lc, v, esp = 2.0, 0.002, 22.2, 76.2, 10.0, 2900.0, 6.35       # h pequeno: a rigidez dinâmica não solta o contato
    E0, termos = 3.0, [{"E": 27.0, "tau": 7e-5}, {"E": 9.0, "tau": 6e-4}]            # dois braços (Prony)
    w = 2 * np.pi * v / lam
    k2 = sum(t["E"] / esp * w * t["tau"] / (1 + (w * t["tau"]) ** 2) for t in termos)
    esperado = k2 * h * h * (2 * np.pi / lam) * Lc * b / (2 * F)
    erros = []
    for passo in (0.05, 0.0125):
        n = int(260 / passo)
        z = h * np.sin(2 * np.pi * np.arange(n) * passo / lam)
        js = node("""
          const s = P.criarPendulo({z: Float64Array.from(e.z), passo: e.passo},
            {borracha: {E0: e.E0, termos: e.termos}, contato_mm: e.Lc, forca_N: e.F, largura_mm: e.b, v_mm_s: e.v, percurso_mm: 200});
          s.avancar(1e9);
          console.log(JSON.stringify({mu: s.hist.mu.slice(-400), frac: Math.min(...s.hist.frac)}));""",
                  {"z": z.tolist(), "passo": passo, "E0": E0, "termos": termos, "Lc": Lc, "F": F, "b": b, "v": v})
        assert js["frac"] == 1.0
        erros.append(abs(np.mean(js["mu"]) / esperado - 1))
    assert esperado > 1e-4 and erros[0] < 0.02 and erros[1] < 0.002 and erros[1] < erros[0] / 6      # ≈ 2ª ordem


def test_prony_sem_bracos_e_o_contato_elastico_e_faixas_iguais_dao_o_mesmo_que_uma():
    z = _rugoso(3000, 0.05, seed=5)
    js = node("""
      const z = Float64Array.from(e.z), b = S.borrachaSapata();
      const rodar = (pf, o) => { const s = P.criarPendulo(pf, o); s.avancar(1e9); return { r: s.resumo(), c: s.hist.c }; };
      const el1 = rodar({z, passo: 0.05}, {E_MPa: 3, tau_s: 0}), el2 = rodar({z, passo: 0.05}, {borracha: {E0: 3, termos: []}});
      const uma = rodar({z, passo: 0.05}, {borracha: b}), tres = rodar({faixas: [z, z, z], passo: 0.05}, {borracha: b});
      const plano = rodar({faixas: [z, new Float64Array(z.length).fill(-5)], passo: 0.05}, {borracha: b});
      console.log(JSON.stringify({ dc: Math.max(...el1.c.map((c, i) => Math.abs(c - el2.c[i]))), uma: uma.r, tres: tres.r,
        dc3: Math.max(...uma.c.map((c, i) => Math.abs(c - tres.c[i]))), plano: plano.r.frac_contato, tau: b.tau }));
    """, {"z": z})
    assert js["dc"] < 1e-9                                         # Prony sem braços = molas elásticas (Winkler)
    assert js["dc3"] < 1e-9                                        # superfície invariante em y: 3 faixas = 1 perfil
    for k in ("mu_h", "frac_contato", "energia_mJ"):
        assert js["tres"][k] == pytest.approx(js["uma"][k], rel=1e-9)
    assert js["uma"]["mu_h"] > 0 and js["plano"] < js["uma"]["frac_contato"]      # faixa funda não toca: contato médio menor


def test_zener_tendencias_e_kv_definido_em_f_reb():
    z = _rugoso(4000, 0.044, seed=3)
    js = node("""
      const pf = { z: Float64Array.from(e.z), passo: 0.044 };
      const zen = (o) => P.simularPendulo(pf, { borracha: S.borrachaSapata({ modelo: "zener1", ...o }) });
      const frac = (o) => P.simularPendulo(pf, { borracha: S.borrachaSapata(o) });
      const braco = (E) => P.simularPendulo(pf, { borracha: { E0: 3, termos: [{ E, tau: 2e-5 }] } }).mu_h;   // τ fixo, braço mais forte
      const kv = P.criarPendulo(pf, { E_MPa: 3, tan_delta: 0.116, f_reb_Hz: 30 });
      console.log(JSON.stringify({ t0: zen({ tan_delta: 0 }).mu_h, t1: braco(3), t2: braco(12),
        mole: zen({ E_MPa: 2.5 }).frac_contato, duro: zen({ E_MPa: 3.6 }).frac_contato, tau_kv: kv.tau,
        f10: zen({ tan_delta: 0.10 }).mu_h, f13: zen({ tan_delta: 0.13 }).mu_h,
        q10: frac({ tan_delta: 0.10 }).mu_h, q13: frac({ tan_delta: 0.13 }).mu_h, qmole: frac({ E_MPa: 2.5 }).frac_contato,
        qduro: frac({ E_MPa: 3.6 }).frac_contato, qpad: frac({}).mu_h, zpad: zen({}).mu_h }));
    """, {"z": z})
    assert abs(js["t0"]) < 0.01 and js["t0"] < js["t1"] < js["t2"]          # sem perda, sem histerese; braço mais forte, mais atrito
    # Zener de um ramo (comparação): tan δ maior EM f_reb não garante mais atrito, porque τ cresce e, nas frequências do
    # deslizamento (kHz), ele já passou do pico de tan δ. Os dois cantos da faixa dão valores da mesma ordem.
    assert js["f10"] > 0 and js["f13"] > 0 and 0.5 < js["f13"] / js["f10"] < 2
    assert js["mole"] > js["duro"]
    # Zener fracionário (padrão): mais perda na norma dá mais μ_h; borracha mais mole, mais contato.
    assert 0 < js["q10"] < js["q13"] and js["qmole"] > js["qduro"]
    assert js["qpad"] < js["zpad"]                                           # tan δ menor a kHz que no Zener de E∞/E0 = 10
    assert js["tau_kv"] == pytest.approx(0.116 / (2 * np.pi * 30))          # KV: tan δ = ω·τ definido em f_reb
