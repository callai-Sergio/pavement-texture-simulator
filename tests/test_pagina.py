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

import numpy as np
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
    norma = re.search(r'id="pendulo-norma"[^>]*>([^<]*)<', dom)              # Zener fracionário: ajuste às 5 temperaturas
    assert norma and norma.group(1).count(" Hz)") == 5 and "RMS" in norma.group(1)
    z1 = abrir(pagina, "lang=en&aba=pendulo&sup=12&visco=zener", tempo_ms=15000)
    assert re.search(r'id="pendulo-zener1-aviso"(?![^>]*hidden)', z1) and re.search(r'id="pendulo-tg-campo"[^>]*hidden', z1)
    dom4 = abrir(pagina, "lang=en&aba=pendulo&sup=15", tempo_ms=15000)    # ISO 4: sem pêndulo
    assert "not measured" in valor_da_linha(dom4, "tabela-pendulo", "Measured SRT, section mean")[0]


def test_agua_sob_a_borracha(pagina):
    dom = abrir(pagina, "lang=en&aba=agua&modo=sob_borracha&sup=8&pressao=0.5", tempo_ms=30000)
    ao_longo = numero(valor_da_linha(dom, "tabela-agua", "Equivalent gap, along")[0])
    atraves = numero(valor_da_linha(dom, "tabela-agua", "Equivalent gap, across")[0])
    assert 1 < ao_longo < 2000 and 1 < atraves < 2000
    assert re.search(r"\d ?(s|min|h)$", valor_da_linha(dom, "tabela-agua", "Virtual outflow time")[0])     # ensaio virtual de outflow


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
    corpo += "\nconst estado = {pendulo: {}, agua: {}}, definirAgua = () => {}, NOTAS = {};\n"
    corpo += "\n".join("{" + f.read_text(encoding="utf-8") + "\nNOTAS[APP.id] = [APP.notas || [], APP.tutorial || []]; }"
                       for f in sorted((src / "apps").glob("*.js")))
    corpo += "\nconsole.log(JSON.stringify({textos: TEXTOS, notas: NOTAS}));"
    r = subprocess.run([node, "-"], input="const location = {search: ''};\n" + corpo, capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    textos, notas = json.loads(r.stdout).values()
    for chave, v in textos.items():
        assert set(v) >= {"pt", "en", "de"} and all(v[l].strip() for l in ("pt", "en", "de")), chave
    mudancas = (RAIZ / "CHANGELOG.md").read_text(encoding="utf-8")
    for app, (lista, tutorial) in notas.items():
        for nota in lista:                                                             # nota de alteração: igual nos 3 idiomas
            assert len(nota["pt"]) == len(nota["en"]) == len(nota["de"]) > 0, (app, nota["versao"])
        nome = {"pendulo": "App Pêndulo SRT", "agua": "App Água no pavimento"}.get(app)
        assert not lista or f"**{nome}, versão {lista[0]['versao']}**" in mudancas, (app, "sem a versão no CHANGELOG.md")
        for secao in tutorial:
            assert all(set(item) == {"pt", "en", "de"} for item in secao["itens"]), (app, secao["id"])
    assert set(notas) == {"completo", "pendulo", "agua"} and notas["pendulo"][0] and notas["agua"][0]
    usados = set()
    for f in [src / "moldura.html", *(p for d in ("abas", "partes", "apps") for p in (src / d).glob("*.html"))]:
        usados |= set(re.findall(r'data-t="([a-z_0-9]+)"', f.read_text(encoding="utf-8")))
    for f in src.glob("*.js"):
        usados |= set(re.findall(r'\bt\("([a-z_0-9]+)"', f.read_text(encoding="utf-8")))
    faltando = sorted(k for k in usados if k not in textos and not k.endswith("_"))     # "aba_" + id: prefixos montados
    assert not faltando, faltando


SONDA_CELULAR = """<script>
setTimeout(() => {
  const r = {largura: innerWidth, rolagem: document.documentElement.scrollWidth, toque: null, comandos: el("comandos") && el("comandos").previousElementSibling.id,
             vistas: [...document.querySelectorAll("#tela3d, #caixa-b:not([hidden]) #tela3d-b")].map((c) => c.clientHeight + "x" + c.clientWidth)};
  try {
    const lig = new URLSearchParams(location.search).get("ligar_comparacao");     // liga a comparação depois de abrir
    if (lig && !estado.B) { const c = el("sel-comparar"); c.value = lig; c.dispatchEvent(new Event("change")); }
    const cv = el("tela3d"), b = cv.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    cv.setPointerCapture = () => {};
    const ev = (tipo, id, x, y) => cv.dispatchEvent(new PointerEvent(tipo, {pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true}));
    const c0 = visoes.A.camera;
    r.vistas = [...document.querySelectorAll("#tela3d, #caixa-b:not([hidden]) #tela3d-b")].map((c) => c.clientHeight + "x" + c.clientWidth);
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


@pytest.mark.parametrize("query", ["aba=filtros&sup=8", "aba=borracha&sup=8&comparar=12", "aba=pendulo&sup=12",
                                   "aba=superficie&sup=0&ligar_comparacao=7"])
def test_celular_390px_sem_rolagem_lateral_e_com_toque(pagina, query):
    conferir_celular(pagina, query)


def conferir_celular(pagina, query):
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
                        "--force-device-scale-factor=3",       # como num celular: o canvas tem 3× mais pixels que o tamanho CSS
                        "--dump-dom", f"file://{hospedeiro}"], capture_output=True, text=True, timeout=180)
    m = re.search(r'data-r="([^"]*)"', r.stdout)
    assert m, r.stdout[-500:]
    res = json.loads(m.group(1).replace("&quot;", '"'))
    assert res["largura"] == 390 and res["rolagem"] <= 390, res
    assert res["toque"] == {"aproximou": True, "girou": True}, res
    assert len(set(res["vistas"])) == 1, res          # na comparação as duas vistas 3D têm o mesmo tamanho (mesmo zoom aparente)
    return res


def test_agua_tempo_de_chuva_ate_a_lamina(pagina):
    dom = abrir(pagina, "lang=en&aba=agua&modo=retida&sup=8&chuva=20")
    lamina = numero(valor_da_linha(dom, "tabela-agua", "Mean water depth")[0])
    tempo = valor_da_linha(dom, "tabela-agua", "Rain time to saturation")[0]
    segundos = numero(tempo) * (60 if "min" in tempo else 1)
    assert segundos == pytest.approx(lamina / 20 * 3600, rel=0.05, abs=1)


def test_comparacao_diz_de_quem_e_o_grafico_e_troca(pagina):
    dom = abrir(pagina, "lang=pt&aba=filtros&sup=8&comparar=12", tempo_ms=15000)
    assert len(re.findall(r'<figcaption[^>]*data-de="PA 1"', dom)) >= 5          # gráficos de um só pavimento: o primeiro
    assert re.search(r'<figcaption[^>]*data-todos[^>]*>', dom) and not re.search(r'data-todos[^>]*data-de|data-de[^>]*data-todos', dom)
    assert re.search(r'<button id="trocar"(?![^>]*hidden)', dom)
    sozinho = abrir(pagina, "lang=pt&aba=filtros&sup=8")
    assert "data-de=" not in sozinho and re.search(r'<button id="trocar"[^>]*hidden', sozinho)


def test_agua_tempo_ate_encher_a_textura(pagina):
    dom = abrir(pagina, "lang=en&aba=agua&sup=8&chuva=10")
    tempo = valor_da_linha(dom, "tabela-agua", "Rain time to fill the texture")[0]
    minutos = numero(tempo) * {"s": 1 / 60, "min": 1, "h": 60}[tempo.split()[-1]]
    assert 1 < minutos < 30          # PA 1 (MPD ≈ 1,4 mm): lâmina da textura cheia de 0,5 a 2 mm → 3 a 12 min a 10 mm/h


def test_pendulo_molhado_mostra_contato_seco(pagina):
    dom = abrir(pagina, "lang=en&aba=pendulo&sup=8&agua_p=1", tempo_ms=30000)
    seco = numero(valor_da_linha(dom, "tabela-pendulo", "Edge in dry contact")[0])
    contato = numero(valor_da_linha(dom, "tabela-pendulo", "Edge in contact")[0])
    assert 0 <= seco <= contato


def test_agua_perfil_aparece_e_some(pagina):
    com = abrir(pagina, "lang=en&aba=agua&sup=8&perfil=1&perfil_pos=0.3&comparar=12")
    assert re.search(r'id="faixa-perfil-agua"(?![^>]*hidden)', com)
    assert re.search(r'id="agua-perfil-nota"(?![^>]*hidden)', com)
    sem = abrir(pagina, "lang=en&aba=agua&sup=8")
    assert re.search(r'id="faixa-perfil-agua"[^>]*hidden', sem)
    sob = abrir(pagina, "lang=en&aba=agua&sup=8&perfil=1&modo=aquaplanagem")             # só nos modos nível e retida
    assert re.search(r'id="faixa-perfil-agua"[^>]*hidden', sob)


def test_pendulo_molhado_mostra_o_filme_espremido(pagina):
    dom = abrir(pagina, "lang=en&aba=pendulo&sup=8&agua_p=1", tempo_ms=30000)
    faixa = re.search(r'<div class="([^"]*)"[^>]*id="faixa-pendulo"', dom)
    assert re.search(r'id="quadro-filme"(?![^>]*hidden)', dom) and faixa and "quatro" in faixa.group(1).split()
    seco = abrir(pagina, "lang=en&aba=pendulo&sup=8", tempo_ms=15000)
    assert re.search(r'id="quadro-filme"[^>]*hidden', seco)


def test_borracha_molhada_posicao_na_pegada_e_selamento(pagina):
    valores = {}
    for s in (0, 0.3, 1):
        dom = abrir(pagina, f"lang=en&aba=borracha&sup=3&molhado=1&pressao=0.8&modelo=winkler&pos_pegada={s}", tempo_ms=15000)
        valores[s] = numero(valor_da_linha(dom, "tabela-borracha", "Dry contact at")[0])
        contato = numero(valor_da_linha(dom, "tabela-borracha", "Real contact, share")[0])
        selado = numero(valor_da_linha(dom, "tabela-borracha", "Void sealed by the rubber")[0])
        assert 0 <= selado <= 100
    assert valores[0] == 0 and valores[0] <= valores[0.3] <= valores[1] <= contato


def test_aquaplanagem_dos_dois_pavimentos(pagina):
    dom = abrir(pagina, "lang=en&aba=agua&modo=aquaplanagem&sup=8&comparar=12&vel=95")
    pa, iso = (numero(v) for v in valor_da_linha(dom, "tabela-agua", "Hydroplaning onset"))
    assert 60 < iso < pa < 140                            # PA 1 tem muito mais textura que ISO 1
    assert all("± 8" in v for v in valor_da_linha(dom, "tabela-agua", "Hydroplaning onset"))
    assert valor_da_linha(dom, "tabela-agua", "At the chosen speed") == ["within the ±8 band", "within the ±8 band"]
    assert "Porous asphalt" in dom and "Film below 2.4 mm" in dom                       # avisos: PA e lâmina de 2 mm
    chuva = abrir(pagina, "lang=en&aba=agua&modo=aquaplanagem&sup=8&comparar=12&fonte=chuva&chuva_aqua=100&drenagem=10&declividade=2")
    l_pa, l_iso = (numero(v) for v in valor_da_linha(chuva, "tabela-agua", "Film above the texture"))
    assert 0 <= l_pa < l_iso                              # mais textura: mais água fica dentro dela


def test_pneu_na_pista_molhada_contato_cai_com_a_velocidade(pagina):
    contato = {}
    for v in (0, 60, 120):
        dom = abrir(pagina, f"lang=en&aba=borracha&modelo=winkler&sup=8&molhado=1&lamina=2&vel={v}", tempo_ms=15000)
        contato[v] = numero(valor_da_linha(dom, "tabela-borracha", "Real contact, share")[0])
        seco = numero(valor_da_linha(dom, "tabela-borracha", "Dry contact")[0])
        assert 0 <= seco <= contato[v] + 1e-9
    vp = numero(valor_da_linha(dom, "tabela-borracha", "Hydroplaning onset")[0])
    assert vp < 120 and contato[0] > contato[60] > contato[120] == 0       # acima de Vp: aquaplanagem, nenhum contato


def test_aba_atrito_psd_seco_selado_e_tabela_de_pontos(pagina):
    dom = abrir(pagina, "lang=en&aba=atrito&sup=8&comparar=12&selado=1", tempo_ms=20000)
    assert "Not validated against measurement; does not predict SRT" in dom
    seco = [numero(v) for v in valor_da_linha(dom, "tabela-atrito", "Dry μ (3D patch)")]
    selado = [numero(v) for v in valor_da_linha(dom, "tabela-atrito", "Wet μ, sealed pools")]
    assert all(0 < m <= s for m, s in zip(selado, seco))
    assert all(numero(v) > 0 for v in valor_da_linha(dom, "tabela-atrito", "Hysteresis μ"))
    sup = abrir(pagina, "lang=en&aba=superficie&sup=8")
    linhas = [valor_da_linha(sup, "tabela-mps", f"MP{k}")[0] for k in range(1, 6)]
    assert all(v.startswith("Sq ") and "H " in v for v in linhas) and sum("◄" in v for v in linhas) == 1


def test_borracha_camada_finita_e_malha_citada(pagina):
    meio = abrir(pagina, "lang=en&aba=borracha&sup=8", tempo_ms=30000)
    fina = abrir(pagina, "lang=en&aba=borracha&sup=8&camada=1", tempo_ms=30000)
    assert "mm grid)" in meio                                                    # a fração de contato cita a malha
    a = numero(valor_da_linha(meio, "tabela-borracha", "Real contact, share")[0])
    b = numero(valor_da_linha(fina, "tabela-borracha", "Real contact, share")[0])
    assert 0 < b < a                                                             # camada incompressível fina: mais rígida, menos contato


def test_curva_ifi_na_aba_pendulo(pagina):
    dom = abrir(pagina, "lang=en&aba=pendulo&sup=8&comparar=12", tempo_ms=40000)
    sp = [numero(v) for v in valor_da_linha(dom, "tabela-ifi", "Speed constant Sp")]
    f60 = [numero(v) for v in valor_da_linha(dom, "tabela-ifi", "F60")]
    assert sp[0] > sp[1] > 14.2 and all(0.05 < f < 1 for f in f60)             # PA 1 tem mais macrotextura que ISO 1
    assert "Not validated on these pavements" in dom


def test_bandas_de_monte_carlo_nas_tabelas(pagina):
    dom = abrir(pagina, "lang=en&aba=pendulo&sup=8", tempo_ms=60000)
    banda = valor_da_linha(dom, "tabela-pendulo", "μ_h: median")[0]
    med, p5, p95 = (float(x.replace(",", ".")) for x in re.findall(r"\d+[.,]\d+", banda))
    cmin, cmax = (float(x.replace(",", ".")) for x in re.findall(r"\d+[.,]\d+", valor_da_linha(dom, "tabela-pendulo", "μ_h: range corners")[0]))
    assert p5 <= med <= p95 and cmin <= cmax and cmin <= p5 + 0.02 and cmax >= p95 - 0.02
    assert "variation allowed by the slider standard + assumptions" in dom
    aqua = abrir(pagina, "lang=en&aba=agua&modo=aquaplanagem&sup=8")
    v = [float(x) for x in re.findall(r"\d+", valor_da_linha(aqua, "tabela-agua", "Onset with pressure")[0])]
    assert v[1] < v[0] < v[2]


def test_janela_de_escala_alimenta_os_modelos(pagina):
    base = abrir(pagina, "lang=en&aba=borracha&modelo=winkler&sup=8", tempo_ms=15000)
    jan = abrir(pagina, "lang=en&aba=borracha&modelo=winkler&sup=8&jmin=2.5&jmax=8", tempo_ms=15000)
    a = numero(valor_da_linha(base, "tabela-borracha", "Real contact, share")[0])
    b = numero(valor_da_linha(jan, "tabela-borracha", "Real contact, share")[0])
    info = lambda dom: re.search(r'id="info-medicao">([^<]*)', dom).group(1)
    assert b > a and "scale window λ 2.50–8.0 mm" in info(jan) and "scale window" not in info(base)     # superfície mais lisa: mais contato
    filt = abrir(pagina, "lang=en&aba=filtros&sup=8&jmin=1", tempo_ms=20000)
    sq = numero(valor_da_linha(filt, "tabela-janela", "Sq of the patch in the window")[0])
    assert 0 < sq < 0.6 and numero(valor_da_linha(filt, "tabela-janela", "Spectrum anisotropy")[0]) > 0
    assert numero(valor_da_linha(filt, "tabela-cadeia", "Official MPD")[0]) == pytest.approx(1.402, abs=0.001)   # o MPD não muda com a janela
    assert "scale window λ 1.00–∞ mm" in info(filt)


def _csv_da_serie(dom):
    import html
    m = re.search(r'<textarea id="series-csv"[^>]*>(.*?)</textarea>', dom, re.S)
    assert m
    linhas = html.unescape(m.group(1)).strip().splitlines()
    return [l for l in linhas if l.startswith("#")], [l for l in linhas if not l.startswith("#")]


def test_series_varredura_tabela_e_csv(pagina):
    dom = abrir(pagina, "lang=en&aba=series&sup=8&comparar=12&serie=aqua_lamina", tempo_ms=20000)
    coment, dados = _csv_da_serie(dom)
    assert len(coment) == 2 and "Hydroplaning onset" in coment[0]
    cab = dados[0].split('","')
    assert len(cab) == 17 and "PA 1" in dados[0] and "ISO 4" in dados[0]         # x + os 16 pavimentos
    m = np.array([[float(v) for v in l.split(",")] for l in dados[1:]])
    assert m.shape == (12, 17) and m[0, 0] == pytest.approx(0.5) and m[-1, 0] == pytest.approx(10)
    assert (np.diff(m[:, 1:], axis=0) < 0).all()                                 # mais água: aquaplana antes, em todos
    tab = re.search(r'<table id="tabela-series">(.*?)</table>', dom, re.S).group(1)
    assert tab.count("<tr>") == 13 and "PA 1" in tab and "ISO 1" in tab          # cabeçalho + 12 linhas, só os mostrados
    contato = abrir(pagina, "lang=en&aba=series&sup=8&serie=contato_pressao", tempo_ms=20000)
    c = np.array([[float(v) for v in l.split(",")] for l in _csv_da_serie(contato)[1][1:]])
    assert (np.diff(c[:, 1:], axis=0) > 0).all() and c[:, 1:].max() <= 100       # mais pressão: mais contato


def test_series_monte_carlo_com_dois_parametros_incertos(pagina):
    dom = abrir(pagina, "lang=en&aba=series&sup=8&serie=mc_contato", tempo_ms=30000)
    coment, dados = _csv_da_serie(dom)
    assert dados[0].startswith("pavimento,mediana_%,p5,p95,canto_min,canto_max") and len(dados) == 17
    for l in dados[1:]:
        med, p5, p95, cmin, cmax = (float(v) for v in l.split(",")[1:])
        assert cmin <= p5 <= med <= p95 <= cmax                                  # função monótona em P e E: os cantos contêm a banda


def test_gemeo_sintetico_e_psi(pagina):
    """'Comparar com' → gêmeo sintético: a página abre sem erro, com o aviso (gerando ou já gerado) e o seletor certo;
    a pressão do pneu aparece também em psi."""
    dom = abrir(pagina, "lang=en&aba=filtros&sup=8&comparar=S2", tempo_ms=20000)
    nota = re.search(r'<p class="sub nota-sintetica" id="nota-sintetica"(?![^>]*hidden)[^>]*>([^<]*)', dom)
    assert nota and ("Generating the Gaussian" in nota.group(1) or "was generated here from the patch of PA 1" in nota.group(1))
    assert re.search(r'<optgroup[^>]*id="grupo-sintetica"[^>]*label="Same spectrum', dom)
    borr = abrir(pagina, "lang=en&aba=borracha&sup=8")
    assert re.search(r'id="borracha-pressao-valor"[^>]*>\d\.\d\d MPa \(\d+ psi\)<', borr)


@pytest.mark.parametrize("lang,titulo", [("pt", "Como usar o simulador"), ("en", "How to use the simulator"), ("de", "So funktioniert der Simulator")])
def test_tutorial_abre_no_idioma(pagina, lang, titulo):
    """&tutorial abre a janela do tutorial: título no idioma, uma seção por item de TUTORIAL, marcas trocadas."""
    dom = abrir(pagina, f"lang={lang}&aba=pendulo&tutorial")
    janela = re.search(r'<dialog id="tutorial"[^>]*>(.*?)</dialog>', dom, re.S)
    assert janela and re.search(r'<dialog id="tutorial"[^>]*\sopen', dom)
    assert titulo in janela.group(1)
    assert len(re.findall(r'<section id="tutorial-', janela.group(1))) == 12
    assert "{" not in re.sub(r"<[^>]+>", "", janela.group(1))
    n = len(json.loads(PACOTE.read_text(encoding="utf-8"))["superficies"])
    assert f" {n} " in janela.group(1)


# ------------------------------------------------------------------ um app por receita (gerar.APPS)

TABELA_DA_ABA = {"superficie": "tabela-parametros", "agua": "tabela-agua", "borracha": "tabela-borracha", "pendulo": "tabela-pendulo"}


@pytest.fixture(scope="module")
def pagina_do_app(tmp_path_factory):
    if not PACOTE.exists():
        pytest.skip("sem o pacote público")
    pasta = tmp_path_factory.mktemp("apps")

    def montar(app):
        saida = pasta / f"{app}.html"
        if not saida.exists():
            assert gerar.main([str(PACOTE), "--app", app, "-o", str(saida)]) == 0
        return saida
    return montar


def test_todo_script_esta_na_lista_e_as_dependencias_existem():
    assert sorted(["apps/completo.js", *(f.name for f in (RAIZ / "src").glob("*.js"))]) == sorted(gerar.SCRIPTS)
    configs = {r.get("config", "apps/completo.js") for r in gerar.APPS.values()}
    assert configs == {f"apps/{f.name}" for f in (RAIZ / "src" / "apps").glob("*.js")}
    assert {s for lista in gerar.SCRIPTS_DA_ABA.values() for s in lista} <= set(gerar.SCRIPTS)
    assert gerar.scripts_das_abas(gerar.ABAS) == gerar.SCRIPTS                          # o completo leva tudo
    with pytest.raises(SystemExit):
        gerar.scripts_das_abas(["series"])                                              # Séries lê os ajustes de outras abas


def guia_marcada(dom):
    return re.findall(r'<button[^>]*data-aba="(\w+)"[^>]*aria-selected="true"', dom)


@pytest.mark.parametrize("query, guia", [
    ("aba=agua&sup=8&comparar=12&perfil=1&nivel=0.1", "chuva"),
    ("aba=agua&sup=8&modo=retida", "chuva"),
    ("aba=agua&sup=8&modo=sob_borracha&pressao=0.3", "pneu"),
    ("aba=agua&sup=8&comparar=12&modo=aquaplanagem&lamina=3&vel=95&pneu=meio", "aquaplanagem"),
    ("aba=borracha&sup=8&comparar=12&molhado=1&modelo=winkler&lamina=3&vel=50&sulco=4", "pneu"),
])
def test_app_da_agua_da_os_numeros_do_completo(pagina, pagina_do_app, query, guia):
    dom = abrir(pagina_do_app("agua"), "lang=pt&tutorial&" + query, tempo_ms=30000)
    assert guia_marcada(dom) == [guia]
    tabela = TABELA_DA_ABA[re.search(r"aba=(\w+)", query).group(1)]
    achar = lambda d: re.sub(r"<tr><td>Início com a pressão em ±15 %.*?</tr>", "",               # linha do Monte Carlo
                             re.search(rf'<table id="{tabela}">(.*?)</table>', d, re.S).group(1))
    assert achar(dom).count("<tr>") > 3 and achar(dom) == achar(abrir(pagina, "lang=pt&" + query, tempo_ms=30000))
    tutorial = re.search(r'<dialog id="tutorial"[^>]*>(.*?)</dialog>', dom, re.S).group(1)
    assert not re.search(r"Monte Carlo|gêmeo|aba Borracha|\{", tutorial)
    assert "aba Borracha" not in re.search(r'<aside class="painel">(.*?)</aside>', dom, re.S).group(1)


def test_app_da_agua_um_so_pneu_para_as_duas_guias(pagina_do_app):
    """Pneu, velocidade e a lâmina calculada pela chuva dão a mesma velocidade de aquaplanagem nas duas guias."""
    q = "lang=pt&sup=8&comparar=3&pneu=limite&vel=70&fonte=chuva&chuva_aqua=120&declividade=1"
    contato, aqua = (abrir(pagina_do_app("agua"), f"{q}&{e}", tempo_ms=30000) for e in ("aba=borracha&modelo=winkler", "modo=aquaplanagem"))
    rotulo = "Início da aquaplanagem"
    vp = [numero(v) for v in valor_da_linha(contato, "tabela-borracha", rotulo)]
    assert vp == [numero(v) for v in valor_da_linha(aqua, "tabela-agua", rotulo)] and len(vp) == 2


def test_app_da_agua_guias_e_vista_lembrada(pagina_do_app):
    app = pagina_do_app("agua")
    sonda = app.parent / "sonda_guias_agua.html"
    sonda.write_text(app.read_text(encoding="utf-8").replace("</body>", """<script>
const clicar = (g) => document.querySelector('button[data-aba="' + g + '"]').click(), visto = [];
const ver = () => visto.push(guiaAtual().id + ":" + estado.aba + ":" + estado.agua.modo);
setTimeout(() => {
  const vista = el("app-vista"), modo = el("agua-modo");
  modo.value = "retida"; modo.dispatchEvent(new Event("change")); ver();
  clicar("pneu"); ver();
  vista.value = "escoamento"; vista.dispatchEvent(new Event("change")); ver();
  clicar("aquaplanagem"); ver(); clicar("chuva"); ver(); clicar("pneu"); ver();
  vista.value = "contato"; vista.dispatchEvent(new Event("change")); ver();
  document.body.dataset.visto = visto.join(" ");
}, 1500);</script></body>"""), encoding="utf-8")
    visto = re.search(r'data-visto="([^"]*)"', abrir(sonda, "lang=pt&modelo=winkler", tempo_ms=30000)).group(1).split()
    assert visto == ["chuva:agua:retida", "pneu:borracha:retida", "pneu:agua:sob_borracha", "aquaplanagem:agua:aquaplanagem",
                     "chuva:agua:retida", "pneu:agua:sob_borracha", "pneu:borracha:retida"]


def test_outflow_nao_depende_da_pista_molhada(pagina):
    """O ensaio é parado: a pista molhada da aba Borracha não pode mudar o escoamento sob a borracha (aba Água)."""
    q = "lang=pt&aba=agua&modo=sob_borracha&sup=3"
    seco, molhado = (re.search(r'<table id="tabela-agua">(.*?)</table>', abrir(pagina, q + e, tempo_ms=30000), re.S).group(1)
                     for e in ("", "&molhado=1&vel=60"))
    assert "Tempo de escoamento virtual" in seco and seco == molhado


@pytest.mark.parametrize("query, guia", [("sup=8", "seco"), ("sup=8&comparar=12&agua_p=1", "molhado"),
                                         ("aba=superficie&sup=8&comparar=S2", "seco")])     # aba e gêmeo que o app não tem
def test_app_do_pendulo_da_os_numeros_do_completo(pagina, pagina_do_app, query, guia):
    dom = abrir(pagina_do_app("pendulo"), "lang=pt&tutorial&" + query, tempo_ms=30000)
    assert re.findall(r'<button[^>]*data-aba="(\w+)"[^>]*aria-selected="(\w+)"', dom) == [
        ("seco", str(guia == "seco").lower()), ("molhado", str(guia == "molhado").lower())]
    linhas = lambda d: [re.sub(r"<[^>]+>", "|", tr) for tr in re.findall(
        r"<tr>(.*?)</tr>", re.search(r'<table id="tabela-pendulo">(.*?)</table>', d, re.S).group(1), re.S)]
    do_app = linhas(dom)
    query = query.replace("aba=superficie&", "").replace("&comparar=S2", "")
    do_completo = linhas(abrir(pagina, "lang=pt&aba=pendulo&" + query, tempo_ms=30000))
    sem_banda = [x for x in do_completo if "[5 % – 95 %]" not in x and "cantos da faixa" not in x]
    assert len(do_app) > 4 and do_app == sem_banda
    assert not re.search(r"Monte Carlo|gêmeo|\{", re.search(r'<dialog id="tutorial"[^>]*>(.*?)</dialog>', dom, re.S).group(1))
    assert 'id="grafico-ifi"' not in dom and 'id="grupo-sintetica"' not in dom


def test_app_do_pendulo_troca_de_guia_como_abrir_nela(pagina_do_app):
    app = pagina_do_app("pendulo")
    sonda = app.parent / "sonda_guia.html"
    sonda.write_text(app.read_text(encoding="utf-8").replace("</body>", """<script>
setTimeout(() => document.querySelector('button[data-aba="molhado"]').click(), 2000);</script></body>"""), encoding="utf-8")
    painel = lambda d: re.search(r'<aside class="painel">(.*?)</aside>', d, re.S).group(1)
    clicado, direto = (abrir(p, "lang=pt&sup=8" + e, tempo_ms=30000) for p, e in ((sonda, ""), (app, "&agua_p=1")))
    assert painel(clicado) == painel(direto) and "Parte do contato que secou" in painel(direto)


@pytest.mark.parametrize("lang, titulo", [("pt", "O que mudou"), ("en", "What changed"), ("de", "Was sich geändert hat")])
@pytest.mark.parametrize("nome", ["pendulo", "agua"])
def test_app_tem_nota_de_alteracoes(pagina, pagina_do_app, lang, titulo, nome):
    app = pagina_do_app(nome)
    sonda = app.parent / f"sonda_notas_{nome}_{lang}.html"
    sonda.write_text(app.read_text(encoding="utf-8").replace(
        "</body>", '<script>setTimeout(() => el("notas-abrir").click(), 2000);</script></body>'), encoding="utf-8")
    janela = re.search(r'<dialog id="notas"[^>]*\sopen[^>]*>(.*?)</dialog>', abrir(sonda, f"lang={lang}"), re.S).group(1)
    assert titulo in janela and "0.1" in janela and janela.count("<li>") >= 5 and "2026" in janela
    if lang == "pt":
        assert 'id="notas-abrir"' not in abrir(pagina, "lang=pt")                     # a página completa segue como era


@pytest.mark.parametrize("nome, query", [("pendulo", "sup=12"), ("pendulo", "sup=8&comparar=12&agua_p=1"), ("agua", "sup=12&perfil=1"),
                                         ("agua", "sup=8&comparar=12&aba=borracha"), ("agua", "sup=8&modo=aquaplanagem&fonte=chuva")])
def test_app_no_celular(pagina_do_app, nome, query):
    assert conferir_celular(pagina_do_app(nome), query)["comandos"] == "vista3d"      # botão logo abaixo do 3D


def test_janela_de_escala_refaz_o_pendulo(pagina):
    """Mudar a janela depois de calcular o pêndulo dá o mesmo que abrir já com ela (os resultados guardados são refeitos)."""
    sonda = pagina.parent / "sonda_janela.html"
    sonda.write_text(pagina.read_text(encoding="utf-8").replace(
        "</body>", "<script>setTimeout(() => definirJanela(2, 0), 3000);</script></body>"), encoding="utf-8")
    q = "lang=en&aba=pendulo&sup=8"
    antes, depois, direto = (valor_da_linha(abrir(p, q + e, tempo_ms=30000), "tabela-pendulo", "Edge in contact")
                             for p, e in ((pagina, ""), (sonda, ""), (pagina, "&jmin=2")))
    assert depois == direto != antes
