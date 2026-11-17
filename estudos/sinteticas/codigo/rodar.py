"""Piloto (Etapa 4) e rodada completa (Etapa 5): uma tarefa por (dado, recorte); dentro dela, as duas bandas, todas
as famílias e as três cargas. Um JSON por tarefa; tarefas com arquivo são puladas ao reiniciar.

Famílias: S0 (1), S1 (1), S2 (39; comparador do desfecho principal), S3 (39). S2b não entra (decisão B da Parada 2;
fica só como diagnóstico do controle).
Sementes: SeedSequence(20261117, spawn_key=(prefixo..., dado, sup, mp, pos, banda, família, k)), com prefixo
(101,) no piloto e nenhum na rodada completa; família 2 = S2, 3 = S3. Os mapas das sintéticas não são
guardados, só as grandezas.

Uso: .venv/bin/python -I codigo/rodar.py --piloto [--n-proc 40]
     .venv/bin/python -I codigo/rodar.py --completa [--n-proc 64]
"""
import argparse
import json
import os
import sys
import time

for v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from multiprocessing import Pool

import numpy as np

import grandezas as G
from contato import resolver_cargas
from dados import PASSO_MM, POSICOES, medicoes, recortes
from familias import espectro_aneis, s1, s2, s2b, s3
from preparo import moisan, preparar, razao_forma, razao_saltos, remover_plano

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEMENTE_MESTRA = 20261117
CHAVE_PILOTO = 101
SUPERFICIE_PILOTO = "SMA 5"                  # D7
CARGAS = [0.008, 0.016, 0.032]
TOL, MAX_IT = 1e-5, 3000
N_SINT = 39
DADOS = {"F": 0, "R": 1}
BANDAS = {"B1": 1, "B2": 2}
FAMILIAS = {"S2": 2, "S3": 3}
MARGEM_BORDA = 8                             # pontos: faixa de borda para a fração do contato (acréscimo da etapa 2)
E_ESTRELA = 4.0 / 3.0


def faixa_borda(n, m=MARGEM_BORDA):
    f = np.zeros((n, n), bool)
    f[:m, :] = f[-m:, :] = f[:, :m] = f[:, -m:] = True
    return f


def avaliar(z, com_extras=False):
    """Grandezas de uma superfície e dos três contatos."""
    sup = G.superficie(z, PASSO_MM)
    q, C = G.espectro_radial(z, PASSO_MM)
    sup["espectro"] = C.tolist()
    borda = faixa_borda(z.shape[0])
    cont = []
    for c, f in resolver_cargas(z, PASSO_MM, CARGAS, tol=TOL, maximo=MAX_IT):
        g = G.contato(z, f, c, E_ESTRELA, sup["hrms"], PASSO_MM)
        A = f["contato"]
        nc = int(A.sum())
        g["frac_contato_borda"] = float((A & borda).sum() / nc) if nc else np.nan
        if com_extras:
            g.update(G.jaccard_cortes(z, A))
        cont.append(g)
    sup["contato"] = cont
    return sup


def semente(prefixo, *chave):
    return np.random.default_rng(np.random.SeedSequence(SEMENTE_MESTRA, spawn_key=tuple(prefixo) + chave))


def id_tarefa(m, dado, pos):
    return f"{dado}-{m.nome.replace(' ', '')}-MP{m.mp}-p{pos}"


def rodar_tarefa(args):
    i, dado, pos, pasta_saida, prefixo, commit = args
    m = medicoes()[i]
    caminho = os.path.join(pasta_saida, id_tarefa(m, dado, pos) + ".json")
    if os.path.exists(caminho):
        return caminho, 0.0, None
    t0 = time.time()
    d = DADOS[dado]
    out = dict(id=id_tarefa(m, dado, pos), nome=m.nome, tipo=m.tipo, mp=m.mp, pos=pos, dado=dado, sup=m.sup,
               oficiais=m.oficiais, commit=commit, cargas=CARGAS, q_espectro=G.espectro_radial(
                   np.zeros((256, 256)), PASSO_MM)[0].tolist(), bandas={})
    for banda, b in BANDAS.items():
        q = dict(recortes(m, dado, banda))[pos]
        if q is None:
            out["bandas"][banda] = dict(descartado=True)
            continue
        u = remover_plano(q)
        p_, s_ = moisan(u)
        z0, frac = preparar(q)
        R = dict(descartado=False, frac_suave=frac, razao_saltos_p=razao_saltos(p_), razao_saltos_u=razao_saltos(u),
                 razao_forma=razao_forma(q) if dado == "R" else None)
        R["S0"] = avaliar(z0, com_extras=True)
        R["S1"] = avaliar(s1(z0))
        esp = espectro_aneis(z0, PASSO_MM)
        for fam, cod in FAMILIAS.items():
            lista, extra = [], []
            for k in range(N_SINT):
                rng = semente(prefixo, d, m.sup, m.mp, pos, b, cod, k)
                if fam == "S2":
                    z = s2(z0, rng)
                elif fam == "S2b":
                    z, fk = s2b(z0, PASSO_MM, rng, esp)
                    extra.append(fk)
                else:
                    z, it3, err3, _ = s3(z0, rng)
                    extra.append(err3)
                lista.append(avaliar(z))
            R[fam] = lista
            if fam == "S2b":
                R["S2b_frac_suave"] = extra
            if fam == "S3":
                R["S3_erro_espectro"] = extra
        out["bandas"][banda] = R
    out["segundos"] = time.time() - t0
    tmp = caminho + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(out, fh)
    os.replace(tmp, caminho)
    return caminho, out["segundos"], None


def commit_atual():
    import subprocess
    r = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=AQUI, capture_output=True, text=True)
    sujo = subprocess.run(["git", "status", "--porcelain", "--", "codigo"], cwd=AQUI, capture_output=True, text=True)
    return r.stdout.strip() + ("-sujo" if sujo.stdout.strip() else "")


def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--piloto", action="store_true")
    g.add_argument("--completa", action="store_true")
    ap.add_argument("--n-proc", type=int, default=64)
    a = ap.parse_args()
    commit = commit_atual()
    ms = medicoes()
    if a.piloto:
        pasta, prefixo = os.path.join(AQUI, "results", "brutos", "piloto"), (CHAVE_PILOTO,)
        idx = [i for i, m in enumerate(ms) if m.nome == SUPERFICIE_PILOTO]
    else:
        pasta, prefixo = os.path.join(AQUI, "results", "brutos", "completa"), ()
        idx = list(range(len(ms)))
    os.makedirs(pasta, exist_ok=True)
    tarefas = [(i, dado, pos, pasta, prefixo, commit) for i in idx for dado in DADOS for pos in POSICOES]
    feitas = sum(os.path.exists(os.path.join(pasta, id_tarefa(ms[t[0]], t[1], t[2]) + ".json")) for t in tarefas)
    print(f"{'piloto' if a.piloto else 'completa'} | commit {commit} | tarefas {len(tarefas)} | já feitas {feitas} | "
          f"processos {a.n_proc}", flush=True)
    t0 = time.time()
    with Pool(a.n_proc, maxtasksperchild=1) as pool:
        for n, (caminho, seg, _) in enumerate(pool.imap_unordered(rodar_tarefa, tarefas), 1):
            if seg > 0:
                print(f"{time.strftime('%H:%M:%S')} {n}/{len(tarefas)} {os.path.basename(caminho)} {seg:.0f} s "
                      f"(decorrido {time.time() - t0:.0f} s)", flush=True)
    print("fim", time.strftime("%H:%M:%S"), flush=True)


if __name__ == "__main__":
    main()
