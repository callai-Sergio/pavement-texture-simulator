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

ALINHAMENTO COM O TEXTURELAB. O Hurst gravado em "hurst" é o H_macro OFICIAL do TextureLab (resumo.json), e vai junto o
espectro 1D oficial dele (psd_media.csv: Welch no sentido da via, linhas na resolução nativa, SEM filtro), reduzido a
faixas logarítmicas: "q1d" = 2π·f (1/mm) e "C1d" = PSD/(4π) (mm³), de modo que ∫ C1d dq de −∞ a +∞ = variância.
O Hurst da inclinação do espectro 2D da superfície SL5 fica em "hurst_sl5", só para comparação: método, filtro e faixa
de comprimentos de onda são outros, e os dois não coincidem.

O pacote recebe, por superfície, "psd_medicoes": [{mp, sq_mm, hurst, hurst_sl5, q, C, q1d, C1d}] (q em 1/mm, C em mm⁴)
e, no topo, "psd_info". Só números e o rótulo do ponto (MP1…): nada que identifique o trecho.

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
FAIXAS_1D = 48
LAMBDA_1D_MM = (0.05, 90.0)                      # do espectro 1D oficial: do corte de ruído (0,05 mm) ao segmento de Welch


def espectro_1d_oficial(pasta: Path, faixas: int = FAIXAS_1D) -> dict | None:
    """psd_media.csv do TextureLab (f_por_mm, lambda_mm, PSD_mm3; PSD de um lado em frequência) → {q1d, C1d} em faixas
    logarítmicas (média do PSD em cada faixa), com C1d = PSD/(4π): espectro de dois lados em número de onda angular."""
    arq = pasta / "psd_media.csv"
    if not arq.exists():
        return None
    linhas = list(csv.DictReader(arq.open(encoding="utf-8")))
    f = np.array([float(l["f_por_mm"]) for l in linhas])
    P = np.array([float(l["PSD_mm3"]) for l in linhas])
    m = (f >= 1 / LAMBDA_1D_MM[1]) & (f <= 1 / LAMBDA_1D_MM[0]) & (P > 0)
    f, P = f[m], P[m]
    if f.size < 10:
        return None
    bordas = np.exp(np.linspace(np.log(f.min()), np.log(f.max()) + 1e-12, faixas + 1))
    q, C = [], []
    for a, b in zip(bordas[:-1], bordas[1:]):
        k = (f >= a) & (f < b)
        if k.any():
            q.append(float(2 * np.pi * np.exp(np.mean(np.log(f[k])))))
            C.append(float(P[k].mean() / (4 * np.pi)))
    return {"q1d": q, "C1d": C}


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
            resumo = json.loads((pasta / "resumo.json").read_text(encoding="utf-8"))
            passo = float(resumo["dx_mm"]) * passo_previa
            r = psd_radial(z, passo, passo)
            h = hurst(r["q"], r["C"])
            oficial = resumo.get("H_macro")
            item = {"mp": a["mp"], "sq_mm": round(r["sq_mm"], 4),
                    "hurst": round(float(oficial), 3) if isinstance(oficial, (int, float)) and np.isfinite(oficial) else None,
                    "hurst_sl5": None if h is None else round(h, 3),
                    "q": _arredondar(r["q"]), "C": _arredondar(r["C"])}
            e1 = espectro_1d_oficial(pasta)
            if e1:
                item.update({"q1d": _arredondar(e1["q1d"]), "C1d": _arredondar(e1["C1d"])})
            lista.append(item)
        s["psd_medicoes"] = lista
    novo["psd_info"] = ("hurst = H_macro oficial do TextureLab (PSD 1D no sentido da via, sem filtro); q1d, C1d = esse espectro 1D "
                        "em faixas (q = 2*pi*f em 1/mm, C1d = PSD/(4*pi) em mm^3); q, C = espectro 2D radial da superfície SL5 "
                        "(convenção de Persson, mm^4) e hurst_sl5 = Hurst da inclinação dele entre q = "
                        f"{Q_HURST[0]} e {Q_HURST[1]} 1/mm, só para comparação")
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
