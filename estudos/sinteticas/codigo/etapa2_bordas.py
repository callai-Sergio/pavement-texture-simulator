"""Etapa 2: critério alterado de Moisan em todos os recortes reais (razão de saltos de p ≤ 0,5 · a de u) e
distribuição da fração de variância na componente suave. Sem contato.

Uso: .venv/bin/python -I codigo/etapa2_bordas.py   → results/etapa2_bordas.csv (só nomes públicos)
"""
import os
import sys
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("OMP_NUM_THREADS", "1")

import numpy as np
import pandas as pd

from dados import medicoes, recortes
from preparo import moisan, razao_forma, razao_saltos, remover_plano

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def tarefa(args):
    i, dado, banda = args
    m = medicoes()[i]
    linhas = []
    for k, q in recortes(m, dado, banda):
        if q is None:
            linhas.append(dict(nome=m.nome, tipo=m.tipo, mp=m.mp, pos=k, dado=dado, banda=banda, descartado=True))
            continue
        u = remover_plano(q)
        p, s = moisan(u)
        linhas.append(dict(nome=m.nome, tipo=m.tipo, mp=m.mp, pos=k, dado=dado, banda=banda, descartado=False,
                           razao_p=razao_saltos(p), razao_u=razao_saltos(u), frac_suave=float(s.var() / u.var()),
                           razao_forma=razao_forma(q) if dado == "R" else np.nan))
    return linhas


def main():
    n = len(medicoes())
    tarefas = [(i, d, b) for i in range(n) for d in ("F", "R") for b in ("B1", "B2")]
    with Pool(32) as pool:
        df = pd.DataFrame([l for ls in pool.map(tarefa, tarefas) for l in ls])
    os.makedirs(os.path.join(AQUI, "results"), exist_ok=True)
    df.to_csv(os.path.join(AQUI, "results", "etapa2_bordas.csv"), index=False)
    print("recortes:", len(df), "| descartados:", int(df.descartado.sum()))
    ok = df[~df.descartado]
    for (d, b), g in ok.groupby(["dado", "banda"]):
        r = g.razao_p / g.razao_u
        print(f"{d}-{b}: n {len(g)} | razão p: {g.razao_p.min():.2f} – {g.razao_p.median():.2f} – {g.razao_p.max():.2f} "
              f"| razão u: {g.razao_u.min():.2f} – {g.razao_u.median():.2f} – {g.razao_u.max():.2f} "
              f"| p/u máx {r.max():.3f}, casos > 0,5: {(r > 0.5).sum()} "
              f"| var suave: {100 * g.frac_suave.min():.1f} – {100 * g.frac_suave.median():.1f} – "
              f"{100 * np.percentile(g.frac_suave, 90):.1f} (p90) – {100 * g.frac_suave.max():.1f} %")
    rf = ok[ok.dado == "R"].groupby("banda").razao_forma
    print("razão de forma da bruta (plano/polinômio 2), mín – mediana – máx:",
          {b: (round(v.min(), 3), round(v.median(), 3), round(v.max(), 3)) for b, v in rf})


if __name__ == "__main__":
    main()
