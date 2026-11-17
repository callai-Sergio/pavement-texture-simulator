"""Etapa 3: controle de falso positivo (PLANO.md 3.5; decisões D3–D6 e acréscimos da Parada 1).

Para cada dado (F = SL5, R = bruta) e banda (B1, B2):
  molde = S0 de um recorte real por tipo (D5) → espectro radial em anéis de largura 2π/(256·dx)
  → campo gaussiano periódico 512 × 512 com esse espectro (D6) → recorte 256 × 256 no canto (0, 0)
  → preparo igual ao dos recortes reais (plano + Moisan) → "real" falsa
  → 39 S2 e 39 S3 → contato nas três cargas → a "real" cai fora da faixa [mín, máx] das 39?
200 repetições por dado e banda. Diagnóstico: o mesmo campo e recorte, sem a periodização.

Uma tarefa = (dado, banda, repetição, periodizado). Cada tarefa grava results/brutos/controle/<id>.json;
ao reiniciar, tarefas com arquivo são puladas.

Uso: .venv/bin/python -I codigo/controle.py [--n-proc 64] [--so N]   (log em logs/controle.log)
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
from dados import LADO, PASSO_MM, medicoes, recortes
from familias import campo_gaussiano, espectro_aneis, s2, s2b, s3
from preparo import preparar

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(AQUI, "results", "brutos", "controle")
SAIDA_S2B = os.path.join(AQUI, "results", "brutos", "controle_s2b")
SEMENTE_MESTRA = 20261117
CHAVE_CONTROLE = 100
CARGAS = [0.008, 0.016, 0.032]
TOL, MAX_IT = 1e-5, 3000
N_SINT = 39
N_REP = 200
TIPOS = ["AC", "DSHV", "ISO", "MALA", "PA", "SMA", "WB"]
DADOS = {"F": 0, "R": 1}
BANDAS = {"B1": 1, "B2": 2}
GRANDE = 512


def tipo_da_repeticao(rep):
    """29 repetições para os 4 primeiros tipos em ordem alfabética, 28 para os 3 últimos (D5)."""
    n = [29, 29, 29, 29, 28, 28, 28]
    lim = np.cumsum(n)
    return TIPOS[int(np.searchsorted(lim, rep, side="right"))]


def molde_s0(tipo, dado, banda):
    """S0 do molde (D5): superfície de menor número público do tipo, MP1, posição 0."""
    ms = [m for m in medicoes() if m.tipo == tipo and m.mp == 1]
    m = min(ms, key=lambda x: int(x.nome.split()[1]))
    q = dict(recortes(m, dado, banda))[0]
    z0, _ = preparar(q)
    return m.nome, z0


def semente(*chave):
    return np.random.default_rng(np.random.SeedSequence(SEMENTE_MESTRA, spawn_key=(CHAVE_CONTROLE,) + chave))


def id_tarefa(dado, banda, rep, per):
    return f"{dado}-{banda}-r{rep:03d}-{'P' if per else 'N'}"


def areas(z):
    res = resolver_cargas(z, PASSO_MM, CARGAS, tol=TOL, maximo=MAX_IT)
    return ([f["resumo"]["fracao_contato"] for _, f in res], [f["resumo"]["iteracoes"] for _, f in res],
            [bool(f["resumo"]["convergiu"]) for _, f in res])


def rodar_tarefa(args):
    dado, banda, rep, per, qa, Ca, commit = args
    caminho = os.path.join(SAIDA, id_tarefa(dado, banda, rep, per) + ".json")
    if os.path.exists(caminho):
        return caminho, 0.0
    t0 = time.time()
    d, b = DADOS[dado], BANDAS[banda]
    campo = campo_gaussiano(np.array(qa), np.array(Ca), GRANDE, PASSO_MM, semente(d, b, rep, 9))
    z0, frac = preparar(campo[:LADO, :LADO], periodizar=per)
    A0, it0, cv0 = areas(z0)
    out = dict(id=id_tarefa(dado, banda, rep, per), dado=dado, banda=banda, rep=rep, periodizado=per,
               tipo=tipo_da_repeticao(rep), commit=commit, cargas=CARGAS, frac_suave=frac,
               S0=dict(A=A0, it=it0, cv=cv0), S2=dict(A=[], it=[], cv=[]), S3=dict(A=[], it=[], cv=[], erro=[]))
    for fam, cod in (("S2", 2), ("S3", 3)):
        for k in range(N_SINT):
            rng = semente(d, b, rep, int(per), cod, k)
            if fam == "S2":
                z = s2(z0, rng)
            else:
                z, _, err, _ = s3(z0, rng)
                out["S3"]["erro"].append(err)
            A, it, cv = areas(z)
            out[fam]["A"].append(A)
            out[fam]["it"].append(it)
            out[fam]["cv"].append(cv)
    out["segundos"] = time.time() - t0
    tmp = caminho + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(out, fh)
    os.replace(tmp, caminho)
    return caminho, out["segundos"]


def rodar_tarefa_s2b(args):
    """Validação da S2b (portão 3b): a mesma S0 falsa (mesma semente de campo) contra 39 S2b."""
    dado, banda, rep, qa, Ca, commit, norm = args
    caminho = os.path.join(SAIDA_S2B + ("_norm" if norm else ""), id_tarefa(dado, banda, rep, True) + ".json")
    if os.path.exists(caminho):
        return caminho, 0.0
    t0 = time.time()
    d, b = DADOS[dado], BANDAS[banda]
    campo = campo_gaussiano(np.array(qa), np.array(Ca), GRANDE, PASSO_MM, semente(d, b, rep, 9))
    z0, frac = preparar(campo[:LADO, :LADO])
    A0, it0, cv0 = areas(z0)
    esp = espectro_aneis(z0, PASSO_MM)
    out = dict(id=id_tarefa(dado, banda, rep, True), dado=dado, banda=banda, rep=rep, periodizado=True,
               tipo=tipo_da_repeticao(rep), commit=commit, cargas=CARGAS, frac_suave=frac,
               S0=dict(A=A0, it=it0, cv=cv0), S2b=dict(A=[], it=[], cv=[], frac_suave=[]))
    for k in range(N_SINT):
        z, fk = s2b(z0, PASSO_MM, semente(d, b, rep, 1, 4, k), esp, normalizar_inclinacao=norm)
        A, it, cv = areas(z)
        for chave, v in (("A", A), ("it", it), ("cv", cv), ("frac_suave", fk)):
            out["S2b"][chave].append(v)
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


def gravar_parametros(moldes, commit):
    p = os.path.join(AQUI, "results", "parametros.json")
    par = json.load(open(p)) if os.path.exists(p) else {}
    par["semente_mestra"] = SEMENTE_MESTRA
    par["spawn_key_prefixos"] = {"rodada_completa": "primeiro elemento = dado (0 SL5, 1 bruta)",
                                 "controle": CHAVE_CONTROLE, "piloto": 101, "figuras": 102}
    par["controle"] = dict(commit=commit, cargas_pE=CARGAS, tol=TOL, max_iter=MAX_IT, n_sint=N_SINT, n_rep=N_REP,
                           lado=LADO, grande=GRANDE, passo_mm=PASSO_MM, moldes=moldes,
                           spawn_key="(100, dado, banda, rep, 9) campo; (100, dado, banda, rep, periodizado, familia, k)")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as fh:
        json.dump(par, fh, indent=1, ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n-proc", type=int, default=64)
    ap.add_argument("--so", type=int, default=0, help="rodar só as N primeiras tarefas (teste)")
    ap.add_argument("--s2b", action="store_true", help="validação da S2b (portão 3b), só com periodização")
    ap.add_argument("--norm", action="store_true", help="diagnóstico: S2b com h′rms igualado ao da S0")
    a = ap.parse_args()
    os.makedirs(SAIDA, exist_ok=True)
    os.makedirs(SAIDA_S2B, exist_ok=True)
    os.makedirs(SAIDA_S2B + "_norm", exist_ok=True)
    commit = commit_atual()
    espectros, moldes = {}, {}
    for dado in DADOS:
        for banda in BANDAS:
            for tipo in TIPOS:
                nome, z0 = molde_s0(tipo, dado, banda)
                espectros[(dado, banda, tipo)] = espectro_aneis(z0, PASSO_MM)
                moldes[tipo] = f"{nome} MP1 posição 0"
    if not a.s2b:
        gravar_parametros(moldes, commit)
    tarefas = []
    if a.s2b:
        for rep in range(N_REP):
            for dado in DADOS:
                for banda in BANDAS:
                    qa, Ca = espectros[(dado, banda, tipo_da_repeticao(rep))]
                    tarefas.append((dado, banda, rep, qa.tolist(), Ca.tolist(), commit, a.norm))
        if a.so:
            tarefas = tarefas[:a.so]
        print(f"S2b | commit {commit} | tarefas {len(tarefas)} | processos {a.n_proc}", flush=True)
        t0 = time.time()
        with Pool(a.n_proc) as pool:
            for n, (caminho, seg) in enumerate(pool.imap_unordered(rodar_tarefa_s2b, tarefas), 1):
                if seg > 0:
                    print(f"{time.strftime('%H:%M:%S')} {n}/{len(tarefas)} {os.path.basename(caminho)} {seg:.0f} s "
                          f"(decorrido {time.time() - t0:.0f} s)", flush=True)
        print("fim", time.strftime("%H:%M:%S"), flush=True)
        return
    for rep in range(N_REP):
        for dado in DADOS:
            for banda in BANDAS:
                qa, Ca = espectros[(dado, banda, tipo_da_repeticao(rep))]
                for per in (True, False):
                    tarefas.append((dado, banda, rep, per, qa.tolist(), Ca.tolist(), commit))
    if a.so:
        tarefas = tarefas[:a.so]
    feitas = sum(os.path.exists(os.path.join(SAIDA, id_tarefa(*t[:4]) + ".json")) for t in tarefas)
    print(f"commit {commit} | tarefas {len(tarefas)} | já feitas {feitas} | processos {a.n_proc}", flush=True)
    t0 = time.time()
    n = 0
    with Pool(a.n_proc) as pool:
        for caminho, seg in pool.imap_unordered(rodar_tarefa, tarefas):
            n += 1
            if seg > 0:
                print(f"{time.strftime('%H:%M:%S')} {n}/{len(tarefas)} {os.path.basename(caminho)} {seg:.0f} s "
                      f"(decorrido {time.time() - t0:.0f} s)", flush=True)
    print("fim", time.strftime("%H:%M:%S"), flush=True)


if __name__ == "__main__":
    main()
