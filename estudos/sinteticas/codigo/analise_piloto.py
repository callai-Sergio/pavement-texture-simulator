"""Etapa 4: números do piloto para a Parada 3. Não calcula D nem postos (desfecho), de propósito: o piloto serve
para tempo, convergência e verificações; o resultado só é olhado na rodada completa.

Uso: .venv/bin/python -I codigo/analise_piloto.py [--pasta piloto] [--n-proc-completa 64]
"""
import argparse
import glob
import json
import os

import numpy as np

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAMS = ("S0", "S1", "S2", "S3")


def faixa(x):
    x = np.asarray(x, float)
    x = x[np.isfinite(x)]
    return f"{np.min(x):.4g} – {np.median(x):.4g} – {np.max(x):.4g}" if x.size else "—"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pasta", default="piloto")
    ap.add_argument("--n-proc-completa", type=int, default=64)
    ap.add_argument("--n-tarefas-completa", type=int, default=640)
    a = ap.parse_args()
    arqs = sorted(glob.glob(os.path.join(AQUI, "results", "brutos", a.pasta, "*.json")))
    T = [json.load(open(f)) for f in arqs]
    seg = np.array([t["segundos"] for t in T])
    print(f"tarefas {len(T)} | commits {sorted({t['commit'] for t in T})}")
    print(f"tempo por tarefa (s): mín {seg.min():.0f}, mediana {np.median(seg):.0f}, média {seg.mean():.0f}, "
          f"máx {seg.max():.0f}")
    prev = seg.mean() * a.n_tarefas_completa / a.n_proc_completa
    print(f"previsão da rodada completa ({a.n_tarefas_completa} tarefas, {a.n_proc_completa} processos): "
          f"{prev / 3600:.1f} h (média × tarefas / processos); pior caso com o máximo: "
          f"{seg.max() * np.ceil(a.n_tarefas_completa / a.n_proc_completa) / 3600:.1f} h")
    n_c = n_ok = 0
    nao = []
    it_por_fam = {f: [] for f in FAMS}
    for t in T:
        for banda, R in t["bandas"].items():
            if R.get("descartado"):
                continue
            for fam in FAMS:
                lst = R[fam] if isinstance(R[fam], list) else [R[fam]]
                for k, sup in enumerate(lst):
                    for j, c in enumerate(sup["contato"]):
                        n_c += 1
                        n_ok += c["convergiu"]
                        it_por_fam[fam].append(c["iteracoes"])
                        if not c["convergiu"]:
                            nao.append((t["id"], banda, fam, k, t["cargas"][j]))
    print(f"contatos: {n_c} | convergiram {n_ok} ({100 * n_ok / n_c:.3f} %) | não convergiram {len(nao)}")
    if nao:
        print("  não convergidos:", nao[:30])
    for fam in FAMS:
        print(f"  iterações {fam}: {faixa(it_por_fam[fam])}")
    for dado in ("F", "R"):
        for banda in ("B1", "B2"):
            Rs = [t["bandas"][banda] for t in T if t["dado"] == dado and not t["bandas"][banda].get("descartado")]
            if not Rs:
                continue
            k = {j: [s["contato"][j]["kappa"] for R in Rs for s in R["S2"]] for j in range(3)}
            print(f"{dado}-{banda}: κ das S2 (mín – mediana – máx) por carga: "
                  + "; ".join(f"{c}: {faixa(k[j])}" for j, c in enumerate(T[0]["cargas"])))
            if banda == "B2":
                med = np.median(k[0])
                print(f"   portão κ (D8, carga 0,008, mediana das S2): {med:.3f} → "
                      f"{'passa' if 1.55 <= med <= 2.6 else 'FALHA'}")
            err = [e for R in Rs for e in R["S3_erro_espectro"]]
            print(f"   erro do espectro S3: {faixa(err)}")
            print(f"   var(suave)/var(recorte): {faixa([R['frac_suave'] for R in Rs])}")
            print(f"   razão de saltos p/u: {faixa([R['razao_saltos_p'] / R['razao_saltos_u'] for R in Rs])}")
            if dado == "R":
                print(f"   razão de forma (plano/polinômio 2): {faixa([R['razao_forma'] for R in Rs])}")
            for j, c in enumerate(T[0]["cargas"]):
                b0 = [R["S0"]["contato"][j]["frac_contato_borda"] for R in Rs]
                b2 = [np.mean([s["contato"][j]["frac_contato_borda"] for s in R["S2"]]) for R in Rs]
                print(f"   fração do contato a ≤ 8 pontos da borda, p/E* {c}: S0 {faixa(b0)} | média das S2 {faixa(b2)} "
                      f"(área da faixa = 12,1 %)")


if __name__ == "__main__":
    main()
