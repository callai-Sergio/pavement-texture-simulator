"""
test_gerar.py – Página do simulador (tools/gerar.py) e modelos em JavaScript (src/agua.js, src/borracha.js).

Usa um pacote sintético mínimo. O teste da página abre o HTML no Chrome sem interface e é pulado se não
houver Chrome; os modelos de água e borracha rodam em Node.js e são conferidos contra NumPy/SciPy.
"""
import base64
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import gerar  # noqa: E402


def pacote_sintetico(anonimizado=True, n=2, forma=(30, 113)) -> dict:
    rng = np.random.default_rng(0)
    sups = []
    for i in range(1, n + 1):
        q = np.clip(np.round(rng.normal(0, 300, forma)), -32767, 32767).astype("<i2")
        s = {"nome": f"SMA {i}", "tipo": "SMA", "mp": f"MP{i}", "nx": forma[1], "ny": forma[0], "passo_mm": 0.176,
             "escala_um": 1.0, "frac_invalidos": 0.0, "z_b64": base64.b64encode(q.tobytes()).decode("ascii"),
             "parametros": {"MPD": 0.5 + i / 10, "SL5_Ssk": None}, "perfis": {}}
        sups.append(s)
    return {"formato": "texturelab-superficies", "versao_formato": 1, "anonimizado": anonimizado,
            "projeto": "TextureLab 9.9", "versao_nucleo": "9.9.9", "cadeia": "SL5", "superficies": sups}


def test_html_autonomo(tmp_path):
    pk = tmp_path / "p.json"
    pk.write_text(json.dumps(pacote_sintetico()))
    saida = tmp_path / "sim.html"
    assert gerar.main([str(pk), "-o", str(saida)]) == 0
    html = saida.read_text(encoding="utf-8")
    assert "{{" not in html.split('id="dados">')[0]                   # nenhuma marca do modelo sobrou
    assert not re.search(r'<script[^>]+src=|<link[^>]+href=', html)   # nada carregado de fora
    dados = json.loads(re.search(r'<script type="application/json" id="dados">(.*?)</script>', html, re.S).group(1))
    assert dados["versao_nucleo"] == "9.9.9" and [s["nome"] for s in dados["superficies"]] == ["SMA 1", "SMA 2"]


def test_recusa_pacote_nao_anonimizado(tmp_path):
    pk = tmp_path / "p.json"
    pk.write_text(json.dumps(pacote_sintetico(anonimizado=False)))
    with pytest.raises(SystemExit):
        gerar.main([str(pk), "-o", str(tmp_path / "x.html")])
    assert gerar.main([str(pk), "-o", str(tmp_path / "x.html"), "--permitir-nomes-reais"]) == 0


def test_pagina_abre_no_chrome(tmp_path):
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        pytest.skip("sem Chrome para abrir a página")
    pk = tmp_path / "p.json"
    pk.write_text(json.dumps(pacote_sintetico()))
    saida = tmp_path / "sim.html"
    gerar.main([str(pk), "-o", str(saida)])
    r = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--use-angle=swiftshader",
                        "--enable-unsafe-swiftshader", "--virtual-time-budget=5000", "--dump-dom",
                        f"file://{saida}?lang=en"], capture_output=True, text=True, timeout=120,
                       cwd=tmp_path)
    estado = re.search(r'data-estado="([^"]*)"', r.stdout)
    assert estado, "a página não terminou de iniciar"
    assert estado.group(1) in ("ok", "sem-webgl"), re.search(r'id="erro"[^>]*>([^<]*)', r.stdout).group(1)
    assert "SMA 1" in r.stdout and "Measurement point MP1" in r.stdout


# ------------------------------------------------------------------ modelo de água (agua.js) contra NumPy

AGUA_JS = Path(__file__).resolve().parent.parent / "src" / "agua.js"

_NODE = """
const a = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const z = Float32Array.from(e.z), classe = a.classificarAgua(z, e.nx, e.ny, e.nivel);
const retida = a.preencherBacias(z, e.nx, e.ny);
console.log(JSON.stringify({classe: Array.from(classe), retida: Array.from(retida),
  nivel: a.resumirAgua(z, e.nivel, classe), bacias: a.resumirAgua(z, retida, null)}));
"""


def _agua_js(z: np.ndarray, nivel: float) -> dict:
    node = shutil.which("node")
    if not node:
        pytest.skip("sem Node.js para rodar agua.js")
    entrada = json.dumps({"z": z.ravel().tolist(), "nx": z.shape[1], "ny": z.shape[0], "nivel": nivel})
    r = subprocess.run([node, "-e", _NODE, str(AGUA_JS)], input=entrada, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def _superficie_teste(seed=3, forma=(40, 90)) -> np.ndarray:
    """Relevo suave com bacias fechadas, em float32 (o que a página usa)."""
    rng = np.random.default_rng(seed)
    z = rng.normal(0, 1, forma)
    for _ in range(6):                                                # suaviza: média com os 4 vizinhos
        z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    return (z / z.std() * 0.4).astype(np.float32)


def test_agua_por_nivel_bate_com_numpy():
    ndimage = pytest.importorskip("scipy.ndimage")
    z, nivel = _superficie_teste(), 0.05
    js = _agua_js(z, nivel)
    molhado = z < np.float32(nivel)
    rotulos, _ = ndimage.label(molhado)                               # vizinhança de 4 (padrão do SciPy)
    na_borda = np.unique(np.concatenate([rotulos[0], rotulos[-1], rotulos[:, 0], rotulos[:, -1]]))
    ligada = molhado & np.isin(rotulos, na_borda[na_borda > 0])
    esperado = np.where(ligada, 1, np.where(molhado, 2, 0))
    assert (esperado == 2).any() and (esperado == 1).any()            # o caso tem os dois tipos de poça
    assert np.array_equal(np.array(js["classe"]).reshape(z.shape), esperado)

    prof = np.clip(np.float64(nivel) - z.astype(np.float64), 0, None) * molhado
    r = js["nivel"]
    assert r["lamina_mm"] == pytest.approx(prof.mean(), rel=1e-5)
    assert r["fracao_molhada"] == pytest.approx(molhado.mean())
    assert r["lamina_presa_mm"] == pytest.approx((prof * (esperado == 2)).mean(), rel=1e-5)
    assert r["fracao_volume_presa"] == pytest.approx((prof * (esperado == 2)).sum() / prof.sum(), rel=1e-5)
    assert r["profundidade_max_mm"] == pytest.approx(prof.max(), rel=1e-5)


def test_agua_retida_bate_com_relaxacao():
    """Preenchimento de bacias contra a definição: menor cota w >= z, igual a z na borda,
    em que todo ponto interno tem um vizinho com w menor ou igual (iteração até o ponto fixo)."""
    z = _superficie_teste(seed=5)
    js = _agua_js(z, 0.0)
    w = np.full(z.shape, np.inf, dtype=np.float32)
    w[0], w[-1], w[:, 0], w[:, -1] = z[0], z[-1], z[:, 0], z[:, -1]
    for _ in range(z.size):
        viz = np.full(z.shape, np.inf, dtype=np.float32)
        viz[1:] = np.minimum(viz[1:], w[:-1]); viz[:-1] = np.minimum(viz[:-1], w[1:])
        viz[:, 1:] = np.minimum(viz[:, 1:], w[:, :-1]); viz[:, :-1] = np.minimum(viz[:, :-1], w[:, 1:])
        novo = np.minimum(w, np.maximum(z, viz))
        if np.array_equal(novo, w):
            break
        w = novo
    retida = np.array(js["retida"], dtype=np.float32).reshape(z.shape)
    assert (w > z).mean() > 0.02                                      # o caso tem bacias fechadas
    assert np.array_equal(retida, w)
    assert js["bacias"]["lamina_mm"] == pytest.approx(float((w.astype(np.float64) - z).mean()), rel=1e-5)
    assert js["bacias"]["fracao_volume_presa"] == pytest.approx(1.0)


def test_agua_bacia_simples():
    """Tigela com borda em 1 mm e fundo em 0: retém 1 mm no interior; no nível 0,5 a água fica presa."""
    z = np.ones((7, 9), dtype=np.float32)
    z[1:-1, 1:-1] = 0
    js = _agua_js(z, 0.5)
    assert np.all(np.array(js["retida"]) == 1)
    assert js["bacias"]["lamina_mm"] == pytest.approx(35 / 63) and js["bacias"]["profundidade_max_mm"] == 1
    classe = np.array(js["classe"]).reshape(z.shape)
    assert np.all(classe[1:-1, 1:-1] == 2) and classe.sum() == 2 * 35
    assert js["nivel"]["fracao_volume_presa"] == 1 and js["nivel"]["profundidade_max_mm"] == pytest.approx(0.5)


# ------------------------------------------------------------------ contato de Winkler (borracha.js) contra NumPy

BORRACHA_JS = AGUA_JS.with_name("borracha.js")

_NODE_BORRACHA = """
const b = require(process.argv[1]), e = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const z = Float32Array.from(e.z), prep = b.prepararContato(Float32Array.from(z).sort());
console.log(JSON.stringify(e.casos.map(([pressao, k]) => {
  const c = b.cotaDaBorracha(prep, pressao / k);
  return b.resumirContato(z, c, k);
})));
"""


def test_contato_de_winkler_bate_com_numpy():
    node = shutil.which("node")
    if not node:
        pytest.skip("sem Node.js para rodar borracha.js")
    optimize = pytest.importorskip("scipy.optimize")
    z = _superficie_teste(seed=7).astype(np.float64)                  # float32 exato em float64
    casos = [(0.0, 2.0), (0.05, 2.0), (0.3, 2.0), (0.3, 0.2), (1.0, 5.0), (1.0, 0.1)]
    entrada = json.dumps({"z": z.ravel().tolist(), "casos": casos})
    r = subprocess.run([node, "-e", _NODE_BORRACHA, str(BORRACHA_JS)], input=entrada, capture_output=True,
                       text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    for (pressao, k), js in zip(casos, json.loads(r.stdout)):
        # Referência: raiz de pressão_média(c) − pressão por um método independente (Brent).
        media = lambda c: k * np.clip(z - c, 0, None).mean()          # noqa: E731
        c = z.max() if pressao == 0 else optimize.brentq(lambda c: media(c) - pressao, z.min() - 20, z.max())
        pen = np.clip(z - c, 0, None)
        assert js["cota_mm"] == pytest.approx(c, abs=1e-6)
        assert js["pressao_media_MPa"] == pytest.approx(pressao, abs=1e-6)   # equilíbrio de força
        assert js["fracao_contato"] == pytest.approx((z > c).mean(), abs=2 / z.size)
        assert js["penetracao_max_mm"] == pytest.approx(pen.max(), abs=1e-6)
        assert js["pressao_max_MPa"] == pytest.approx(k * pen.max(), abs=1e-5)
        assert js["vazio_mm"] == pytest.approx(np.clip(c - z, 0, None).mean(), abs=1e-6)
    cheio = json.loads(r.stdout)[-1]                                  # 1 MPa com k = 0,1: contato total
    assert cheio["fracao_contato"] == 1 and cheio["vazio_mm"] == 0


# ------------------------------------------------------------------ aba Borracha: geometria do pneu e página

PNEU_JS = Path(__file__).resolve().parent.parent / "src" / "pneu.js"


def test_geometria_da_pegada():
    node = shutil.which("node")
    if not node:
        pytest.skip("sem Node.js para rodar pneu.js")
    corpo = ("const p = require(process.argv[1]);"
             "console.log(JSON.stringify({carro: p.pegada(4, 0.22, 205), caminhao: p.pegada(30, 0.8, 295),"
             " dobro: p.pegada(4, 0.44, 205), zero: p.pegada(4, 0, 205), plano: p.achatamento(316, 0),"
             " cheio: p.achatamento(300, 1e6)}));")
    r = subprocess.run([node, "-e", corpo, str(PNEU_JS)], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    d = json.loads(r.stdout)
    assert d["carro"]["area_mm2"] == pytest.approx(4000 / 0.22)                     # A = F / p
    assert d["carro"]["comprimento_mm"] == pytest.approx(4000 / 0.22 / 205)
    assert d["caminhao"]["area_mm2"] == pytest.approx(37500)
    assert d["dobro"]["area_mm2"] == pytest.approx(d["carro"]["area_mm2"] / 2)       # o dobro da pressão, metade da pegada
    assert np.isfinite(d["zero"]["area_mm2"])                                        # pressão nula não dá pegada infinita
    assert d["plano"] == 0 and d["cheio"] == pytest.approx(300)                      # chassi nunca passa do raio


def test_aba_borracha_no_chrome(tmp_path):
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        pytest.skip("sem Chrome para abrir a página")
    pk = tmp_path / "p.json"
    pk.write_text(json.dumps(pacote_sintetico()))
    saida = tmp_path / "sim.html"
    gerar.main([str(pk), "-o", str(saida)])
    for query, esperado in [("aba=borracha", "solved in"), ("aba=borracha&modelo=winkler&preset=caminhao", "Nominal footprint")]:
        r = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--use-angle=swiftshader",
                            "--enable-unsafe-swiftshader", "--virtual-time-budget=8000", "--dump-dom",
                            f"file://{saida}?lang=en&{query}"], capture_output=True, text=True, timeout=120, cwd=tmp_path)
        assert re.search(r'data-estado="(ok|sem-webgl)"', r.stdout), query
        assert re.search(r'id="erro"[^>]*hidden', r.stdout), re.search(r'id="erro"[^>]*>([^<]*)', r.stdout)
        assert esperado in r.stdout, query
