#!/usr/bin/env python3
"""
gerar.py – Monta o HTML autônomo do simulador (abre com duplo clique, sem servidor e sem internet) a partir
do pacote de superfícies. Nada é carregado de fora: CSS, JavaScript e dados vão embutidos na página.

    python tools/gerar.py [dados/superficies_publicas.json] [--app completo|pendulo|agua | --todos] [-o build/index.html]

Cada app é uma lista de abas (APPS); os scripts e os trechos de HTML que entram na página saem dela.

Por segurança só aceita pacote anonimizado (tools/anonimizar.py); para uso pessoal com nomes reais
use --permitir-nomes-reais e NÃO publique o resultado.
"""
import argparse
import base64
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELO = RAIZ / "src"
# Ordem de inclusão na página: modelos puros (também rodam no Node), núcleo, abas (na ordem das abas) e a página.
SCRIPTS = ["i18n.js", "i18n_filtros.js", "i18n_pendulo.js", "i18n_tutorial.js", "apps/completo.js", "gl.js", "agua.js", "borracha.js", "contato.js", "pneu.js",
           "filtros.js", "parametros_sapata.js", "agua_filme.js", "pendulo.js", "escoamento.js", "aquaplanagem.js", "agua_pneu.js", "psd.js",
           "sinteticas.js", "atrito_psd.js", "ifi.js", "incerteza.js", "desenho_borracha.js", "desenho_filtros.js",
           "desenho_pendulo.js", "desenho_aqua.js", "desenho_curvas.js", "nucleo.js", "contato_pagina.js",
           "aba_superficie.js", "aba_agua.js", "aba_borracha.js", "aba_filtros.js", "aba_pendulo.js", "aba_atrito.js", "aba_series.js",
           "tutorial.js", "notas.js", "app.js"]
# O que cada aba usa além dos scripts comuns (os que não aparecem em nenhuma linha daqui entram em todas as páginas).
_CONTATO = ["borracha.js", "aquaplanagem.js", "agua_pneu.js", "contato_pagina.js"]
SCRIPTS_DA_ABA = {
    "superficie": ["aba_superficie.js"],
    "agua": ["agua.js", "escoamento.js", "desenho_aqua.js", "aba_agua.js", *_CONTATO],
    "borracha": ["agua.js", "agua_filme.js", "desenho_aqua.js", "aba_borracha.js", *_CONTATO],
    "filtros": ["atrito_psd.js", "desenho_filtros.js", "aba_filtros.js"],
    "pendulo": ["borracha.js", "parametros_sapata.js", "agua_filme.js", "pendulo.js", "agua_pneu.js", "ifi.js", "desenho_pendulo.js", "aba_pendulo.js"],
    "atrito": ["agua.js", "atrito_psd.js", "aba_atrito.js"],
    "series": [*_CONTATO, "aba_series.js"],
}
ABAS = list(SCRIPTS_DA_ABA)                                  # ordem das abas na página
# Abas que leem os ajustes de outra: só entram junto com ela.
ABA_EXIGE = {"atrito": ["pendulo"], "series": ["agua", "pendulo"]}
# Cada app: as abas e os campos de cada superfície que ele não usa (saem da página). Um app com tela própria tem ainda
# "config" (o arquivo que define APP, no lugar de apps/completo.js) e "painel" (o HTML dos controles, no lugar do das abas).
APPS = {
    "completo": {"abas": ABAS, "sem_campos": []},
    "pendulo": {"abas": ["pendulo"], "sem_campos": ["psd_medicoes"], "config": "apps/pendulo.js", "painel": "apps/pendulo.painel.html"},
    "agua": {"abas": ["agua", "borracha"], "sem_campos": ["perfis", "psd_medicoes"], "config": "apps/agua.js", "painel": "apps/agua.painel.html"},
}


def scripts_das_abas(abas: list, config: str = "apps/completo.js") -> list:
    """Scripts da página com estas abas, na ordem de inclusão; config = arquivo que define APP."""
    for aba in abas:
        falta = [a for a in ABA_EXIGE.get(aba, []) if a not in abas]
        if falta:
            raise SystemExit(f"A aba {aba} usa os ajustes de {', '.join(falta)}: inclua também.")
    de_abas = {s for lista in SCRIPTS_DA_ABA.values() for s in lista}
    usados = {s for aba in abas for s in SCRIPTS_DA_ABA[aba]}
    return [config if s == "apps/completo.js" else s for s in SCRIPTS if s not in de_abas or s in usados]


def html_das_abas(abas: list, painel: str = "") -> str:
    """moldura.html com os trechos das abas: abas/<aba>.palco.html (gráficos) e abas/<aba>.painel.html (controles), ou o
    painel próprio do app. "{{parte x}}" num trecho entra de partes/x.html (controles comuns à página completa e a um app)."""
    html = (MODELO / "moldura.html").read_text(encoding="utf-8")
    for marca, parte in (("<!--{{PALCO}}-->\n", "palco"), ("<!--{{PAINEL}}-->\n", "painel")):
        if marca not in html:
            raise SystemExit(f"moldura.html sem a marca {marca.strip()}")
        arquivos = [MODELO / "abas" / f"{aba}.{parte}.html" for aba in ABAS if aba in abas]      # a aba Superfície não tem
        if parte == "painel" and painel:
            arquivos = [MODELO / painel]
        html = html.replace(marca, "\n".join(f.read_text(encoding="utf-8") for f in arquivos if f.exists()))
    return re.sub(r"<!--\{\{parte (\w+)\}\}-->\n", lambda m: (MODELO / "partes" / f"{m[1]}.html").read_text(encoding="utf-8"), html)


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


def montar_html(dados: dict, app: str = "completo") -> str:
    receita = APPS[app]
    abas, fora = receita["abas"], set(receita["sem_campos"])
    if fora:
        dados = {**dados, "superficies": [{k: v for k, v in s.items() if k not in fora} for s in dados["superficies"]]}
    html = html_das_abas(abas, receita.get("painel", ""))
    css = css_das_fontes() + "\n" + (MODELO / "estilo.css").read_text(encoding="utf-8")
    for marca, arquivo in ASSINATURAS.items():
        if marca not in html:
            raise SystemExit(f"moldura.html sem a marca {marca}")
        html = html.replace(marca, _data_uri(MARCA / arquivo, "image/svg+xml"))
    js = "\n".join((MODELO / s).read_text(encoding="utf-8") for s in scripts_das_abas(abas, receita.get("config", "apps/completo.js")))
    # "</" dentro de <script> fecharia a tag; em JSON a barra pode ser escapada sem mudar o valor.
    carga = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    for marca, texto in (("/*{{CSS}}*/", css), ("/*{{JS}}*/", js), ("{{DADOS}}", carga)):
        if marca not in html:
            raise SystemExit(f"moldura.html sem a marca {marca}")
        html = html.replace(marca, texto)
    return html


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pacote", type=Path, nargs="?", default=RAIZ / "dados" / "superficies_publicas.json")
    ap.add_argument("--app", choices=list(APPS), default="completo", help="qual página montar (padrão: completo)")
    ap.add_argument("--todos", action="store_true", help="monta as páginas de todos os apps em build/")
    ap.add_argument("-o", "--saida", type=Path, help="padrão: build/index.html (completo) ou build/<app>/index.html")
    ap.add_argument("--permitir-nomes-reais", action="store_true",
                    help="aceita pacote não anonimizado (só para uso pessoal; não publicar)")
    args = ap.parse_args(argv)
    if args.todos and args.saida:
        ap.error("--todos monta sempre em build/: não use com -o")

    dados = json.loads(args.pacote.read_text(encoding="utf-8"))
    if dados.get("formato") != "texturelab-superficies" or dados.get("versao_formato") != 1:
        raise SystemExit("Pacote não é texturelab-superficies versão 1.")
    if not dados.get("anonimizado") and not args.permitir_nomes_reais:
        raise SystemExit("Pacote não anonimizado: rode tools/anonimizar.py (ou use --permitir-nomes-reais).")
    for app in APPS if args.todos else [args.app]:
        saida = args.saida or RAIZ / "build" / ("" if app == "completo" else app) / "index.html"
        saida.parent.mkdir(parents=True, exist_ok=True)
        saida.write_text(montar_html(dados, app), encoding="utf-8")
        print(f"{saida}  ({saida.stat().st_size / 1e6:.1f} MB, {len(dados['superficies'])} superfícies)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
