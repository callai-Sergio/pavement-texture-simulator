"""Etapa 6: nenhum `trecho`, `arquivo`, `pasta` (nem partes do caminho) ou `data` da chave e dos 80 registros do
projeto.json aparece nos arquivos do estudo que vão para o git (tudo fora de .venv/, logs/ e results/brutos/)."""
import csv
import json
import os
from pathlib import Path

import pytest

DADOS = "/data/callai/workspace/tyron/dados"
RAIZ = Path(__file__).resolve().parent.parent
FORA = (".venv", "logs", "__pycache__", ".pytest_cache", os.path.join("results", "brutos"))


def termos_privados():
    if not os.path.exists(f"{DADOS}/Resultados_v3.5/projeto.json"):
        pytest.skip("dados privados indisponíveis")
    p = json.load(open(f"{DADOS}/Resultados_v3.5/projeto.json"))
    t = set()
    for a in p["arquivos"]:
        for k in ("trecho", "arquivo", "pasta", "data"):
            if a.get(k):
                t.add(str(a[k]))
        t.update(x for x in str(a["pasta"]).replace("\\", "/").split("/") if len(x) > 3)
    for r in csv.DictReader(open(f"{DADOS}/chave_anonimizacao_PRIVADA.csv")):
        t.update(r[k] for k in ("trecho", "arquivo", "data"))
    return {x for x in t if len(x) >= 3}


def arquivos():
    for p in RAIZ.rglob("*"):
        rel = str(p.relative_to(RAIZ))
        if p.is_file() and not rel.startswith(FORA) and p.suffix not in (".png", ".pdf", ".pyc"):
            yield p


def test_sem_nomes_privados():
    termos = termos_privados()
    achados = [(str(p.relative_to(RAIZ)), len(s)) for p in arquivos()
               for s in termos if s in p.read_text(errors="ignore")]
    assert not achados, achados


def test_figuras_sem_nomes_privados():
    """PDFs guardam texto: confere os bytes também."""
    termos = termos_privados()
    achados = [(str(p.relative_to(RAIZ)), len(s)) for p in RAIZ.joinpath("results", "figuras").glob("*.pdf")
               for s in termos if s.encode() in p.read_bytes()]
    assert not achados, achados
