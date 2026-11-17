"""Etapa 0: estimativa 1D do rebatimento (aliasing) das prévias, a partir do perfil nativo (passo 0,011 mm, 100 mm).

O TextureLab grava em visualizacao.npz um perfil da superfície bruta na resolução nativa (`nativo_perfil`).
Aqui ele é usado para simular as duas prévias (1 ponto a cada 8, sem média):
  - "SL5": gaussiano S = 0,05 mm, menos gaussiano L = 5 mm (como em texturelab_batch.py), depois [::8];
  - "bruta": perfil sem filtro (só sem a reta média), depois [::8].
A referência de cada uma é o mesmo perfil com passa-baixa ideal (corte em Nyquist da prévia, 1/(2·0,088 mm))
antes de tomar 1 a cada 8. O erro de rebatimento é a diferença. Relata-se a variância do erro como fração da
variância do sinal SL5 de referência, em B1 (como está) e em B2 (passa-baixa gaussiano λc = 0,7 mm na prévia).
Também a razão das inclinações rms (prévia/referência). É uma estimativa em 1D (um perfil por medição, no sentido da via); o rebatimento 2D não foi medido.
Imprime só agregados. Uso: .venv/bin/python -I codigo/inspecao_rebatimento.py
"""
import json
import os

import numpy as np
from scipy import ndimage

BASE = "/data/callai/workspace/tyron/dados/Resultados_v3.5"
ALPHA = np.sqrt(np.log(2.0) / np.pi)
PASSO = 8


def gauss(x, lc_mm, dx):
    return ndimage.gaussian_filter1d(x, ALPHA * lc_mm / np.sqrt(2 * np.pi) / dx, mode="reflect", truncate=4.0)


def ideal_pb(x, dx, fc):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(x.size, dx)
    X[f >= fc] = 0
    return np.fft.irfft(X, x.size)


def main():
    proj = json.load(open(f"{BASE}/projeto.json"))
    res = {k: [] for k in ["sl5_B1", "sl5_B2", "bru_B1", "bru_B2", "nan", "incl_sl5_B1", "incl_sl5_B2", "incl_bru_B1", "incl_bru_B2"]}
    for a in proj["arquivos"]:
        v = np.load(os.path.join(BASE, a["pasta"], "visualizacao.npz"))
        x, dx = v["nativo_perfil"].astype(np.float64), float(v["nativo_passo_mm"])
        res["nan"].append(int((~np.isfinite(x)).sum()))
        if not np.isfinite(x).all():
            continue
        t = np.arange(x.size)
        x = x - np.polyval(np.polyfit(t, x, 1), t)
        s = gauss(x, 0.05, dx)
        sl5 = s - gauss(s, 5.0, dx)
        m = int(np.ceil(5.0 / dx))
        fc = 1.0 / (2 * PASSO * dx)
        dxp = PASSO * dx
        sig07 = ALPHA * 0.7 / np.sqrt(2 * np.pi) / dxp
        cortar = slice(m, -m)
        ref_sl5 = ideal_pb(sl5, dx, fc)[cortar][::PASSO]
        prev_sl5 = sl5[cortar][::PASSO]
        prev_bru = x[cortar][::PASSO]
        ref_bru = ideal_pb(x, dx, fc)[cortar][::PASSO]
        e_sl5, e_bru = prev_sl5 - ref_sl5, prev_bru - ref_bru
        pb = lambda y: ndimage.gaussian_filter1d(y, sig07, mode="nearest")
        v1, v2 = ref_sl5.var(), pb(ref_sl5).var()
        res["sl5_B1"].append(e_sl5.var() / v1)
        res["sl5_B2"].append(pb(e_sl5).var() / v2)
        res["bru_B1"].append(e_bru.var() / v1)
        res["bru_B2"].append(pb(e_bru).var() / v2)
        incl = lambda y: np.sqrt(np.mean(np.diff(y) ** 2))       # inclinação rms por diferença finita na prévia
        res["incl_sl5_B1"].append(incl(prev_sl5) / incl(ref_sl5) - 1)
        res["incl_sl5_B2"].append(incl(pb(prev_sl5)) / incl(pb(ref_sl5)) - 1)
        res["incl_bru_B1"].append(incl(prev_bru) / incl(ref_bru) - 1)
        res["incl_bru_B2"].append(incl(pb(prev_bru)) / incl(pb(ref_bru)) - 1)
    print("perfis com valores não finitos:", sum(n > 0 for n in res["nan"]), "de", len(res["nan"]))
    print("variância do erro de rebatimento / variância do sinal SL5 de referência (na banda), em %:")
    for k in ["sl5_B1", "sl5_B2", "bru_B1", "bru_B2"]:
        y = 100 * np.array(res[k])
        print(f"  {k}: n {y.size}  mín {y.min():.2f}  mediana {np.median(y):.2f}  p90 {np.percentile(y, 90):.2f}  máx {y.max():.2f}")
    print("inclinação rms da prévia / da referência − 1, em % (1D, diferença finita no passo da prévia):")
    for k in ["incl_sl5_B1", "incl_sl5_B2", "incl_bru_B1", "incl_bru_B2"]:
        y = 100 * np.array(res[k])
        print(f"  {k}: mín {y.min():.2f}  mediana {np.median(y):.2f}  p90 {np.percentile(y, 90):.2f}  máx {y.max():.2f}")


if __name__ == "__main__":
    main()
