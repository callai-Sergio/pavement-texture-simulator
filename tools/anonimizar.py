#!/usr/bin/env python3
"""
anonimizar.py – Transforma o pacote do TextureLab (formato texturelab-superficies, com nomes reais de
rodovias, datas e arquivos) no pacote PÚBLICO do simulador.

  - mantém o TIPO de revestimento (SMA, PA, MALA, WB, AC, DSHV, ISO) e numera dentro do tipo por MPD
    crescente: "SMA 1" é o SMA de menor MPD. Cada pista de ensaio ISO é um item separado ("ISO 1"…);
  - remove rodovia/trecho, nome do arquivo e data;
  - grava a CHAVE (nome público ↔ trecho, revestimento, MP, arquivo, data) num CSV que NUNCA deve ficar
    no repositório: --chave dentro da pasta do repositório é recusado.

    python tools/anonimizar.py ../dados/Resultados_v3.5_superficies.json \
        --chave ../dados/chave_anonimizacao_PRIVADA.csv [-o dados/superficies_publicas.json]
"""
import argparse
import csv
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Primeiro padrão que casar com o revestimento define o tipo público. Revestimento desconhecido é erro:
# o nome original nunca passa para o pacote público sem alguém decidir o tipo.
TIPOS = [("SMA", r"^SMA"), ("MALA", r"^MALA"), ("WB", r"^WB"), ("PA", r"^PA"),
         ("AC", r"^AC"), ("DSHV", r"^DSHV"), ("ISO", r"^ISO")]

CAMPOS_REMOVIDOS = ("arquivo", "trecho", "revestimento", "data")
CAMPOS_CHAVE = ["nome_publico", "trecho", "revestimento", "mp", "arquivo", "data"]


def tipo_publico(revestimento: str) -> str:
    for tipo, padrao in TIPOS:
        if re.match(padrao, revestimento, re.IGNORECASE):
            return tipo
    raise SystemExit(f"Revestimento sem tipo público: {revestimento!r}. Acrescente em TIPOS (tools/anonimizar.py).")


def anonimizar(pacote: dict) -> tuple[dict, list[dict]]:
    """(pacote público, linhas da chave). Não altera o pacote de entrada."""
    if pacote.get("formato") != "texturelab-superficies" or pacote.get("versao_formato") != 1:
        raise SystemExit("Entrada não é um pacote texturelab-superficies versão 1.")
    por_tipo: dict[str, list[dict]] = {}
    for s in pacote["superficies"]:
        por_tipo.setdefault(tipo_publico(s["revestimento"]), []).append(s)

    publicas, chave = [], []
    for tipo in [t for t, _ in TIPOS if t in por_tipo]:
        itens = sorted(por_tipo[tipo], key=lambda s: ((s["parametros"].get("MPD") is None),
                                                      s["parametros"].get("MPD") or 0.0, s["arquivo"]))
        for n, s in enumerate(itens, start=1):
            nome = f"{tipo} {n}"
            novo = {k: v for k, v in s.items() if k not in CAMPOS_REMOVIDOS}
            publicas.append({"nome": nome, "tipo": tipo, **novo})
            chave.append({"nome_publico": nome, "trecho": s["trecho"], "revestimento": s["revestimento"],
                          "mp": s["mp"], "arquivo": s["arquivo"], "data": s["data"]})
    versao = str(pacote.get("versao_nucleo") or "")
    publico = {"formato": pacote["formato"], "versao_formato": pacote["versao_formato"], "anonimizado": True,
               "projeto": "TextureLab " + ".".join(versao.split(".")[:2]) if versao else "TextureLab",
               "versao_nucleo": pacote.get("versao_nucleo"), "cadeia": pacote.get("cadeia"),
               "superficies": publicas}
    return publico, chave


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pacote", type=Path, help="JSON do TextureLab (tools/exportar_superficies.py)")
    ap.add_argument("--chave", type=Path, required=True, help="CSV privado com a correspondência (fora do repositório)")
    ap.add_argument("-o", "--saida", type=Path, default=RAIZ / "dados" / "superficies_publicas.json")
    args = ap.parse_args(argv)

    chave_path = args.chave.resolve()
    if RAIZ in chave_path.parents:
        raise SystemExit(f"A chave de anonimização não pode ficar dentro do repositório ({RAIZ}).")
    publico, chave = anonimizar(json.loads(args.pacote.read_text(encoding="utf-8")))

    chave_path.parent.mkdir(parents=True, exist_ok=True)
    with chave_path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPOS_CHAVE)
        w.writeheader()
        w.writerows(chave)
    chave_path.chmod(0o600)
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    args.saida.write_text(json.dumps(publico, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{args.saida}  ({args.saida.stat().st_size / 1e6:.1f} MB, {len(publico['superficies'])} superfícies)")
    print(f"chave privada: {chave_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
