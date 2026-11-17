"""Figuras do estudo (PLANO.md, Etapa 6). Por ora: figura 1 (exemplo das famílias), Etapa 2."""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from dados import PASSO_MM, medicoes, recortes
from familias import s1, s2, s3
from grandezas import espectro_radial, momentos
from preparo import preparar

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEMENTE_MESTRA = 20261117
CHAVE_FIGURA = 102                  # spawn_key próprio das figuras (100 controle, 101 piloto)


def commit():
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=AQUI, capture_output=True,
                              text=True).stdout.strip()
    except Exception:
        return "?"


def figura1(nome="SMA 5", mp=1, pos=0, dado="F"):
    m = next(x for x in medicoes() if x.nome == nome and x.mp == mp)
    fig, eixos = plt.subplots(4, 4, figsize=(13, 13))
    info = []
    for lin, banda in enumerate(("B1", "B2")):
        q = dict(recortes(m, dado, banda))[pos]
        z0, frac = preparar(q)
        rng = np.random.default_rng(np.random.SeedSequence(SEMENTE_MESTRA, spawn_key=(CHAVE_FIGURA, lin)))
        x3, it3, err3, _ = s3(z0, rng)
        fam = {"S0 real": z0, "S1 invertida": s1(z0), "S2 fases aleatórias": s2(z0, rng), "S3 IAAFT": x3}
        lim = np.percentile(np.abs(z0), 99.5)
        ext = [0, z0.shape[1] * PASSO_MM, 0, z0.shape[0] * PASSO_MM]
        for col, (rot, z) in enumerate(fam.items()):
            ax = eixos[2 * lin, col]
            ax.imshow(z, cmap="gray", vmin=-lim, vmax=lim, extent=ext, origin="lower")
            sq, ssk, sku = momentos(z)
            ax.set_title(f"{banda} · {rot}\nSq {sq:.3f} mm · Ssk {ssk:.2f} · Sku {sku:.1f}", fontsize=9)
            ax.set_xlabel("via (mm)", fontsize=8)
            ax.tick_params(labelsize=7)
        ax = eixos[2 * lin + 1, 0]
        bordas = np.linspace(-lim * 1.6, lim * 1.6, 81)
        for rot, z in fam.items():
            ax.hist(z.ravel(), bordas, histtype="step", density=True, label=rot)
        ax.set_title(f"{banda} · histogramas das alturas", fontsize=9)
        ax.set_xlabel("z (mm)", fontsize=8)
        ax.legend(fontsize=7)
        ax = eixos[2 * lin + 1, 1]
        for rot, z in fam.items():
            qq, C = espectro_radial(z, PASSO_MM)
            ax.loglog(qq, C, label=rot, lw=1)
        ax.set_title(f"{banda} · espectro radial (32 faixas)", fontsize=9)
        ax.set_xlabel("q (rad/mm)", fontsize=8)
        ax.set_ylabel("C(q) (mm⁴)", fontsize=8)
        ax.legend(fontsize=7)
        ax = eixos[2 * lin + 1, 2]
        ax.imshow(q - q.mean(), cmap="gray", extent=ext, origin="lower")
        ax.set_title(f"{banda} · recorte antes do preparo", fontsize=9)
        ax = eixos[2 * lin + 1, 3]
        ax.axis("off")
        txt = (f"{banda}\nvariância na parte suave (Moisan): {100 * frac:.1f} %\n"
               f"S3: {it3} iterações, erro do espectro {err3:.2e}")
        ax.text(0, 0.5, txt, fontsize=9, va="center")
        info.append(dict(banda=banda, frac_suave=frac, s3_iter=it3, s3_erro=err3, Ssk_S0=momentos(z0)[1]))
    fig.suptitle(f"Figura 1 — famílias de superfícies, {nome} MP{mp}, posição {pos}, dado SL5 · commit {commit()}",
                 fontsize=11)
    fig.tight_layout()
    pasta = os.path.join(AQUI, "results", "figuras")
    os.makedirs(pasta, exist_ok=True)
    for ext_ in ("pdf", "png"):
        fig.savefig(os.path.join(pasta, f"figura1_familias.{ext_}"), dpi=130)
    plt.close(fig)
    return info


if __name__ == "__main__":
    for linha in figura1():
        print(linha)
