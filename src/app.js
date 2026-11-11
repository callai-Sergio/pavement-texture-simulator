// app.js – estado da página, seletor de pavimento, abas e painel.
// Endereço: ?lang=pt|en|de &aba=superficie|agua|borracha &sup=<índice>
//           água: &modo=nivel|retida &nivel=<mm>     borracha: &pressao=<MPa> &k=<MPa/mm> &vista=pavimento|borracha
"use strict";

const ABAS = [
  { id: "superficie", pronta: true },
  { id: "agua", pronta: true },
  { id: "borracha", pronta: true },
  { id: "filtros", pronta: false },
  { id: "pendulo", pronta: false },
];
const CINZA = 0.74;
const COR_AGUA = { 1: [0.24, 0.545, 0.88], 2: [0.60, 0.31, 0.82] };     // LIGADA, PRESA (iguais à legenda)
const DURACAO_CHUVA_S = 10;
const COR_BORRACHA = [0.17, 0.17, 0.19];                                  // face da borracha sem contato
const PRESSAO_MAX_MPA = 1, DURACAO_CARGA_S = 8;
// Escala de pressão (igual à barra da legenda): amarelo claro → laranja → vermelho → vinho.
const ESCALA_PRESSAO = [[1.0, 0.90, 0.42], [0.96, 0.55, 0.17], [0.82, 0.16, 0.12], [0.36, 0.04, 0.18]];

function corPressao(u, saida, i) {
  const p = Math.min(Math.max(u, 0), 1) * (ESCALA_PRESSAO.length - 1);
  const k = Math.min(Math.floor(p), ESCALA_PRESSAO.length - 2), f = p - k;
  for (let c = 0; c < 3; c++) saida[i + c] = ESCALA_PRESSAO[k][c] + (ESCALA_PRESSAO[k + 1][c] - ESCALA_PRESSAO[k][c]) * f;
}

const el = (id) => document.getElementById(id);
const DADOS = JSON.parse(el("dados").textContent);
const estado = {
  indice: 0, aba: "superficie", exagero: 1, cor: "altura",
  z: null, ordenado: null, faixa: [0, 1],
  agua: { modo: "nivel", nivel: 0, tocando: false, retida: null, resumo: null },
  borracha: { pressao: 0.3, k: 2, vista: "pavimento", tocando: false, prep: null, resumo: null },
};
let visao = null;

// Alturas em mm (Float32Array, ny × nx) a partir do int16 em base64 (little-endian).
function decodificarAlturas(sup) {
  const bin = atob(sup.z_b64), n = sup.nx * sup.ny, z = new Float32Array(n);
  const k = sup.escala_um / 1000;
  for (let i = 0; i < n; i++) {
    const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    z[i] = (v >= 32768 ? v - 65536 : v) * k;
  }
  return z;
}

// Quantil p (0–1) das alturas do recorte.
function quantil(p) {
  const o = estado.ordenado;
  return o[Math.min(o.length - 1, Math.max(0, Math.round(p * (o.length - 1))))];
}

// ---------------------------------------------------------------- aba Superfície

function renderizarSuperficie() {
  const z = estado.z, rgb = new Float32Array(z.length * 3), [lo, hi] = estado.faixa;
  if (estado.cor === "cinza") rgb.fill(CINZA);
  else for (let i = 0; i < z.length; i++) corViridis((z[i] - lo) / (hi - lo), rgb, i * 3);
  if (visao) { visao.definirAlturas(z); visao.definirCores(rgb); }
}

// ---------------------------------------------------------------- aba Água

function renderizarAgua() {
  const sup = DADOS.superficies[estado.indice], z = estado.z, n = z.length, a = estado.agua;
  let cota, classe = null;
  if (a.modo === "retida") {
    if (!a.retida) a.retida = preencherBacias(z, sup.nx, sup.ny);
    cota = a.retida;
  } else {
    cota = a.nivel;
    classe = classificarAgua(z, sup.nx, sup.ny, a.nivel);
  }
  a.resumo = resumirAgua(z, cota, classe);

  // Desenha a superfície da água onde há água e o pavimento (cinza) onde está seco.
  const mostrado = new Float32Array(n), rgb = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const c = classe ? a.nivel : cota[p], d = c - z[p], k = p * 3;
    if (d > 0 && (!classe || classe[p] !== SECO)) {
      const cor = COR_AGUA[classe ? classe[p] : PRESA], f = 1 - 0.45 * Math.min(d, 1);   // mais fundo, mais escuro
      mostrado[p] = c; rgb[k] = cor[0] * f; rgb[k + 1] = cor[1] * f; rgb[k + 2] = cor[2] * f;
    } else {
      mostrado[p] = z[p]; rgb[k] = rgb[k + 1] = rgb[k + 2] = CINZA;
    }
  }
  if (visao) { visao.definirAlturas(mostrado); visao.definirCores(rgb); }
  el("agua-abbott").hidden = a.modo !== "nivel";
  if (a.modo === "nivel") desenharAbbott(el("grafico-agua"), a.nivel, false, "--agua");
}

// Curva de Abbott do recorte com uma cota marcada. Pinta a área entre a cota e a curva:
// abaixo da cota (água) ou acima dela (material que penetra na borracha).
function desenharAbbott(cv, nivel, acima, corArea) {
  const o = estado.ordenado;
  if (!cv.clientWidth) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
  const cor = (v) => css.getPropertyValue(v).trim();
  g.scale(dpr, dpr);
  const m = { e: 40, d: 14, c: 8, b: 30 }, lw = W - m.e - m.d, lh = H - m.c - m.b;
  const zmin = o[0], zmax = o[o.length - 1];
  const X = (mr) => m.e + mr * lw, Y = (z) => m.c + (zmax - z) / (zmax - zmin) * lh;
  const N = 200, altura = (i) => o[Math.round((1 - i / N) * (o.length - 1))];   // i/N = fração de material

  nivel = Math.min(Math.max(nivel, zmin), zmax);           // fora da faixa (contato total): marca na borda
  g.fillStyle = cor(corArea); g.globalAlpha = 0.45;
  g.beginPath();
  g.moveTo(X(0), Y(nivel));
  for (let i = 0; i <= N; i++) g.lineTo(X(i / N), Y(acima ? Math.max(altura(i), nivel) : Math.min(altura(i), nivel)));
  g.lineTo(X(1), Y(nivel)); g.closePath(); g.fill();
  g.globalAlpha = 1;

  g.strokeStyle = cor("--borda"); g.lineWidth = 1;
  g.strokeRect(m.e + 0.5, m.c + 0.5, lw, lh);
  g.strokeStyle = cor("--texto"); g.lineWidth = 1.5;
  g.beginPath();
  for (let i = 0; i <= N; i++) g[i ? "lineTo" : "moveTo"](X(i / N), Y(altura(i)));
  g.stroke();
  g.strokeStyle = cor(corArea); g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(m.e, Y(nivel)); g.lineTo(m.e + lw, Y(nivel)); g.stroke();

  g.fillStyle = cor("--suave"); g.font = "11px system-ui, sans-serif";
  g.textAlign = "right"; g.textBaseline = "middle";
  for (const v of [zmax, 0, zmin]) if (v === 0 || Math.abs(Y(v) - Y(0)) > 12) g.fillText(num(v, 1), m.e - 5, Y(v));
  g.textAlign = "center"; g.textBaseline = "top";
  for (const v of [0, 50, 100]) g.fillText(String(v), X(v / 100), m.c + lh + 4);
  g.fillText(t("agua_eixo_x"), m.e + lw / 2, m.c + lh + 16);
}

let quadroChuva = 0;
function alternarChuva(ligar) {
  const a = estado.agua, o = estado.ordenado;
  a.tocando = ligar;
  cancelAnimationFrame(quadroChuva);
  if (!ligar) { atualizarTextos(); return; }
  const zmin = o[0], zmax = o[o.length - 1];
  if (a.nivel >= zmax - 1e-6) a.nivel = zmin;              // já cheio: recomeça do fundo
  let antes = performance.now();
  const passo = (agora) => {
    a.nivel = Math.min(zmax, a.nivel + (agora - antes) / 1000 * (zmax - zmin) / DURACAO_CHUVA_S);
    antes = agora;
    if (a.nivel >= zmax) a.tocando = false;
    renderizar();
    if (a.tocando) quadroChuva = requestAnimationFrame(passo);
  };
  quadroChuva = requestAnimationFrame(passo);
  atualizarTextos();
}

// ---------------------------------------------------------------- aba Borracha

function renderizarBorracha() {
  const z = estado.z, n = z.length, b = estado.borracha;
  if (!b.prep) b.prep = prepararContato(estado.ordenado);
  const c = cotaDaBorracha(b.prep, b.pressao / b.k);
  b.resumo = resumirContato(z, c, b.k);
  // Topo da escala de cores: pressão no quantil 99,5 % das alturas, para um pico isolado não apagar o resto.
  const topo = b.k * (quantil(0.995) - c);
  b.escala = topo > 0 ? topo : (b.resumo.pressao_max_MPa || 1);
  const pmax = b.escala, face = b.vista === "borracha";
  const mostrado = new Float32Array(n), rgb = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {
    const d = z[p] - c, k = p * 3;
    if (d > 0) { mostrado[p] = z[p]; corPressao(b.k * d / pmax, rgb, k); }
    else if (face) { mostrado[p] = c; rgb[k] = COR_BORRACHA[0]; rgb[k + 1] = COR_BORRACHA[1]; rgb[k + 2] = COR_BORRACHA[2]; }
    else { mostrado[p] = z[p]; rgb[k] = rgb[k + 1] = rgb[k + 2] = CINZA; }
  }
  if (visao) { visao.definirAlturas(mostrado); visao.definirCores(rgb); }
  desenharAbbott(el("grafico-borracha"), c, true, "--pressao");
}

let quadroCarga = 0;
function alternarCarga(ligar) {
  const b = estado.borracha;
  b.tocando = ligar;
  cancelAnimationFrame(quadroCarga);
  if (!ligar) { atualizarTextos(); return; }
  if (b.pressao >= PRESSAO_MAX_MPA - 1e-6) b.pressao = 0;  // já no máximo: recomeça sem carga
  let antes = performance.now();
  const passo = (agora) => {
    b.pressao = Math.min(PRESSAO_MAX_MPA, b.pressao + (agora - antes) / 1000 * PRESSAO_MAX_MPA / DURACAO_CARGA_S);
    antes = agora;
    if (b.pressao >= PRESSAO_MAX_MPA) b.tocando = false;
    renderizar();
    if (b.tocando) quadroCarga = requestAnimationFrame(passo);
  };
  quadroCarga = requestAnimationFrame(passo);
  atualizarTextos();
}

function pararAnimacoes() {
  if (estado.agua.tocando) alternarChuva(false);
  if (estado.borracha.tocando) alternarCarga(false);
}

// ---------------------------------------------------------------- página

function renderizar() {
  if (estado.aba === "agua") renderizarAgua();
  else if (estado.aba === "borracha") renderizarBorracha();
  else renderizarSuperficie();
  atualizarTextos();
}

function linha(tabela, nome, valor, unidade) {
  const tr = tabela.insertRow();
  tr.insertCell().textContent = nome;
  const c = tr.insertCell();
  c.textContent = valor;
  if (unidade) c.appendChild(Object.assign(document.createElement("small"), { textContent: " " + unidade }));
}

// Pacote anonimizado traz "nome" (ex.: "SMA 2"); o pacote bruto do TextureLab só traz trecho e revestimento.
function nomeDaSuperficie(s) {
  return s.nome || (s.trecho + " · " + s.revestimento);
}

function atualizarTextos() {
  const sup = DADOS.superficies[estado.indice], a = estado.agua;
  document.title = "TextureLab " + t("titulo");
  el("nome-superficie").textContent = nomeDaSuperficie(sup);
  el("info-medicao").textContent = t("medicao_info", { mp: sup.mp });
  el("info-recorte").textContent = t("recorte_info", {
    cx: num((sup.nx - 1) * sup.passo_mm, 0), cy: num((sup.ny - 1) * sup.passo_mm, 0), cadeia: DADOS.cadeia,
    passo: num(sup.passo_mm, 3), nx: sup.nx, ny: sup.ny,
  });
  el("exagero-valor").textContent = num(estado.exagero, 1) + "×";
  el("leg-min").textContent = num(estado.faixa[0], 2);
  el("leg-max").textContent = num(estado.faixa[1], 2);
  el("rodape").textContent = t("rodape", {
    projeto: DADOS.projeto, versao: DADOS.versao_nucleo || "?", n: DADOS.superficies.length,
  });

  const tabela = el("tabela-parametros");
  tabela.textContent = "";
  for (const chave in sup.parametros) {
    linha(tabela, TEXTOS["p_" + chave] ? t("p_" + chave) : chave.replace("_", " "),
      num(sup.parametros[chave], chave === "g_factor_media" ? 1 : 3), UNIDADES[chave]);
  }

  // Aba Água
  el("agua-explica").textContent = t("agua_explica_" + a.modo);
  el("agua-controles").hidden = a.modo !== "nivel";
  el("agua-nivel").value = a.nivel;
  el("agua-nivel-valor").textContent = num(a.nivel, 2) + " mm";
  el("agua-chuva").textContent = t(a.tocando ? "agua_pausar" : "agua_chuva");
  const ta = el("tabela-agua"), r = a.resumo;
  ta.textContent = "";
  if (r) {
    linha(ta, t("agua_r_lamina"), num(r.lamina_mm, 3), "mm = L/m²");
    linha(ta, t("agua_r_molhada"), num(r.fracao_molhada * 100, 1), "%");
    linha(ta, t("agua_r_seca"), num((1 - r.fracao_molhada) * 100, 1), "%");
    if (a.modo === "nivel") {
      linha(ta, t("agua_r_presa"), num(r.lamina_presa_mm, 3), "mm");
      linha(ta, t("agua_r_presa_vol"), num(r.fracao_volume_presa * 100, 1), "%");
    }
    linha(ta, t("agua_r_prof"), num(r.profundidade_max_mm, 2), "mm");
  }

  // Aba Borracha
  const bo = estado.borracha, rb = bo.resumo, tb = el("tabela-borracha");
  el("borracha-pressao").value = bo.pressao;
  el("borracha-pressao-valor").textContent = num(bo.pressao, 2) + " MPa";
  el("borracha-k-valor").textContent = num(bo.k, 2) + " MPa/mm";
  el("borracha-carga").textContent = t(bo.tocando ? "agua_pausar" : "borracha_carregar");
  tb.textContent = "";
  if (rb) {
    linha(tb, t("borracha_r_area"), num(rb.fracao_contato * 100, 1), "%");
    linha(tb, t("borracha_r_pen_media"), num(rb.penetracao_media_mm, 3), "mm");
    linha(tb, t("borracha_r_pen_max"), num(rb.penetracao_max_mm, 2), "mm");
    linha(tb, t("borracha_r_p_contato"), num(rb.pressao_media_no_contato_MPa, 2), "MPa");
    linha(tb, t("borracha_r_p_max"), num(rb.pressao_max_MPa, 2), "MPa");
    linha(tb, t("borracha_r_vazio"), num(rb.vazio_mm, 3), "mm = L/m²");
    el("leg-pmax").textContent = (bo.escala < rb.pressao_max_MPa ? "≥ " : "") + num(bo.escala, 2);
  }

  for (const b of el("abas").children) {
    b.textContent = t("aba_" + b.dataset.aba);
    b.title = b.disabled ? t("em_breve") : "";
    b.setAttribute("aria-selected", String(b.dataset.aba === estado.aba));
  }
  for (const x of document.querySelectorAll("[data-aba]:not(button)")) x.hidden = x.dataset.aba !== estado.aba;
  el("legenda").hidden = !visao || estado.aba !== "superficie" || estado.cor !== "altura";
  el("legenda-agua").hidden = !visao || estado.aba !== "agua";
  el("legenda-pressao").hidden = !visao || estado.aba !== "borracha";
  for (const b of el("idiomas").children) b.setAttribute("aria-pressed", String(b.dataset.idioma === idiomaAtual));
}

function mostrarAba(id) {
  pararAnimacoes();
  estado.aba = id;
  atualizarTextos();                                   // mostra o painel antes de medir o gráfico
  renderizar();
}

function mostrarSuperficie(indice, nivel) {
  pararAnimacoes();
  estado.indice = indice;
  const sup = DADOS.superficies[indice];
  estado.z = decodificarAlturas(sup);
  estado.ordenado = Float32Array.from(estado.z).sort();
  estado.faixa = [quantil(0.01), quantil(0.99)];           // vales extremos saturam em vez de achatar as cores
  const o = estado.ordenado, campo = el("agua-nivel");
  campo.min = Math.floor(o[0] * 100) / 100;
  campo.max = Math.ceil(o[o.length - 1] * 100) / 100;
  const inicial = typeof nivel === "number" && isFinite(nivel) ? nivel : quantil(0.5);
  Object.assign(estado.agua, { nivel: Math.min(Math.max(inicial, Number(campo.min)), Number(campo.max)), retida: null });
  estado.borracha.prep = null;
  if (visao) visao.definirSuperficie(estado.z, sup.nx, sup.ny, sup.passo_mm);
  renderizar();
}

function corDeFundo() {
  const m = getComputedStyle(document.documentElement).getPropertyValue("--palco").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return [0.9, 0.9, 0.9];
  const v = parseInt(m[1], 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function iniciar() {
  const args = new URLSearchParams(location.search);
  const sel = el("sel-superficie");
  DADOS.superficies.forEach((s, i) => sel.add(new Option(nomeDaSuperficie(s) + " · " + s.mp, i)));
  sel.addEventListener("change", () => mostrarSuperficie(Number(sel.value)));

  for (const a of ABAS) {
    const b = document.createElement("button");
    Object.assign(b, { type: "button", disabled: !a.pronta });
    b.dataset.aba = a.id;
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => mostrarAba(a.id));
    el("abas").appendChild(b);
  }
  for (const l of IDIOMAS) {
    const b = document.createElement("button");
    Object.assign(b, { type: "button", textContent: l.toUpperCase() });
    b.dataset.idioma = l;
    b.addEventListener("click", () => { definirIdioma(l); renderizar(); });
    el("idiomas").appendChild(b);
  }

  el("exagero").addEventListener("input", (ev) => {
    estado.exagero = Number(ev.target.value);
    if (visao) visao.definirExagero(estado.exagero);
    atualizarTextos();
  });
  el("cor").addEventListener("change", (ev) => { estado.cor = ev.target.value; renderizar(); });
  el("reiniciar").addEventListener("click", () => visao && visao.reiniciarVista());
  el("agua-modo").addEventListener("change", (ev) => {
    if (estado.agua.tocando) alternarChuva(false);
    estado.agua.modo = ev.target.value;
    atualizarTextos();
    renderizar();
  });
  el("agua-nivel").addEventListener("input", (ev) => {
    if (estado.agua.tocando) alternarChuva(false);
    estado.agua.nivel = Number(ev.target.value);
    renderizar();
  });
  el("agua-chuva").addEventListener("click", () => alternarChuva(!estado.agua.tocando));
  el("borracha-pressao").addEventListener("input", (ev) => {
    pararAnimacoes();
    estado.borracha.pressao = Number(ev.target.value);
    renderizar();
  });
  el("borracha-k").addEventListener("input", (ev) => {          // controle em escala logarítmica
    estado.borracha.k = Math.pow(10, Number(ev.target.value));
    renderizar();
  });
  el("borracha-vista").addEventListener("change", (ev) => { estado.borracha.vista = ev.target.value; renderizar(); });
  el("borracha-carga").addEventListener("click", () => alternarCarga(!estado.borracha.tocando));

  try { visao = criarVisao3D(el("tela3d")); } catch (e) { visao = null; mostrarErro(e); }
  if (!visao) el("sem-webgl").hidden = false;
  else {
    visao.definirFundo(corDeFundo());
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { visao.definirFundo(corDeFundo()); renderizar(); });
  }

  definirIdioma(idiomaInicial());
  const aba = ABAS.find((a) => a.pronta && a.id === args.get("aba"));
  if (aba) estado.aba = aba.id;
  if (args.get("modo") === "retida") { estado.agua.modo = "retida"; el("agua-modo").value = "retida"; }
  const bo = estado.borracha, pressao = parseFloat(args.get("pressao")), k = parseFloat(args.get("k"));
  if (isFinite(pressao)) bo.pressao = Math.min(Math.max(pressao, 0), PRESSAO_MAX_MPA);
  if (isFinite(k) && k > 0) bo.k = Math.min(Math.max(k, 0.1), 10);
  if (args.get("vista") === "borracha") bo.vista = "borracha";
  el("borracha-k").value = Math.log10(bo.k);
  el("borracha-vista").value = bo.vista;
  const indice = Math.min(Math.max(parseInt(args.get("sup"), 10) || 0, 0), DADOS.superficies.length - 1);
  sel.value = indice;
  atualizarAbasVisiveis();
  mostrarSuperficie(indice, args.has("nivel") ? Number(args.get("nivel")) : undefined);
  if (visao) visao.desenhar();
  document.body.dataset.estado = visao ? "ok" : "sem-webgl";
}

// Mostra o painel da aba atual antes do primeiro desenho (o gráfico precisa de largura).
function atualizarAbasVisiveis() {
  for (const x of document.querySelectorAll("[data-aba]:not(button)")) x.hidden = x.dataset.aba !== estado.aba;
}

function mostrarErro(e) {
  const caixa = el("erro");
  caixa.hidden = false;
  caixa.textContent = String(e && e.message ? e.message : e);
  document.body.dataset.estado = "erro";
}

window.addEventListener("error", (ev) => mostrarErro(ev.error || ev.message));
iniciar();
