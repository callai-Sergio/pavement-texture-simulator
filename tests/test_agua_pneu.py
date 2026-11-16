"""
test_agua_pneu.py – Água sob o pneu (src/agua_pneu.js) rodando em Node.js.

  - o tempo para secar é o inverso exato do filme espremido do pêndulo (h(t_s) = h_crit);
  - as manchas de contato são as componentes conexas (vizinhança de 4) do SciPy;
  - limites: passagem instantânea → nada seco; passagem infinita → todo o contato seco; carga na água = (V/Vp)², 1 em Vp.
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
    pre = ("const A = require(process.argv[1] + '/agua_pneu.js'), P = require(process.argv[1] + '/pendulo.js');\n"
           "const e = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n")
    r = subprocess.run([exe, "-e", pre + corpo, str(SRC)], input=json.dumps(entrada), capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def test_tempo_para_secar_e_o_inverso_do_filme_espremido():
    casos = [(0.5, 0.002, 2.5, 3.0), (2.0, 0.001, 0.4, 0.8), (0.05, 0.002, 0.1, 5.0)]
    r = node("""console.log(JSON.stringify(e.c.map(([h0, hc, p, b]) => {
      const t = A.tempoParaSecar(h0, hc, p, b, 1e-9); return P.filmeEspremido(h0, p, t, b, 1e-9); })));""", {"c": casos})
    assert np.allclose(r, [c[1] for c in casos], rtol=1e-9)
    assert node("console.log(A.tempoParaSecar(0.001, 0.002, 1, 1));", {}) == 0      # filme já mais fino que a microtextura


def test_manchas_iguais_as_componentes_conexas_do_scipy():
    from scipy import ndimage
    rng = np.random.default_rng(4)
    p = np.where(rng.random((24, 40)) > 0.62, rng.random((24, 40)) + 0.1, 0.0)
    r = node("""const m = A.manchasDeContato(Float64Array.from(e.p), 40, 24);
      console.log(JSON.stringify({ n: m.manchas.length, rot: Array.from(m.rotulo), cel: m.manchas.map((x) => x.celulas),
        pm: m.manchas.map((x) => x.p_media), col: m.manchas.map((x) => x.colunas) }));""", {"p": p.ravel().tolist()})
    rot_sp, n_sp = ndimage.label(p > 0)
    assert r["n"] == n_sp
    rot = np.array(r["rot"]).reshape(24, 40)
    for k in range(r["n"]):                                    # mesma partição (os números dos rótulos podem diferir)
        mask = rot == k
        assert len(np.unique(rot_sp[mask])) == 1 and (rot_sp == rot_sp[mask][0]).sum() == mask.sum() == r["cel"][k]
        assert r["pm"][k] == pytest.approx(p[mask].mean())
        assert r["col"][k] == np.ptp(np.nonzero(mask)[1]) + 1


def test_limites_de_seco_molhado_e_carga_na_agua():
    rng = np.random.default_rng(1)
    p = np.where(rng.random((16, 32)) > 0.7, 2.0, 0.0).ravel().tolist()
    r = node("""
      const s = (T) => A.contatoSecoMolhado(Float64Array.from(e.p), 32, 16, { dx: 0.4, h0: 1, hcrit: 0.002, T, eta: 1e-9 });
      console.log(JSON.stringify({ zero: s(0), inf: s(1e9), meio: s(1e-6),
        c0: A.cargaNaAgua(0, 90), cvp: A.cargaNaAgua(90, 90), cmeio: A.cargaNaAgua(45, 90), cacima: A.cargaNaAgua(120, 90) }));
    """, {"p": p})
    contato = np.mean(np.array(p) > 0)
    assert r["zero"]["fracao_seca"] == 0 and r["zero"]["fracao_contato"] == pytest.approx(contato)
    assert r["inf"]["fracao_seca"] == pytest.approx(contato)
    assert 0 <= r["meio"]["fracao_seca"] <= contato
    assert (r["c0"], r["cvp"], r["cmeio"], r["cacima"]) == (0, 1, 0.25, 1)
