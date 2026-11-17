"""Etapa 7: quanto D muda em cada variante, em relação à rodada completa nos mesmos recortes.

Uso: .venv/bin/python -I codigo/analise_robustez.py → results/robustez.csv e tabela no terminal
"""
import glob
import json
import os

import numpy as np
import pandas as pd

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(AQUI, "results")


def main():
    arqs = sorted(glob.glob(os.path.join(RES, "brutos", "robustez", "*.json")))
    lin, nao, err = [], [], []
    for f in arqs:
        t = json.load(open(f))
        for banda, R in t["bandas"].items():
            err += R.get("S3_erro_espectro", [])
            for j, c in enumerate(t["cargas"]):
                a0, ok0 = R["S0"]["A"][j], R["S0"]["cv"][j]
                l = dict(variante=t["variante"], dado=t["dado"], nome=t["nome"], mp=t["mp"], pos=t["pos"], banda=banda,
                         carga=c, frac_suave=R["frac_suave"], Ssk=R["Ssk"])
                for fam in ("S2", "S3"):
                    A = np.array([x[j] for x in R[fam]["A"]])
                    cv = np.array([x[j] for x in R[fam]["cv"]])
                    if not (ok0 and cv.all()):
                        nao.append((t["id"], banda, fam, c))
                        l[f"{fam}_D"] = np.nan
                    else:
                        l[f"{fam}_D"] = (a0 - A.mean()) / A.mean()
                a1, ok1 = R["S1"]["A"][j], R["S1"]["cv"][j]
                l["dS1"] = (a0 - a1) / a1 if (ok0 and ok1) else np.nan
                lin.append(l)
    v = pd.DataFrame(lin)
    base = pd.read_csv(os.path.join(RES, "recortes.csv"))
    base = base[base.nome.isin(v.nome.unique())]
    out = []
    for (var, dado, nome, banda, c), g in v.groupby(["variante", "dado", "nome", "banda", "carga"]):
        b = base[(base.dado == dado) & (base.nome == nome) & (base.banda == banda) & (base.carga == c)]
        r = dict(variante=var, dado=dado, nome=nome, banda=banda, carga=c, n=int(g.S2_D.notna().sum()),
                 D_base=b.S2_D.median(), D_variante=g.S2_D.median(), D_S3_base=b.S3_D.median(),
                 D_S3_variante=g.S3_D.median(), dS1_base=b.dS1.median(), dS1_variante=g.dS1.median(),
                 Ssk_base=b.Ssk.median(), Ssk_variante=g.Ssk.median(),
                 frac_suave_base=b.frac_suave.median(), frac_suave_variante=g.frac_suave.median())
        # diferença pareada por recorte
        m = g.merge(b[["mp", "pos", "S2_D"]], on=["mp", "pos"], suffixes=("", "_base"))
        r["dif_pareada_mediana"] = (m.S2_D - m.S2_D_base).median()
        out.append(r)
    o = pd.DataFrame(out)
    o.to_csv(os.path.join(RES, "robustez.csv"), index=False)
    seg = [json.load(open(f))["segundos"] for f in arqs]
    print(f"arquivos {len(arqs)} | commits {sorted({json.load(open(f))['commit'] for f in arqs})} | "
          f"tempo por tarefa {np.min(seg):.0f}–{np.max(seg):.0f} s | não convergidos {len(nao)} | "
          f"erro espectro S3 máx {max(err):.2e}")
    if nao:
        print("  não convergidos:", nao[:20])
    print("\n| variante | dado | superfície | banda | p/E* | D base | D variante | Δ pareado (mediana) | D_S3 base → variante | S0/S1 base → variante |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for r in o.itertuples():
        print(f"| {r.variante} | {r.dado} | {r.nome} | {r.banda} | {r.carga} | {100 * r.D_base:+.1f} % | "
              f"{100 * r.D_variante:+.1f} % | {100 * r.dif_pareada_mediana:+.1f} pp | {100 * r.D_S3_base:+.1f} → "
              f"{100 * r.D_S3_variante:+.1f} % | {100 * r.dS1_base:+.0f} → {100 * r.dS1_variante:+.0f} % |")


if __name__ == "__main__":
    main()
