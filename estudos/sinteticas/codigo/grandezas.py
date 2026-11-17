"""Grandezas das superfícies e do contato (PLANO.md 3.7)."""
import numpy as np
from scipy import ndimage

N_FAIXAS = 32


def _q(ny, nx, dx, dy=None):
    dy = dx if dy is None else dy
    fy = np.fft.fftfreq(ny, dy)[:, None]
    fx = np.fft.fftfreq(nx, dx)[None, :]
    return 2 * np.pi * fx, 2 * np.pi * fy


def inclinacao_rms(z, dx, dy=None):
    """h′rms pela derivada espectral: média de |∇z|² = Σ |q|² |Ẑ|² / n²."""
    ny, nx = z.shape
    qx, qy = _q(ny, nx, dx, dy)
    Z = np.fft.fft2(z - z.mean())
    return float(np.sqrt(np.sum((qx ** 2 + qy ** 2) * np.abs(Z) ** 2) / (z.size ** 2)))


def momentos(z):
    """Sq, Ssk, Sku (curtose não excedente)."""
    d = z - z.mean()
    sq = float(np.sqrt(np.mean(d ** 2)))
    return sq, float(np.mean(d ** 3) / sq ** 3), float(np.mean(d ** 4) / sq ** 4)


def faixas_q(n, dx):
    """32 faixas logarítmicas de |q| entre 2π/L e π/dx (Nyquist ao longo dos eixos)."""
    return np.geomspace(2 * np.pi / (n * dx), np.pi / dx, N_FAIXAS + 1)


def espectro_radial(z, dx):
    """PSD 2D C(q) = dx²/n·|Ẑ|²/(2π)² (mm⁴), média por faixa logarítmica de |q|. Devolve (q central, C)."""
    ny, nx = z.shape
    qx, qy = _q(ny, nx, dx)
    q = np.hypot(qx, qy).ravel()
    C = (dx * dx / z.size) * np.abs(np.fft.fft2(z - z.mean())).ravel() ** 2 / (2 * np.pi) ** 2
    bordas = faixas_q(max(ny, nx), dx)
    idx = np.digitize(q, bordas) - 1
    ok = (idx >= 0) & (idx < N_FAIXAS) & (q > 0)
    soma = np.bincount(idx[ok], C[ok], N_FAIXAS)
    cont = np.bincount(idx[ok], None, N_FAIXAS)
    with np.errstate(invalid="ignore"):
        return np.sqrt(bordas[:-1] * bordas[1:]), soma / cont


def superficie(z, dx):
    sq, ssk, sku = momentos(z)
    return dict(Sq=sq, Ssk=ssk, Sku=sku, hrms=inclinacao_rms(z, dx))


def manchas_periodicas(A):
    """Número de manchas de contato (vizinhança de 4, bordas opostas ligadas)."""
    rot, n = ndimage.label(A)                     # estrutura padrão = vizinhança de 4
    if n == 0:
        return 0
    pai = np.arange(n + 1)

    def raiz(i):
        while pai[i] != i:
            pai[i] = pai[pai[i]]
            i = pai[i]
        return i

    for a, b in ((rot[0, :], rot[-1, :]), (rot[:, 0], rot[:, -1])):
        for i, j in zip(a[(a > 0) & (b > 0)], b[(a > 0) & (b > 0)]):
            ri, rj = raiz(i), raiz(j)
            if ri != rj:
                pai[ri] = rj
    return len({raiz(i) for i in range(1, n + 1)})


def jaccard(A, B):
    u = np.count_nonzero(A | B)
    return float(np.count_nonzero(A & B) / u) if u else np.nan


def contato(z, campos, carga_pE, E_estrela, hrms, dx):
    """Grandezas de um contato resolvido (campos de Contato.campos())."""
    A = campos["contato"]
    p = campos["p"]
    r = campos["resumo"]
    nc = int(np.count_nonzero(A))
    frac = nc / A.size
    n_manchas = manchas_periodicas(A) if nc else 0
    if nc:
        zc = float(z[A].min())
        quantil = float(np.mean(z < zc))
    else:
        quantil = np.nan
    return dict(
        A=frac, folga_media=float(campos["folga"].mean()), n_manchas=n_manchas,
        area_mancha_mm2=(nc * dx * dx / n_manchas) if n_manchas else np.nan,
        p_media_contato_E=float(p[A].mean() / E_estrela) if nc else np.nan,
        p95_contato_E=float(np.percentile(p[A], 95) / E_estrela) if nc else np.nan,
        quantil_engajado=quantil, fracao_acima_engajado=1 - quantil if nc else np.nan,
        kappa=frac * hrms / carga_pE, iteracoes=r["iteracoes"], convergiu=bool(r["convergiu"]))


def jaccard_cortes(z, A):
    """Só S0: Jaccard do contato com os 20 % mais altos, os 50 % mais altos e z > 0,5·Sq sobre o plano médio."""
    d = z - z.mean()
    sq = d.std()
    return dict(J_top20=jaccard(A, d >= np.quantile(d, 0.8)), J_top50=jaccard(A, d >= np.quantile(d, 0.5)),
                J_05Sq=jaccard(A, d > 0.5 * sq))
