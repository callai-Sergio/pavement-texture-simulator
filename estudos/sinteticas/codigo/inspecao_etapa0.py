"""Etapa 0: confere formas, passo, valores não finitos, Sq/Ssk/Sku oficiais e o alinhamento bruta × SL5.

Imprime só nomes públicos e rótulos de ponto (MP1…MP5). Não grava nada no repositório.
Uso: .venv/bin/python -I codigo/inspecao_etapa0.py
"""
import collections
import csv
import json
import os

import numpy as np
from scipy import ndimage, signal, stats

DADOS = "/data/callai/workspace/tyron/dados"
BASE = f"{DADOS}/Resultados_v3.5"


def main():
    proj = json.load(open(f"{BASE}/projeto.json"))
    chave_linhas = list(csv.DictReader(open(f"{DADOS}/chave_anonimizacao_PRIVADA.csv")))
    chave = {(r["trecho"], r["revestimento"]): r["nome_publico"] for r in chave_linhas}
    passo_previa = proj["config"]["preview_step"]
    arqs = proj["arquivos"]
    print("preview_step", passo_previa, "| medições", len(arqs), "| status", dict(collections.Counter(a["status"] for a in arqs)))
    print("colunas da chave", list(chave_linhas[0].keys()), "| linhas", len(chave_linhas))
    sups = collections.Counter((a["trecho"], a["revestimento"]) for a in arqs)
    print("superfícies", len(sups), "| medições por superfície", dict(collections.Counter(sups.values())),
          "| todas na chave", all(k in chave for k in sups))
    linhas = []
    for a in arqs:
        nome, pasta = chave[(a["trecho"], a["revestimento"])], os.path.join(BASE, a["pasta"])
        v = np.load(os.path.join(pasta, "visualizacao.npz"))
        s16, b = v["SL5_previa"], np.load(os.path.join(pasta, "previa.npz"))
        z16, passo_b = b["z"], float(b["passo_mm"])
        r = json.load(open(os.path.join(pasta, "resumo.json")))
        s, z = s16.astype(np.float64), z16.astype(np.float64)
        # passa-alta gaussiano de corte 5 mm na bruta (tira forma e ondulação) e correlação cruzada normalizada
        sig = 0.1874 * 5.0 / (r["dx_mm"] * passo_previa)
        hp = z - ndimage.gaussian_filter(z, sig, mode="nearest")
        sf = s - s.mean()
        num = signal.correlate(hp, sf, mode="valid", method="fft")
        um = np.ones_like(sf)
        m1 = signal.correlate(hp, um, mode="valid", method="fft") / sf.size
        m2 = signal.correlate(hp ** 2, um, mode="valid", method="fft") / sf.size
        ncc = num / (sf.size * np.sqrt(np.maximum(m2 - m1 ** 2, 1e-30)) * sf.std())
        i, j = np.unravel_index(np.argmax(ncc), ncc.shape)
        linhas.append(dict(
            nome=nome, mp=a["mp"], forma_sl5=s.shape, tipo_sl5=str(s16.dtype), forma_bruta=z.shape, tipo_bruta=str(z16.dtype),
            passo_bruta=passo_b, passo_sl5=r["dx_mm"] * passo_previa, nao_finitos_sl5=int((~np.isfinite(s)).sum()),
            nao_finitos_bruta=int((~np.isfinite(z)).sum()), desloc=(int(i), int(j)), ncc=float(ncc[i, j]),
            margem_fim=(z.shape[0] - s.shape[0] - int(i), z.shape[1] - s.shape[1] - int(j)),
            dp_bruta=float(z.std()), razao_sq=float(s.std() / r["SL5_Sq"]),
            dif_ssk=float(stats.skew(s.ravel()) - r["SL5_Ssk"]),
            dif_sku=float(stats.kurtosis(s.ravel(), fisher=False) - r["SL5_Sku"])))
        L = linhas[-1]
        print(f"{nome:7s} {a['mp']}  sl5 {L['forma_sl5']}  bruta {L['forma_bruta']}  desloc {L['desloc']}  "
              f"ncc {L['ncc']:.4f}  margem_fim {L['margem_fim']}", flush=True)
    print("\n--- resumo ---")
    for k in ["tipo_sl5", "tipo_bruta", "passo_bruta", "passo_sl5", "nao_finitos_sl5", "nao_finitos_bruta", "desloc", "margem_fim"]:
        print(k, dict(collections.Counter(str(L[k]) for L in linhas)))
    for k in ["forma_sl5", "forma_bruta"]:
        f = np.array([L[k] for L in linhas])
        print(k, "linhas", f[:, 0].min(), "a", f[:, 0].max(), "| colunas", dict(collections.Counter(f[:, 1].tolist())))
    for k in ["ncc", "dp_bruta", "razao_sq", "dif_ssk", "dif_sku"]:
        x = np.array([L[k] for L in linhas])
        print(f"{k}: mín {x.min():.4f}  mediana {np.median(x):.4f}  máx {x.max():.4f}")


if __name__ == "__main__":
    main()
