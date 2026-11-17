"""Diagnóstico para a Parada 3: fração do contato a ≤ 8 pontos da borda nas S0 falsas do controle (mesmas sementes
do controle), para comparar com a das S0 reais do piloto. Só S0 (e 3 S2 por repetição, como referência).

Uso: .venv/bin/python -I codigo/controle_borda.py → results/controle_borda.csv
"""
import os
import sys

for v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from multiprocessing import Pool

import numpy as np
import pandas as pd

import controle as C
from contato import resolver_cargas
from dados import LADO, PASSO_MM
from familias import campo_gaussiano, espectro_aneis, s2
from preparo import preparar
from rodar import faixa_borda

BORDA = faixa_borda(LADO)


def frac_borda(z):
    out = []
    for c, f in resolver_cargas(z, PASSO_MM, C.CARGAS, tol=C.TOL, maximo=C.MAX_IT):
        A = f["contato"]
        out.append(float((A & BORDA).sum() / A.sum()))
    return out


def tarefa(args):
    dado, banda, rep, qa, Ca = args
    d, b = C.DADOS[dado], C.BANDAS[banda]
    campo = campo_gaussiano(np.array(qa), np.array(Ca), C.GRANDE, PASSO_MM, C.semente(d, b, rep, 9))
    z0, frac = preparar(campo[:LADO, :LADO])
    f0 = frac_borda(z0)
    f2 = np.mean([frac_borda(s2(z0, C.semente(d, b, rep, 1, 2, k))) for k in range(3)], axis=0)
    return [dict(dado=dado, banda=banda, rep=rep, carga=c, S0=f0[j], S2=f2[j], frac_suave=frac)
            for j, c in enumerate(C.CARGAS)]


def main():
    esp = {}
    for dado in C.DADOS:
        for banda in C.BANDAS:
            for tipo in C.TIPOS:
                esp[(dado, banda, tipo)] = espectro_aneis(C.molde_s0(tipo, dado, banda)[1], PASSO_MM)
    tarefas = [(dado, banda, rep) + tuple(x.tolist() for x in esp[(dado, banda, C.tipo_da_repeticao(rep))])
               for dado in C.DADOS for banda in C.BANDAS for rep in range(C.N_REP)]
    with Pool(48) as pool:
        df = pd.DataFrame([l for ls in pool.map(tarefa, tarefas) for l in ls])
    df.to_csv(os.path.join(C.AQUI, "results", "controle_borda.csv"), index=False)
    for (dado, banda, c), g in df.groupby(["dado", "banda", "carga"]):
        print(f"{dado}-{banda} p/E* {c}: S0 falsa {g.S0.min():.4f} – {g.S0.median():.4f} – {g.S0.max():.4f} | "
              f"S2 {g.S2.median():.4f}")


if __name__ == "__main__":
    main()
