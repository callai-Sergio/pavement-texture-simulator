"""Etapa 7: robustez (escopo aprovado pelo autor em 17 Nov 2026).

Superfícies: SMA 5 (Ssk oficial mais negativo) e MALA 1 (mais próximo de zero); 5 pontos × 4 recortes; duas bandas;
S0, S1, 39 S2, 39 S3; três cargas. Variantes, cada uma comparada com a rodada completa (mesmos recortes):
  malha128   — SL5; recorte 256 × 256 reduzido a 128 × 128 por média de blocos 2 × 2 (passo 0,176 mm), depois plano +
               Moisan e as famílias na malha nova;
  espelho512 — SL5; plano, depois espelhamento do recorte para 512 × 512 (periódico por construção, sem Moisan);
               S2 e S3 geradas da superfície espelhada; contato em 512 × 512;
  polinomio  — bruta; polinômio de 2ª ordem no lugar do plano, depois Moisan.
Sementes: SeedSequence(20261117, spawn_key=(104, variante, sup, mp, pos, banda, família, k)).

Uso: .venv/bin/python -I codigo/robustez.py [--n-proc 64]  → results/brutos/robustez/*.json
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

from contato import resolver_cargas
from dados import PASSO_MM, POSICOES, medicoes, recortes
from familias import s1, s2, s3
from grandezas import inclinacao_rms, momentos
from preparo import moisan, remover_plano, remover_polinomio2

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(AQUI, "results", "brutos", "robustez")
SEMENTE_MESTRA = 20261117
CHAVE_ROBUSTEZ = 104
SUPERFICIES = ("SMA 5", "MALA 1")
VARIANTES = {"malha128": (1, "F"), "espelho512": (2, "F"), "polinomio": (3, "R")}
CARGAS = [0.008, 0.016, 0.032]
TOL, MAX_IT = 1e-5, 3000
N_SINT = 39
BANDAS = {"B1": 1, "B2": 2}


def preparar_variante(q, variante):
    """Devolve (S0, passo em mm, fração de variância na parte suave ou None)."""
    if variante == "malha128":
        u = q.reshape(128, 2, 128, 2).mean(axis=(1, 3))
        u = remover_plano(u)
        p, s = moisan(u)
        return p - p.mean(), 2 * PASSO_MM, float(s.var() / u.var())
    if variante == "espelho512":
        u = remover_plano(q)
        e = np.block([[u, u[:, ::-1]], [u[::-1, :], u[::-1, ::-1]]])
        return e - e.mean(), PASSO_MM, None
    if variante == "polinomio":
        u = remover_polinomio2(q)
        p, s = moisan(u)
        return p - p.mean(), PASSO_MM, float(s.var() / u.var())
    raise ValueError(variante)


def areas(z, dx):
    res = resolver_cargas(z, dx, CARGAS, tol=TOL, maximo=MAX_IT)
    return ([f["resumo"]["fracao_contato"] for _, f in res], [bool(f["resumo"]["convergiu"]) for _, f in res])


def id_tarefa(variante, m, pos):
    return f"{variante}-{m.nome.replace(' ', '')}-MP{m.mp}-p{pos}"


def rodar_tarefa(args):
    variante, i, pos, commit = args
    m = medicoes()[i]
    caminho = os.path.join(SAIDA, id_tarefa(variante, m, pos) + ".json")
    if os.path.exists(caminho):
        return caminho, 0.0
    t0 = time.time()
    cod, dado = VARIANTES[variante]
    out = dict(id=id_tarefa(variante, m, pos), variante=variante, dado=dado, nome=m.nome, tipo=m.tipo, mp=m.mp,
               pos=pos, commit=commit, cargas=CARGAS, bandas={})
    for banda, b in BANDAS.items():
        q = dict(recortes(m, dado, banda))[pos]
        z0, dx, frac = preparar_variante(q, variante)
        R = dict(forma=list(z0.shape), passo_mm=dx, frac_suave=frac, Ssk=momentos(z0)[1], hrms=inclinacao_rms(z0, dx))
        R["S0"] = dict(zip(("A", "cv"), areas(z0, dx)))
        R["S1"] = dict(zip(("A", "cv"), areas(s1(z0), dx)))
        for fam, fc in (("S2", 2), ("S3", 3)):
            A, cv, err = [], [], []
            for k in range(N_SINT):
                rng = np.random.default_rng(np.random.SeedSequence(
                    SEMENTE_MESTRA, spawn_key=(CHAVE_ROBUSTEZ, cod, m.sup, m.mp, pos, b, fc, k)))
                if fam == "S2":
                    z = s2(z0, rng)
                else:
                    z, _, e, _ = s3(z0, rng)
                    err.append(e)
                a, c = areas(z, dx)
                A.append(a)
                cv.append(c)
            R[fam] = dict(A=A, cv=cv)
            if err:
                R["S3_erro_espectro"] = err
        out["bandas"][banda] = R
    out["segundos"] = time.time() - t0
    tmp = caminho + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(out, fh)
    os.replace(tmp, caminho)
    return caminho, out["segundos"]


def commit_atual():
    import subprocess
    r = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=AQUI, capture_output=True, text=True)
    sujo = subprocess.run(["git", "status", "--porcelain", "--", "codigo"], cwd=AQUI, capture_output=True, text=True)
    return r.stdout.strip() + ("-sujo" if sujo.stdout.strip() else "")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n-proc", type=int, default=64)
    ap.add_argument("--so", type=int, default=0)
    a = ap.parse_args()
    os.makedirs(SAIDA, exist_ok=True)
    commit = commit_atual()
    ms = medicoes()
    idx = [i for i, m in enumerate(ms) if m.nome in SUPERFICIES]
    # espelho512 primeiro (as tarefas mais longas)
    tarefas = [(v, i, pos, commit) for v in ("espelho512", "malha128", "polinomio") for i in idx for pos in POSICOES]
    if a.so:
        tarefas = tarefas[:a.so]
    print(f"robustez | commit {commit} | tarefas {len(tarefas)} | processos {a.n_proc}", flush=True)
    t0 = time.time()
    with Pool(a.n_proc, maxtasksperchild=1) as pool:
        for n, (caminho, seg) in enumerate(pool.imap_unordered(rodar_tarefa, tarefas), 1):
            if seg > 0:
                print(f"{time.strftime('%H:%M:%S')} {n}/{len(tarefas)} {os.path.basename(caminho)} {seg:.0f} s "
                      f"(decorrido {time.time() - t0:.0f} s)", flush=True)
    print("fim", time.strftime("%H:%M:%S"), flush=True)


if __name__ == "__main__":
    main()
