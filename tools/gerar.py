#!/usr/bin/env python3
"""
gerar.py – Monta o HTML autônomo do simulador (abre com duplo clique, sem servidor e sem internet) a partir
do pacote de superfícies. Nada é carregado de fora: CSS, JavaScript e dados vão embutidos na página.

    python tools/gerar.py [dados/superficies_publicas.json] [-o build/index.html]

Por segurança só aceita pacote anonimizado (tools/anonimizar.py); para uso pessoal com nomes reais
use --permitir-nomes-reais e NÃO publique o resultado.
"""
import argparse
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELO = RAIZ / "src"
# Ordem de inclusão na página: modelos puros (também rodam no Node), núcleo, abas (na ordem das abas) e a página.
SCRIPTS = ["i18n.js", "i18n_filtros.js", "i18n_pendulo.js", "gl.js", "agua.js", "borracha.js", "contato.js", "pneu.js",
           "filtros.js", "pendulo.js", "escoamento.js", "desenho_borracha.js", "desenho_filtros.js", "desenho_pendulo.js",
           "nucleo.js", "aba_superficie.js", "aba_agua.js", "aba_borracha.js", "aba_filtros.js", "aba_pendulo.js", "app.js"]


def montar_html(dados: dict) -> str:
    html = (MODELO / "modelo.html").read_text(encoding="utf-8")
    css = (MODELO / "estilo.css").read_text(encoding="utf-8")
    js = "\n".join((MODELO / s).read_text(encoding="utf-8") for s in SCRIPTS)
    # "</" dentro de <script> fecharia a tag; em JSON a barra pode ser escapada sem mudar o valor.
    carga = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    for marca, texto in (("/*{{CSS}}*/", css), ("/*{{JS}}*/", js), ("{{DADOS}}", carga)):
        if marca not in html:
            raise SystemExit(f"modelo.html sem a marca {marca}")
        html = html.replace(marca, texto)
    return html


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pacote", type=Path, nargs="?", default=RAIZ / "dados" / "superficies_publicas.json")
    ap.add_argument("-o", "--saida", type=Path, default=RAIZ / "build" / "index.html")
    ap.add_argument("--permitir-nomes-reais", action="store_true",
                    help="aceita pacote não anonimizado (só para uso pessoal; não publicar)")
    args = ap.parse_args(argv)

    dados = json.loads(args.pacote.read_text(encoding="utf-8"))
    if dados.get("formato") != "texturelab-superficies" or dados.get("versao_formato") != 1:
        raise SystemExit("Pacote não é texturelab-superficies versão 1.")
    if not dados.get("anonimizado") and not args.permitir_nomes_reais:
        raise SystemExit("Pacote não anonimizado: rode tools/anonimizar.py (ou use --permitir-nomes-reais).")
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    args.saida.write_text(montar_html(dados), encoding="utf-8")
    print(f"{args.saida}  ({args.saida.stat().st_size / 1e6:.1f} MB, {len(dados['superficies'])} superfícies)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
