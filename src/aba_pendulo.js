// aba_pendulo.js – sapata do pêndulo SRT deslizando sobre o perfil real, SRT medido e a comparação com o modelo.
// Endereço: &e_sapata=<MPa> &tan=<tan δ> &pos=<0–1> &x=mu|frac
"use strict";

estado.pendulo = { E: 4, tan: 0.3, pos: 1, x: "frac" };
const queda = criarAnimacao();
const DURACAO_QUEDA_S = 4;
const dispersao = { chave: "", res: [], fila: 0, timer: 0 };

function chavePendulo() { return estado.pendulo.E + "|" + estado.pendulo.tan; }
function opcoesPendulo() { return { E_MPa: estado.pendulo.E, tan_delta: estado.pendulo.tan }; }

function perfilPendulo(indice) {
  const s = DADOS.superficies[indice], N = s.perfis && s.perfis.nativo;
  if (!N) return null;
  const cache = perfilPendulo.cache || (perfilPendulo.cache = {});
  if (!cache[indice]) cache[indice] = prepararPerfilPendulo(decodificarPerfil(N)[0].map((v) => (isFinite(v) ? v : 0)), N.passo_mm);
  return cache[indice];
}

// Simulação do contexto até a posição pedida (0–1 do percurso). Reaproveita a simulação se só precisar avançar.
function simulacaoAte(ctx, pos) {
  const pf = perfilPendulo(ctx.indice);
  if (!pf) return null;
  const c = ctx.pendulo || (ctx.pendulo = {}), chave = chavePendulo();
  if (!c.completa || c.chave !== chave) {
    const s = criarPendulo(pf, opcoesPendulo());
    s.avancar(1e9);
    c.completa = s; c.resumo = s.resumo(); c.chave = chave; c.parcial = null;
  }
  const alvo = Math.max(1, Math.round(pos * c.completa.passos));
  if (!c.parcial || c.parcial.chave !== chave || c.parcial.sim.passo > alvo) c.parcial = { sim: criarPendulo(pf, opcoesPendulo()), chave };
  c.parcial.sim.avancar(alvo - c.parcial.sim.passo);
  return c.parcial.sim;
}

// Todos os pavimentos com os mesmos parâmetros, um por vez sem travar a página; ao terminar, redesenha.
function calcularDispersao() {
  const chave = chavePendulo();
  if (dispersao.chave === chave) return;
  clearTimeout(dispersao.timer);
  Object.assign(dispersao, { chave, res: [], fila: 0 });
  const passo = () => {
    if (dispersao.chave !== chave) return;
    const i = dispersao.fila++, pf = perfilPendulo(i);
    dispersao.res[i] = pf ? simularPendulo(pf, opcoesPendulo()) : null;
    if (dispersao.fila < DADOS.superficies.length) dispersao.timer = setTimeout(passo, 0);
    if (estado.aba === "pendulo" && (dispersao.fila === DADOS.superficies.length || dispersao.fila % 4 === 0)) desenharDispersaoAtual();
    if (estado.aba === "pendulo" && dispersao.fila === DADOS.superficies.length) atualizarTextos();
  };
  dispersao.timer = setTimeout(passo, 0);
}

// Ajuste SRT = a + b·x entre os pavimentos com SRT medido; previsão de cada um "deixando ele de fora".
function ajusteSRT() {
  const n = DADOS.superficies.length;
  if (dispersao.res.filter(Boolean).length < n - 1 || dispersao.fila < n) return null;
  const idx = [], xs = [], ys = [];
  DADOS.superficies.forEach((s, i) => {
    const r = dispersao.res[i];
    if (r && s.srt && s.srt.mp !== null) { idx.push(i); xs.push(valorX(r)); ys.push(s.srt.mp); }
  });
  if (xs.length < 4) return null;
  const f = ajusteLinear(xs, ys), prev = {};
  idx.forEach((i, k) => { prev[i] = f.loo[k]; });
  DADOS.superficies.forEach((s, i) => { if (!(i in prev) && dispersao.res[i]) prev[i] = f.a + f.b * valorX(dispersao.res[i]); });
  return { ...f, prev, idx, xs, ys };
}

function valorX(r) { return estado.pendulo.x === "mu" ? r.mu_h : r.frac_contato * 100; }

function desenharDispersaoAtual() {
  const aj = ajusteSRT(), pontos = [];
  DADOS.superficies.forEach((s, i) => {
    const r = dispersao.res[i];
    if (r) pontos.push({ x: valorX(r), y: s.srt ? s.srt.mp : null, nome: nomeDaSuperficie(s), atual: i === estado.A.indice, outro: estado.B && i === estado.B.indice });
  });
  desenharDispersao(el("tela-dispersao"), {
    pontos, ajuste: aj, x: estado.pendulo.x,
    textos: {
      x: t(estado.pendulo.x === "mu" ? "pendulo_x_mu" : "pendulo_x_frac"), y: t("pendulo_y_srt"),
      calculando: t("pendulo_calculando", { n: dispersao.fila, total: DADOS.superficies.length }),
      ajuste: aj ? t("pendulo_ajuste", { r: num(aj.r, 2), e: num(aj.rmse_loo, 1), dp: num(aj.dp_y, 1), n: aj.n }) : "",
    },
  });
}

// 3D: pavimento cinza e, sob a sapata, as manchas de contato (molas elásticas no recorte inteiro, só ilustração).
function colorirSapata(ctx, sim) {
  const sup = ctx.sup, z = ctx.z, n = z.length, rgb = new Float32Array(n * 3).fill(CINZA), nx = sup.nx, ny = sup.ny;
  if (sim) {
    const L = (nx - 1) * sup.passo_mm, x0 = sim.inicio * sim.dx, x1 = x0 + PENDULO.contato_mm, per = 2 * L, cols = [];
    const naJanela = (xm) => {                                            // alguma imagem espelhada da coluna cai sob a sapata?
      for (let k = Math.floor(x0 / per) - 1; k <= Math.ceil(x1 / per) + 1; k++) {
        const a = k * per + xm, b = k * per - xm;
        if ((a >= x0 && a <= x1) || (b >= x0 && b <= x1)) return true;
      }
      return false;
    };
    for (let i = 0; i < nx; i++) if (naJanela(i * sup.passo_mm)) cols.push(i);
    if (cols.length) {
      const v = [];
      for (const i of cols) for (let j = 0; j < ny; j++) v.push(z[j * nx + i]);
      const kk = estado.pendulo.E / PENDULO.espessura_mm;
      const P = PENDULO.forca_N / (PENDULO.largura_mm * PENDULO.contato_mm);       // pressão nominal da sapata
      const c = cotaDaBorracha(prepararContato(Float64Array.from(v).sort()), P / kk);
      let pmax = 0;
      for (const i of cols) for (let j = 0; j < ny; j++) pmax = Math.max(pmax, kk * (z[j * nx + i] - c));
      for (const i of cols) for (let j = 0; j < ny; j++) {
        const p = kk * (z[j * nx + i] - c), o = (j * nx + i) * 3;
        if (p > 0) corPressao(p / (pmax || 1), rgb, o);
        else { rgb[o] = 0.55; rgb[o + 1] = 0.57; rgb[o + 2] = 0.62; }
      }
    }
  }
  mostrarNaVisao(ctx, z, rgb);
}

registrarAba({
  id: "pendulo",
  legenda: "legenda-pressao",
  renderizar(ctx, principal) {
    const pe = estado.pendulo, sim = simulacaoAte(ctx, pe.pos);
    calcularDispersao();
    colorirSapata(ctx, sim);
    if (!principal) return;
    if (sim) {
      const c = ctx.pendulo.completa;
      desenharSapata(el("tela-sapata"), {
        sim, progresso: sim.passo / c.passos, textos: { borracha: t("pendulo_borracha", { e: num(pe.E, 1) }), pavimento: t("borracha_corte_pavimento"),
          escala: t("borracha_corte_escala", { v: "{v}" }) },
      });
      desenharPercurso(el("tela-percurso"), {
        hist: c.hist, ate: sim.passo, mostrarMu: pe.tan > 0,
        textos: { mu: t("pendulo_traco_mu"), frac: t("pendulo_traco_frac"), x: t("pendulo_traco_x") },
      });
    }
    desenharDispersaoAtual();
  },
  textos() {
    const pe = estado.pendulo;
    el("pendulo-e").value = pe.E;
    el("pendulo-e-valor").textContent = num(pe.E, 1) + " MPa";
    el("pendulo-tan").value = pe.tan;
    el("pendulo-tan-valor").textContent = num(pe.tan, 2);
    el("pendulo-pos").value = pe.pos;
    el("pendulo-x").value = pe.x;
    el("pendulo-soltar").textContent = t(queda.ativa ? "agua_pausar" : "pendulo_soltar");
    el("leg-pmax").textContent = t("pendulo_relativa");
    const tb = el("tabela-pendulo"), aj = ajusteSRT();
    cabecalho(tb);
    const R = (f, casas) => deCadaUm((ctx) => (ctx.pendulo && ctx.pendulo.resumo ? f(ctx.pendulo.resumo, ctx) : null), casas);
    const srt = (f) => deCadaUm((ctx) => (ctx.sup.srt ? f(ctx.sup.srt) : t("pendulo_sem_srt")), 0);
    linha(tb, t("pendulo_r_srt_mp"), srt((s) => s.mp), "SRT");
    linha(tb, t("pendulo_r_srt_media"), srt((s) => s.media), "SRT");
    linha(tb, t("pendulo_r_frac"), R((r) => r.frac_contato * 100, 1), "%");
    linha(tb, t("pendulo_r_energia"), R((r) => r.energia_mJ, 2), "mJ");
    linha(tb, t("pendulo_r_mu"), R((r) => r.mu_h, 3), "");
    linha(tb, t("pendulo_r_previsto"), deCadaUm((ctx) => (aj && ctx.indice in aj.prev ? aj.prev[ctx.indice] : null), 0), "SRT");
  },
  ligar() {
    const pe = estado.pendulo;
    el("pendulo-e").addEventListener("input", (ev) => { pe.E = Number(ev.target.value); renderizar(); });
    el("pendulo-tan").addEventListener("input", (ev) => { pe.tan = Number(ev.target.value); renderizar(); });
    el("pendulo-pos").addEventListener("input", (ev) => { queda.parar(); pe.pos = Number(ev.target.value); renderizar(); });
    el("pendulo-x").addEventListener("change", (ev) => { pe.x = ev.target.value; renderizar(); });
    el("pendulo-soltar").addEventListener("click", () => {
      if (queda.ativa) { queda.parar(); atualizarTextos(); return; }
      if (pe.pos >= 1 - 1e-6) pe.pos = 0;
      queda.iniciar(pe.pos, 1, DURACAO_QUEDA_S * (1 - pe.pos), (v) => { pe.pos = v; renderizar(); });
      atualizarTextos();
    });
    let quadro = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => { if (estado.aba === "pendulo" && estado.A) renderizar(); });
    }).observe(el("tela-sapata"));
  },
  lerEndereco(args) {
    const pe = estado.pendulo, v = (n) => parseFloat(args.get(n));
    if (isFinite(v("e_sapata"))) pe.E = Math.min(Math.max(v("e_sapata"), 1), 12);
    if (isFinite(v("tan"))) pe.tan = Math.min(Math.max(v("tan"), 0), 1);
    if (isFinite(v("pos"))) pe.pos = Math.min(Math.max(v("pos"), 0), 1);
    if (["mu", "frac"].includes(args.get("x"))) pe.x = args.get("x");
  },
  parar() { queda.parar(); },
});
