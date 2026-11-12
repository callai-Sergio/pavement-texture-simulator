"""
test_pagina.py – A página montada com o pacote PÚBLICO, aberta no Chrome sem interface: cada aba, a comparação lado a
lado e os parâmetros do endereço. Também confere, sem navegador, que todo texto usado existe em PT, EN e DE.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tools"))

import gerar  # noqa: E402

PACOTE = RAIZ / "dados" / "superficies_publicas.json"


@pytest.fixture(scope="module")
def pagina(tmp_path_factory):
    if not PACOTE.exists():
        pytest.skip("sem o pacote público")
    saida = tmp_path_factory.mktemp("pagina") / "index.html"
    assert gerar.main([str(PACOTE), "-o", str(saida)]) == 0
    return saida


def abrir(pagina: Path, query: str, tempo_ms: int = 10000) -> str:
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        pytest.skip("sem Chrome para abrir a página")
    r = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                        f"--virtual-time-budget={tempo_ms}", "--window-size=1500,950", "--dump-dom", f"file://{pagina}?{query}"],
                       capture_output=True, text=True, timeout=180, cwd=pagina.parent)
    dom = r.stdout
    assert re.search(r'data-estado="(ok|sem-webgl)"', dom), (query, re.search(r'id="erro"[^>]*>([^<]*)', dom))
    assert re.search(r'id="erro"[^>]*hidden', dom), (query, re.search(r'id="erro"[^>]*>([^<]*)', dom).group(1))
    return dom


def valor_da_linha(dom: str, tabela: str, rotulo: str) -> list[str]:
    """Textos das células de valor da linha cujo nome começa por 'rotulo' na tabela de id 'tabela'."""
    t = re.search(rf'<table id="{tabela}">(.*?)</table>', dom, re.S)
    assert t, tabela
    for tr in re.findall(r"<tr>(.*?)</tr>", t.group(1), re.S):
        celulas = [re.sub(r"<[^>]+>", "", c).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if celulas and celulas[0].startswith(rotulo):
            return celulas[1:]
    raise AssertionError(f"linha {rotulo!r} não encontrada em {tabela}")


def numero(texto: str) -> float:
    m = re.search(r"-?\d+(?:[.,]\d+)?", texto.replace("−", "-"))
    assert m, texto
    return float(m.group(0).replace(",", "."))


@pytest.mark.parametrize("query, tabela, rotulo", [
    ("aba=superficie", "tabela-parametros", "MPD"),
    ("aba=agua&nivel=0.1", "tabela-agua", "Mean water depth"),
    ("aba=agua&modo=retida", "tabela-agua", "Mean water depth"),
    ("aba=borracha&modelo=winkler", "tabela-borracha", "Real contact, share"),
    ("aba=filtros&s=0.25&l=2.5&mostrar=tirado_l&zoom=25", "tabela-cadeia", "Official MPD"),
])
def test_cada_aba_abre_e_mostra_numeros(pagina, query, tabela, rotulo):
    dom = abrir(pagina, "lang=en&sup=3&" + query)
    assert all(numero(v) == numero(v) for v in valor_da_linha(dom, tabela, rotulo))


def test_filtros_mpd_da_amostra_perto_do_oficial(pagina):
    dom = abrir(pagina, "lang=en&aba=filtros&sup=8")
    amostra = numero(valor_da_linha(dom, "tabela-cadeia", "MPD of the 5 profiles")[0])
    oficial = numero(valor_da_linha(dom, "tabela-cadeia", "Official MPD")[0])
    assert amostra == pytest.approx(oficial, rel=0.12)


def test_pendulo_mostra_srt_e_o_ajuste(pagina):
    dom = abrir(pagina, "lang=en&aba=pendulo&sup=12", tempo_ms=30000)
    assert numero(valor_da_linha(dom, "tabela-pendulo", "Measured SRT, section mean")[0]) > 20
    previsto = valor_da_linha(dom, "tabela-pendulo", "SRT from the fit")[0]
    assert 20 < numero(previsto) < 100                                    # todos os pavimentos foram calculados
    dom4 = abrir(pagina, "lang=en&aba=pendulo&sup=15", tempo_ms=15000)    # ISO 4: sem pêndulo
    assert "not measured" in valor_da_linha(dom4, "tabela-pendulo", "Measured SRT, section mean")[0]


def test_agua_sob_a_borracha(pagina):
    dom = abrir(pagina, "lang=en&aba=agua&modo=sob_borracha&sup=8&pressao=0.5", tempo_ms=30000)
    ao_longo = numero(valor_da_linha(dom, "tabela-agua", "Equivalent gap, along")[0])
    atraves = numero(valor_da_linha(dom, "tabela-agua", "Equivalent gap, across")[0])
    assert 1 < ao_longo < 2000 and 1 < atraves < 2000


def test_comparacao_lado_a_lado(pagina):
    dom = abrir(pagina, "lang=pt&aba=borracha&sup=8&comparar=12", tempo_ms=20000)
    assert re.search(r'id="caixa-b"(?![^>]*hidden)', dom)
    cab = re.search(r'<table id="tabela-borracha"><thead><tr><th></th><th>([^<]*)</th><th>([^<]*)</th>', dom)
    assert cab and cab.groups() == ("PA 1", "ISO 1")
    a, b = valor_da_linha(dom, "tabela-borracha", "Contato real, fração")
    assert numero(a) != numero(b)


def test_todos_os_textos_existem_nos_tres_idiomas():
    node = shutil.which("node")
    if not node:
        pytest.skip("sem Node.js")
    src = RAIZ / "src"
    arquivos = sorted(src.glob("i18n*.js"))
    corpo = "global.TEXTOS = undefined;\n" + "\n".join(
        f.read_text(encoding="utf-8").replace("const TEXTOS", "global.TEXTOS").replace("const IDIOMAS", "global.IDIOMAS")
        .replace("const UNIDADES", "global.UNIDADES").replace("let idiomaAtual", "global.idiomaAtual") for f in arquivos)
    corpo += "\nconsole.log(JSON.stringify(TEXTOS));"
    r = subprocess.run([node, "-e", "const location = {search: ''};\n" + corpo], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    textos = json.loads(r.stdout)
    for chave, v in textos.items():
        assert set(v) >= {"pt", "en", "de"} and all(v[l].strip() for l in ("pt", "en", "de")), chave
    usados = set(re.findall(r'data-t="([a-z_0-9]+)"', (src / "modelo.html").read_text(encoding="utf-8")))
    for f in src.glob("*.js"):
        usados |= set(re.findall(r'\bt\("([a-z_0-9]+)"', f.read_text(encoding="utf-8")))
    faltando = sorted(k for k in usados if k not in textos and not k.endswith("_"))     # "aba_" + id: prefixos montados
    assert not faltando, faltando


SONDA_CELULAR = """<script>
setTimeout(() => {
  const r = {largura: innerWidth, rolagem: document.documentElement.scrollWidth, toque: null};
  try {
    const cv = el("tela3d"), b = cv.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    cv.setPointerCapture = () => {};
    const ev = (tipo, id, x, y) => cv.dispatchEvent(new PointerEvent(tipo, {pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true}));
    const c0 = visoes.A.camera;
    ev("pointerdown", 1, cx - 20, cy); ev("pointerdown", 2, cx + 20, cy);
    ev("pointermove", 1, cx - 80, cy); ev("pointermove", 2, cx + 80, cy);         // pinça abrindo: aproxima
    ev("pointerup", 2, cx + 80, cy);
    const c1 = visoes.A.camera;
    ev("pointermove", 1, cx - 30, cy);                                             // sobrou um dedo: gira
    ev("pointerup", 1, cx - 30, cy);
    const c2 = visoes.A.camera;
    r.toque = {aproximou: c1.distancia < c0.distancia * 0.5, girou: c2.azimute !== c1.azimute};
  } catch (e) { r.toque = String(e); }
  parent.postMessage(JSON.stringify(r), "*");
}, 4000);
</script></body>"""


@pytest.mark.parametrize("query", ["aba=filtros&sup=8", "aba=borracha&sup=8&comparar=12", "aba=pendulo&sup=12"])
def test_celular_390px_sem_rolagem_lateral_e_com_toque(pagina, query):
    """A página num iframe de 390 px (o Chrome sem interface não abre janela com menos de 500 px)."""
    sonda = pagina.parent / "sonda.html"
    sonda.write_text(pagina.read_text(encoding="utf-8").replace("</body>", SONDA_CELULAR), encoding="utf-8")
    hospedeiro = pagina.parent / "celular.html"
    hospedeiro.write_text(f"""<body><iframe src="sonda.html?lang=pt&{query}" style="border:0;width:390px;height:844px"></iframe>
<script>addEventListener("message", (m) => {{ document.body.dataset.r = m.data; }});</script></body>""", encoding="utf-8")
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        pytest.skip("sem Chrome")
    r = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                        "--allow-file-access-from-files", "--virtual-time-budget=15000", "--window-size=500,900",
                        "--dump-dom", f"file://{hospedeiro}"], capture_output=True, text=True, timeout=180)
    m = re.search(r'data-r="([^"]*)"', r.stdout)
    assert m, r.stdout[-500:]
    res = json.loads(m.group(1).replace("&quot;", '"'))
    assert res["largura"] == 390 and res["rolagem"] <= 390, res
    assert res["toque"] == {"aproximou": True, "girou": True}, res
