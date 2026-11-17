"""Leitura dos mapas, nomes públicos e recortes (PLANO.md 2 e 3.2; decisão D1).

Os nomes privados (trecho, revestimento, pasta, arquivo, data) ficam só em memória, dentro de `Medicao.pasta`,
e nunca são impressos nem gravados. Tudo o que sai daqui usa `nome` (público), `tipo`, `mp`.
"""
import csv
import json
import os
from dataclasses import dataclass, field

import numpy as np

from preparo import passa_baixa

DADOS = "/data/callai/workspace/tyron/dados"
BASE = f"{DADOS}/Resultados_v3.5"
CHAVE = f"{DADOS}/chave_anonimizacao_PRIVADA.csv"
PASSO_MM = 0.088
LADO = 256
POSICOES = (0, 3, 6, 9)
N_POSICOES = 10
DESLOC_BRUTA = 57                # confirmado na etapa 0 nas 80 medições
LC_B2_MM = 0.7


@dataclass
class Medicao:
    nome: str                    # nome público, por ex. "SMA 1"
    tipo: str                    # "SMA"
    mp: int                      # 1..5
    sup: int                     # índice da superfície na ordem dos nomes públicos
    oficiais: dict = field(repr=False, default_factory=dict)
    pasta: str = field(repr=False, default="")   # privado: só em memória

    @property
    def rotulo(self):
        return f"{self.nome} MP{self.mp}"


def medicoes():
    """As 80 medições, em ordem de nome público e ponto."""
    proj = json.load(open(f"{BASE}/projeto.json"))
    chave = {(r["trecho"], r["revestimento"]): r["nome_publico"] for r in csv.DictReader(open(CHAVE))}
    nomes = sorted(set(chave.values()), key=lambda s: (s.split()[0], int(s.split()[1])))
    out = []
    for a in proj["arquivos"]:
        nome = chave[(a["trecho"], a["revestimento"])]
        pasta = os.path.join(BASE, a["pasta"])
        r = json.load(open(os.path.join(pasta, "resumo.json")))
        of = {k: r[k] for k in ("MPD", "SL5_Sq", "SL5_Ssk", "SL5_Sku", "H_macro")}
        out.append(Medicao(nome=nome, tipo=nome.split()[0], mp=int(a["mp"].replace("MP", "")),
                           sup=nomes.index(nome), oficiais=of, pasta=pasta))
    out.sort(key=lambda m: (m.sup, m.mp))
    return out


def nomes_publicos():
    return sorted({m.nome for m in medicoes()}, key=lambda s: (s.split()[0], int(s.split()[1])))


def mapa(m, dado):
    """dado 'F' = SL5 (visualizacao.npz:SL5_previa); 'R' = bruta (previa.npz:z). float64, mm."""
    if dado == "F":
        return np.load(os.path.join(m.pasta, "visualizacao.npz"))["SL5_previa"].astype(np.float64)
    if dado == "R":
        return np.load(os.path.join(m.pasta, "previa.npz"))["z"].astype(np.float64)
    raise ValueError(dado)


def forma_sl5(m):
    with np.load(os.path.join(m.pasta, "visualizacao.npz")) as v:
        return v["SL5_previa"].shape


def origens(forma_sl5_, dado):
    """Cantos (linha, coluna) dos 4 recortes (D1): faixa central de 256 linhas, 10 posições centralizadas."""
    ny, nx = forma_sl5_
    r0 = (ny - LADO) // 2
    c0 = (nx - N_POSICOES * LADO) // 2
    d = DESLOC_BRUTA if dado == "R" else 0
    return [(r0 + d, c0 + LADO * k + d) for k in POSICOES]


def mapa_banda(m, dado, banda):
    z = mapa(m, dado)
    if banda == "B2":
        z = passa_baixa(z, LC_B2_MM, PASSO_MM)          # no mapa inteiro, antes de recortar
    elif banda != "B1":
        raise ValueError(banda)
    return z


def recortes(m, dado, banda):
    """Lista de (posição, recorte 256 × 256 ou None se houver valor não finito)."""
    z = mapa_banda(m, dado, banda)
    out = []
    for k, (r, c) in zip(POSICOES, origens(forma_sl5(m), dado)):
        q = z[r:r + LADO, c:c + LADO]
        assert q.shape == (LADO, LADO), (m.rotulo, dado, q.shape)
        out.append((k, q.copy() if np.isfinite(q).all() else None))
    return out
