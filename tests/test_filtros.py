"""
test_filtros.py – Filtros da aba Filtros (src/filtros.js) rodando em Node.js, conferidos contra referências independentes:
SciPy (coeficientes do Butterworth), a fórmula da ISO 13473-1 D.1 escrita em NumPy (a mesma do TextureLab), a saída
do próprio TextureLab gravada no pacote público (perfil após o passa-baixa), a transmissão analítica do filtro de Gauss
e a amplitude conhecida de uma senoide no espectro.

Se a variável TEXTURELAB_PIPELINE apontar para a pasta pipeline/ do TextureLab, compara também com as funções dele.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

RAIZ = Path(__file__).resolve().parent.parent
FILTROS_JS = RAIZ / "src" / "filtros.js"
PACOTE = RAIZ / "dados" / "superficies_publicas.json"
PRELUDIO = "const f = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"


def node(corpo: str, entrada: dict):
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js para rodar filtros.js")
    r = subprocess.run([exe, "-e", PRELUDIO + corpo, str(FILTROS_JS)], input=json.dumps(entrada),
                       capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def lp_iso13473(x: np.ndarray, passo: float, design: float) -> np.ndarray:
    """ISO 13473-1 D.4, Fórmula (D.1): Butterworth 2ª ordem, ida e volta, duas primeiras amostras inalteradas."""
    signal = pytest.importorskip("scipy.signal")
    b, a = signal.butter(2, 1.0 / design, btype="low", fs=1.0 / passo)
    A0, A1, A2 = 1.0 / b[0], -a[2], -a[1]

    def passagem(u):
        y = u.copy()
        for i in range(2, u.shape[-1]):
            y[i] = (u[i] + 2 * u[i - 1] + u[i - 2]) / A0 + A1 * y[i - 2] + A2 * y[i - 1]
        return y

    return passagem(passagem(x)[::-1])[::-1]


def msd_referencia(lp: np.ndarray, passo: float, segmento_mm: float = 100.0) -> list[float]:
    """Como o TextureLab (chain_a): segmentos centralizados, rampa por polyfit, picos das metades."""
    np_ = int(round(segmento_mm / passo))
    n = lp.size
    nseg = n // np_
    inicio = (n - nseg * np_) // 2
    t = np.arange(np_, dtype=np.float64)
    meio = np_ // 2
    out = []
    for s in range(nseg):
        seg = lp[inicio + s * np_: inicio + (s + 1) * np_]
        seg = seg - np.polyval(np.polyfit(t, seg, 1), t)
        out.append(float((seg[:meio].max() + seg[meio:].max()) / 2.0 - seg.mean()))
    return out


def test_coeficientes_iguais_aos_do_scipy():
    signal = pytest.importorskip("scipy.signal")
    casos = [(0.5, 2.4), (0.5, 3.0), (0.25, 1.0), (0.011, 0.5)]
    js = node("console.log(JSON.stringify(e.map(([p, d]) => f.butter2(p, d))));", casos)
    for (p, d), c in zip(casos, js):
        b, a = signal.butter(2, 1.0 / d, btype="low", fs=1.0 / p)
        assert np.allclose([c["b0"], c["b1"], c["b2"]], b, rtol=1e-12, atol=1e-15)
        assert np.allclose([c["a1"], c["a2"]], a[1:], rtol=1e-12, atol=1e-15)


def test_passa_baixa_igual_a_formula_da_norma():
    rng = np.random.default_rng(1)
    x = np.cumsum(rng.normal(0, 0.1, 513))
    js = node("console.log(JSON.stringify(Array.from(f.passaBaixaISO13473(Float64Array.from(e.x), 0.5, 2.4))));", {"x": x.tolist()})
    assert np.allclose(js, lp_iso13473(x, 0.5, 2.4), atol=1e-11)


def _pacote():
    if not PACOTE.exists():
        pytest.skip("sem o pacote público")
    return json.loads(PACOTE.read_text(encoding="utf-8"))


def test_passa_baixa_e_msd_batem_com_o_textureLab_no_pacote():
    """O pacote traz, para 5 perfis de cada superfície, o perfil limpo e o perfil depois do passa-baixa calculado pelo
    TextureLab. O passa-baixa da página aplicado ao limpo tem de reproduzir o do TextureLab (até o arredondamento de 1 µm
    do int16) e o MSD tem de ser o da referência."""
    pk = _pacote()
    js = node("""
      console.log(JSON.stringify(e.superficies.map((s) => {
        const A = s.perfis.cadeia_A, limpo = f.decodificarPerfil(A.limpo), pb = f.decodificarPerfil(A.passa_baixa);
        return limpo.map((x, r) => {
          const lp = f.passaBaixaISO13473(x, A.passo_mm, 2.4);
          let d = 0; for (let i = 0; i < lp.length; i++) d = Math.max(d, Math.abs(lp[i] - pb[r][i]));
          return { d, lp: Array.from(lp), limpo: Array.from(x), msd: f.segmentosMSD(lp, A.passo_mm, 100).segmentos.map((g) => g.msd) };
        });
      })));""", pk)
    for s, perfis in zip(pk["superficies"], js):
        mpd = []
        for p in perfis:
            assert p["d"] < 1.5e-3, s["nome"]                                   # mm: 1,5 µm
            lp = np.array(p["lp"])
            assert np.allclose(lp, lp_iso13473(np.array(p["limpo"]), 0.5, 2.4), atol=1e-10)
            assert np.allclose(p["msd"], msd_referencia(lp, 0.5), atol=1e-10)
            mpd += p["msd"]
        # 5 perfis de exemplo × 2 segmentos contra o MPD oficial (todas as faixas da medição): próximos, não iguais.
        assert np.mean(mpd) == pytest.approx(s["parametros"]["MPD"], rel=0.12), s["nome"]


@pytest.mark.skipif(not os.environ.get("TEXTURELAB_PIPELINE"), reason="TEXTURELAB_PIPELINE não definido")
def test_igual_as_funcoes_do_textureLab():
    sys.path.insert(0, os.environ["TEXTURELAB_PIPELINE"])
    tb = pytest.importorskip("texturelab_batch")
    rng = np.random.default_rng(3)
    x = np.cumsum(rng.normal(0, 0.1, 513))
    js = node("console.log(JSON.stringify(Array.from(f.passaBaixaISO13473(Float64Array.from(e.x), 0.5, 2.4))));", {"x": x.tolist()})
    assert np.allclose(js, tb.iso13473_lp(x[None, :], 0.5, 2.4)[0], atol=1e-11)


def test_gauss_transmite_metade_no_corte():
    """ISO 16610-21: a linha média gaussiana transmite 50 % da amplitude em λ = λc (e exp(−π(αλc/λ)²) em geral)."""
    passo, n = 0.011, 9091
    casos = [(0.8, 0.8), (2.5, 2.5), (2.5, 5.0), (2.5, 1.25), (25.0, 25.0), (25.0, 12.5), (0.08, 0.08)]
    js = node("""
      const x = (lam) => Float64Array.from({length: e.n}, (_, i) => Math.sin(2 * Math.PI * i * e.passo / lam));
      console.log(JSON.stringify(e.casos.map(([lc, lam]) => {
        const g = f.gaussPerfil(x(lam), e.passo, lc), a = Math.floor(e.n * 0.3), b = Math.floor(e.n * 0.7);
        let s = 0, ss = 0; const xs = x(lam);
        for (let i = a; i < b; i++) { s += g[i] * xs[i]; ss += xs[i] * xs[i]; }
        return { ganho: s / ss, analitico: f.transmissaoGauss(lam, lc, false) };
      })));""", {"passo": passo, "n": n, "casos": casos})
    for (lc, lam), r in zip(casos, js):
        assert r["ganho"] == pytest.approx(r["analitico"], abs=0.01), (lc, lam)
        if lam == lc:
            assert r["ganho"] == pytest.approx(0.5, abs=0.01)


def test_gauss_igual_a_convolucao_direta_com_borda_renormalizada():
    rng = np.random.default_rng(5)
    x = np.cumsum(rng.normal(0, 0.02, 600))
    passo, lc = 0.05, 1.0
    js = node("console.log(JSON.stringify(Array.from(f.gaussPerfil(Float64Array.from(e.x), e.p, e.lc))));", {"x": x.tolist(), "p": passo, "lc": lc})
    alfa = np.sqrt(np.log(2) / np.pi)
    meia = int(np.ceil(lc / passo))
    k = np.arange(-meia, meia + 1) * passo
    w = np.exp(-np.pi * (k / (alfa * lc)) ** 2)
    num_ = np.convolve(x, w, mode="same")
    den = np.convolve(np.ones_like(x), w, mode="same")
    assert np.allclose(js, num_ / den, atol=1e-12)


def test_espectro_de_uma_senoide():
    """Senoide de amplitude A com λ no centro de um terço de oitava: nível = 20·log10(A/√2 / 1 µm)."""
    passo, n, A, lam = 0.011, 9091, 0.2, 2.0 ** 0.0 * 10 ** (3 / 10)             # λ ≈ 1,995 mm (centro k = 3)
    js = node("""
      const x = Float64Array.from({length: e.n}, (_, i) => e.A * Math.sin(2 * Math.PI * i * e.passo / e.lam) + 0.3 + 1e-3 * i);
      console.log(JSON.stringify(f.espectroTercos(x, e.passo, f.centrosTercos(0.1, 20))));""",
              {"n": n, "passo": passo, "A": A, "lam": lam})
    niveis = {round(b["lambda_mm"], 3): b["nivel_dB"] for b in js}
    alvo = 20 * np.log10(A / np.sqrt(2) * 1000)
    assert niveis[round(lam, 3)] == pytest.approx(alvo, abs=0.5)
    vizinhos = [v for k, v in niveis.items() if abs(np.log10(k / lam)) > 0.25]      # a mais de 2,5 terços
    assert max(vizinhos) < alvo - 30                                                # a rampa e a média foram tiradas


def test_gauss2d_separavel_e_estatisticas():
    rng = np.random.default_rng(7)
    ny, nx, passo, lc = 20, 37, 0.176, 1.0
    z = rng.normal(0, 0.3, (ny, nx))
    js = node("""
      const g = f.gauss2D(Float64Array.from(e.z), e.nx, e.ny, e.p, e.lc);
      console.log(JSON.stringify({g: Array.from(g), st: f.estatisticas(Float64Array.from(e.z), 0)}));""",
              {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "p": passo, "lc": lc})
    alfa = np.sqrt(np.log(2) / np.pi)
    meia = int(np.ceil(lc / passo))
    w = np.exp(-np.pi * (np.arange(-meia, meia + 1) * passo / (alfa * lc)) ** 2)

    def suav(m, eixo):
        num_ = np.apply_along_axis(lambda v: np.convolve(v, w, mode="same"), eixo, m)
        den = np.apply_along_axis(lambda v: np.convolve(np.ones_like(v), w, mode="same"), eixo, m)
        return num_ / den

    assert np.allclose(np.array(js["g"]).reshape(ny, nx), suav(suav(z, 1), 0), atol=1e-12)
    h = z.ravel() - z.mean()
    sq = np.sqrt(np.mean(h ** 2))
    assert js["st"]["q"] == pytest.approx(sq)
    assert js["st"]["sk"] == pytest.approx(np.mean(h ** 3) / sq ** 3)
    assert js["st"]["ku"] == pytest.approx(np.mean(h ** 4) / sq ** 4)


# ------------------------------------------------------------------ janela de escala global

def test_janela_de_escala_identidade_ganhos_e_transmissao():
    """(0, 0) = identidade; λ_máx muito maior que o recorte só tira a média; senoides dentro da janela passam, fora
    são cortadas; no corte o ganho é 50 % (S) e 50 % (L); a transmissão usada no espectro é o quadrado do ganho."""
    ny, nx, d = 64, 512, 0.2
    x = np.arange(nx) * d
    rng = np.random.default_rng(2)
    z = rng.normal(size=(ny, nx))

    def onda(lam):
        return np.tile(np.sin(2 * np.pi * x / lam), (ny, 1))

    js = node("""
      const Z = (a) => Float64Array.from(a), amp = (z) => { let s = 0, n = 0; for (let j = 16; j < 48; j++) for (let i = 128; i < 384; i++) { s += z[j * e.nx + i] ** 2; n++; } return Math.sqrt(2 * s / n); };
      const id = f.janelaDeEscala2D(Z(e.z), e.nx, e.ny, e.d, 0, 0), longe = f.janelaDeEscala2D(Z(e.z), e.nx, e.ny, e.d, 0, 1e5);
      const g = (lam, a, b) => amp(f.janelaDeEscala2D(Z(e.ondas[lam]), e.nx, e.ny, e.d, a, b));
      const p = Float64Array.from(e.z.slice(0, e.nx));
      console.log(JSON.stringify({ id: Array.from(id).every((v, i) => v === e.z[i]), longe: Math.max(...Array.from(longe).map((v, i) => Math.abs(v - (e.z[i] - e.media)))),
        dentro: g("4", 1, 16), curta: g("0.8", 4, 0), longa: g("16", 0, 2), corteS: g("4", 4, 0), corteL: g("4", 0, 4),
        tr: [f.transmissaoJanela(2 * Math.PI / 4, 4, 0), f.transmissaoJanela(2 * Math.PI / 4, 0, 4), f.transmissaoJanela(2 * Math.PI / 4, 0, 0), f.transmissaoJanela(2 * Math.PI / 4, 1, 16)],
        perfil: Array.from(f.janelaDeEscalaPerfil(p, e.d, 0, 0)).every((v, i) => v === p[i]) }));""",
              {"z": z.ravel().tolist(), "media": float(z.mean()), "nx": nx, "ny": ny, "d": d, "ondas": {str(l): onda(l).ravel().tolist() for l in (0.8, 4, 16)}})
    assert js["id"] and js["perfil"]                                             # janela que abrange tudo = identidade
    assert js["longe"] < 0.02                                                    # λ_máx ≫ recorte: só sai a média
    assert js["dentro"] > 0.9 and js["curta"] < 0.01 and js["longa"] < 0.02      # passa dentro, corta fora
    assert js["corteS"] == pytest.approx(0.5, abs=0.01) and js["corteL"] == pytest.approx(0.5, abs=0.01)
    assert js["tr"][:3] == pytest.approx([0.25, 0.25, 1.0], abs=1e-9)            # espectro: quadrado do ganho
    assert js["tr"][3] == pytest.approx(js["dentro"] ** 2, abs=0.02)


_trapz = getattr(np, "trapezoid", None) or np.trapz


def rk_family_numpy(h: np.ndarray, n: int = 10001) -> dict:
    """ISO 13565-2 como no TextureLab (rk_family), reescrito em NumPy: secante de 40 %, reta, triângulos."""
    mr = np.linspace(0.0, 100.0, n)
    c = np.quantile(h, 1.0 - mr / 100.0)
    w = int(round(40.0 / (mr[1] - mr[0])))
    i0 = int(np.argmax(c[w:] - c[:-w]))
    k, q = np.polyfit(mr[i0:i0 + w + 1], c[i0:i0 + w + 1], 1)
    zt, zb = q, k * 100.0 + q
    mr1, mr2 = float(np.interp(-zt, -c, mr)), float(np.interp(-zb, -c, mr))
    m1, m2 = mr <= mr1, mr >= mr2
    a1 = _trapz(np.clip(c[m1] - zt, 0, None), mr[m1]) if m1.sum() > 1 else 0.0
    a2 = _trapz(np.clip(zb - c[m2], 0, None), mr[m2]) if m2.sum() > 1 else 0.0
    return {"k": zt - zb, "pk": 2 * a1 / mr1 if mr1 > 0 else 0.0, "vk": 2 * a2 / (100 - mr2) if mr2 < 100 else 0.0}


def g_factor_numpy(seg: np.ndarray) -> float:
    """DIN ISO 10844:2024 Anexo B, como no TextureLab (g_factor)."""
    z = np.sort(seg - seg.mean())[::-1]
    d = np.arange(z.size) * 100.0 / (z.size - 1)
    return float(np.interp(-(z[0] + z[-1]) / 2.0, -z, d))


@pytest.mark.parametrize("forma", ["gauss", "vales", "picos"])
def test_familia_sk_e_g_factor_iguais_ao_textureLab(forma):
    rng = np.random.default_rng(7)
    g = rng.normal(size=20000)
    h = {"gauss": g, "vales": -np.exp(0.8 * g), "picos": np.exp(0.8 * g)}[forma]
    seg = h[:568]
    js = node("console.log(JSON.stringify({ sk: f.familiaSk(Float64Array.from(e.h)), g: f.gFactor(Float64Array.from(e.seg)) }));",
              {"h": h.tolist(), "seg": (seg - seg.mean()).tolist()})
    ref = rk_family_numpy(h)
    for k in ("k", "pk", "vk"):
        assert js["sk"][k] == pytest.approx(ref[k], rel=2e-3, abs=1e-9), (forma, k)
    assert js["g"] == pytest.approx(g_factor_numpy(seg), abs=1e-9)
    if forma == "vales":
        assert js["g"] > 60          # pavimento com vales fundos: g alto (como os 83 % do SMA 1)
