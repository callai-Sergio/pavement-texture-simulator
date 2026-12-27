// aba_agua.js – lâmina d'água por nível (ligada à borda × presa) e água retida depois do escoamento.
// Endereço: &modo=nivel|retida|sob_borracha|aquaplanagem &nivel=<mm> &direcao=x|y &chuva=<mm/h> &perfil=1 &perfil_pos=<0–1>
//           &pneu=novo|meio|limite|murcho &lamina=<mm> &vel=<km/h>
//           (sob_borracha usa a pressão, o E e o modelo de contato da aba Borracha, sempre com a borracha parada)
"use strict";

const DURACAO_CHUVA_S = 10;
const COR_CORTE = [0.96, 0.49, 0.13];                                  // linha do perfil no 3D
estado.agua = { modo: "nivel", nivel: 0, direcao: "x", chuva_mmh: 10, perfil: false, perfil_pos: 0.5 };
estado.aqua = { pneu: "novo", ...PNEUS_AQUA.novo, lamina_mm: 2, v_kmh: 80, fonte: "manual", chuva_mmh: 50, drenagem_m: 7, declividade_pct: 2.5 };

// Lâmina acima da textura deste pavimento: a escolhida, ou a calculada pela chuva (depende da textura de cada um).
function laminaAqua(ctx) {
  const q = estado.aqua;
  if (q.fonte !== "chuva") return q.lamina_mm;
  return laminaPelaChuva(texturaPeloMPD(ctx.sup.parametros.MPD), q.drenagem_m, q.chuva_mmh, q.declividade_pct / 100);
}

// Velocidade de início da aquaplanagem (10 % de perda de rotação). Infinity se não há lâmina acima da textura.
function vAquaplanagem(ctx, lamina) {
  const q = estado.aqua, l = lamina === undefined ? laminaAqua(ctx) : lamina;
  if (!(l > 0)) return Infinity;
  return velocidadeAquaplanagem(q.pressao_bar * 100, q.sulco_mm, l, texturaPeloMPD(ctx.sup.parametros.MPD));
}

// Tempo de chuva (s) para juntar a lâmina média dada, se toda a chuva ficar no pavimento.
function tempoDeChuva(lamina_mm, intensidade_mmh) { return lamina_mm / intensidade_mmh * 3600; }
// Lâmina média (mm) com a água no nível dos picos (quantil 99,5 %, para um pico isolado não contar): a textura cheia.
function laminaTexturaCheia(ctx) {
  const o = ctx.ordenado, topo = quantil(ctx, 0.995);
  let soma = 0;
  for (let i = 0; i < o.length && o[i] < topo; i++) soma += topo - o[i];
  return soma / o.length;
}
function textoDoTempo(s) {
  if (!isFinite(s)) return "–";
  if (s < 90) return num(s, s < 10 ? 1 : 0) + " s";
  if (s < 5400) return num(s / 60, 1) + " min";
  return num(s / 3600, 1) + " h";
}
const COR_FLUI = [0.13, 0.45, 0.85], COR_CONTATO = [0.17, 0.17, 0.19];
const chuva = criarAnimacao();

function faixaDoNivel() {                                  // o nível vale para A e B: a faixa cobre as duas superfícies
  let lo = Infinity, hi = -Infinity;
  for (const ctx of contextos()) { lo = Math.min(lo, ctx.ordenado[0]); hi = Math.max(hi, ctx.ordenado[ctx.ordenado.length - 1]); }
  return [Math.floor(lo * 100) / 100, Math.ceil(hi * 100) / 100];
}

registrarAba({
  id: "agua",
  legenda: "legenda-agua",
  renderizar(ctx, principal) {
    const a = estado.agua, sup = ctx.sup, z = ctx.z, n = z.length;
    const c_ = ctx.agua || (ctx.agua = { retida: null, resumo: null });
    if (a.modo === "sob_borracha") { renderizarSobBorracha(ctx, principal); return; }
    if (a.modo === "aquaplanagem") { renderizarAqua(ctx, principal); return; }
    let cota, classe = null;
    if (a.modo === "retida") {
      if (!c_.retida) c_.retida = preencherBacias(z, sup.nx, sup.ny);
      cota = c_.retida;
    } else {
      cota = a.nivel;
      classe = classificarAgua(z, sup.nx, sup.ny, a.nivel);
    }
    c_.resumo = resumirAgua(z, cota, classe);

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
    if (a.perfil) {                                       // perfil ligado: linha do corte marcada no 3D (laranja, 3 linhas)
      const j = linhaDoPerfil(sup);
      for (let jj = Math.max(j - 1, 0); jj <= Math.min(j + 1, sup.ny - 1); jj++)
        for (let i = 0; i < sup.nx; i++) { const k = (jj * sup.nx + i) * 3; rgb[k] = COR_CORTE[0]; rgb[k + 1] = COR_CORTE[1]; rgb[k + 2] = COR_CORTE[2]; }
      c_.perfil = perfilDaAgua(z, sup.nx, j, cota, classe);
      c_.perfil.nivel = classe ? a.nivel : null;
      if (ctx === contextos()[contextos().length - 1]) desenharPerfisAgua();   // o último contexto: A e B já estão prontos
    }
    mostrarNaVisao(ctx, mostrado, rgb);
    if (principal) {
      el("agua-abbott").hidden = a.modo !== "nivel";
      if (a.modo === "nivel") desenharAbbott(el("grafico-agua"), ctx, a.nivel, false, "--agua", estado.B);
    }
  },
  textos() {
    const a = estado.agua, [lo, hi] = faixaDoNivel(), campo = el("agua-nivel"), aqua = a.modo === "aquaplanagem";
    esconder("agua-aqua", !aqua);
    el("agua-limite-aqua").hidden = !aqua;
    el("faixa-aqua").hidden = !aqua;
    el("agua-modo").value = a.modo;
    if (aqua) {
      el("faixa-perfil-agua").hidden = true;
      for (const id of ["agua-perfil-campo", "agua-perfil-nota", "agua-sob", "agua-limite", "agua-limite-sob", "agua-controles", "agua-chuva-campo", "agua-tempo-nota", "agua-abbott", "legenda-escoamento"]) el(id).hidden = true;
      el("legenda-agua").hidden = true;
      el("agua-explica").textContent = t("agua_explica_aquaplanagem");
      textosAqua();
      return;
    }
    const sob = a.modo === "sob_borracha";
    el("agua-sob").hidden = !sob;
    el("agua-limite").hidden = sob;
    el("agua-limite-sob").hidden = !sob;
    el("agua-chuva-campo").hidden = sob;
    el("agua-tempo-nota").hidden = sob;
    el("legenda-agua").hidden = sob;
    el("legenda-escoamento").hidden = !sob || !visoes.A;
    el("agua-perfil-campo").hidden = sob;
    el("agua-perfil").checked = a.perfil;
    el("agua-perfil-nota").hidden = sob || !a.perfil;
    el("faixa-perfil-agua").hidden = sob || !a.perfil;
    el("agua-perfil-pos").value = a.perfil_pos;
    if (sob) { textosSobBorracha(); return; }
    campo.min = lo; campo.max = hi;
    el("agua-explica").textContent = t("agua_explica_" + a.modo);
    el("agua-controles").hidden = a.modo !== "nivel";
    el("agua-modo").value = a.modo;
    campo.value = a.nivel;
    el("agua-nivel-valor").textContent = num(a.nivel, 2) + " mm";
    el("agua-chuva").textContent = t(chuva.ativa ? "agua_pausar" : "agua_chuva");
    el("agua-intensidade").value = a.chuva_mmh;
    el("agua-intensidade-valor").textContent = num(a.chuva_mmh, 0) + " mm/h";
    const ta = el("tabela-agua");
    cabecalho(ta);
    if (!estado.A.agua || !estado.A.agua.resumo) return;
    const r = (f, casas) => deCadaUm((ctx) => (ctx.agua && ctx.agua.resumo ? f(ctx.agua.resumo) : null), casas);
    linha(ta, t("agua_r_lamina"), r((x) => x.lamina_mm, 3), "mm = L/m²");
    linha(ta, t(a.modo === "retida" ? "agua_r_tempo_retida" : "agua_r_tempo"), r((x) => textoDoTempo(tempoDeChuva(x.lamina_mm, a.chuva_mmh))), "");
    linha(ta, t("agua_r_molhada"), r((x) => x.fracao_molhada * 100, 1), "%");
    linha(ta, t("agua_r_seca"), r((x) => (1 - x.fracao_molhada) * 100, 1), "%");
    if (a.modo === "nivel") {
      linha(ta, t("agua_r_presa"), r((x) => x.lamina_presa_mm, 3), "mm");
      linha(ta, t("agua_r_tempo_cheia"), deCadaUm((ctx) => textoDoTempo(tempoDeChuva(laminaTexturaCheia(ctx), a.chuva_mmh))), "");
      linha(ta, t("agua_r_presa_vol"), r((x) => x.fracao_volume_presa * 100, 1), "%");
    }
    linha(ta, t("agua_r_prof"), r((x) => x.profundidade_max_mm, 2), "mm");
  },
  ligar() {
    el("agua-modo").addEventListener("change", (ev) => { chuva.parar(); estado.agua.modo = ev.target.value; renderizar(); });
    el("agua-nivel").addEventListener("input", (ev) => { chuva.parar(); estado.agua.nivel = Number(ev.target.value); renderizar(); });
    const q = estado.aqua;
    el("aqua-pneu").addEventListener("change", (ev) => { q.pneu = ev.target.value; if (PNEUS_AQUA[q.pneu]) Object.assign(q, PNEUS_AQUA[q.pneu]); renderizar(); });
    el("aqua-pressao").addEventListener("input", (ev) => { q.pressao_bar = Number(ev.target.value); q.pneu = "livre"; renderizar(); });
    el("aqua-sulco").addEventListener("input", (ev) => { q.sulco_mm = Number(ev.target.value); q.pneu = "livre"; renderizar(); });
    el("aqua-lamina").addEventListener("input", (ev) => { q.lamina_mm = Number(ev.target.value); renderizar(); });
    el("aqua-fonte").addEventListener("change", (ev) => { q.fonte = ev.target.value; renderizar(); });
    el("aqua-chuva").addEventListener("input", (ev) => { q.chuva_mmh = Number(ev.target.value); renderizar(); });
    el("aqua-drenagem").addEventListener("input", (ev) => { q.drenagem_m = Number(ev.target.value); renderizar(); });
    el("aqua-declividade").addEventListener("input", (ev) => { q.declividade_pct = Number(ev.target.value); renderizar(); });
    el("aqua-velocidade").addEventListener("input", (ev) => { q.v_kmh = Number(ev.target.value); renderizar(); });
    let quadroAqua = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadroAqua);
      quadroAqua = requestAnimationFrame(() => { if (estado.aba === "agua" && estado.agua.modo === "aquaplanagem" && estado.A) renderizar(); });
    }).observe(el("tela-pneu-agua"));
    el("agua-anel").addEventListener("input", (ev) => { estado.outflow.anel_mm = Number(ev.target.value); atualizarTextos(); });
    el("agua-carga-h").addEventListener("input", (ev) => { estado.outflow.h1_mm = Number(ev.target.value); atualizarTextos(); });
    el("agua-intensidade").addEventListener("input", (ev) => { estado.agua.chuva_mmh = Number(ev.target.value); atualizarTextos(); });
    el("agua-perfil").addEventListener("change", (ev) => { estado.agua.perfil = ev.target.checked; atualizarTextos(); renderizar(); });
    el("agua-perfil-pos").addEventListener("input", (ev) => { estado.agua.perfil_pos = Number(ev.target.value); renderizar(); });
    let quadroPerfil = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadroPerfil);
      quadroPerfil = requestAnimationFrame(() => { if (estado.aba === "agua" && estado.agua.perfil && estado.A) desenharPerfisAgua(); });
    }).observe(el("tela-perfil-agua"));
    el("agua-direcao").addEventListener("change", (ev) => { estado.agua.direcao = ev.target.value; renderizar(); });
    el("agua-pressao").addEventListener("input", (ev) => {
      estado.borracha.pressao = Number(ev.target.value); estado.borracha.preset = "livre"; renderizar();
    });
    el("agua-chuva").addEventListener("click", () => {
      if (chuva.ativa) { chuva.parar(); atualizarTextos(); return; }
      const [lo, hi] = faixaDoNivel(), a = estado.agua;
      if (a.nivel >= hi - 1e-6) a.nivel = lo;                // já cheio: recomeça do fundo
      chuva.iniciar(a.nivel, hi, DURACAO_CHUVA_S * (hi - a.nivel) / (hi - lo), (v) => { a.nivel = v; renderizar(); });
      atualizarTextos();
    });
  },
  lerEndereco(args) {
    if (["retida", "sob_borracha", "aquaplanagem"].includes(args.get("modo"))) estado.agua.modo = args.get("modo");
    const q = estado.aqua, pn = args.get("pneu"), num_ = (n) => parseFloat(args.get(n));
    if (PNEUS_AQUA[pn]) Object.assign(q, { pneu: pn }, PNEUS_AQUA[pn]);
    if (isFinite(num_("lamina"))) q.lamina_mm = Math.min(Math.max(num_("lamina"), 0.5), 10);
    if (isFinite(num_("vel"))) q.v_kmh = Math.min(Math.max(num_("vel"), 20), 160);
    if (args.get("fonte") === "chuva") q.fonte = "chuva";
    if (isFinite(num_("chuva_aqua"))) q.chuva_mmh = Math.min(Math.max(num_("chuva_aqua"), 5), 200);
    if (isFinite(num_("drenagem"))) q.drenagem_m = Math.min(Math.max(num_("drenagem"), 1), 30);
    if (isFinite(num_("declividade"))) q.declividade_pct = Math.min(Math.max(num_("declividade"), 0.5), 8);
    if (args.get("direcao") === "y") estado.agua.direcao = "y";
    if (args.get("perfil") === "1") estado.agua.perfil = true;
    if (isFinite(num_("perfil_pos"))) estado.agua.perfil_pos = Math.min(Math.max(num_("perfil_pos"), 0), 1);
    const i = Number(args.get("chuva"));
    if (i >= 1 && i <= 100) estado.agua.chuva_mmh = i;
  },
  // Ao trocar de pavimento o nível volta para a mediana (ou para o pedido no endereço, dentro da faixa).
  aoTrocarSuperficie(nivelPedido) {
    const [lo, hi] = faixaDoNivel();
    const inicial = typeof nivelPedido === "number" && isFinite(nivelPedido) ? nivelPedido : quantil(estado.A, 0.5);
    estado.agua.nivel = Math.min(Math.max(inicial, lo), hi);
  },
  parar() { chuva.parar(); },
});

// ---------------------------------------------------------------- perfil (corte) com a água

function linhaDoPerfil(sup) { return Math.round(estado.agua.perfil_pos * (sup.ny - 1)); }
const corCss = (c) => "rgb(" + c.map((v) => Math.round(v * 255)).join(",") + ")";

function desenharPerfisAgua() {
  const K = coresDoTema();
  const perfis = contextos().filter((c) => c.agua && c.agua.perfil).map((c) => ({ nome: nomeDaSuperficie(c.sup), cor: c === estado.A ? K.destaque : K.serieB,
    ...c.agua.perfil, molhado: c.agua.perfil.fracao_molhada }));
  if (!perfis.length) return;
  desenharPerfilAgua(el("tela-perfil-agua"), {
    dx_mm: estado.A.sup.passo_mm, cores: { 1: corCss(COR_AGUA[1]), 2: corCss(COR_AGUA[2]) }, perfis,
    textos: { escala: t("borracha_corte_escala", { v: "{v}" }), pavimento: t("borracha_corte_pavimento"),
      nivel: t("agua_perfil_nivel", { v: "{v}" }), molhado: t("agua_perfil_molhado", { p: "{p}" }) },
  });
}

// ---------------------------------------------------------------- água sob a borracha (filme fino, Reynolds)

// Folga entre a face da borracha e o pavimento na malha do contato (zero onde há contato).
function folgaSobBorracha(ctx, r) {
  const g = ctx.borracha.grade, h = new Float64Array(g.n);
  for (let i = 0; i < g.n; i++) h[i] = r.p[i] > 0 ? 0 : Math.max((r.u ? r.c + r.u[i] : r.c) - g.z[i], 0);
  return h;
}

function renderizarSobBorracha(ctx, principal) {
  const a = estado.agua, bo = estado.borracha, sup = ctx.sup, z = ctx.z, n = z.length, c_ = ctx.agua;
  const r = contatoAtual(ctx, bo.modelo, ORCAMENTO_MS / contextos().length, true), g = ctx.borracha.grade;
  const chave = [bo.pressao, bo.E, bo.modelo, bo.camada, a.direcao].join("|");
  if (!r.pronto) reagendar("agua");
  else if (c_.chaveEsc !== chave) {
    const h = folgaSobBorracha(ctx, r), ex = resolverEscoamento(h, NX_C, NY_C, g.dx, g.dy, "x"), ey = resolverEscoamento(h, NX_C, NY_C, g.dx, g.dy, "y");
    const esc = a.direcao === "x" ? ex : ey;
    c_.chaveEsc = chave;
    c_.esc = { h, ex, ey, fluxo: esc.fluxo, resumo: resumirEscoamento(h, esc.fluxo, g.dx * g.dy), contato: r.resumo.fracao_contato };
    c_.fluxoF = interpolarGrade(esc.fluxo, NY_C, NX_C, sup.ny, sup.nx, new Float32Array(n));
    c_.contatoF = interpolarGrade(Float32Array.from(h, (v) => (v > 0 ? 0 : 1)), NY_C, NX_C, sup.ny, sup.nx, new Float32Array(n));
    const ord = Float32Array.from(esc.fluxo).sort();
    c_.fluxoRef = ord[Math.floor(0.99 * (ord.length - 1))] || 1;
  }
  const rgb = new Float32Array(n * 3);
  if (c_.esc && c_.chaveEsc === chave) {
    for (let i = 0; i < n; i++) {
      const o = i * 3, f = c_.fluxoF[i] / c_.fluxoRef;
      if (c_.contatoF[i] >= 0.5) { rgb[o] = COR_CONTATO[0]; rgb[o + 1] = COR_CONTATO[1]; rgb[o + 2] = COR_CONTATO[2]; }
      else if (f < 0.01) { const k = COR_AGUA[PRESA]; rgb[o] = k[0]; rgb[o + 1] = k[1]; rgb[o + 2] = k[2]; }
      else {
        const u = Math.min(Math.sqrt(f), 1);                        // raiz: os canais fracos também aparecem
        for (let c = 0; c < 3; c++) rgb[o + c] = 0.86 + (COR_FLUI[c] - 0.86) * u;
      }
    }
  } else rgb.fill(CINZA);
  mostrarNaVisao(ctx, z, rgb);
}

function textosSobBorracha() {
  const bo = estado.borracha, a = estado.agua;
  el("agua-explica").textContent = t("agua_explica_sob_borracha");
  el("agua-controles").hidden = true;
  el("agua-abbott").hidden = true;
  el("agua-modo").value = a.modo;
  el("agua-direcao").value = a.direcao;
  el("agua-pressao").value = bo.pressao;
  el("agua-pressao-valor").textContent = pressaoPneu(bo.pressao);
  el("agua-sob-borracha").textContent = t("agua_sob_borracha_info", {
    e: num(bo.E, bo.E < 10 ? 1 : 0), m: t(bo.modelo === "solido" ? "borracha_modelo_solido" : "borracha_modelo_winkler"),
  });
  const ta = el("tabela-agua");
  cabecalho(ta);
  const E = (f, casas) => deCadaUm((ctx) => (ctx.agua && ctx.agua.esc ? f(ctx.agua.esc) : null), casas);
  linha(ta, t("agua_r_heq_x"), E((e) => e.ex.h_eq * 1000, 0), "µm");
  linha(ta, t("agua_r_heq_y"), E((e) => e.ey.h_eq * 1000, 0), "µm");
  linha(ta, t("agua_r_anis"), E((e) => (e.ey.T > 0 ? e.ex.T / e.ey.T : null), 2), "");
  linha(ta, t("agua_r_vazio_sob"), E((e) => e.resumo.volume_mm, 3), "mm = L/m²");
  linha(ta, t("agua_r_parada"), E((e) => e.resumo.fracao_parada * 100, 1), "%");
  linha(ta, t("agua_r_contato"), E((e) => e.contato * 100, 1), "%");
  // Ensaio virtual de outflow meter com a transmissividade isotrópica equivalente (média geométrica de T_x e T_y).
  const of = estado.outflow;
  el("agua-anel").value = of.anel_mm; el("agua-anel-valor").textContent = num(of.anel_mm, 0) + " mm";
  el("agua-carga-h").value = of.h1_mm; el("agua-carga-h-valor").textContent = num(of.h1_mm, 0) + " → " + num(OUTFLOW.h2_mm, 0) + " mm";
  linha(ta, t("agua_r_outflow"), E((e) => { const s = tempoOutflow(Math.sqrt(e.ex.T * e.ey.T), of); return isFinite(s) ? textoDoTempo(s) : "∞"; }), "");
}
estado.outflow = { anel_mm: OUTFLOW.anel_mm, h1_mm: OUTFLOW.h1_mm };

// ---------------------------------------------------------------- aquaplanagem (pneu de carro, Gallaway 1979)

function renderizarAqua(ctx, principal) {
  const sup = ctx.sup, z = ctx.z, n = z.length, q = estado.aqua, lam = laminaAqua(ctx);
  const cota = quantil(ctx, 0.995) + lam, mostrado = new Float32Array(n).fill(cota), rgb = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) {                                       // lâmina acima da textura: tudo coberto, mais escuro no fundo
    if (z[p] > cota) mostrado[p] = z[p];
    const f = 1 - 0.45 * Math.min(Math.max(cota - z[p], 0) / (lam + 1.5), 1), k = p * 3;
    rgb[k] = COR_AGUA[1][0] * f; rgb[k + 1] = COR_AGUA[1][1] * f; rgb[k + 2] = COR_AGUA[1][2] * f;
  }
  mostrarNaVisao(ctx, mostrado, rgb);
  if (!principal) return;
  const K = coresDoTema(), vp = vAquaplanagem(ctx);
  desenharPneuAgua(el("tela-pneu-agua"), {
    v_kmh: q.v_kmh, vp_kmh: vp, lamina_mm: lam, sulco_mm: q.sulco_mm,
    textos: { v: t("aqua_texto_v", { v: num(q.v_kmh, 0) }), vp: nomeDaSuperficie(sup) + ": " + (isFinite(vp) ? t("aqua_texto_vp", { v: num(vp, 0) }) : t("aqua_sem_lamina")),
      adere: t("aqua_adere"), aquaplana: t("aqua_aquaplana"), pegada: t("aqua_texto_pegada", { p: "{p}" }) },
  });
  const laminas = []; for (let l = 0.5; l <= 10.001; l += 0.25) laminas.push(l);
  const curvas = contextos().map((c, i) => ({
    nome: nomeDaSuperficie(c.sup), cor: i ? K.serieB : K.destaque,
    pontos: laminas.map((l) => [l, vAquaplanagem(c, l)]), atual: laminaAqua(c) > 0 ? [laminaAqua(c), vAquaplanagem(c)] : null,
  }));
  const finas = laminas.filter((l) => l <= LAMINA_FINA_MM + 1e-9);
  desenharCurvaAqua(el("tela-curva-aqua"), { curvas, v_kmh: q.v_kmh, banda: BANDA_GALLAWAY_KMH,
    pavdrn: finas.map((l) => [l, velocidadePavdrnFina(l)]), horne: velocidadeHorne(q.pressao_bar * 100), fina: LAMINA_FINA_MM, faixa: FAIXA_ENSAIOS_KMH,
    textos: { x: t("aqua_eixo_x"), y: t("aqua_eixo_y"), v: t("aqua_texto_v", { v: num(q.v_kmh, 0) }), pavdrn: t("aqua_leg_pavdrn"), horne: t("aqua_leg_horne") } });
}

function textosDoPneuNaAgua() {                             // controles do pneu, da lâmina e da velocidade
  const q = estado.aqua;
  el("aqua-pneu").value = q.pneu;
  el("aqua-pressao").value = q.pressao_bar; el("aqua-pressao-valor").textContent = num(q.pressao_bar, 1) + " bar (" + num(q.pressao_bar * 14.50377, 0) + " psi)";
  el("aqua-sulco").value = q.sulco_mm; el("aqua-sulco-valor").textContent = num(q.sulco_mm, 1) + " mm";
  el("aqua-lamina").value = q.lamina_mm; el("aqua-lamina-valor").textContent = num(q.lamina_mm, 1) + " mm";
  el("aqua-fonte").value = q.fonte;
  el("aqua-lamina-campo").hidden = q.fonte === "chuva";
  el("aqua-chuva-controles").hidden = q.fonte !== "chuva";
  el("aqua-chuva").value = q.chuva_mmh; el("aqua-chuva-valor").textContent = num(q.chuva_mmh, 0) + " mm/h";
  el("aqua-drenagem").value = q.drenagem_m; el("aqua-drenagem-valor").textContent = num(q.drenagem_m, 1) + " m";
  el("aqua-declividade").value = q.declividade_pct; el("aqua-declividade-valor").textContent = num(q.declividade_pct, 1) + " %";
  const avisos = [];
  if (contextos().some((c) => { const l = laminaAqua(c); return l > 0 && l < LAMINA_FINA_MM; })) avisos.push(t("aqua_aviso_lamina"));
  if (avisosAquaplanagem(10, q.v_kmh).velocidade_fora) avisos.push(t("aqua_aviso_velocidade"));
  if (contextos().some((c) => c.sup.tipo === "PA")) avisos.push(t("aqua_aviso_pa"));
  el("aqua-avisos").textContent = avisos.join(" ");
  el("aqua-avisos").hidden = !avisos.length;
  el("aqua-velocidade").value = q.v_kmh; el("aqua-velocidade-valor").textContent = num(q.v_kmh, 0) + " km/h";
}

function textosAqua() {
  const q = estado.aqua;
  textosDoPneuNaAgua();
  const ta = el("tabela-agua");
  cabecalho(ta);
  linha(ta, t("aqua_r_textura"), deCadaUm((ctx) => texturaPeloMPD(ctx.sup.parametros.MPD), 2), "mm");
  if (q.fonte === "chuva") linha(ta, t("aqua_r_lamina_chuva"), deCadaUm((ctx) => laminaAqua(ctx), 2), "mm");
  linha(ta, t("aqua_r_vp"), deCadaUm((ctx) => { const v = vAquaplanagem(ctx); return isFinite(v) ? num(v, 0) + " ± " + BANDA_GALLAWAY_KMH : "–"; }), "km/h");
  if (estado.mc.n > 0) linha(ta, t("mc_r_vp"), deCadaUm((ctx) => {
    const l = laminaAqua(ctx), txd = texturaPeloMPD(ctx.sup.parametros.MPD);
    if (!(l > 0)) return "–";
    const b = monteCarlo((p) => velocidadeAquaplanagem(p.P * 100, q.sulco_mm, l, txd), { P: [0.85 * q.pressao_bar, 1.15 * q.pressao_bar] }, estado.mc.n);
    return num(b.mediana, 0) + " [" + num(b.p5, 0) + " – " + num(b.p95, 0) + "]";
  }), "km/h");
  linha(ta, t("aqua_r_situacao"), deCadaUm((ctx) => {
    const v = vAquaplanagem(ctx);
    return t(!isFinite(v) ? "aqua_sem_lamina_curto" : q.v_kmh >= v + BANDA_GALLAWAY_KMH ? "aqua_aquaplana" : q.v_kmh > v - BANDA_GALLAWAY_KMH ? "aqua_na_banda" : "aqua_adere");
  }), "");
}
