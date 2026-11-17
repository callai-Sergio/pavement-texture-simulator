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
from scipy.stats import beta, spearmanr, wilcoxon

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


def vies_D():
    """Diagnóstico (não é portão): viés de D = (A_S0 − média S2)/média S2 no controle com periodização, e Spearman
    de D (carga do meio) contra a fração de variância na parte suave."""
    arqs = sorted(glob.glob(os.path.join(AQUI, "results", "brutos", "controle", "*-P.json")))
    lin, frac = [], []
    for f in arqs:
        d = json.load(open(f))
        A = np.array(d["S2"]["A"])
        for j, c in enumerate(d["cargas"]):
            m, sd = A[:, j].mean(), A[:, j].std(ddof=1)
            a0 = d["S0"]["A"][j]
            lin.append(dict(db=f"{d['dado']}-{d['banda']}", carga=c, D=(a0 - m) / m, z=(a0 - m) / sd, cv=sd / m,
                            frac=d["frac_suave"], tipo=d["tipo"]))
    df = pd.DataFrame(lin)
    out = []
    print("\n### Viés de D no controle (com periodização; diagnóstico)\n")
    print("| dado-banda | p/E* | D mediana | D média ± ep | dp de D | z médio | Wilcoxon p (200) | cv das S2 | Spearman D × suave |")
    print("|---|---|---|---|---|---|---|---|---|")
    for (db, c), g in df.groupby(["db", "carga"]):
        D = g.D.values
        rho = spearmanr(g.frac, g.D)
        r = dict(dado_banda=db, carga_pE=c, D_mediana=np.median(D), D_media=D.mean(), D_ep=D.std(ddof=1) / np.sqrt(D.size),
                 D_dp=D.std(ddof=1), z_medio=g.z.mean(), wilcoxon_p=wilcoxon(D).pvalue, cv_S2=np.median(g.cv),
                 spearman_D_suave=rho.statistic, spearman_p=rho.pvalue)
        out.append(r)
        print(f"| {db} | {c} | {100 * r['D_mediana']:+.2f} % | {100 * r['D_media']:+.2f} ± {100 * r['D_ep']:.2f} % | "
              f"{100 * r['D_dp']:.2f} % | {r['z_medio']:+.2f} | {r['wilcoxon_p']:.2g} | {100 * r['cv_S2']:.2f} % | "
              f"{r['spearman_D_suave']:+.2f} (p {r['spearman_p']:.2f}) |")
    pd.DataFrame(out).to_csv(os.path.join(AQUI, "results", "controle_vies_D.csv"), index=False)


def validacao_s2b(n_sim=5000, pasta="controle_s2b"):
    """Portão 3b: taxa fora da faixa das S2b (F-B1, F-B2: 4 a 18 de 200) e o teste principal simulado sob a hipótese
    nula com os D do controle (F-B2, carga 0,016): rejeição ≤ 10 %. Relata também a bruta e as outras cargas."""
    arqs = sorted(glob.glob(os.path.join(AQUI, "results", "brutos", pasta, "*.json")))
    lin = []
    excl = 0
    for f in arqs:
        d = json.load(open(f))
        A = np.array(d["S2b"]["A"])
        cv = np.array(d["S2b"]["cv"])
        for j, c in enumerate(d["cargas"]):
            if not (d["S0"]["cv"][j] and cv[:, j].all()):
                excl += 1
                continue
            a0, m = d["S0"]["A"][j], A[:, j].mean()
            lin.append(dict(db=f"{d['dado']}-{d['banda']}", carga=c, fora=bool(a0 < A[:, j].min() or a0 > A[:, j].max()),
                            abaixo=bool(a0 < A[:, j].min()), acima=bool(a0 > A[:, j].max()), D=(a0 - m) / m,
                            z=(a0 - m) / A[:, j].std(ddof=1), frac=d["frac_suave"]))
    df = pd.DataFrame(lin)
    rng = np.random.default_rng(1)
    out = []
    print(f"\n### Validação da S2b (portão 3b) — arquivos {len(arqs)}, repetição×carga excluídas {excl}\n")
    print("| dado-banda | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | D mediana | D média ± ep | z médio | "
          "Wilcoxon p | teste principal simulado: rejeição | portão |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
    for (db, c), g in df.groupby(["db", "carga"]):
        k, n = int(g.fora.sum()), len(g)
        lo, hi = clopper_pearson(k, n)
        D = g.D.values
        rej = 0
        for _ in range(n_sim):
            med = np.array([np.median(rng.choice(D, 20)) for _ in range(16)])
            rej += wilcoxon(med).pvalue < 0.05
        rej /= n_sim
        portao = ""
        if db in ("F-B1", "F-B2"):
            ok = 4 <= k <= 18 and n == 200
            if db == "F-B2" and c == 0.016:
                ok = ok and rej <= 0.10
            portao = "passa" if ok else "FALHA"
        r = dict(dado_banda=db, carga_pE=c, fora=k, n=n, abaixo=int(g.abaixo.sum()), acima=int(g.acima.sum()),
                 taxa=k / n, ic95_lo=lo, ic95_hi=hi, D_mediana=np.median(D), D_media=D.mean(),
                 D_ep=D.std(ddof=1) / np.sqrt(n), z_medio=g.z.mean(), wilcoxon_p=wilcoxon(D).pvalue,
                 rejeicao_simulada=rej, portao=portao)
        out.append(r)
        print(f"| {db} | {c} | {k}/{n} | {r['abaixo']} | {r['acima']} | {100 * r['taxa']:.1f} % | "
              f"{100 * lo:.1f}–{100 * hi:.1f} % | {100 * r['D_mediana']:+.2f} % | {100 * r['D_media']:+.2f} ± "
              f"{100 * r['D_ep']:.2f} % | {r['z_medio']:+.2f} | {r['wilcoxon_p']:.2g} | {100 * rej:.1f} % | {portao} |")
    pd.DataFrame(out).to_csv(os.path.join(AQUI, "results", pasta + ".csv"), index=False)


if __name__ == "__main__":
    import sys
    if "--s2b" in sys.argv:
        validacao_s2b(pasta="controle_s2b_norm" if "--norm" in sys.argv else "controle_s2b")
    else:
        main()
        vies_D()
