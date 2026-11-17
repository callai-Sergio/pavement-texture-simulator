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




# ---------------------------------------------------------------- figuras 2 a 5 (Etapa 6)

import pandas as pd

RES = os.path.join(AQUI, "results")
PASTA_FIG = os.path.join(RES, "figuras")
TIPOS = ["AC", "DSHV", "ISO", "MALA", "PA", "SMA", "WB"]
COMBOS = [("F", "B2"), ("F", "B1"), ("R", "B2"), ("R", "B1")]
NOME_DADO = {"F": "SL5", "R": "bruta"}
B_PRINCIPAL = -0.011542


def _salvar(fig, nome):
    os.makedirs(PASTA_FIG, exist_ok=True)
    for e in ("pdf", "png"):
        fig.savefig(os.path.join(PASTA_FIG, f"{nome}.{e}"), dpi=130)
    plt.close(fig)


def _frac_05sq_tarefa(args):
    i, dado, banda = args
    m = medicoes()[i]
    out = []
    for k, q in recortes(m, dado, banda):
        if q is None:
            continue
        z0, _ = preparar(q)
        out.append(dict(dado=dado, banda=banda, nome=m.nome, tipo=m.tipo, mp=m.mp, pos=k,
                        frac_05Sq=float(np.mean(z0 > 0.5 * z0.std()))))
    return out


def frac_05sq():
    """Fração da superfície S0 acima de 0,5·Sq sobre o plano médio, por recorte (linha de referência da figura 5)."""
    caminho = os.path.join(RES, "frac_05Sq.csv")
    if os.path.exists(caminho):
        return pd.read_csv(caminho)
    from multiprocessing import Pool
    tarefas = [(i, d, b) for i in range(len(medicoes())) for d in ("F", "R") for b in ("B1", "B2")]
    with Pool(32) as pool:
        df = pd.DataFrame([l for ls in pool.map(_frac_05sq_tarefa, tarefas) for l in ls])
    df.to_csv(caminho, index=False)
    return df


def figura2(agg):
    for dado, banda in COMBOS:
        g0 = agg[(agg.dado == dado) & (agg.banda == banda)]
        fig, eixos = plt.subplots(2, 7, figsize=(24, 7), sharex=True)
        for col, tipo in enumerate(TIPOS):
            gt = g0[g0.tipo == tipo]
            for i, (nome, g) in enumerate(gt.groupby("nome")):
                g = g.sort_values("carga")
                cor = f"C{i}"
                x = g.carga.values
                for lin, norm in ((0, 1.0), (1, g.S2_A_media_mediana.values)):
                    ax = eixos[lin, col]
                    ax.fill_between(x, g.S2_A_min_mediana / norm, g.S2_A_max_mediana / norm, color=cor, alpha=0.15)
                    ax.plot(x, g.S3_A_min_mediana / norm, ls=":", color=cor, lw=0.8)
                    ax.plot(x, g.S3_A_max_mediana / norm, ls=":", color=cor, lw=0.8)
                    ax.plot(x, g.S0_A_mediana / norm, "o-", color=cor, label=nome, ms=4)
            eixos[0, col].set_title(tipo, fontsize=10)
            eixos[0, col].set_xscale("log")
            eixos[0, col].set_yscale("log")
            eixos[0, col].legend(fontsize=7)
            eixos[1, col].axhline(1, color="k", lw=0.5)
            eixos[1, col].set_xlabel("p/E*", fontsize=8)
        eixos[0, 0].set_ylabel("A/A0 (mediana dos recortes)", fontsize=9)
        eixos[1, 0].set_ylabel("A/A0 ÷ média das S2", fontsize=9)
        fig.suptitle(f"Figura 2 — {NOME_DADO[dado]} {banda}: S0 (pontos), faixa das S2 (sombreado, mín–máx; "
                     f"medianas dos recortes) e das S3 (pontilhado) · commit {commit()}", fontsize=11)
        fig.tight_layout()
        _salvar(fig, f"figura2_area_carga_{dado}{banda}")


def figura3(agg):
    fig, eixos = plt.subplots(4, 3, figsize=(14, 15), sharex=True)
    for lin, (dado, banda) in enumerate(COMBOS):
        for col, carga in enumerate(sorted(agg.carga.unique())):
            ax = eixos[lin, col]
            g = agg[(agg.dado == dado) & (agg.banda == banda) & (agg.carga == carga)]
            for i, tipo in enumerate(TIPOS):
                h = g[g.tipo == tipo]
                ax.errorbar(h.SL5_Ssk_oficial, 100 * h.D_S2_mediana,
                            yerr=[100 * (h.D_S2_mediana - h.D_S2_ic_lo), 100 * (h.D_S2_ic_hi - h.D_S2_mediana)],
                            fmt="o", color=f"C{i}", label=tipo, capsize=2, ms=5)
            ax.axhline(0, color="k", lw=0.5)
            ax.axhline(100 * g.b_controle.iloc[0], color="gray", ls="--", lw=0.8)
            ax.set_title(f"{NOME_DADO[dado]} {banda} · p/E* {carga}" + (" (desfecho principal)" if
                         (dado, banda, carga) == ("F", "B2", 0.016) else ""), fontsize=9)
            if col == 0:
                ax.set_ylabel("D contra S2 (%)", fontsize=9)
            if lin == 3:
                ax.set_xlabel("Ssk oficial (SL5, média dos 5 pontos)", fontsize=9)
    eixos[0, 0].legend(fontsize=7)
    fig.suptitle(f"Figura 3 — D × Ssk, 16 superfícies, IC 95 % por bootstrap estratificado (pontos fixos); "
                 f"tracejado: viés do controle · commit {commit()}", fontsize=10)
    fig.tight_layout()
    _salvar(fig, "figura3_D_Ssk")


def figura4(agg):
    fig, eixos = plt.subplots(4, 3, figsize=(13, 16))
    for lin, (dado, banda) in enumerate(COMBOS):
        for col, carga in enumerate(sorted(agg.carga.unique())):
            ax = eixos[lin, col]
            g = agg[(agg.dado == dado) & (agg.banda == banda) & (agg.carga == carga)]
            for i, tipo in enumerate(TIPOS):
                h = g[g.tipo == tipo]
                ax.plot(h.S0_A_mediana, h.S1_A_mediana, "o", color=f"C{i}", label=tipo)
            lim = [min(g.S0_A_mediana.min(), g.S1_A_mediana.min()) * 0.9, max(g.S0_A_mediana.max(), g.S1_A_mediana.max()) * 1.1]
            ax.plot(lim, lim, "k-", lw=0.5)
            ax.set_xlabel("A/A0 de S0 (real)", fontsize=8)
            ax.set_ylabel("A/A0 de S1 (invertida)", fontsize=8)
            ax.set_title(f"{NOME_DADO[dado]} {banda} · p/E* {carga}", fontsize=9)
    eixos[0, 0].legend(fontsize=7)
    fig.suptitle(f"Figura 4 — S0 × S1 (mediana dos 20 recortes por superfície) · commit {commit()}", fontsize=10)
    fig.tight_layout()
    _salvar(fig, "figura4_S0_S1")


def figura5(agg, f05):
    fig, eixos = plt.subplots(1, 4, figsize=(20, 5), sharey=True)
    for col, (dado, banda) in enumerate(COMBOS):
        ax = eixos[col]
        g = agg[(agg.dado == dado) & (agg.banda == banda)]
        h05 = f05[(f05.dado == dado) & (f05.banda == banda)]
        for i, tipo in enumerate(TIPOS):
            h = g[g.tipo == tipo].groupby("carga").S0_fracao_acima_engajado_mediana.median()
            ax.plot(h.index, h.values, "o-", color=f"C{i}", label=tipo)
            ax.axhline(h05[h05.tipo == tipo].frac_05Sq.median(), color=f"C{i}", ls=":", lw=0.8)
        ax.axhline(0.2, color="k", ls="--", lw=0.8)
        ax.axhline(0.5, color="k", ls="-.", lw=0.8)
        ax.set_xscale("log")
        ax.set_xlabel("p/E*")
        ax.set_title(f"{NOME_DADO[dado]} {banda}", fontsize=10)
    eixos[0].set_ylabel("fração da superfície acima do ponto de contato mais baixo")
    eixos[0].legend(fontsize=7)
    fig.suptitle("Figura 5 — altura engajada por tipo (mediana) · tracejado 20 % mais altos, traço-ponto 50 %, "
                 f"pontilhado: fração acima de 0,5·Sq por tipo · commit {commit()}", fontsize=10)
    fig.tight_layout()
    _salvar(fig, "figura5_altura_engajada")


def figuras_etapa6():
    agg = pd.read_csv(os.path.join(RES, "agregado_por_superficie.csv"))
    figura2(agg)
    figura3(agg)
    figura4(agg)
    figura5(agg, frac_05sq())


if __name__ == "__main__":
    if "--etapa6" in sys.argv:
        figuras_etapa6()
    else:
        for linha in figura1():
            print(linha)
