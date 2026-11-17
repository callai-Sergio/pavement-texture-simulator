"""Etapa 6: postos, D, agregação por superfície, bootstrap, desfecho principal (PLANO_DE_ANALISE.md 1, 7, 9).

Entradas: results/brutos/completa/*.json (rodar.py), results/controle_vies_D.csv (viés b por combinação).
Saídas: results/recortes.csv (uma linha por dado × recorte × banda × carga), results/agregado_por_superficie.csv,
results/desfecho_principal.json, results/exploratorio.csv; resumo em markdown no terminal.

Uso: .venv/bin/python -I codigo/estatistica.py
"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import pandas as pd
from scipy.stats import spearmanr, wilcoxon

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(AQUI, "results")
ENTRADA = os.environ.get("ESTUDO_ENTRADA", os.path.join(RES, "brutos", "completa"))   # só para teste do código
SAIDA = os.environ.get("ESTUDO_SAIDA", RES)
SEMENTE_MESTRA = 20261117
CHAVE_BOOT = 103                         # spawn_key próprio do bootstrap (100 controle, 101 piloto, 102 figuras)
N_BOOT = 10_000
B_PRINCIPAL = -0.011542                  # PLANO_DE_ANALISE.md seção 1 (decisão B)
GRANDEZAS_CONTATO = ["A", "folga_media", "n_manchas", "area_mancha_mm2", "p_media_contato_E", "p95_contato_E",
                     "quantil_engajado", "fracao_acima_engajado", "kappa", "frac_contato_borda", "iteracoes"]


def rng_boot(*chave):
    return np.random.default_rng(np.random.SeedSequence(SEMENTE_MESTRA, spawn_key=(CHAVE_BOOT,) + chave))


def linhas_recorte(t):
    out = []
    for banda, R in t["bandas"].items():
        if R.get("descartado"):
            out.append(dict(dado=t["dado"], nome=t["nome"], tipo=t["tipo"], mp=t["mp"], pos=t["pos"], banda=banda,
                            descartado=True))
            continue
        s0 = R["S0"]
        for j, c in enumerate(t["cargas"]):
            l = dict(dado=t["dado"], nome=t["nome"], tipo=t["tipo"], sup=t["sup"], mp=t["mp"], pos=t["pos"],
                     banda=banda, carga=c, descartado=False, frac_suave=R["frac_suave"], razao_forma=R["razao_forma"],
                     Sq=s0["Sq"], Ssk=s0["Ssk"], Sku=s0["Sku"], hrms=s0["hrms"], commit=t["commit"])
            c0 = s0["contato"][j]
            l["S0_convergiu"] = c0["convergiu"]
            for g in GRANDEZAS_CONTATO + ["J_top20", "J_top50", "J_05Sq"]:
                l[f"S0_{g}"] = c0[g]
            A0 = c0["A"]
            c1 = R["S1"]["contato"][j]
            l["S1_A"], l["S1_convergiu"] = c1["A"], c1["convergiu"]
            l["dS1"] = (A0 - c1["A"]) / c1["A"] if (c0["convergiu"] and c1["convergiu"]) else np.nan
            for fam in ("S2", "S3"):
                A = np.array([s["contato"][j]["A"] for s in R[fam]])
                cv = np.array([s["contato"][j]["convergiu"] for s in R[fam]])
                l[f"{fam}_n_nao_conv"] = int((~cv).sum())
                ok = c0["convergiu"] and cv.all()
                m, sd = A.mean(), A.std(ddof=1)
                r = 1 + int((A < A0).sum())
                l[f"{fam}_rank"] = r if ok else np.nan
                l[f"{fam}_p"] = 2 * min(r, 41 - r) / 40 if ok else np.nan
                l[f"{fam}_D"] = (A0 - m) / m if ok else np.nan
                l[f"{fam}_z"] = (A0 - m) / sd if ok else np.nan
                l[f"{fam}_fora"] = bool(A0 < A.min() or A0 > A.max()) if ok else np.nan
                l[f"{fam}_A_media"], l[f"{fam}_A_min"], l[f"{fam}_A_max"] = m, A.min(), A.max()
                for g in GRANDEZAS_CONTATO:
                    l[f"{fam}_{g}_media"] = float(np.nanmean([s["contato"][j][g] for s in R[fam]]))
                for g in ("Ssk", "Sku", "hrms"):
                    l[f"{fam}_{g}_media"] = float(np.mean([s[g] for s in R[fam]]))
            l["S3_erro_espectro_max"] = max(R["S3_erro_espectro"])
            out.append(l)
    return out


def boot_mediana_estratificada(df, col, rng):
    """Mediana de `col` sobre os recortes; reamostra com reposição os recortes dentro de cada ponto (MP fixos)."""
    grupos = [g[col].dropna().values for _, g in df.groupby("mp")]
    grupos = [g for g in grupos if g.size]
    meds = np.empty(N_BOOT)
    for i in range(N_BOOT):
        meds[i] = np.median(np.concatenate([rng.choice(g, g.size) for g in grupos]))
    return np.percentile(meds, [2.5, 97.5])


def main():
    arqs = sorted(glob.glob(os.path.join(ENTRADA, "*.json")))
    T = [json.load(open(f)) for f in arqs]
    rec = pd.DataFrame([l for t in T for l in linhas_recorte(t)])
    rec.to_csv(os.path.join(SAIDA, "recortes.csv"), index=False)
    desc = rec[rec.descartado]
    rec = rec[~rec.descartado]
    vies = pd.read_csv(os.path.join(RES, "controle_vies_D.csv"))
    bmap = {(r.dado_banda, r.carga_pE): r.D_mediana for r in vies.itertuples()}
    oficiais = {}
    for t in T:
        oficiais.setdefault(t["nome"], []).append(t["oficiais"])
    of = {n: {k: float(np.mean([o[k] for o in v])) for k in v[0]} for n, v in oficiais.items()}

    agg = []
    for (dado, banda, carga, nome), g in rec.groupby(["dado", "banda", "carga", "nome"]):
        rng = rng_boot(int(dado == "R"), int(banda[1]), int(round(carga * 1000)), int(g.sup.iloc[0]))
        b = bmap[(f"{dado}-{banda}", carga)]
        l = dict(dado=dado, banda=banda, carga=carga, nome=nome, tipo=g.tipo.iloc[0], n_recortes=int(g.S2_D.notna().sum()),
                 MPD_oficial=of[nome]["MPD"], SL5_Ssk_oficial=of[nome]["SL5_Ssk"], SL5_Sq_oficial=of[nome]["SL5_Sq"],
                 b_controle=b,
                 D_S2_mediana=g.S2_D.median(), D_S3_mediana=g.S3_D.median(), dS1_mediana=g.dS1.median(),
                 D_S2_menos_b=g.S2_D.median() - b,
                 fora_S2=g.S2_fora.mean(), fora_S3=g.S3_fora.mean(),
                 z_S2_mediana=g.S2_z.median(), z_S3_mediana=g.S3_z.median(),
                 frac_suave_mediana=g.frac_suave.median(), Ssk_S0_mediana=g.Ssk.median(),
                 Sq_S0_mediana=g.Sq.median(), Sku_S0_mediana=g.Sku.median(), hrms_S0_mediana=g.hrms.median(),
                 S1_A_mediana=g.S1_A.median(), razao_forma_mediana=g.razao_forma.median())
        l["D_S2_ic_lo"], l["D_S2_ic_hi"] = boot_mediana_estratificada(g, "S2_D", rng)
        l["D_S3_ic_lo"], l["D_S3_ic_hi"] = boot_mediana_estratificada(g, "S3_D", rng)
        for col in [c for c in g.columns if c.startswith(("S0_", "S2_", "S3_")) and
                    c.split("_", 1)[1] not in ("convergiu", "rank", "p", "D", "z", "fora")]:
            if g[col].dtype != object:
                l[col + "_mediana"] = g[col].median()
        agg.append(l)
    agg = pd.DataFrame(agg)
    agg.to_csv(os.path.join(SAIDA, "agregado_por_superficie.csv"), index=False)

    # desfecho principal
    P = agg[(agg.dado == "F") & (agg.banda == "B2") & (agg.carga == 0.016)].sort_values("nome")
    x = P.D_S2_mediana.values - B_PRINCIPAL
    w = wilcoxon(x, alternative="two-sided")
    metodo = getattr(w, "method", None) or ("exact" if len(x) <= 50 and np.all(x != 0) and
                                            len(np.unique(np.abs(x))) == len(x) else "approx")
    prin = dict(n_superficies=len(P), b=B_PRINCIPAL, W=float(w.statistic), p=float(w.pvalue), metodo=str(metodo),
                mediana_D=float(np.median(P.D_S2_mediana)), mediana_D_menos_b=float(np.median(x)),
                valores=[dict(nome=r.nome, D=r.D_S2_mediana, D_menos_b=r.D_S2_mediana - B_PRINCIPAL,
                              ic=[r.D_S2_ic_lo, r.D_S2_ic_hi]) for r in P.itertuples()],
                commits=sorted(rec.commit.unique().tolist()), n_arquivos=len(arqs), descartados=len(desc))
    with open(os.path.join(SAIDA, "desfecho_principal.json"), "w") as fh:
        json.dump(prin, fh, indent=1, ensure_ascii=False)

    # exploratório: Spearman D × Ssk oficial (16 superfícies, bootstrap) e D × var(suave) (recortes)
    exp = []
    for (dado, banda, carga), g in agg.groupby(["dado", "banda", "carga"]):
        rng = rng_boot(9, int(dado == "R"), int(banda[1]), int(round(carga * 1000)))
        for fam in ("S2", "S3"):
            xv, yv = g.SL5_Ssk_oficial.values, g[f"D_{fam}_mediana"].values
            rho = spearmanr(xv, yv).statistic
            bs = []
            for _ in range(N_BOOT):
                i = rng.integers(0, len(xv), len(xv))
                if len(np.unique(xv[i])) > 2:
                    bs.append(spearmanr(xv[i], yv[i]).statistic)
            gr = rec[(rec.dado == dado) & (rec.banda == banda) & (rec.carga == carga)]
            rs = spearmanr(gr.frac_suave, gr[f"{fam}_D"], nan_policy="omit")
            exp.append(dict(dado=dado, banda=banda, carga=carga, familia=fam, spearman_D_Ssk=rho,
                            ic_lo=np.nanpercentile(bs, 2.5), ic_hi=np.nanpercentile(bs, 97.5),
                            spearman_D_suave_recortes=rs.statistic, n_recortes=int(gr[f"{fam}_D"].notna().sum())))
    exp = pd.DataFrame(exp)
    exp.to_csv(os.path.join(SAIDA, "exploratorio.csv"), index=False)

    # resumo
    conv = rec.S0_convergiu.mean()
    nn = int(rec.S2_n_nao_conv.sum() + rec.S3_n_nao_conv.sum() + (~rec.S0_convergiu).sum() + (~rec.S1_convergiu).sum())
    print(f"arquivos {len(arqs)} | commits {prin['commits']} | linhas {len(rec)} | recortes descartados {len(desc)} | "
          f"contatos não convergidos {nn} | S0 convergiu {100 * conv:.2f} %")
    print(f"\n## Desfecho principal (F-B2, p/E* 0,016, n = {len(P)}): mediana de D = {100 * prin['mediana_D']:+.2f} %, "
          f"mediana de D − b = {100 * prin['mediana_D_menos_b']:+.2f} %, W = {prin['W']:.1f}, p = {prin['p']:.4g} "
          f"({prin['metodo']})\n")
    print("| superfície | D (%) | IC 95 % | D − b (%) |")
    print("|---|---|---|---|")
    for v in prin["valores"]:
        print(f"| {v['nome']} | {100 * v['D']:+.2f} | {100 * v['ic'][0]:+.2f} a {100 * v['ic'][1]:+.2f} | "
              f"{100 * v['D_menos_b']:+.2f} |")
    print("\n## Descritivo: mediana entre superfícies de D (contra S2, S3) e dS1, por dado, banda e carga\n")
    print("| dado | banda | p/E* | D_S2 (%) | D_S2 − b (%) | D_S3 (%) | S0 vs S1 (%) | fora S2 | fora S3 |")
    print("|---|---|---|---|---|---|---|---|---|")
    for (dado, banda, carga), g in agg.groupby(["dado", "banda", "carga"]):
        print(f"| {dado} | {banda} | {carga} | {100 * g.D_S2_mediana.median():+.2f} | {100 * g.D_S2_menos_b.median():+.2f} | "
              f"{100 * g.D_S3_mediana.median():+.2f} | {100 * g.dS1_mediana.median():+.2f} | "
              f"{100 * g.fora_S2.mean():.0f} % | {100 * g.fora_S3.mean():.0f} % |")
    print("\n## Exploratório: Spearman D × Ssk oficial (16 superfícies) e D × var(suave) (recortes)\n")
    print("| dado | banda | p/E* | família | ρ(D, Ssk) | IC 95 % | ρ(D, suave) recortes |")
    print("|---|---|---|---|---|---|---|")
    for r in exp.itertuples():
        print(f"| {r.dado} | {r.banda} | {r.carga} | {r.familia} | {r.spearman_D_Ssk:+.2f} | {r.ic_lo:+.2f} a {r.ic_hi:+.2f} | "
              f"{r.spearman_D_suave_recortes:+.2f} |")


if __name__ == "__main__":
    main()
