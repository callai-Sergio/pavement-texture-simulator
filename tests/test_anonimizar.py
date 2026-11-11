"""
test_anonimizar.py – O pacote público não pode conter nome de rodovia, arquivo nem data (tools/anonimizar.py).
"""
import csv
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import anonimizar as an  # noqa: E402

# (trecho, revestimento, MP, MPD) – nomes FICTÍCIOS de trecho (Zxx): nenhum pode aparecer no pacote público.
REAIS = [("Z01", "SMA-LA", "MP3", 1.03), ("Z02", "SMA8S", "MP4", 0.83), ("Z03", "SMA11", "MP2", 0.77),
         ("Z04", "MALA", "MP4", 0.74), ("Z05", "PA08", "MP2", 1.40), ("Z06", "DSHV", "MP5", 1.03),
         ("Z07", "ISO", "MP5", 0.74), ("Z08", "ISO", "MP3", 0.47), ("Z09", "ISO", "MP4", 0.35)]


def _pacote():
    sups = [{"arquivo": f"{t}x_{r}_{mp}_3DT_20010101", "trecho": t, "revestimento": r, "mp": mp, "data": "20010101",
             "nx": 2, "ny": 2, "passo_mm": 0.176, "escala_um": 1.0, "frac_invalidos": 0.0, "z_b64": "AAAAAAAAAAA=",
             "parametros": {"MPD": mpd}, "perfis": {}} for t, r, mp, mpd in REAIS]
    return {"formato": "texturelab-superficies", "versao_formato": 1, "projeto": "Resultados_v3.5",
            "versao_nucleo": "3.5.0", "cadeia": "SL5", "superficies": sups}


def test_nomes_publicos_por_tipo_e_mpd():
    publico, chave = an.anonimizar(_pacote())
    nomes = {s["nome"]: s["parametros"]["MPD"] for s in publico["superficies"]}
    assert nomes == {"SMA 1": 0.77, "SMA 2": 0.83, "SMA 3": 1.03, "MALA 1": 0.74, "PA 1": 1.40, "DSHV 1": 1.03,
                     "ISO 1": 0.35, "ISO 2": 0.47, "ISO 3": 0.74}   # numeração por MPD crescente dentro do tipo
    assert publico["anonimizado"] is True and publico["projeto"] == "TextureLab 3.5"
    assert len(chave) == len(REAIS)
    assert {c["nome_publico"]: c["trecho"] for c in chave}["ISO 1"] == "Z09"


def test_nada_real_no_pacote_publico():
    publico, _ = an.anonimizar(_pacote())
    texto = json.dumps(publico, ensure_ascii=False)
    for proibido in ["Z01", "Z02", "Z03\"", "Z06", "Z07", "Z08", "Z09", "SMA-LA", "SMA8S", "PA08", "20010101",
                     "Resultados_v3", "3DT", "arquivo", "trecho", "\"data\""]:
        assert proibido not in texto, proibido


def test_revestimento_desconhecido_e_erro():
    p = _pacote()
    p["superficies"][0]["revestimento"] = "XYZ9"
    with pytest.raises(SystemExit):
        an.anonimizar(p)


def test_nao_altera_a_entrada():
    p = _pacote()
    antes = json.dumps(p)
    an.anonimizar(p)
    assert json.dumps(p) == antes


def test_main_grava_chave_fora_do_repo_e_recusa_dentro(tmp_path):
    pk = tmp_path / "bruto.json"
    pk.write_text(json.dumps(_pacote()))
    saida, chave = tmp_path / "pub.json", tmp_path / "priv" / "chave.csv"
    assert an.main([str(pk), "--chave", str(chave), "-o", str(saida)]) == 0
    linhas = list(csv.DictReader(chave.open(encoding="utf-8")))
    assert len(linhas) == 9 and {l["nome_publico"]: l["arquivo"] for l in linhas}["SMA 3"].startswith("Z01x_SMA-LA")
    assert oct(chave.stat().st_mode & 0o777) == "0o600"
    with pytest.raises(SystemExit):                                   # chave dentro do repositório
        an.main([str(pk), "--chave", str(an.RAIZ / "dados" / "chave.csv"), "-o", str(saida)])
