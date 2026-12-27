"""
test_publicacao.py – O que vai a público (pacote de dados, página montada e arquivos do repositório) só pode conter o
que foi decidido: nomes públicos ("SMA 3"), tipo, ponto de medição, números e perfis. Nada de rodovia, região, data,
nome de arquivo, caminho do servidor.

A conferência estrutural (lista do que é permitido) roda sempre. Se a variável CHAVE_PRIVADA apontar para a chave de
anonimização (CSV fora do repositório), confere também que nenhum nome real dela aparece em lugar nenhum.
"""
import csv
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tools"))

import gerar  # noqa: E402

PACOTE = RAIZ / "dados" / "superficies_publicas.json"
TIPOS = {"SMA", "MALA", "WB", "PA", "AC", "DSHV", "ISO"}
CHAVES_TOPO = {"formato", "versao_formato", "anonimizado", "projeto", "versao_nucleo", "cadeia", "superficies", "srt_fonte", "psd_info"}
CHAVES_SUP = {"nome", "tipo", "nx", "ny", "passo_mm", "escala_um", "frac_invalidos", "z_b64", "mp", "parametros", "perfis", "srt", "psd_medicoes"}
CHAVES_PERFIS = {"nativo", "cadeia_A", "abbott"}
DATA = re.compile(r"(?<!\d)(19|20)\d{2}-?[01]\d-?[0-3]\d(?!\d)")


@pytest.fixture(scope="module")
def pacote():
    if not PACOTE.exists():
        pytest.skip("sem o pacote público")
    return json.loads(PACOTE.read_text(encoding="utf-8"))


def _textos(o, caminho=""):
    """Todos os textos do JSON com o caminho, exceto os dados codificados (b64)."""
    if isinstance(o, dict):
        for k, v in o.items():
            yield from _textos(v, f"{caminho}.{k}")
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from _textos(v, f"{caminho}[{i}]")
    elif isinstance(o, str) and not caminho.endswith(("b64", "z_b64")):
        yield caminho, o


def test_pacote_so_tem_campos_permitidos(pacote):
    assert pacote["anonimizado"] is True
    assert set(pacote) <= CHAVES_TOPO, set(pacote) - CHAVES_TOPO
    for s in pacote["superficies"]:
        assert set(s) <= CHAVES_SUP, (s.get("nome"), set(s) - CHAVES_SUP)
        assert re.fullmatch(r"(SMA|MALA|WB|PA|AC|DSHV|ISO) [1-9]\d*", s["nome"]) and s["tipo"] in TIPOS
        assert s["nome"].split()[0] == s["tipo"] and re.fullmatch(r"MP\d", s["mp"])
        assert set(s.get("perfis", {})) <= CHAVES_PERFIS
        for m in s.get("psd_medicoes", []):
            assert {"mp", "sq_mm", "hurst", "hurst_sl5", "q", "C"} <= set(m) <= {"mp", "sq_mm", "hurst", "hurst_sl5", "q", "C", "q1d", "C1d"}
            assert len(m["q"]) == len(m["C"]) and len(m.get("q1d", [])) == len(m.get("C1d", []))
            assert all(isinstance(v, (int, float)) for v in m["q"] + m["C"] + m.get("q1d", []) + m.get("C1d", []))
        if s.get("srt") is not None:
            assert set(s["srt"]) == {"media", "min", "max"} and all(isinstance(v, int) for v in s["srt"].values())   # só o resumo do trecho
            assert s["srt"]["min"] <= s["srt"]["media"] <= s["srt"]["max"]
    nomes = [s["nome"] for s in pacote["superficies"]]
    assert len(nomes) == len(set(nomes))


def test_nenhum_texto_livre_no_pacote(pacote):
    permitidos = {".formato", ".projeto", ".versao_nucleo", ".cadeia", ".srt_fonte", ".psd_info"}
    for caminho, texto in _textos(pacote):
        if re.fullmatch(r"\.superficies\[\d+\]\.psd_medicoes\[\d+\]\.mp", caminho):
            assert re.fullmatch(r"MP\d", texto), (caminho, texto)
            continue
        if re.fullmatch(r"\.superficies\[\d+\]\.(nome|tipo|mp)", caminho):
            continue
        assert caminho in permitidos, (caminho, texto)
        assert not DATA.search(texto), (caminho, texto)


@pytest.mark.parametrize("app", list(gerar.APPS))
def test_pagina_sem_caminhos_nem_datas(pacote, tmp_path, app):
    saida = tmp_path / "index.html"
    assert gerar.main([str(PACOTE), "--app", app, "-o", str(saida)]) == 0
    html = saida.read_text(encoding="utf-8")
    sem_dados = re.sub(r'<script type="application/json" id="dados">.*?</script>', "", html, flags=re.S)
    for padrao in [r"/home/", r"/data/", r"[A-Za-z]:\\\\", r"\.laz\b", r"_PRIVADA", r"chave_anonimizacao"]:
        assert not re.search(padrao, html, re.IGNORECASE), padrao
    assert not DATA.search(sem_dados)


def _arquivos_do_repositorio():
    r = subprocess.run(["git", "ls-files"], cwd=RAIZ, capture_output=True, text=True)
    if r.returncode != 0:
        pytest.skip("fora de um repositório git")
    return [RAIZ / f for f in r.stdout.split() if (RAIZ / f).is_file()]


def test_repositorio_sem_caminhos_privados():
    for f in _arquivos_do_repositorio():
        if f.suffix not in {".py", ".js", ".html", ".css", ".md", ".txt", ".toml", ".cfg", ".yml", ".yaml", ".sh"}:
            continue
        texto = f.read_text(encoding="utf-8", errors="replace")
        for padrao in [r"/home/[a-z]", r"/data/[a-z]", r"chave_anonimizacao_PRIVADA\.csv"]:
            achados = [m.group(0) for m in re.finditer(padrao, texto)]
            permitido = f.name in {"anonimizar.py", "acrescentar_srt.py", "acrescentar_psd.py", "test_publicacao.py"} and padrao.startswith("chave")
            assert not achados or permitido, (f.relative_to(RAIZ), padrao)


@pytest.mark.skipif(not os.environ.get("CHAVE_PRIVADA"), reason="CHAVE_PRIVADA não definida")
def test_nenhum_nome_real_em_lugar_nenhum(pacote, tmp_path):
    linhas = list(csv.DictReader(open(os.environ["CHAVE_PRIVADA"], encoding="utf-8")))
    proibidos, so_publico = set(), set()
    for l in linhas:
        proibidos |= {l["arquivo"], l["data"], l["data"][:4] + "-" + l["data"][4:6] + "-" + l["data"][6:]}
        if not l["trecho"].upper().startswith("ISO"):
            proibidos.add(l["trecho"])
        if l["revestimento"] not in TIPOS:
            so_publico.add(l["revestimento"])        # código do revestimento: genérico, mas mais fino que o tipo público
    proibidos = {p for p in proibidos if p and len(p) >= 3}
    saida = tmp_path / "index.html"
    gerar.main([str(PACOTE), "-o", str(saida)])
    alvos = [(saida, saida.read_text(encoding="utf-8")), (PACOTE, PACOTE.read_text(encoding="utf-8"))]
    alvos += [(f, f.read_text(encoding="utf-8", errors="replace")) for f in _arquivos_do_repositorio()
              if f.suffix in {".py", ".js", ".html", ".css", ".md", ".json"} and f != PACOTE]
    for f, texto in alvos:
        texto_sem_b64 = re.sub(r'"(b64|z_b64)":"[^"]*"', "", texto)
        for p in proibidos | (so_publico if f in (saida, PACOTE) else set()):
            assert not re.search(rf"(?<![A-Za-z0-9]){re.escape(p)}(?![A-Za-z0-9])", texto_sem_b64), (f.name, p)


@pytest.mark.parametrize("app", list(gerar.APPS))
def test_pagina_versionada_esta_em_dia_com_o_codigo(tmp_path, app):
    """As páginas de build/ vão para o Git: têm de ser exatamente as que o código atual gera a partir do pacote público
    (senão alguém altera src/ e esquece de remontar). Para corrigir: python tools/gerar.py --todos."""
    nome = "build/index.html" if app == "completo" else f"build/{app}/index.html"
    r = subprocess.run(["git", "ls-files", "--error-unmatch", nome], cwd=RAIZ, capture_output=True, text=True)
    assert r.returncode == 0, f"{nome} fora do Git"
    saida = tmp_path / "index.html"
    assert gerar.main([str(PACOTE), "--app", app, "-o", str(saida)]) == 0
    assert saida.read_bytes() == (RAIZ / nome).read_bytes(), f"{nome} desatualizada: rode tools/gerar.py --todos e faça commit"


def test_apps_android_com_a_versao_da_nota_de_alteracoes():
    """android/apps/<app>/app.conf: mesma versão da nota mais nova do app; identificador próprio."""
    ids = set()
    for app in (a for a in gerar.APPS if a != "completo"):
        conf = dict(l.split("=", 1) for l in (RAIZ / "android" / "apps" / app / "app.conf").read_text().splitlines() if "=" in l and l[0] != "#")
        notas = (RAIZ / "src" / "apps" / f"{app}.js").read_text(encoding="utf-8").split("notas: [", 1)[1]
        assert conf["VERSAO"] == re.search(r'versao: "([\d.]+)"', notas).group(1), app
        assert conf["CODIGO"].isdigit()
        ids.add(conf["ID"])
    assert len(ids) == len(gerar.APPS) - 1 and "com.sergiocallai.texturesimulator" not in ids
