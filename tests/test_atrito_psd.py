"""
test_atrito_psd.py – Atrito de histerese pela teoria de Persson (src/atrito_psd.js) rodando em Node.js.

  - limite elástico: Im E = 0 → μ = 0;
  - integral calculada à mão: módulo de perda constante (E = E′(1 + iη·sinal ω)) e espectro constante numa faixa, com
    contato total (P = 1): μ = 2·E′·η/((1 − ν²)σ0) · C0·(q_b⁴ − q_a⁴)/4;
  - caso geral (Zener, espectro autoafim, contato parcial) contra a mesma fórmula integrada com SciPy (quad);
  - tendências: mais perda → mais μ; superfície mais lisa → menos μ; mais pressão → mais área de contato;
  - o espectro interpola a tabela e extrapola pela lei de potência do Hurst.
"""
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pytest

SRC = Path(__file__).resolve().parent.parent / "src"
PRE = ("const A = require(process.argv[1] + '/atrito_psd.js'), S = require(process.argv[1] + '/parametros_sapata.js');\n"
       "const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n")


def node(corpo: str, entrada: dict):
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js")
    r = subprocess.run([exe, "-e", PRE + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_limite_elastico_da_atrito_zero():
    mu = node("""console.log(A.atritoPersson({ espectro: (q) => 1e-3 * Math.pow(q, -3.6), q0: 0.3, q1: 300, v_mm_s: 2900, sigma0_MPa: 0.03,
      modulo: () => ({ re: 3, im: 0 }) }).mu);""", {})
    assert mu == 0


def test_integral_a_mao_perda_constante_espectro_em_faixa_contato_total():
    Ep, eta, s0, nu, C0, qa, qb = 3.0, 0.2, 50.0, 0.5, 1e-9, 1.0, 10.0          # σ0 enorme e C0 pequeno: G ≪ 1, P = 1
    r = node("""const o = { espectro: () => e.C0, q0: e.qa, q1: e.qb, v_mm_s: 1000, sigma0_MPa: e.s0, nu: e.nu, n_q: 2000,
      modulo: (w) => ({ re: e.Ep, im: e.Ep * e.eta * Math.sign(w) }) };
      const x = A.atritoPersson(o); console.log(JSON.stringify([x.mu, x.area, x.mu_acumulado[0]]));""",
             {"Ep": Ep, "eta": eta, "s0": s0, "nu": nu, "C0": C0, "qa": qa, "qb": qb})
    esperado = 2 * Ep * eta / ((1 - nu * nu) * s0) * C0 * (qb ** 4 - qa ** 4) / 4
    assert r[0] == pytest.approx(esperado, rel=1e-4) and r[1] == pytest.approx(1.0, abs=1e-6) and r[2] == 0


def test_caso_geral_igual_a_formula_integrada_com_scipy():
    from scipy import integrate, special
    E0, r_, tau, v, s0, nu, H, C1, q0, q1 = 3.0, 10.0, 7e-5, 2900.0, 0.03, 0.5, 0.7, 2e-4, 0.3, 200.0

    def E(w):
        return E0 + (r_ - 1) * E0 * (1j * w * tau) / (1 + 1j * w * tau)

    def C(q):
        return C1 * q ** (-2 * (H + 1))

    den = (1 - nu * nu) * s0
    fim = lambda q: integrate.quad(lambda p: np.cos(p) * E(q * v * np.cos(p)).imag, 0, np.pi / 2, epsabs=0, epsrel=1e-10)[0] * 4 / den
    fabs = lambda q: integrate.quad(lambda p: abs(E(q * v * np.cos(p))) ** 2, 0, np.pi / 2, epsabs=0, epsrel=1e-10)[0] * 4 / den ** 2
    ls = np.linspace(np.log(q0), np.log(q1), 4001)
    qs = np.exp(ls)
    g = integrate.cumulative_trapezoid(np.array([q ** 4 * C(q) * fabs(q) for q in qs]) / 8, ls, initial=0)
    P = np.where(g > 0, special.erf(1 / (2 * np.sqrt(np.maximum(g, 1e-300)))), 1.0)
    mu = 0.5 * integrate.trapezoid(np.array([q ** 4 * C(q) * fim(q) for q in qs]) * P, ls)
    js = node("""const tm = [{ E: (e.r - 1) * e.E0, tau: e.tau }];
      const x = A.atritoPersson({ espectro: (q) => e.C1 * Math.pow(q, -2 * (e.H + 1)), q0: e.q0, q1: e.q1, v_mm_s: e.v, sigma0_MPa: e.s0, nu: e.nu,
        modulo: (w) => S.moduloProny(w, e.E0, tm), n_q: 1200, n_phi: 96 });
      console.log(JSON.stringify([x.mu, x.area]));""",
              {"E0": E0, "r": r_, "tau": tau, "v": v, "s0": s0, "nu": nu, "H": H, "C1": C1, "q0": q0, "q1": q1})
    assert 0.01 < mu < 5 and 0 < P[-1] < 0.9                                     # caso com contato parcial e atrito apreciável
    assert js[0] == pytest.approx(mu, rel=2e-3) and js[1] == pytest.approx(P[-1], rel=2e-3)


def test_tendencias_e_espectro():
    r = node("""
      const b = (o) => { const z = S.borrachaSapata(o); return (w) => S.moduloProny(w, z.E0, z.termos); };
      const f = (C1, mod, s0) => A.atritoPersson({ espectro: (q) => C1 * Math.pow(q, -3.4), q0: 0.3, q1: 100, v_mm_s: 2900, sigma0_MPa: s0, modulo: mod });
      const braco = (Eb) => (w) => S.moduloProny(w, 3, [{ E: Eb, tau: 2e-5 }]);
      const esp = A.criarEspectro([1, 2, 4], [8, 1, 0.125], 0.5);
      console.log(JSON.stringify({ fraco: f(1e-4, braco(3), 0.03).mu, forte: f(1e-4, braco(12), 0.03).mu, liso: f(2e-5, braco(12), 0.03).mu,
        a1: f(1e-4, b(), 0.03).area, a2: f(1e-4, b(), 0.3).area, mono: f(1e-4, b(), 0.03).mu_acumulado,
        esp: [esp(1), esp(2), esp(Math.sqrt(2)), esp(8), esp(0.5), esp.q_medido], erf: [A.erf(0), A.erf(0.5), A.erf(2)] }));""", {})
    assert 0 < r["fraco"] < r["forte"] and r["liso"] < r["forte"]               # mais perda → mais μ; mais lisa → menos μ
    assert r["a2"] > r["a1"]                                                     # mais pressão → mais área de contato
    assert all(b >= a for a, b in zip(r["mono"], r["mono"][1:]))                 # μ acumulado não decresce
    e = r["esp"]
    assert e[0] == 8 and e[1] == pytest.approx(1) and e[2] == pytest.approx(np.sqrt(8))      # log–log entre os pontos
    assert e[3] == pytest.approx(0.125 * 2 ** -3.0) and e[4] == 8 and e[5] == 4              # extrapola com −2(H+1) = −3
    from scipy import special
    assert r["erf"] == pytest.approx([0, special.erf(0.5), special.erf(2)], abs=2e-7)


def test_selamento_pocas_preenchidas_nao_aumentam_o_atrito():
    """Superfícies autoafins sintéticas: enche-se as bacias fechadas (priority-flood de agua.js), recalcula-se C(q)
    (psd.js) e o atrito. O espectro selado tem menos variância e o μ não aumenta."""
    rng = np.random.default_rng(7)
    for H in (0.5, 0.8):
        ny, nx = 64, 256
        qx, qy = np.fft.fftfreq(nx)[None, :], np.fft.fftfreq(ny)[:, None]
        q = np.hypot(qx, qy); q[0, 0] = 1
        z = np.fft.ifft2(np.fft.fft2(rng.normal(size=(ny, nx))) * q ** (-(H + 1))).real
        z = z / z.std() * 0.3
        r = node("""
          const G = require(process.argv[1] + '/agua.js'), P = require(process.argv[1] + '/psd.js');
          const z = Float32Array.from(e.z), w = G.preencherBacias(z, e.nx, e.ny), b = S.borrachaSapata();
          const f = (s) => { const r = P.resumirPSD(s, e.nx, e.ny, 0.176, 0.176, { q_a: 1.5, q_b: 12 });
            return [A.atritoPersson({ espectro: A.criarEspectro(r.q, r.C, 0.7), q0: r.q[0], q1: r.q[r.q.length - 1], v_mm_s: 2900, sigma0_MPa: 0.03,
              modulo: (om) => S.moduloProny(om, b.E0, b.termos) }).mu, r.sq]; };
          let cheias = 0; for (let i = 0; i < z.length; i++) if (w[i] > z[i] + 1e-9) cheias++;
          console.log(JSON.stringify({ seco: f(z), selado: f(w), cheias: cheias / z.length }));""",
                 {"z": z.ravel().tolist(), "nx": nx, "ny": ny})
        assert r["cheias"] > 0.05                                               # o caso tem poças
        assert r["selado"][1] < r["seco"][1] and 0 < r["selado"][0] <= r["seco"][0]


def test_espectro_2d_a_partir_do_1d():
    """Lei de potência: conversão exata. Espectro com joelho, C2D = A/(q0² + q²)^(1+H), cujo 1D tem forma fechada
    C1D = A·(q0² + q²)^(−(H+½))·√π·Γ(H+½)/Γ(H+1): a conversão por inclinação local erra pouco e só perto do joelho."""
    from scipy import special
    q = np.exp(np.linspace(np.log(0.07), np.log(120), 48))
    for H in (0.35, 0.7):
        g = np.sqrt(np.pi) * special.gamma(H + 0.5) / special.gamma(H + 1)
        r = node("console.log(JSON.stringify(A.espectro2DDe1D(e.q, e.c)));", {"q": q.tolist(), "c": (3e-4 * q ** (-(1 + 2 * H)) * g).tolist()})
        assert np.allclose(r["C"], 3e-4 * q ** (-2 * (H + 1)), rtol=1e-6) and np.allclose(r["H_local"], H, atol=1e-6)
        q0 = 0.6
        c1 = 3e-4 * (q0 ** 2 + q ** 2) ** (-(H + 0.5)) * g
        r = node("console.log(JSON.stringify(A.espectro2DDe1D(e.q, e.c)));", {"q": q.tolist(), "c": c1.tolist()})
        erro = np.abs(np.array(r["C"]) / (3e-4 * (q0 ** 2 + q ** 2) ** (-(1 + H))) - 1)
        assert erro[q > 5 * q0].max() < 0.03                                      # longe do joelho: lei de potência
        assert erro[q > q0].max() < 0.35                                          # perto do joelho: aproximação
    lg = node("console.log(JSON.stringify([0.5, 1, 1.7, 4.2].map(A.lnGama)));", {})
    assert lg == pytest.approx(special.gammaln([0.5, 1, 1.7, 4.2]).tolist(), abs=1e-12)
