#!/usr/bin/env python3
"""
gerar.py – Monta o HTML autônomo do simulador (abre com duplo clique, sem servidor e sem internet) a partir
do pacote de superfícies. Nada é carregado de fora: CSS, JavaScript e dados vão embutidos na página.

    python tools/gerar.py [dados/superficies_publicas.json] [-o build/index.html]

Por segurança só aceita pacote anonimizado (tools/anonimizar.py); para uso pessoal com nomes reais
use --permitir-nomes-reais e NÃO publique o resultado.
"""
import argparse
import base64
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELO = RAIZ / "src"
# Ordem de inclusão na página: modelos puros (também rodam no Node), núcleo, abas (na ordem das abas) e a página.
SCRIPTS = ["i18n.js", "i18n_filtros.js", "i18n_pendulo.js", "i18n_tutorial.js", "gl.js", "agua.js", "borracha.js", "contato.js", "pneu.js",
           "filtros.js", "parametros_sapata.js", "pendulo.js", "escoamento.js", "aquaplanagem.js", "agua_pneu.js", "psd.js", "sinteticas.js", "atrito_psd.js", "ifi.js", "incerteza.js", "desenho_borracha.js", "desenho_filtros.js",
           "desenho_pendulo.js", "desenho_aqua.js", "desenho_curvas.js",
           "nucleo.js", "aba_superficie.js", "aba_agua.js", "aba_borracha.js", "aba_filtros.js", "aba_pendulo.js", "aba_atrito.js", "aba_series.js", "tutorial.js", "app.js"]


MARCA = MODELO / "marca"
FONTES = [("Montserrat", "Montserrat-latin.woff2", "300 700"), ("Oswald", "Oswald-latin.woff2", "300 600")]
ASSINATURAS = {"{{ASSINATURA_CLARA}}": "assinatura-compacta-fundo-claro.svg",
               "{{ASSINATURA_ESCURA}}": "assinatura-compacta-fundo-escuro.svg"}


def _data_uri(arquivo: Path, tipo: str) -> str:
    return f"data:{tipo};base64," + base64.b64encode(arquivo.read_bytes()).decode("ascii")


def css_das_fontes() -> str:
    """@font-face com as fontes da marca embutidas (a página continua abrindo sem internet)."""
    return "\n".join(
        f'@font-face {{ font-family: "{familia}"; font-style: normal; font-weight: {pesos}; font-display: swap; '
        f'src: url({_data_uri(MARCA / arquivo, "font/woff2")}) format("woff2"); }}' for familia, arquivo, pesos in FONTES)


def montar_html(dados: dict) -> str:
    html = (MODELO / "modelo.html").read_text(encoding="utf-8")
    css = css_das_fontes() + "\n" + (MODELO / "estilo.css").read_text(encoding="utf-8")
    for marca, arquivo in ASSINATURAS.items():
        if marca not in html:
            raise SystemExit(f"modelo.html sem a marca {marca}")
        html = html.replace(marca, _data_uri(MARCA / arquivo, "image/svg+xml"))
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
