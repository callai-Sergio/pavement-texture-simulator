// aba_atrito.js – atrito de histerese pelo espectro de potência (teoria de Persson) e efeito de selamento no molhado.
// NÃO VALIDADO CONTRA MEDIÇÃO; NÃO PREVÊ O SRT.
// Endereço: &v_atrito=<mm/s> &sigma0=<MPa> &q1x=<fator de extrapolação> &selado=1 &espectro=1d|sl5
// Espectro do ponto: por padrão o 1D OFICIAL do TextureLab (sem filtro, até λ = 0,05 mm), convertido para 2D
// (espectro2DDe1D); o Hurst é o H_macro oficial. Alternativa: o 2D da superfície SL5.
// Borracha: a da sapata (faixas normativas e modelo viscoelástico da aba Pêndulo, parametros_sapata.js).
"use strict";

estado.atrito = { v: PENDULO.v_mm_s, sigma0: PENDULO.forca_N / (PENDULO.largura_mm * PENDULO.contato_mm), q1x: 1, selado: false, espectro: "1d" };
const LAMBDA_MAX_ATRITO_MM = 20;                     // maior comprimento de onda que entra (faixa "macro" do TextureLab)
const Q_HURST_PSD = [1.5, 12];

function moduloDaSapata() {
  const pe = estado.pendulo, b = borrachaPendulo(pe.E, pe.tan);
  return (w) => moduloProny(w, b.E0, b.termos);
}

// Espectros do contexto (em cache): o do ponto de medição inteiro (pacote) e os do recorte 3D seco e com poças cheias.
function espectrosAtrito(ctx) {
  const c = ctx.atrito || (ctx.atrito = {});
  if (c.esp && c.esp.chave === estado.atrito.espectro) return c.esp;
  const s = ctx.sup, m = (s.psd_medicoes || []).find((x) => x.mp === s.mp) || null;
  const seco = resumirPSD(ctx.z, s.nx, s.ny, s.passo_mm, s.passo_mm, { q_a: Q_HURST_PSD[0], q_b: Q_HURST_PSD[1] });
  const cheia = (ctx.agua && ctx.agua.retida) || preencherBacias(ctx.z, s.nx, s.ny);
  const selado = resumirPSD(cheia, s.nx, s.ny, s.passo_mm, s.passo_mm, { q_a: Q_HURST_PSD[0], q_b: Q_HURST_PSD[1] });
  // Espectro do ponto inteiro (pacote) com a janela de escala aplicada pela transmissão dos filtros.
  // 1D oficial convertido para 2D (a partir de λ = 20 mm) ou o 2D da superfície SL5, conforme a escolha.
  let base = m;
  const usa1d = m && m.q1d && estado.atrito.espectro === "1d";
  if (usa1d) {
    const e2 = espectro2DDe1D(m.q1d, m.C1d), q0 = 2 * Math.PI / LAMBDA_MAX_ATRITO_MM, k = e2.q.findIndex((q) => q >= q0);
    base = { ...m, q: e2.q.slice(k), C: e2.C.slice(k) };
  }
  const j = estado.janela, ponto = base && janelaAtiva() ? { ...base, C: base.C.map((v, i) => v * transmissaoJanela(base.q[i], j.min, j.max)) } : base;
  const hurst = m && m.hurst !== null && m.hurst !== undefined ? m.hurst : seco.hurst;       // H_macro oficial do TextureLab
  return (c.esp = { ponto, seco, selado, cheia, hurst, oficial: !!usa1d, chave: estado.atrito.espectro });
}

function calcularAtrito(ctx) {
  const a = estado.atrito, pe = estado.pendulo, E = espectrosAtrito(ctx), c = ctx.atrito;
  const chave = [a.v, a.sigma0, a.q1x, pe.E, pe.tan, pe.f_reb, pe.visco, pe.tg, pe.razao, a.espectro].join("|");
  if (c.chave === chave) return c.res;
  const mod = moduloDaSapata();
  const um = (q, C, hurst, q1x) => {
    const esp = criarEspectro(q, C, hurst);
    return { ...atritoPersson({ espectro: esp, q0: q[0], q1: esp.q_medido * q1x, v_mm_s: a.v, sigma0_MPa: a.sigma0, modulo: mod }), esp, q_medido: esp.q_medido };
  };
  const base = E.ponto || { q: E.seco.q, C: E.seco.C };
  c.res = {
    inteiro: um(base.q, base.C, E.hurst, a.q1x), inteiro_medido: um(base.q, base.C, E.hurst, 1),
    seco: um(E.seco.q, E.seco.C, E.hurst, 1), selado: um(E.selado.q, E.selado.C, E.hurst, 1), tem_ponto: !!E.ponto,
  };
  c.chave = chave;
  return c.res;
}

registrarAba({
  id: "atrito",
  legenda: "legenda-agua",
  renderizar(ctx, principal) {
    const a = estado.atrito, E = espectrosAtrito(ctx), r = calcularAtrito(ctx), z = ctx.z, n = z.length;
    const mostrado = new Float32Array(n), rgb = new Float32Array(n * 3);
    for (let p = 0; p < n; p++) {                                   // molhado: poças fechadas cheias (o que a borracha sela)
      const k = p * 3, cheio = a.selado && E.cheia[p] - z[p] > 1e-6;
      mostrado[p] = cheio ? E.cheia[p] : z[p];
      if (cheio) { rgb[k] = COR_AGUA[2][0]; rgb[k + 1] = COR_AGUA[2][1]; rgb[k + 2] = COR_AGUA[2][2]; } else rgb[k] = rgb[k + 1] = rgb[k + 2] = CINZA;
    }
    mostrarNaVisao(ctx, mostrado, rgb);
    if (!principal) return;
    const K = coresDoTema(), outros = contextos();
    const serieC = [], serieMu = [];
    outros.forEach((c, i) => {
      const rc = calcularAtrito(c), Ec = espectrosAtrito(c), cor = i ? K.pressao : K.destaque, nome = nomeDaSuperficie(c.sup);
      const base = Ec.ponto || Ec.seco, esp = rc.inteiro.esp;
      serieC.push({ nome, cor, pontos: base.q.map((q, j) => [q, base.C[j]]) });
      if (a.q1x > 1) serieC.push({ cor, tracejado: true, fino: true, pontos: [1, a.q1x].map((f) => [esp.q_medido * f, esp(esp.q_medido * f)]) });
      if (a.selado) serieC.push({ nome: i ? "" : t("atrito_leg_selado"), cor, fino: true, tracejado: true, pontos: Ec.selado.q.map((q, j) => [q, Ec.selado.C[j]]) });
      serieMu.push({ nome, cor, pontos: rc.inteiro.q.map((q, j) => [q, rc.inteiro.mu_acumulado[j]]) });
      if (a.selado) serieMu.push({ nome: i ? "" : t("atrito_leg_selado"), cor, fino: true, tracejado: true, pontos: rc.selado.q.map((q, j) => [q, rc.selado.mu_acumulado[j]]) });
    });
    desenharCurvas(el("tela-atrito-c"), { series: serieC, logX: true, logY: true, x: t("atrito_eixo_q"), y: "C(q) (mm⁴)" });
    desenharCurvas(el("tela-atrito-mu"), { series: serieMu, logX: true, x: t("atrito_eixo_q"), y: t("atrito_eixo_mu"), yMin: 0,
      verticais: a.q1x > 1 ? [{ x: r.inteiro.q_medido, texto: t("atrito_extrapolado") }] : [] });
  },
  textos() {
    const a = estado.atrito, tb = el("tabela-atrito");
    el("atrito-v").value = Math.log10(a.v); el("atrito-v-valor").textContent = a.v >= 1000 ? num(a.v / 1000, 2) + " m/s" : num(a.v, a.v < 10 ? 1 : 0) + " mm/s";
    el("atrito-sigma").value = Math.log10(a.sigma0); el("atrito-sigma-valor").textContent = num(a.sigma0, 3) + " MPa";
    el("atrito-q1x").value = a.q1x; el("atrito-q1x-valor").textContent = a.q1x > 1 ? "× " + num(a.q1x, 0) : t("atrito_sem_extrapolar");
    el("atrito-selado").checked = a.selado;
    el("atrito-espectro").value = a.espectro;
    el("legenda-agua").hidden = true;
    cabecalho(tb);
    if (!estado.A.atrito || !estado.A.atrito.res) return;
    const R = (f, casas) => deCadaUm((ctx) => (ctx.atrito && ctx.atrito.res ? f(ctx.atrito.res, ctx) : null), casas);
    linha(tb, t("atrito_r_mu"), R((r) => r.inteiro.mu, 2), "");
    if (a.q1x > 1) linha(tb, t("atrito_r_mu_medido"), R((r) => r.inteiro_medido.mu, 2), "");
    const pe = estado.pendulo, mc = (ctx) => {
      const E = espectrosAtrito(ctx), base = E.ponto || E.seco, esp = criarEspectro(base.q, base.C, E.hurst);
      const faixas = pe.visco === "zener" ? { E: FAIXA_E_MPA, tan: FAIXA_TAN } : { E: FAIXA_E_MPA, tan: FAIXA_TAN, tg: FRACIONARIO.faixa_tg_C };
      return bandaMC(ctx, "atrito", [a.v, a.sigma0, a.q1x, pe.f_reb, pe.visco, pe.tg, pe.razao, a.espectro].join("|"), faixas, (p) => {
        const b = borrachaPendulo(p.E, p.tan, p.tg);
        return atritoPersson({ espectro: esp, q0: base.q[0], q1: esp.q_medido * a.q1x, v_mm_s: a.v, sigma0_MPa: a.sigma0, modulo: (w) => moduloProny(w, b.E0, b.termos), n_q: 120, n_phi: 24 }).mu;
      });
    };
    linha(tb, "μ: " + t("mc_r_banda"), deCadaUm((ctx) => { const b = mc(ctx); return textoBanda(b && b[0], 2); }), "");
    linha(tb, "μ: " + t("mc_r_cantos"), deCadaUm((ctx) => { const b = mc(ctx); return textoCantos(b && b[0], 2); }), "");
    linha(tb, t("atrito_r_area"), R((r) => r.inteiro.area * 100, 2), "%");
    linha(tb, t("atrito_r_lambda"), R((r) => { const alvo = 0.5 * r.inteiro.mu, i = r.inteiro.mu_acumulado.findIndex((v) => v >= alvo); return i >= 0 ? 2 * Math.PI / r.inteiro.q[i] : null; }, 2), "mm");
    linha(tb, t("atrito_r_hurst"), R((r, ctx) => espectrosAtrito(ctx).hurst, 2), "");
    linha(tb, t("atrito_r_seco"), R((r) => r.seco.mu, 2), "");
    linha(tb, t("atrito_r_selado"), R((r) => r.selado.mu, 2), "");
    linha(tb, t("atrito_r_razao"), R((r) => (r.seco.mu > 0 ? r.selado.mu / r.seco.mu : null), 2), "");
  },
  ligar() {
    const a = estado.atrito;
    el("atrito-v").addEventListener("input", (ev) => { a.v = Math.pow(10, Number(ev.target.value)); renderizar(); });
    el("atrito-sigma").addEventListener("input", (ev) => { a.sigma0 = Math.pow(10, Number(ev.target.value)); renderizar(); });
    el("atrito-q1x").addEventListener("input", (ev) => { a.q1x = Number(ev.target.value); renderizar(); });
    el("atrito-espectro").addEventListener("change", (ev) => { a.espectro = ev.target.value; renderizar(); });
    el("atrito-selado").addEventListener("change", (ev) => { a.selado = ev.target.checked; renderizar(); });
    let quadro = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => { if (estado.aba === "atrito" && estado.A) renderizar(); });
    }).observe(el("tela-atrito-c"));
  },
  lerEndereco(args) {
    const a = estado.atrito, v = (n) => parseFloat(args.get(n));
    if (isFinite(v("v_atrito"))) a.v = Math.min(Math.max(v("v_atrito"), 1), 30000);
    if (isFinite(v("sigma0"))) a.sigma0 = Math.min(Math.max(v("sigma0"), 0.005), 2);
    if (isFinite(v("q1x"))) a.q1x = Math.min(Math.max(v("q1x"), 1), 30);
    if (args.get("selado") === "1") a.selado = true;
    if (["1d", "sl5"].includes(args.get("espectro"))) a.espectro = args.get("espectro");
  },
});
