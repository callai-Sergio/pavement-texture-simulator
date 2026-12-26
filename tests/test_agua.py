"""
test_agua.py – Perfil da água (src/agua.js, perfilDaAgua) rodando em Node.js.

  - modo nível: o topo da água é o nível onde o ponto está molhado (ligada ou presa) e o próprio pavimento onde fica seco;
    a classe da linha é a da análise 2D;
  - modo retida: o topo é a cota da água retida e tudo o que está molhado conta como preso.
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
    pre = ("const A = require(process.argv[1] + '/agua.js');\n"
           "const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n")
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def superficie(nx=40, ny=30, semente=3):
    rng = np.random.default_rng(semente)
    return rng.normal(size=(ny, nx)).cumsum(axis=1).cumsum(axis=0) * 0.01


def test_perfil_no_modo_nivel():
    z, nivel, j = superficie(), 0.0, 17
    ny, nx = z.shape
    r = node("""const z = Float32Array.from(e.z), c = A.classificarAgua(z, e.nx, e.ny, e.nivel), p = A.perfilDaAgua(z, e.nx, e.j, e.nivel, c);
      console.log(JSON.stringify({ topo: Array.from(p.topo), classe: Array.from(p.classe), cl: Array.from(c.subarray(e.j * e.nx, (e.j + 1) * e.nx)),
        z: Array.from(p.z), f: p.fracao_molhada }));""", {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "nivel": nivel, "j": j})
    linha = z[j].astype(np.float32)
    molhado = linha < nivel
    assert np.allclose(r["z"], linha)
    assert np.array_equal(np.array(r["classe"]), np.where(molhado, r["cl"], 0))
    assert np.allclose(r["topo"], np.where(molhado, nivel, linha))
    assert r["f"] == pytest.approx(molhado.mean())
    assert 0 < r["f"] < 1                                                  # o caso de teste tem trechos secos e molhados


def test_perfil_no_modo_retida():
    z, j = superficie(semente=7), 5
    ny, nx = z.shape
    r = node("""const z = Float32Array.from(e.z), cota = A.preencherBacias(z, e.nx, e.ny), p = A.perfilDaAgua(z, e.nx, e.j, cota, null);
      console.log(JSON.stringify({ topo: Array.from(p.topo), classe: Array.from(p.classe), cota: Array.from(cota.subarray(e.j * e.nx, (e.j + 1) * e.nx)) }));""",
             {"z": z.ravel().tolist(), "nx": nx, "ny": ny, "j": j})
    linha, cota = z[j].astype(np.float32), np.array(r["cota"])
    molhado = cota > linha
    assert np.allclose(r["topo"], np.where(molhado, cota, linha))
    assert np.array_equal(np.array(r["classe"]), np.where(molhado, 2, 0))   # PRESA
