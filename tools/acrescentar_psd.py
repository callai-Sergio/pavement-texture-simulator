#!/usr/bin/env python3
"""
acrescentar_psd.py – Acrescenta ao pacote PÚBLICO o espectro de potência radial C(q), o Hurst e o Sq de TODOS os
pontos de medição de cada superfície (não só o ponto mediano que vai em 3D), a partir da pasta de resultados do
TextureLab (privada) e da chave privada da anonimização.

De cada medição lê a superfície SL5 de prévia (visualizacao.npz, SL5_previa) inteira e calcula, com NumPy:
  plano de mínimos quadrados removido → janela de Hann 2D → FFT 2D → C(q_x, q_y) = Δx·Δy/(4π²·N_x·N_y)·|ĥ|²/⟨w²⟩
  (convenção de Persson: Σ C·Δq_x·Δq_y = variância) → média radial em faixas logarítmicas de |q|.
É a mesma conta de src/psd.js, escrita de forma independente (o teste compara as duas).
Hurst: inclinação de log C × log q, C ∝ q^(−2(H+1)), na faixa de q dada (padrão 1,5 a 12 mm⁻¹, λ ≈ 0,5 a 4 mm).

O pacote recebe, por superfície, "psd_medicoes": [{mp, sq_mm, hurst, q, C}] (q em 1/mm, C em mm⁴) e, no topo,
"psd_info". Só números e o rótulo do ponto (MP1…): nada que identifique o trecho.

    python tools/acrescentar_psd.py dados/superficies_publicas.json \
        --chave ../dados/chave_anonimizacao_PRIVADA.csv --resultados ../dados/<pasta de resultados>
"""
import argparse
import csv
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

from anonimizar import RAIZ  # noqa: E402

FAIXAS = 32
Q_HURST = (1.5, 12.0)


def psd_radial(z: np.ndarray, dx: float, dy: float, faixas: int = FAIXAS) -> dict:
    """z (ny × nx, mm) → {q, C, sq_mm}. NaN vira a média; plano removido; Hann; sem preenchimento com zeros."""
    z = np.array(z, dtype=np.float64)
    z[~np.isfinite(z)] = np.nanmean(z)
    ny, nx = z.shape
    jj, ii = np.mgrid[0:ny, 0:nx]
    A = np.column_stack([np.ones(z.size), (ii - (nx - 1) / 2).ravel(), (jj - (ny - 1) / 2).ravel()])
    h = z - (A @ np.linalg.lstsq(A, z.ravel(), rcond=None)[0]).reshape(ny, nx)
    sq = float(np.sqrt(np.mean(h * h)))
    w = np.outer(0.5 - 0.5 * np.cos(2 * np.pi * (np.arange(ny) + 0.5) / ny), 0.5 - 0.5 * np.cos(2 * np.pi * (np.arange(nx) + 0.5) / nx))
    C = dx * dy / (4 * np.pi ** 2 * nx * ny * np.mean(w * w)) * np.abs(np.fft.fft2(h * w)) ** 2
    qx, qy = 2 * np.pi * np.fft.fftfreq(nx, dx)[None, :], 2 * np.pi * np.fft.fftfreq(ny, dy)[:, None]
    q = np.hypot(qx, qy)
    q0, qmax = 1.5 * max(2 * np.pi / (nx * dx), 2 * np.pi / (ny * dy)), np.pi / max(dx, dy)
    bordas = np.exp(np.linspace(np.log(q0), np.log(qmax), faixas + 1))
    qs, cs = [], []
    for a, b in zip(bordas[:-1], bordas[1:]):
        m = (q >= a) & (q < b)
        if m.any():
            qs.append(float(np.sqrt(a * b)))
            cs.append(float(C[m].mean()))
    return {"q": qs, "C": cs, "sq_mm": sq}


def hurst(q, C, faixa=Q_HURST) -> float | None:
    q, C = np.asarray(q), np.asarray(C)
    m = (q >= faixa[0]) & (q <= faixa[1]) & (C > 0)
    if m.sum() < 3:
        return None
    return float(-np.polyfit(np.log(q[m]), np.log(C[m]), 1)[0] / 2 - 1)


def _arredondar(v, casas=4):
    return [float(f"{x:.{casas}g}") for x in v]


def acrescentar(publico: dict, chave: list[dict], resultados: Path) -> dict:
    projeto = json.loads((resultados / "projeto.json").read_text(encoding="utf-8"))
    passo_previa = int(projeto["config"]["preview_step"])
    trecho_de = {c["nome_publico"]: (c["trecho"], c["revestimento"]) for c in chave}
    novo = json.loads(json.dumps(publico))
    for s in novo["superficies"]:
        alvo, lista = trecho_de.get(s["nome"]), []
        for a in sorted(projeto["arquivos"], key=lambda a: a["mp"]):
            if alvo is None or (a["trecho"], a["revestimento"]) != alvo or a.get("status") != "ok" or not a.get("visualizacao"):
                continue
            pasta = resultados / a["pasta"]
            with np.load(pasta / "visualizacao.npz", allow_pickle=False) as v:
                if "SL5_previa" not in v.files:
                    continue
                z = v["SL5_previa"]
            passo = float(json.loads((pasta / "resumo.json").read_text(encoding="utf-8"))["dx_mm"]) * passo_previa
            r = psd_radial(z, passo, passo)
            h = hurst(r["q"], r["C"])
            lista.append({"mp": a["mp"], "sq_mm": round(r["sq_mm"], 4), "hurst": None if h is None else round(h, 3),
                          "q": _arredondar(r["q"]), "C": _arredondar(r["C"])})
        s["psd_medicoes"] = lista
    novo["psd_info"] = ("C(q) radial da superfície SL5 de prévia inteira, convenção de Persson (soma de C·dq² = variância), "
                        f"q em 1/mm e C em mm^4; Hurst pela inclinação entre q = {Q_HURST[0]} e {Q_HURST[1]} 1/mm")
    return novo


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pacote", type=Path, help="pacote público (é reescrito)")
    ap.add_argument("--chave", type=Path, required=True, help="CSV privado da anonimização (fora do repositório)")
    ap.add_argument("--resultados", type=Path, required=True, help="pasta de resultados do TextureLab (fora do repositório)")
    args = ap.parse_args(argv)
    for p in (args.chave.resolve(), args.resultados.resolve()):
        if RAIZ in p.parents or p == RAIZ:
            raise SystemExit(f"{p.name} é privado e não pode ficar dentro do repositório.")
    publico = json.loads(args.pacote.read_text(encoding="utf-8"))
    if not publico.get("anonimizado"):
        raise SystemExit("O pacote não é o público (anonimizado).")
    chave = list(csv.DictReader(args.chave.open(encoding="utf-8")))
    novo = acrescentar(publico, chave, args.resultados.resolve())
    args.pacote.write_text(json.dumps(novo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for s in novo["superficies"]:
        print(f"{s['nome']:8s} " + "  ".join(f"{m['mp']} H={m['hurst']} Sq={m['sq_mm']}" for m in s["psd_medicoes"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
