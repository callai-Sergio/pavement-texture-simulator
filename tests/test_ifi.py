"""
test_ifi.py – Curva IFI (src/ifi.js) rodando em Node.js, contra as fórmulas escritas em Python e um caso feito à mão.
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
    pre = "const I = require(process.argv[1] + '/ifi.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_caso_a_mao_e_formulas():
    # MPD = 1 mm → Sp = 103,9 km/h; BPN = 60 → FR60 = 60·e^(−50/103,9) = 37,08; F60 = 0,056 + 0,008·37,08 = 0,3527
    r = node("""const c = I.curvaIFI(1.0, 60); console.log(JSON.stringify({ sp: c.sp, F60: c.F60, em60: c.pontos.find((p) => p[0] === 60)[1],
      em10: c.pontos.find((p) => p[0] === 10)[1], pontos: c.pontos, alt: I.curvaIFI(1.0, 60, { A: 0.0436, B: 0.0095 }).F60 }));""", {})
    assert r["sp"] == pytest.approx(103.9) and r["F60"] == pytest.approx(0.3527, abs=2e-4)
    assert r["em60"] == pytest.approx(r["F60"]) and r["em10"] == pytest.approx(r["F60"] * np.exp(50 / 103.9))
    s = np.array([p[0] for p in r["pontos"]])
    assert np.allclose([p[1] for p in r["pontos"]], r["F60"] * np.exp((60 - s) / r["sp"]), rtol=1e-12)
    assert r["alt"] == pytest.approx(0.0436 + 0.0095 * 60 * np.exp(-50 / 103.9))


def test_tendencias():
    r = node("""console.log(JSON.stringify({ liso: I.curvaIFI(0.4, 60), aspero: I.curvaIFI(1.4, 60), mais: I.curvaIFI(0.4, 80).F60 }));""", {})
    liso, aspero = r["liso"], r["aspero"]
    assert aspero["sp"] > liso["sp"] and aspero["F60"] > liso["F60"] and r["mais"] > liso["F60"]     # mais macrotextura: atrito cai menos com a velocidade
    queda = lambda c: c["pontos"][-1][1] / c["pontos"][0][1]
    assert queda(aspero) > queda(liso)
    assert all(b[1] < a[1] for a, b in zip(liso["pontos"], liso["pontos"][1:]))                      # sempre decrescente
