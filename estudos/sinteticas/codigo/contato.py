"""Contato elástico sem atrito de um meio-espaço com uma superfície rígida periódica, em NumPy.

Mesmo algoritmo de `src/contato.js` (simulador 1.5), linha por linha:
- deslocamento u = K p, núcleo de Boussinesq periódico diagonal em Fourier: û(q) = 2(1 − ν²)/(E·|q|)·p̂(q),
  sem o modo q = 0 (a média do deslocamento é livre);
- gradiente conjugado com restrição de Polonsky & Keer (Wear 231, 1999): iteração no conjunto em contato,
  pressão ≥ 0, folga ≥ 0, pressão média imposta; a direção conjugada só é mantida se o conjunto não mudou;
- critério de parada: variação relativa de p (soma |Δp| / soma p) abaixo de `tol`.

A diferença em relação ao JavaScript é só a FFT (scipy.fft, real, `workers=1`).
"""
import numpy as np
from scipy import fft as sfft


def _potencia_de_2(n):
    return n > 0 and (n & (n - 1)) == 0


class Contato:
    """z: alturas (mm), ny × nx (lados potência de 2), dx, dy: passos (mm). E e ν do meio elástico."""

    def __init__(self, z, dx, dy=None, E=1.0, nu=0.5):
        z = np.ascontiguousarray(z, dtype=np.float64)
        ny, nx = z.shape
        if not (_potencia_de_2(nx) and _potencia_de_2(ny)):
            raise ValueError(f"lados têm de ser potências de 2: {ny} × {nx}")
        dy = dx if dy is None else dy
        self.z, self.nx, self.ny, self.n, self.dx, self.dy, self.nu = z, nx, ny, nx * ny, dx, dy, nu
        fy = np.fft.fftfreq(ny, dy)[:, None]
        fx = np.fft.rfftfreq(nx, dx)[None, :]
        q = 2 * np.pi * np.hypot(fx, fy)
        with np.errstate(divide="ignore"):
            self._base = np.where(q > 0, 2.0 / q, 0.0)
        self.E = E
        self.p = np.zeros_like(z)
        self.pressao = 0.0
        self.iteracoes, self.convergiu, self.erro = 0, False, np.inf
        self._t = np.zeros_like(z)
        self._Gantigo, self._mantem = 0.0, False

    @property
    def E_estrela(self):
        return self.E / (1 - self.nu ** 2)

    def aplicar(self, entrada):
        """K · entrada (mm), com o E atual."""
        k = self._base * ((1 - self.nu ** 2) / self.E)
        return sfft.irfft2(sfft.rfft2(entrada, workers=1) * k, s=entrada.shape, workers=1)

    def definir(self, pressao, E=None):
        """Muda a pressão média (e o módulo) mantendo a pressão atual como ponto de partida."""
        P = max(float(pressao), 0.0)
        if E is not None and E > 0:
            self.E = E
        soma = self.p.sum()
        if soma > 0 and P > 0:
            self.p *= P * self.n / soma
        else:
            self.p.fill(P)
        self.pressao = P
        self.iteracoes, self.convergiu, self.erro = 0, P == 0, np.inf
        self._Gantigo, self._mantem = 0.0, False
        return self

    def iterar(self, maximo, tol=5e-4):
        P, z, n = self.pressao, self.z, self.n
        if P == 0:
            self.convergiu = True
            return self
        p, t = self.p, self._t
        for _ in range(maximo):
            if self.convergiu:
                break
            g = self.aplicar(p) - z
            A = p > 0
            nc = int(np.count_nonzero(A))
            if nc == 0:
                p.fill(P)
                continue
            g -= g[A].mean()
            gA = g[A]
            G = float(gA @ gA)
            beta = G / self._Gantigo if (self._mantem and self._Gantigo > 0) else 0.0
            t = np.where(A, g + beta * t, 0.0)
            r = self.aplicar(t)
            tA = t[A]
            rA = r[A]
            rA = rA - rA.mean()
            gt, rt = float(gA @ tA), float(rA @ tA)
            tau = gt / rt if rt > 0 else 0.0
            pn = np.zeros_like(p)
            novoA = p[A] - tau * tA
            neg = novoA < 0
            novoA[neg] = 0.0
            pn[A] = novoA
            fora = (~A) & (g < 0)                               # interpenetração: entra no contato
            pf = -tau * g[fora]
            pn[fora] = pf
            mudou = bool(neg.any() or (pf > 0).any())
            soma = pn.sum()
            if soma <= 0:
                p.fill(P)
                self._mantem = False
                continue
            dif = np.abs(pn - p).sum()
            antigo = p.sum()
            pn *= P * n / soma
            p = pn
            self.erro = dif / (antigo or 1.0)
            self._Gantigo, self._mantem = G, not mudou
            self.iteracoes += 1
            if self.erro < tol:
                self.convergiu = True
        self.p, self._t = p, t
        return self

    def campos(self):
        """u (deslocamento da face), c (cota do corpo rígido), folga = c + u − z, e um resumo."""
        p, z = self.p, self.z
        u = self.aplicar(p)
        A = p > 0
        nc = int(np.count_nonzero(A))
        c = float((z - u)[A].mean()) if nc else float(z.max())
        folga = c + u - z
        return dict(p=p.copy(), u=u, c=c, folga=folga, contato=A, resumo=dict(
            fracao_contato=nc / self.n, pressao_max=float(p.max()), pressao_media=float(p.mean()),
            pressao_media_no_contato=float(p[A].mean()) if nc else 0.0, folga_media=float(folga.mean()),
            vazio=float(np.maximum(folga, 0).mean()), iteracoes=self.iteracoes, convergiu=self.convergiu,
            erro=float(self.erro)))


def resolver_cargas(z, dx, cargas_pE, tol=1e-5, maximo=3000, nu=0.5):
    """Resolve as cargas p/E* em ordem crescente, reaproveitando a solução anterior (E = 1).

    Devolve uma lista de (carga, objeto de campos) na ordem de `cargas_pE`.
    """
    s = Contato(z, dx, E=1.0, nu=nu)
    saida = {}
    for carga in sorted(cargas_pE):
        s.definir(carga * s.E_estrela)
        s.iterar(maximo, tol)
        saida[carga] = s.campos()
    return [(c, saida[c]) for c in cargas_pE]
