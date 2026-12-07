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


# ------------------------------------------------------------------ SRT (tools/acrescentar_srt.py), dados fictícios

import acrescentar_srt as srt  # noqa: E402


def _tabela_srt():
    """Tabela fictícia: trecho 1 (PA, mesma data), 2 (SMA, mesma data), 3 (ISO, 4 dias depois), 4 (ISO, 30 dias)."""
    linhas = []
    for rid, data, rev, valores in [("1", "2001-01-01", "PA 8", [40, 42, 44, 46, 48]),
                                    ("2", "2001-02-01", "SMA 11", [50, 51, 52, 53, 54]),
                                    ("3", "2001-03-05", "ISO 10844", [60, 61, 62, 63, 64.5]),
                                    ("4", "2001-06-01", "ISO 10844", [70, 70, 70, 70, 70])]:
        for i, v in enumerate(valores, start=1):
            linhas.append({"Road ID": rid, "Date": data, "State": "XX", "Surface course": rev,
                           "Measurement point": f"MP{i}", "SRT": str(v)})
    return linhas


def test_srt_liga_por_tipo_e_data_e_nao_copia_nada_da_tabela():
    chave = [{"nome_publico": "PA 1", "trecho": "Z05", "revestimento": "PA08", "mp": "MP2", "data": "20010101"},
             {"nome_publico": "SMA 1", "trecho": "Z03", "revestimento": "SMA11", "mp": "MP5", "data": "20010201"},
             {"nome_publico": "ISO 1", "trecho": "Z09", "revestimento": "ISO", "mp": "MP5", "data": "20010301"},
             {"nome_publico": "ISO 2", "trecho": "Z07", "revestimento": "ISO", "mp": "MP1", "data": "20020101"}]
    publico = {"formato": "texturelab-superficies", "versao_formato": 1, "anonimizado": True,
               "superficies": [{"nome": c["nome_publico"]} for c in chave]}
    novo = srt.acrescentar(publico, chave, _tabela_srt())
    s = {x["nome"]: x["srt"] for x in novo["superficies"]}
    assert s["PA 1"] == {"media": 44}
    assert s["SMA 1"] == {"media": 52}
    assert s["ISO 1"] == {"media": 62}           # 4 dias de diferença, único ISO próximo
    assert s["ISO 2"] is None                              # nenhum ISO a menos de 10 dias: sem SRT
    texto = json.dumps(novo)
    for proibido in ["XX", "2001", "Road", "State", "\"1\"", "Z0"]:
        assert proibido not in texto, proibido
    assert all(set(x["srt"]) == {"media"} for x in novo["superficies"] if x["srt"])   # nada por ponto
    assert "srt" not in publico["superficies"][0]           # não altera a entrada


def test_srt_some_nos_tipos_com_um_so_trecho():
    pacote = {"superficies": [{"nome": "SMA 1", "tipo": "SMA", "srt": {"media": 50}},
                              {"nome": "SMA 2", "tipo": "SMA", "srt": {"media": 52}},
                              {"nome": "PA 1", "tipo": "PA", "srt": {"media": 44}}]}
    novo = srt.esconder_tipos_unicos(pacote)
    assert [s["srt"] for s in novo["superficies"]] == [{"media": 50}, {"media": 52}, None]
    assert pacote["superficies"][2]["srt"] == {"media": 44}      # não altera a entrada


def test_srt_recusa_arquivos_privados_dentro_do_repositorio(tmp_path):
    pk = tmp_path / "p.json"
    pk.write_text(json.dumps({"anonimizado": True, "superficies": []}))
    with pytest.raises(SystemExit):
        srt.main([str(pk), "--chave", str(srt.RAIZ / "dados" / "chave.csv"), "--srt", str(tmp_path / "s.csv")])
