"""
test_psd.py – Espectro de potência (src/psd.js) rodando em Node.js, contra NumPy e valores conhecidos.

  - conservação da variância (Parseval): Σ C·Δq_x·Δq_y = variância, sem janela (1e-10) e com Hann + zeros (estatístico);
  - igual à mesma conta feita com a FFT do NumPy;
  - senoide: toda a potência (A²/2) fica no número de onda dela;
  - ruído autoafim com Hurst conhecido: inclinação −2(H + 1);
  - isotropia: razão ≈ 1 em ruído isotrópico, ≫ 1 ou ≪ 1 em superfície com sulcos;
  - plano inclinado e falhas de leitura não entram no espectro.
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
    pre = "const P = require(process.argv[1] + '/psd.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def autoafim(ny, nx, H, seed=0, razao_xy=1.0):
    """Superfície gaussiana com C(q) ∝ q^(−2(H+1)) por filtragem de ruído branco no espaço de Fourier."""
    rng = np.random.default_rng(seed)
    qx, qy = np.fft.fftfreq(nx)[None, :], np.fft.fftfreq(ny)[:, None]
    q = np.hypot(qx, qy * razao_xy)
    q[0, 0] = 1
    amp = q ** (-(H + 1))
    amp[0, 0] = 0
    return np.fft.ifft2(np.fft.fft2(rng.normal(size=(ny, nx))) * amp).real


def test_parseval_sem_janela_e_igual_ao_numpy():
    ny, nx, dx, dy = 64, 128, 0.2, 0.3
    z = autoafim(ny, nx, 0.8, seed=1)
    js = node("""const p = P.psd2D(Float64Array.from(e.z), e.nx, e.ny, e.dx, e.dy, { janela: "nenhuma", plano: false });
      let s = 0; for (const c of p.C) s += c;
      console.log(JSON.stringify({ soma: s * p.dqx * p.dqy, v: p.variancia, C: Array.from(p.C), dq: [p.dqx, p.dqy] }));""",
              {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "dx": dx, "dy": dy})
    h = z - z.mean()
    assert js["v"] == pytest.approx(h.var(), rel=1e-12)
    assert js["soma"] == pytest.approx(h.var(), rel=1e-10)                       # Parseval
    C_np = dx * dy / (4 * np.pi ** 2 * nx * ny) * np.abs(np.fft.fft2(h)) ** 2
    assert np.allclose(np.array(js["C"]).reshape(ny, nx), C_np, rtol=1e-9, atol=1e-18)
    assert js["dq"] == pytest.approx([2 * np.pi / (nx * dx), 2 * np.pi / (ny * dy)])


def test_parseval_com_hann_e_zeros_em_tamanho_qualquer():
    """Com janela, ⟨w²⟩ compensa a energia em média: a soma fica perto da variância (não exata) e a grade com zeros
    (100 × 37 → 128 × 64) não muda a soma."""
    ny, nx = 37, 100
    somas = []
    for seed in range(6):
        z = np.random.default_rng(seed).normal(size=(ny, nx))
        js = node("""const p = P.psd2D(Float64Array.from(e.z), e.nx, e.ny, 0.2, 0.2, { janela: "hann" });
          let s = 0; for (const c of p.C) s += c; console.log(JSON.stringify([s * p.dqx * p.dqy / p.variancia, p.NX, p.NY]));""",
                  {"z": z.ravel().tolist(), "nx": nx, "ny": ny})
        assert js[1:] == [128, 64]
        somas.append(js[0])
    assert np.mean(somas) == pytest.approx(1.0, abs=0.05)


def test_senoide_toda_a_potencia_no_numero_de_onda_dela():
    ny, nx, dx, A, per = 64, 256, 0.25, 0.3, 16                                   # λ = 16 amostras = 4 mm
    x = np.arange(nx) * dx
    z = np.tile(A * np.sin(2 * np.pi * x / (per * dx)), (ny, 1))
    js = node("""const p = P.psd2D(Float64Array.from(e.z), e.nx, e.ny, e.dx, e.dx, { janela: "nenhuma", plano: false });
      let s = 0, imax = 0; for (let i = 0; i < p.C.length; i++) { s += p.C[i]; if (p.C[i] > p.C[imax]) imax = i; }
      console.log(JSON.stringify({ soma: s * p.dqx * p.dqy, pico: 2 * p.C[imax] * p.dqx * p.dqy, qx: (imax % p.NX) * p.dqx, linha: Math.floor(imax / p.NX) }));""",
              {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "dx": dx})
    assert js["soma"] == pytest.approx(A * A / 2, rel=1e-10)
    assert js["pico"] == pytest.approx(A * A / 2, rel=1e-10)                     # os dois picos ±q somam A²/2
    assert js["linha"] == 0 and js["qx"] == pytest.approx(2 * np.pi / (per * dx)) or js["qx"] == pytest.approx(2 * np.pi / dx - 2 * np.pi / (per * dx))


@pytest.mark.parametrize("H", [0.3, 0.6, 0.9])
def test_hurst_de_ruido_autoafim(H):
    ny, nx = 256, 512
    hs = []
    for seed in range(3):
        z = autoafim(ny, nx, H, seed=seed)
        r = node("""const r = P.resumirPSD(Float64Array.from(e.z), e.nx, e.ny, 0.2, 0.2, { janela: "hann", q_a: 0.3, q_b: 6 });
          console.log(JSON.stringify([r.hurst, r.inclinacao, r.anisotropia]));""", {"z": z.ravel().tolist(), "nx": nx, "ny": ny})
        hs.append(r[0])
        assert r[1] == pytest.approx(-2 * (r[0] + 1))
        assert 0.8 < r[2] < 1.25                                                 # isotrópica
    assert np.mean(hs) == pytest.approx(H, abs=0.06)


def test_anisotropia_plano_e_falhas():
    ny, nx = 128, 256
    sulcos = autoafim(ny, nx, 0.7, seed=2, razao_xy=6.0)                         # variação muito mais rápida em y
    iso = autoafim(ny, nx, 0.7, seed=2)
    yy, xx = np.mgrid[0:ny, 0:nx]
    inclinada = iso + 0.02 * xx - 0.05 * yy + 3.0
    furada = iso.copy()
    furada[np.random.default_rng(0).random(iso.shape) < 0.01] = np.nan
    js = node("""const f = (z, o) => P.resumirPSD(Float64Array.from(z.map((v) => (v === null ? NaN : v))), e.nx, e.ny, 0.2, 0.2, o);
      const a = f(e.iso, {}), b = f(e.inc, {}), c = f(e.sul, {}), d = f(e.fur, {});
      console.log(JSON.stringify({ an: [a.anisotropia, c.anisotropia], sq: [a.sq, b.sq, d.sq], h: [a.hurst, b.hurst, d.hurst], falhas: d.falhas,
        dC: Math.max(...a.C.map((v, i) => Math.abs(v / b.C[i] - 1))) }));""",
              {"iso": iso.ravel().tolist(), "inc": inclinada.ravel().tolist(), "sul": sulcos.ravel().tolist(),
               "fur": [None if np.isnan(v) else v for v in furada.ravel().tolist()], "nx": nx, "ny": ny})
    assert 0.7 < js["an"][0] < 1.4 and (js["an"][1] > 3 or js["an"][1] < 1 / 3)       # uma realização: dispersão estatística
    assert js["sq"][1] == pytest.approx(js["sq"][0], rel=1e-9) and js["dC"] < 1e-6      # o plano não entra no espectro
    assert js["falhas"] == pytest.approx(0.01, abs=0.004) and js["sq"][2] == pytest.approx(js["sq"][0], rel=0.03)
    assert js["h"][2] == pytest.approx(js["h"][0], abs=0.15)                     # 1 % de falhas quase não muda o Hurst


# ------------------------------------------------------------------ tools/acrescentar_psd.py (dados fictícios)

import sys  # noqa: E402

sys.path.insert(0, str(SRC.parent / "tools"))
import acrescentar_psd as ap  # noqa: E402


def test_numpy_e_javascript_dao_o_mesmo_espectro_e_parseval():
    """As duas implementações independentes (NumPy na exportação, JS na página) na mesma superfície, em grade potência
    de 2 (sem zeros a mais): mesmo C(q) radial, mesmo Sq, mesmo Hurst."""
    ny, nx, d = 128, 512, 0.088
    yy, xx = np.mgrid[0:ny, 0:nx]
    z = autoafim(ny, nx, 0.7, seed=9) * 40 + 0.01 * xx - 0.02 * yy
    py = ap.psd_radial(z, d, d)
    js = node("""const P2 = P.psd2D(Float64Array.from(e.z), e.nx, e.ny, e.d, e.d, {}), r = P.psdRadial(P2, e.d, e.d, 32), h = P.hurstDoPSD(r, 1.5, 12);
      console.log(JSON.stringify({ q: r.q, C: r.C, sq: P2.sq, H: h.H }));""", {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "d": d})
    assert js["sq"] == pytest.approx(py["sq_mm"], rel=1e-9)
    assert np.allclose(js["q"], py["q"], rtol=1e-9) and np.allclose(js["C"], py["C"], rtol=1e-7)
    assert js["H"] == pytest.approx(ap.hurst(py["q"], py["C"]), abs=1e-6) and js["H"] == pytest.approx(0.7, abs=0.1)


def test_acrescentar_psd_todos_os_pontos_e_nada_que_identifique(tmp_path):
    res = tmp_path / "Resultados"
    arquivos = []
    for trecho, rev, mps in [("Z05", "PA08", ["MP1", "MP2", "MP3"]), ("Z03", "SMA11", ["MP1", "MP2"])]:
        for k, mp in enumerate(mps):
            pasta = res / trecho / f"{trecho}_{rev}_{mp}_20010101"
            pasta.mkdir(parents=True)
            np.savez(pasta / "visualizacao.npz", SL5_previa=autoafim(64, 256, 0.6, seed=k) * 30)
            (pasta / "resumo.json").write_text(json.dumps({"dx_mm": 0.011, "H_macro": 0.61 + 0.01 * k}))
            f = np.linspace(1 / 90, 45, 4000)                                    # espectro 1D "oficial": lei de potência com H = 0,6
            (pasta / "psd_media.csv").write_text("f_por_mm,lambda_mm,PSD_mm3\n" + "\n".join(f"{x},{1 / x},{1e-3 * x ** -2.2}" for x in f))
            arquivos.append({"arquivo": pasta.name + ".laz", "trecho": trecho, "revestimento": rev, "mp": mp, "data": "20010101",
                             "pasta": str(pasta.relative_to(res)), "status": "ok", "visualizacao": True})
    (res / "projeto.json").write_text(json.dumps({"config": {"preview_step": 8}, "arquivos": arquivos}))
    chave = [{"nome_publico": "PA 1", "trecho": "Z05", "revestimento": "PA08", "mp": "MP2"},
             {"nome_publico": "SMA 1", "trecho": "Z03", "revestimento": "SMA11", "mp": "MP1"}]
    publico = {"anonimizado": True, "superficies": [{"nome": "PA 1"}, {"nome": "SMA 1"}, {"nome": "ISO 9"}]}
    novo = ap.acrescentar(publico, chave, res)
    assert [m["mp"] for m in novo["superficies"][0]["psd_medicoes"]] == ["MP1", "MP2", "MP3"]
    assert [m["mp"] for m in novo["superficies"][1]["psd_medicoes"]] == ["MP1", "MP2"]
    assert novo["superficies"][2]["psd_medicoes"] == []                       # sem par na chave: lista vazia
    m = novo["superficies"][0]["psd_medicoes"][0]
    assert set(m) == {"mp", "sq_mm", "hurst", "hurst_sl5", "q", "C", "q1d", "C1d"} and len(m["q"]) == len(m["C"]) > 20
    assert m["hurst"] == 0.61 and 0.3 < m["hurst_sl5"] < 0.9                     # hurst = H_macro oficial; o do SL5 fica à parte
    q1, c1 = np.array(m["q1d"]), np.array(m["C1d"])                              # 1D em faixas: q = 2πf, C1d = PSD/(4π)
    assert len(q1) > 30 and q1[0] >= 2 * np.pi / 90 * 0.999 and q1[-1] <= 2 * np.pi / 0.05 * 1.001
    assert np.allclose(c1, 1e-3 * (q1 / (2 * np.pi)) ** -2.2 / (4 * np.pi), rtol=0.03)
    assert np.polyfit(np.log(q1), np.log(c1), 1)[0] == pytest.approx(-(1 + 2 * 0.6), abs=0.01)
    texto = json.dumps(novo)
    for proibido in ["Z05", "Z03", "PA08", "SMA11", "2001", ".laz", "Resultados"]:
        assert proibido not in texto, proibido
    assert "psd_medicoes" not in publico["superficies"][0]                    # não altera a entrada
    with pytest.raises(SystemExit):                                           # privado dentro do repositório: recusa
        ap.main([str(tmp_path / "p.json"), "--chave", str(ap.RAIZ / "dados" / "c.csv"), "--resultados", str(res)])


def test_pacote_publico_hurst_igual_ao_h_macro_oficial_e_espectros_coerentes():
    """Alinhamento com o TextureLab (nível A): no ponto mostrado, o Hurst do pacote é o H_macro oficial, e o espectro 1D
    oficial convertido para 2D bate com o espectro 2D da superfície SL5 onde os dois valem (λ ≈ 1 a 3 mm)."""
    pacote = SRC.parent / "dados" / "superficies_publicas.json"
    if not pacote.exists():
        pytest.skip("sem o pacote público")
    d = json.loads(pacote.read_text(encoding="utf-8"))
    entrada = []
    for s in d["superficies"]:
        m = next(x for x in s["psd_medicoes"] if x["mp"] == s["mp"])
        assert m["hurst"] == pytest.approx(s["parametros"]["H_macro"], abs=6e-4), s["nome"]
        assert len(s["psd_medicoes"]) == 5 and all("q1d" in x for x in s["psd_medicoes"])
        entrada.append(m)
    exe = shutil.which("node")
    if not exe:
        pytest.skip("sem Node.js")
    r = subprocess.run([exe, "-e", "const A = require(process.argv[1] + '/atrito_psd.js'), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));"
                        "console.log(JSON.stringify(e.map((m) => A.espectro2DDe1D(m.q1d, m.C1d))));", str(SRC)],
                       input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    razoes = []
    for m, e2 in zip(entrada, json.loads(r.stdout)):
        for q in (2.0, 3.0, 5.0):
            razoes.append(np.exp(np.interp(np.log(q), np.log(e2["q"]), np.log(e2["C"])) - np.interp(np.log(q), np.log(m["q"]), np.log(m["C"]))))
    razoes = np.array(razoes)
    assert 0.7 < np.median(razoes) < 1.4 and (razoes > 0.4).all() and (razoes < 2.5).all(), (np.median(razoes), razoes.min(), razoes.max())
