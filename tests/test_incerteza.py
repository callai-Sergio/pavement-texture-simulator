"""
test_incerteza.py – Monte Carlo (src/incerteza.js) rodando em Node.js.

  - a banda colapsa quando as entradas têm variância zero;
  - semente fixa: mesmo resultado; outra semente: outro sorteio;
  - percentis iguais aos do NumPy nos mesmos valores;
  - sorteio uniforme dentro da faixa, com média e desvio certos;
  - cantos: todas as 2^k combinações; para função monótona, a banda dos cantos contém a de 5–95 %.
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
    pre = "const M = require(process.argv[1] + '/incerteza.js'); const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_banda_colapsa_com_variancia_zero_e_semente_fixa():
    r = node("""const f = (p) => p.E * 2 + Math.sin(p.t);
      const z = M.monteCarlo(f, { E: [3, 3], t: [0.1, 0.1] }, 200, 7), a = M.monteCarlo(f, { E: [2.5, 3.6], t: [0.1, 0.13] }, 200, 7),
        b = M.monteCarlo(f, { E: [2.5, 3.6], t: [0.1, 0.13] }, 200, 7), c = M.monteCarlo(f, { E: [2.5, 3.6], t: [0.1, 0.13] }, 200, 8);
      console.log(JSON.stringify({ z: [z.p5, z.mediana, z.p95, z.canto_min, z.canto_max], igual: JSON.stringify(a.valores) === JSON.stringify(b.valores),
        outra: JSON.stringify(a.valores) !== JSON.stringify(c.valores), a: [a.p5, a.mediana, a.p95, a.canto_min, a.canto_max], valores: a.valores }));""", {})
    assert r["z"] == pytest.approx([6 + np.sin(0.1)] * 5, rel=1e-15)             # variância zero: banda colapsa
    assert r["igual"] and r["outra"]
    p5, med, p95, cmin, cmax = r["a"]
    assert [p5, med, p95] == pytest.approx(np.percentile(r["valores"], [5, 50, 95]).tolist(), rel=1e-12)
    assert cmin <= p5 < med < p95 <= cmax                                        # função monótona: os cantos contêm a banda
    assert cmin == pytest.approx(5 + np.sin(0.1)) and cmax == pytest.approx(7.2 + np.sin(0.13))


def test_sorteio_uniforme_e_cantos():
    r = node("""const a = M.amostrarUniforme({ x: [2, 6], y: [-1, 1] }, 20000, 3);
      console.log(JSON.stringify({ x: a.map((o) => o.x), y: a.map((o) => o.y), cantos: M.cantosDaFaixa({ a: [0, 1], b: [10, 20], c: [5, 6] }),
        p: [M.percentil([4, 1, 3, 2], 50), M.percentil([1, 2, 3, 4, 5], 5), M.percentil([7], 95), M.percentil([1, NaN, 3], 50)] }));""", {})
    x, y = np.array(r["x"]), np.array(r["y"])
    assert x.min() >= 2 and x.max() < 6 and y.min() >= -1 and y.max() < 1
    assert x.mean() == pytest.approx(4, abs=0.03) and x.std() == pytest.approx(4 / np.sqrt(12), abs=0.02)
    assert abs(np.corrcoef(x, y)[0, 1]) < 0.03                                   # parâmetros independentes
    assert len(r["cantos"]) == 8 and len({json.dumps(c, sort_keys=True) for c in r["cantos"]}) == 8
    assert r["p"] == pytest.approx([2.5, 1.2, 7, 2])
