"""
test_aquaplanagem.py – Velocidade de aquaplanagem (src/aquaplanagem.js, Gallaway et al. 1979) rodando em Node.js.

A equação é reescrita aqui em Python, nas unidades originais (mph, psi, 1/32 pol, pol), e comparada com a do
JavaScript (que converte de/para km/h, kPa e mm). Mais: um caso calculado à mão e as tendências físicas.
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
    pre = "const A = require(process.argv[1] + '/aquaplanagem.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def gallaway_mph(sd, p_psi, td_32, wd_in, txd_in):
    a = max(10.409 / wd_in ** 0.06 + 3.507, (28.952 / wd_in ** 0.06 - 7.817) * txd_in ** 0.14)
    return sd ** 0.04 * p_psi ** 0.3 * (td_32 + 1) ** 0.06 * a


def test_caso_calculado_a_mao():
    # 24 psi, sulco 10/32 pol, lâmina 0,1 pol, textura 0,04 pol, 10 % → A = 16,19; V = 1,0965·2,594·1,155·16,19 ≈ 53,2 mph
    assert gallaway_mph(10, 24, 10, 0.1, 0.04) == pytest.approx(53.2, abs=0.2)
    v = node("console.log(A.velocidadeAquaplanagem(24 * A.KPA_POR_PSI, 10 / 32 * 25.4, 2.54, 1.016));", {})
    assert v == pytest.approx(53.2 * 1.609344, abs=0.4)


def test_igual_a_equacao_original_numa_grade_de_casos():
    casos = [(p, td, wd, txd) for p in (20, 26, 32, 40) for td in (2, 5, 10) for wd in (0.02, 0.08, 0.2, 0.4) for txd in (0.01, 0.03, 0.06)]
    entrada = {"c": [[p * 6.894757, td / 32 * 25.4, wd * 25.4, txd * 25.4] for p, td, wd, txd in casos]}
    js = node("console.log(JSON.stringify(e.c.map((c) => A.velocidadeAquaplanagem(...c))));", entrada)
    py = [gallaway_mph(10, *c) * 1.609344 for c in casos]
    assert np.allclose(js, py, rtol=1e-9)


def test_tendencias_e_textura_pelo_mpd():
    r = node("""
      const v = (p, s, l, t) => A.velocidadeAquaplanagem(p, s, l, t);
      console.log(JSON.stringify({ base: v(220, 4, 2, 1), pressao: v(300, 4, 2, 1), sulco: v(220, 8, 2, 1),
        agua: v(220, 4, 6, 1), textura: v(220, 4, 2, 1.5), etd: A.texturaPeloMPD(1.0) }));
    """, {})
    assert r["pressao"] > r["base"] and r["sulco"] > r["base"] and r["textura"] > r["base"] and r["agua"] < r["base"]
    assert r["etd"] == pytest.approx(1.0)                 # ISO 13473-1: ETD = 0,2 + 0,8·MPD
    assert 60 < r["base"] < 130                           # ordem de grandeza conhecida para pneus de carro
