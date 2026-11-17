"""Etapa 3: geração do campo do controle (D6)."""
import numpy as np
from scipy import ndimage

from controle import campo_gaussiano, espectro_aneis, tipo_da_repeticao


def test_reparticao_dos_tipos():
    tipos = [tipo_da_repeticao(r) for r in range(200)]
    cont = {t: tipos.count(t) for t in set(tipos)}
    assert cont == {"AC": 29, "DSHV": 29, "ISO": 29, "MALA": 29, "PA": 28, "SMA": 28, "WB": 28}


def test_campo_tem_o_espectro_do_molde():
    dx = 0.088
    rng = np.random.default_rng(0)
    molde = ndimage.gaussian_filter(rng.normal(size=(256, 256)), 3, mode="wrap")
    qa, Ca = espectro_aneis(molde, dx)
    razoes, var = [], []
    for i in range(20):
        c = campo_gaussiano(qa, Ca, 512, dx, np.random.default_rng(100 + i))
        q2, C2 = espectro_aneis(c, dx)                   # campo inteiro (periódico): sem vazamento de borda
        m = (q2 > 2 * qa[0]) & (q2 < 0.7 * qa[-1]) & (np.interp(q2, qa, Ca) > 1e-6 * Ca.max())
        razoes.append(np.median(C2[m] / np.interp(q2[m], qa, Ca)))
        var.append(c[:256, :256].var())
    print("razão mediana dos espectros", np.mean(razoes), "| razão das variâncias", np.mean(var) / molde.var())
    assert abs(np.mean(razoes) - 1) < 0.1
    assert abs(np.mean(var) / molde.var() - 1) < 0.15
