#!/usr/bin/env python3
"""
acrescentar_srt.py – Acrescenta o SRT do pêndulo ao pacote PÚBLICO, a partir de uma tabela agregada de SRT por
trecho e ponto de medição (CSV com as colunas Date, Surface course, Measurement point, SRT, Road ID).

Os trechos da tabela não têm o mesmo nome que os das medições de textura; a ligação é feita pela chave privada
(nome público → revestimento, MP, data) assim:
  - tipo de revestimento igual (o mesmo tipo público de tools/anonimizar.py);
  - data igual; se não houver, a data mais próxima até 10 dias, desde que só um trecho do tipo sobre sem par;
  - um trecho da tabela liga-se a no máximo um trecho de textura (os pares exatos são feitos primeiro).
Superfície sem par fica sem SRT (a página diz "sem medição").

O pacote recebe, por superfície, só a média do SRT do trecho (todos os pontos de medição), arredondada para inteiro.
O valor de cada ponto não vai: com o tipo e os valores por ponto, a linha da tabela de origem (que é pública e tem
estado e data) seria achada com facilidade. Nada da tabela que identifique o trecho (estado, data, número) é copiado.
Um tipo com um só trecho no pacote (ex.: PA 1) fica sem SRT: o tipo e a média bastariam para achar a linha da
tabela de origem e, com ela, a rodovia (esconder_tipos_unicos).

    python tools/acrescentar_srt.py dados/superficies_publicas.json \
        --chave ../dados/chave_anonimizacao_PRIVADA.csv --srt ../dados/<tabela_srt>.csv
"""
import argparse
import csv
import json
import re
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from anonimizar import RAIZ, tipo_publico  # noqa: E402

# Nome do revestimento na tabela de SRT → tipo público (o primeiro padrão que casar).
TIPOS_TABELA = [("ISO", r"^ISO"), ("PA", r"^PA\b"), ("SMA", r"^SMA"), ("AC", r"^AC\b"), ("DSHV", r"^DSH"),
                ("WB", r"^EAC|^WB"), ("MALA", r"^MA-?LN|^MALA")]
TOLERANCIA_DIAS = 10


def tipo_da_tabela(nome: str) -> str | None:
    for tipo, padrao in TIPOS_TABELA:
        if re.match(padrao, nome.strip(), re.IGNORECASE):
            return tipo
    return None


def _data(texto: str) -> date:
    t = texto.strip().replace("-", "")
    return date(int(t[:4]), int(t[4:6]), int(t[6:8]))


def ligar(chave: list[dict], tabela: list[dict]) -> dict[str, str]:
    """{nome_publico: Road ID}. Trecho de textura = (trecho, revestimento) da chave."""
    trechos_tab: dict[str, dict] = {}
    for r in tabela:
        t = trechos_tab.setdefault(r["Road ID"], {"tipo": tipo_da_tabela(r["Surface course"]), "data": _data(r["Date"])})
        if t["tipo"] is None:
            raise SystemExit(f"Revestimento da tabela de SRT sem tipo: {r['Surface course']!r}")
    trechos_tex: dict[tuple, dict] = {}
    for c in chave:
        trechos_tex.setdefault((c["trecho"], c["revestimento"]), {"tipo": tipo_publico(c["revestimento"]),
                                                                  "data": _data(c["data"]), "nomes": []})["nomes"].append(c["nome_publico"])
    par: dict[tuple, str] = {}
    livres = set(trechos_tab)
    for k, t in trechos_tex.items():                                   # 1) pares exatos (tipo e data)
        exatos = [r for r in livres if trechos_tab[r]["tipo"] == t["tipo"] and trechos_tab[r]["data"] == t["data"]]
        if len(exatos) == 1:
            par[k] = exatos[0]
            livres.discard(exatos[0])
    for k, t in trechos_tex.items():                                   # 2) data próxima, só se a escolha for única
        if k in par:
            continue
        perto = [r for r in livres if trechos_tab[r]["tipo"] == t["tipo"]
                 and abs((trechos_tab[r]["data"] - t["data"]).days) <= TOLERANCIA_DIAS]
        if len(perto) == 1:
            par[k] = perto[0]
            livres.discard(perto[0])
    return {nome: par[k] for k, t in trechos_tex.items() if k in par for nome in t["nomes"]}


def acrescentar(publico: dict, chave: list[dict], tabela: list[dict]) -> dict:
    """Devolve uma cópia do pacote com 'srt' em cada superfície ({'media': int} ou None)."""
    road = ligar(chave, tabela)
    novo = json.loads(json.dumps(publico))
    for s in novo["superficies"]:
        rid = road.get(s["nome"])
        linhas = [r for r in tabela if r["Road ID"] == rid and r["SRT"].strip()]
        valores = [float(r["SRT"]) for r in linhas]
        s["srt"] = {"media": round(sum(valores) / len(valores))} if valores else None
    novo["srt_fonte"] = "pêndulo SRT, média do trecho, arredondada para inteiro"
    return novo


def esconder_tipos_unicos(pacote: dict) -> dict:
    """Tira o SRT das superfícies cujo tipo só tem um trecho no pacote (devolve uma cópia)."""
    novo = json.loads(json.dumps(pacote))
    tipos = [s.get("tipo", s["nome"].split()[0]) for s in novo["superficies"]]
    for s, t in zip(novo["superficies"], tipos):
        if tipos.count(t) == 1:
            s["srt"] = None
    return novo


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pacote", type=Path, help="pacote público (é reescrito)")
    ap.add_argument("--chave", type=Path, required=True, help="CSV privado da anonimização (fora do repositório)")
    ap.add_argument("--srt", type=Path, required=True, help="CSV com o SRT por trecho e ponto de medição")
    args = ap.parse_args(argv)
    for p in (args.chave.resolve(), args.srt.resolve()):
        if RAIZ in p.parents:
            raise SystemExit(f"{p.name} é privado e não pode ficar dentro do repositório.")
    publico = json.loads(args.pacote.read_text(encoding="utf-8"))
    if not publico.get("anonimizado"):
        raise SystemExit("O pacote não é o público (anonimizado).")
    chave = list(csv.DictReader(args.chave.open(encoding="utf-8")))
    tabela = list(csv.DictReader(args.srt.open(encoding="utf-8")))
    novo = esconder_tipos_unicos(acrescentar(publico, chave, tabela))
    args.pacote.write_text(json.dumps(novo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for s in novo["superficies"]:
        print(f"{s['nome']:8s} SRT {s['srt']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
