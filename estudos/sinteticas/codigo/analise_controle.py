"""Etapa 3: taxas do controle de falso positivo (tabela da Parada 2).

Uma repetição numa carga entra na conta só se S0 e todas as 39 sintéticas da família convergiram; as que não
entram são contadas e listadas. "Fora da faixa" = A(S0) < mín ou > máx das 39.
Intervalo de 95 % de Clopper-Pearson. Portão (D3): F-B1 e F-B2, periodizado, S2, cada carga: 4 a 18 de 200.

Uso: .venv/bin/python -I codigo/analise_controle.py  → results/controle_taxas.csv e tabela em markdown no terminal
"""
import glob
import json
import os

import numpy as np
import pandas as pd
from scipy.stats import beta

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def clopper_pearson(k, n, a=0.05):
    lo = beta.ppf(a / 2, k, n - k + 1) if k > 0 else 0.0
    hi = beta.ppf(1 - a / 2, k + 1, n - k) if k < n else 1.0
    return lo, hi


def main():
    arqs = sorted(glob.glob(os.path.join(AQUI, "results", "brutos", "controle", "*.json")))
    linhas, excl, commits, seg, frac, err3 = [], [], set(), [], [], []
    for f in arqs:
        d = json.load(open(f))
        commits.add(d["commit"])
        seg.append(d["segundos"])
        if d["periodizado"]:
            frac.append((d["dado"], d["banda"], d["frac_suave"]))
        err3 += d["S3"]["erro"]
        for fam in ("S2", "S3"):
            A = np.array(d[fam]["A"])
            cv = np.array(d[fam]["cv"])
            for j, c in enumerate(d["cargas"]):
                ok = d["S0"]["cv"][j] and cv[:, j].all()
                if not ok:
                    excl.append((d["id"], fam, c))
                    continue
                a0 = d["S0"]["A"][j]
                linhas.append(dict(dado=d["dado"], banda=d["banda"], per=d["periodizado"], fam=fam, carga=c,
                                   rep=d["rep"], tipo=d["tipo"], fora=bool(a0 < A[:, j].min() or a0 > A[:, j].max()),
                                   abaixo=bool(a0 < A[:, j].min()), acima=bool(a0 > A[:, j].max())))
    df = pd.DataFrame(linhas)
    tab = []
    for (dado, banda, per, fam, c), g in df.groupby(["dado", "banda", "per", "fam", "carga"]):
        k, n = int(g.fora.sum()), len(g)
        lo, hi = clopper_pearson(k, n)
        portao = (dado == "F" and per and fam == "S2")
        tab.append(dict(dado=dado, banda=banda, periodizado=per, familia=fam, carga_pE=c, fora=k, n=n,
                        abaixo=int(g.abaixo.sum()), acima=int(g.acima.sum()), taxa=k / n, ic95_lo=lo, ic95_hi=hi,
                        portao=("passa" if 4 <= k <= 18 else "FALHA") if portao and n == 200 else
                        ("(n≠200)" if portao else "")))
    tab = pd.DataFrame(tab)
    tab.to_csv(os.path.join(AQUI, "results", "controle_taxas.csv"), index=False)
    print(f"arquivos {len(arqs)} | commits {sorted(commits)} | tempo por tarefa: mediana {np.median(seg):.0f} s, "
          f"máx {max(seg):.0f} s | repetição×carga excluídas por não convergência: {len(excl)}")
    if excl:
        print("excluídas:", excl[:50])
    print(f"erro de espectro das S3: mediana {np.median(err3):.2e}, máx {max(err3):.2e}")
    fr = pd.DataFrame(frac, columns=["dado", "banda", "f"])
    for (dd, bb), g in fr.groupby(["dado", "banda"]):
        print(f"var suave no controle {dd}-{bb}: mediana {100 * g.f.median():.1f} %, máx {100 * g.f.max():.1f} %")
    for dado, titulo in (("F", "SL5"), ("R", "bruta")):
        print(f"\n### {titulo}\n")
        print("| banda | periodização | família | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | portão |")
        print("|---|---|---|---|---|---|---|---|---|---|")
        t = tab[tab.dado == dado].sort_values(["periodizado", "familia", "banda", "carga_pE"],
                                               ascending=[False, True, True, True])
        for _, r in t.iterrows():
            print(f"| {r.banda} | {'com' if r.periodizado else 'sem'} | {r.familia} | {r.carga_pE} | {r.fora}/{r.n} | "
                  f"{r.abaixo} | {r.acima} | {100 * r.taxa:.1f} % | {100 * r.ic95_lo:.1f}–{100 * r.ic95_hi:.1f} % | "
                  f"{r.portao} |")


if __name__ == "__main__":
    main()
