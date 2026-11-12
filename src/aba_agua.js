// aba_agua.js – lâmina d'água por nível (ligada à borda × presa) e água retida depois do escoamento.
// Endereço: &modo=nivel|retida|sob_borracha &nivel=<mm> &direcao=x|y &chuva=<mm/h>
//           (sob_borracha usa a pressão, o E e o modelo de contato da aba Borracha)
"use strict";

const COR_AGUA = { 1: [0.24, 0.545, 0.88], 2: [0.60, 0.31, 0.82] };     // LIGADA, PRESA (iguais à legenda)
const DURACAO_CHUVA_S = 10;
estado.agua = { modo: "nivel", nivel: 0, direcao: "x", chuva_mmh: 10 };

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
    mostrarNaVisao(ctx, mostrado, rgb);
    if (principal) {
      el("agua-abbott").hidden = a.modo !== "nivel";
      if (a.modo === "nivel") desenharAbbott(el("grafico-agua"), ctx, a.nivel, false, "--agua", estado.B);
    }
  },
  textos() {
    const a = estado.agua, [lo, hi] = faixaDoNivel(), campo = el("agua-nivel"), sob = a.modo === "sob_borracha";
    el("agua-sob").hidden = !sob;
    el("agua-limite").hidden = sob;
    el("agua-limite-sob").hidden = !sob;
    el("agua-chuva-campo").hidden = sob;
    el("agua-tempo-nota").hidden = sob;
    el("legenda-agua").hidden = sob;
    el("legenda-escoamento").hidden = !sob || !visoes.A;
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
    el("agua-intensidade").addEventListener("input", (ev) => { estado.agua.chuva_mmh = Number(ev.target.value); atualizarTextos(); });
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
    if (["retida", "sob_borracha"].includes(args.get("modo"))) estado.agua.modo = args.get("modo");
    if (args.get("direcao") === "y") estado.agua.direcao = "y";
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

// ---------------------------------------------------------------- água sob a borracha (filme fino, Reynolds)

// Folga entre a face da borracha e o pavimento na malha do contato (zero onde há contato).
function folgaSobBorracha(ctx, r) {
  const g = ctx.borracha.grade, h = new Float64Array(g.n);
  for (let i = 0; i < g.n; i++) h[i] = r.p[i] > 0 ? 0 : Math.max((r.u ? r.c + r.u[i] : r.c) - g.z[i], 0);
  return h;
}

function renderizarSobBorracha(ctx, principal) {
  const a = estado.agua, bo = estado.borracha, sup = ctx.sup, z = ctx.z, n = z.length, c_ = ctx.agua;
  const r = contatoAtual(ctx, bo.modelo, ORCAMENTO_MS / contextos().length), g = ctx.borracha.grade;
  const chave = [bo.pressao, bo.E, bo.modelo, a.direcao].join("|");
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
  el("agua-pressao-valor").textContent = num(bo.pressao, 2) + " MPa";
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
}
