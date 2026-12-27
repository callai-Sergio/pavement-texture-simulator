// app.js – página: seletor de pavimento, comparação lado a lado, abas, idiomas e painel comum.
// Endereço: ?lang=pt|en|de &aba=superficie|agua|borracha|filtros|pendulo &sup=<índice> &comparar=<índice>|S2|S3 (gêmeo sintético de sup)
//           &tutorial (abre com o tutorial)
//           (cada aba lê os seus próprios parâmetros: ver o cabeçalho de aba_*.js)
"use strict";

// Guias do cabeçalho: uma por aba, ou as do app (APP.guias: { id, aba, texto, ativa(), ativar() }), que podem dividir uma
// aba ou juntar partes de duas (aba = função que diz qual abrir).
if (!APP.gemeos) TIPOS_SINTETICOS.length = 0;            // app sem gêmeo sintético
const GUIAS = APP.guias || ABAS.map((a) => ({ id: a.id, aba: a.id, texto: "aba_" + a.id }));
function guiaAtual() { return GUIAS.find((g) => (g.ativa ? g.ativa() : g.aba === estado.aba)); }

function renderizar() {
  const aba = abaAtual();
  for (const ctx of contextos()) aba.renderizar(ctx, ctx === estado.A);
  atualizarTextos();
}

function pararAnimacoes() {
  for (const a of ABAS) if (a.parar) a.parar();
}

function atualizarTextos() {
  const A = estado.A, sup = A.sup, comparando = !!estado.B;
  document.title = "TextureLab " + t("titulo");
  el("nome-superficie").textContent = comparando ? nomeDaSuperficie(sup) + " × " + nomeDaSuperficie(estado.B.sup) : nomeDaSuperficie(sup);
  el("info-medicao").textContent = comparando
    ? contextos().map((c) => nomeDaSuperficie(c.sup) + ": " + t("medicao_info", { mp: c.sup.mp })).join(" · ")
    : t("medicao_info", { mp: sup.mp });
  if (janelaAtiva()) el("info-medicao").textContent += " · " + t("janela_ativa", { a: estado.janela.min > 0 ? num(estado.janela.min, 2) : "0", b: estado.janela.max > 0 ? num(estado.janela.max, 1) : "∞" });
  el("info-recorte").textContent = t("recorte_info", {
    cx: num((sup.nx - 1) * sup.passo_mm, 0), cy: num((sup.ny - 1) * sup.passo_mm, 0), cadeia: DADOS.cadeia,
    passo: num(sup.passo_mm, 3), nx: sup.nx, ny: sup.ny,
  });
  el("exagero-valor").textContent = num(estado.exagero, 1) + "×";
  el("bloco-mc").hidden = !APP.monteCarlo || !["pendulo", "atrito", "agua", "series"].includes(estado.aba) || (estado.aba === "agua" && estado.agua.modo !== "aquaplanagem");
  el("mc-n").value = estado.mc.n; el("mc-n-valor").textContent = estado.mc.n > 0 ? String(estado.mc.n) : t("mc_desligado");
  el("rodape").textContent = t("rodape", { projeto: DADOS.projeto, versao: DADOS.versao_nucleo || "?", n: DADOS.superficies.length });
  el("rotulo-a").textContent = nomeDaSuperficie(sup);
  if (comparando) el("rotulo-b").textContent = nomeDaSuperficie(estado.B.sup);
  // Na comparação os gráficos de um só pavimento são do primeiro (o do seletor "Pavimento"): cada um leva o nome.
  for (const f of document.querySelectorAll(".quadro figcaption:not([data-todos])")) {
    if (comparando) f.dataset.de = nomeDaSuperficie(sup); else delete f.dataset.de;
  }
  el("trocar").hidden = !comparando || !!estado.B.sup.sintetica;
  if (TIPOS_SINTETICOS.length) { const g = el("grupo-sintetica"), sint = comparando && estado.B.sup.sintetica, nota = el("nota-sintetica");
    g.label = t("sint_grupo");
    for (const o of g.children) o.textContent = t("sint_opcao_" + o.value);
    nota.hidden = !sint && !estado.gerando;
    if (estado.gerando) nota.textContent = t("sint_gerando_" + estado.gerando.tipo, { a: nomeDaSuperficie(DADOS.superficies[estado.gerando.a]) });
    else if (sint) nota.textContent = t("sint_nota_" + sint, { a: nomeDaSuperficie(sup), b: nomeDaSuperficie(estado.B.sup), it: estado.B.sup.iteracoes,
      erro: num(estado.B.sup.erroEspectro * 100, 1), s: num(estado.B.sup.ms / 1000, 1) }); }
  el("trocar").title = t("trocar");
  el("trocar").setAttribute("aria-label", t("trocar"));

  const tabela = el("tabela-parametros");
  cabecalho(tabela);
  for (const chave in sup.parametros) {
    linha(tabela, TEXTOS["p_" + chave] ? t("p_" + chave) : chave.replace("_", " "),
      deCadaUm((c) => c.sup.parametros[chave], chave === "g_factor_media" ? 1 : 3), UNIDADES[chave]);
  }

  for (const b of el("abas").children) {
    b.textContent = t(GUIAS.find((g) => g.id === b.dataset.aba).texto);
    b.setAttribute("aria-selected", String(b.dataset.aba === guiaAtual().id));
  }
  for (const x of document.querySelectorAll("[data-aba]:not(button)")) x.hidden = x.dataset.aba !== estado.aba;
  for (const x of document.querySelectorAll("[data-guia]")) x.hidden = x.dataset.guia !== guiaAtual().id;
  for (const x of document.querySelectorAll(".legenda")) x.hidden = true;
  const legenda = abaAtual().legenda;
  if (legenda && visoes.A) el(legenda).hidden = false;
  for (const a of document.querySelectorAll("#outros-apps a")) {      // os outros apps abrem no mesmo idioma e pavimento
    a.hidden = a.dataset.app === APP.id;
    a.search = "?lang=" + idiomaAtual + "&sup=" + A.indice;
  }
  for (const b of el("idiomas").children) b.setAttribute("aria-pressed", String(b.dataset.idioma === idiomaAtual));
  abaAtual().textos();
  if (APP.textos) APP.textos();
  textosDasNotas();
}

function mostrarAba(id) {
  pararAnimacoes();
  estado.aba = id;
  atualizarTextos();                                   // mostra o painel antes de medir os gráficos
  renderizar();
}

// Escolha atual de "Comparar com": índice, "S2"/"S3" (gêmeo sintético de A) ou null.
function escolhaB() {
  if (estado.gerando) return estado.gerando.tipo;
  return estado.B ? estado.B.sup.sintetica || estado.B.indice : null;
}

// Troca A (e/ou B). 'b' = índice do pavimento de comparação, "S2"/"S3" (gêmeo sintético de A), ou null para desligar.
function mostrarSuperficies(a, b, extras) {
  pararAnimacoes();
  estado.gerando = null;
  if (TIPOS_SINTETICOS.includes(b)) {
    if (SINTETICAS[b + ":" + a]) b = b + ":" + a;
    else {                                             // gera em segundo plano; até lá, A sozinho com o aviso
      const pedido = (estado.gerando = { a, tipo: b });
      pedirSintetica(a, b).then(() => { if (estado.gerando === pedido) mostrarSuperficies(a, pedido.tipo, extras); });
      b = null;
    }
  }
  if (!estado.A || estado.A.indice !== a) estado.A = criarContexto(a);
  if (b === null || b === undefined || b === a) estado.B = null;
  else if (!estado.B || estado.B.indice !== b) estado.B = criarContexto(b);
  el("sel-superficie").value = a;
  el("sel-comparar").value = estado.gerando ? estado.gerando.tipo : estado.B ? estado.B.sup.sintetica || estado.B.indice : "";
  ajustarVistaDupla();
  for (const ctx of contextos()) {
    const v = ctx === estado.B ? visoes.B : visoes.A;
    if (v) v.definirSuperficie(ctx.z, ctx.sup.nx, ctx.sup.ny, ctx.sup.passo_mm);
  }
  if (visoes.A && visoes.B && estado.B) visoes.B.camera = visoes.A.camera;
  for (const aba of ABAS) if (aba.aoTrocarSuperficie) aba.aoTrocarSuperficie(extras && extras[aba.id]);
  renderizar();
}

// Muda a janela de escala global: refaz os contextos (e com eles todos os resultados em cache).
function definirJanela(min, max) {
  estado.janela = { min, max };
  for (const aba of ABAS) if (aba.aoMudarJanela) aba.aoMudarJanela();
  const a = estado.A.indice, b = escolhaB();
  estado.A = null; estado.B = null;
  mostrarSuperficies(a, b);
}

function ajustarVistaDupla() {
  const dupla = !!estado.B;
  el("vista3d").classList.toggle("dupla", dupla);
  el("caixa-b").hidden = !dupla;
  if (dupla && !visoes.B && visoes.A) {
    try {
      visoes.B = criarVisao3D(el("tela3d-b"));
      visoes.B.definirFundo(corDeFundo());
      visoes.B.definirExagero(estado.exagero);
      visoes.B.aoMudarCamera = () => { visoes.A.camera = visoes.B.camera; };
    } catch (e) { visoes.B = null; }
  }
}

function corDeFundo() {
  const m = getComputedStyle(document.documentElement).getPropertyValue("--palco").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return [0.9, 0.9, 0.9];
  const v = parseInt(m[1], 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

// Comandos principais de um app (#comandos): no painel; em tela estreita, onde o painel fica depois dos gráficos, vão para
// logo abaixo do 3D, para a animação ser vista ao tocar no botão.
function posicionarComandos() {
  const bloco = el("comandos"), estreita = matchMedia("(max-width: 820px)");
  if (!bloco) return;
  const lugar = document.createComment("comandos");
  bloco.before(lugar);
  const mover = () => (estreita.matches ? el("vista3d") : lugar).after(bloco);
  estreita.addEventListener("change", mover);
  mover();
}

function iniciar() {
  const args = new URLSearchParams(location.search);
  const sel = el("sel-superficie"), comp = el("sel-comparar");
  comp.add(new Option("—", ""));
  DADOS.superficies.forEach((s, i) => {
    sel.add(new Option(nomeDaSuperficie(s) + " · " + s.mp, i));
    comp.add(new Option(nomeDaSuperficie(s) + " · " + s.mp, i));
  });
  const grupo = Object.assign(document.createElement("optgroup"), { id: "grupo-sintetica" });
  for (const tipo of TIPOS_SINTETICOS) grupo.appendChild(new Option(tipo, tipo));
  if (TIPOS_SINTETICOS.length) comp.appendChild(grupo);
  sel.addEventListener("change", () => mostrarSuperficies(Number(sel.value), escolhaB()));
  comp.addEventListener("change", () => mostrarSuperficies(estado.A.indice, comp.value === "" ? null : TIPOS_SINTETICOS.includes(comp.value) ? comp.value : Number(comp.value)));
  el("trocar").addEventListener("click", () => { if (estado.B && !estado.B.sup.sintetica) mostrarSuperficies(estado.B.indice, estado.A.indice); });

  for (const g of GUIAS) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.aba = g.id;
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => { pararAnimacoes(); if (g.ativar) g.ativar(); mostrarAba(typeof g.aba === "function" ? g.aba() : g.aba); });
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
    for (const v of [visoes.A, visoes.B]) if (v) v.definirExagero(estado.exagero);
    atualizarTextos();
  });
  el("mc-n").addEventListener("input", (ev) => { estado.mc.n = Number(ev.target.value); atualizarTextos(); });
  el("reiniciar").addEventListener("click", () => visoes.A && visoes.A.reiniciarVista());
  for (const a of ABAS) if (a.ligar) a.ligar();
  if (APP.preparar) APP.preparar();
  posicionarComandos();

  try { visoes.A = criarVisao3D(el("tela3d")); } catch (e) { visoes.A = null; mostrarErro(e); }
  if (!visoes.A) el("sem-webgl").hidden = false;
  else {
    visoes.A.definirFundo(corDeFundo());
    visoes.A.aoMudarCamera = () => { if (visoes.B && estado.B) visoes.B.camera = visoes.A.camera; };
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      for (const v of [visoes.A, visoes.B]) if (v) v.definirFundo(corDeFundo());
      renderizar();
    });
  }

  definirIdioma(idiomaInicial());
  const aba = ABAS.find((a) => a.id === args.get("aba"));
  if (aba) estado.aba = aba.id;
  else if (!ABAS.some((a) => a.id === estado.aba)) estado.aba = ABAS[0].id;      // app sem a aba Superfície
  for (const a of ABAS) if (a.lerEndereco) a.lerEndereco(args);
  { const jm = parseFloat(args.get("jmin")), jx = parseFloat(args.get("jmax"));
    if (jm > 0) estado.janela.min = Math.min(Math.max(jm, 0.3), 5);
    if (jx > 0) estado.janela.max = Math.min(Math.max(jx, 1), 50); }
  const n = DADOS.superficies.length, indice = (nome) => {
    const v = parseInt(args.get(nome), 10);
    return Number.isFinite(v) ? Math.min(Math.max(v, 0), n - 1) : null;
  };
  atualizarAbasVisiveis();
  mostrarSuperficies(indice("sup") || 0, TIPOS_SINTETICOS.includes(args.get("comparar")) ? args.get("comparar") : indice("comparar"), { agua: args.has("nivel") ? Number(args.get("nivel")) : undefined });
  if (visoes.A) visoes.A.desenhar();
  if (args.has("tutorial")) abrirTutorial();          // &tutorial: abre já com o tutorial
  document.body.dataset.estado = visoes.A ? "ok" : "sem-webgl";
  // Os gráficos (canvas) só usam a fonte da marca depois de carregada: redesenha uma vez quando ela chegar.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (document.body.dataset.estado !== "erro") renderizar(); });
}

// Mostra o painel da aba atual antes do primeiro desenho (os gráficos precisam de largura).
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
