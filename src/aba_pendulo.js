// aba_pendulo.js – sapata do pêndulo SRT deslizando sobre o perfil real, SRT medido e a comparação com o modelo.
// Endereço: &e_sapata=<MPa> &tan=<tan δ> &pos=<0–1> &x=mu|frac|seco &agua_p=1 &h0=<mm> &hcrit=<µm>
"use strict";

estado.pendulo = { E: 4, tan: 0.3, pos: 1, x: "frac", agua: false, h0: AGUA_PENDULO.h0_mm, hcrit_um: AGUA_PENDULO.hcrit_mm * 1000 };
const queda = criarAnimacao();
const DURACAO_QUEDA_S = 4;
const dispersao = { chave: "", res: [], fila: 0, timer: 0 };

function chavePendulo() { const pe = estado.pendulo; return [pe.E, pe.tan, pe.agua, pe.h0, pe.hcrit_um].join("|"); }
function opcoesPendulo() {
  const pe = estado.pendulo, o = { E_MPa: pe.E, tan_delta: pe.tan };
  if (pe.agua) o.agua = { h0_mm: pe.h0, hcrit_mm: pe.hcrit_um / 1000 };
  return o;
}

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
    if (r && s.srt) { idx.push(i); xs.push(valorX(r)); ys.push(s.srt.media); }
  });
  if (xs.length < 4) return null;
  const f = ajusteLinear(xs, ys), prev = {};
  idx.forEach((i, k) => { prev[i] = f.loo[k]; });
  DADOS.superficies.forEach((s, i) => { if (!(i in prev) && dispersao.res[i]) prev[i] = f.a + f.b * valorX(dispersao.res[i]); });
  return { ...f, prev, idx, xs, ys };
}

function eixoX() { const x = estado.pendulo.x; return x === "seco" && !estado.pendulo.agua ? "frac" : x; }
function valorX(r) { const x = eixoX(); return x === "mu" ? r.mu_h : x === "seco" ? (r.frac_seco || 0) * 100 : r.frac_contato * 100; }

function desenharDispersaoAtual() {
  const aj = ajusteSRT(), pontos = [];
  DADOS.superficies.forEach((s, i) => {
    const r = dispersao.res[i];
    if (r) pontos.push({ x: valorX(r), y: s.srt ? s.srt.media : null, nome: nomeDaSuperficie(s), atual: i === estado.A.indice, outro: estado.B && i === estado.B.indice });
  });
  desenharDispersao(el("tela-dispersao"), {
    pontos, ajuste: aj, x: eixoX(),
    textos: {
      x: t("pendulo_x_" + eixoX()), y: t("pendulo_y_srt"),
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
      const molhado = estado.pendulo.agua;
      for (const i of cols) for (let j = 0; j < ny; j++) {
        const p = kk * (z[j * nx + i] - c), o = (j * nx + i) * 3;
        if (p > 0) corPressao(p / (pmax || 1), rgb, o);
        else if (molhado) { rgb[o] = COR_AGUA[1][0]; rgb[o + 1] = COR_AGUA[1][1]; rgb[o + 2] = COR_AGUA[1][2]; }   // água nos vales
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
          escala: t("borracha_corte_escala", { v: "{v}" }), seco: t("pendulo_agua_seco"), molhado: t("pendulo_agua_molhado") },
      });
      desenharPercurso(el("tela-percurso"), {
        hist: c.hist, ate: sim.passo, mostrarMu: pe.tan > 0, mostrarSeco: pe.agua,
        textos: { mu: t("pendulo_traco_mu"), frac: t("pendulo_traco_frac"), x: t("pendulo_traco_x"), seco: t("pendulo_traco_seco") },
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
    el("pendulo-x").value = eixoX();
    el("pendulo-x-seco").hidden = el("pendulo-x-seco").disabled = !pe.agua;
    el("pendulo-agua").checked = pe.agua;
    el("pendulo-agua-controles").hidden = !pe.agua;
    el("pendulo-h0").value = pe.h0;
    el("pendulo-h0-valor").textContent = num(pe.h0, 2) + " mm";
    el("pendulo-hcrit").value = pe.hcrit_um;
    el("pendulo-hcrit-valor").textContent = num(pe.hcrit_um, 2) + " µm";
    el("pendulo-soltar").textContent = t(queda.ativa ? "agua_pausar" : "pendulo_soltar");
    el("leg-pmax").textContent = t("pendulo_relativa");
    const tb = el("tabela-pendulo"), aj = ajusteSRT();
    cabecalho(tb);
    const R = (f, casas) => deCadaUm((ctx) => (ctx.pendulo && ctx.pendulo.resumo ? f(ctx.pendulo.resumo, ctx) : null), casas);
    const srt = (f) => deCadaUm((ctx) => (ctx.sup.srt ? f(ctx.sup.srt) : t("pendulo_sem_srt")), 0);
    linha(tb, t("pendulo_r_srt_media"), srt((s) => s.media), "SRT");
    linha(tb, t("pendulo_r_frac"), R((r) => r.frac_contato * 100, 1), "%");
    linha(tb, t("pendulo_r_energia"), R((r) => r.energia_mJ, 2), "mJ");
    linha(tb, t("pendulo_r_mu"), R((r) => r.mu_h, 3), "");
    if (pe.agua) {
      linha(tb, t("pendulo_r_seco"), R((r) => r.frac_seco * 100, 1), "%");
      linha(tb, t("pendulo_r_seco_parte"), R((r) => (r.frac_contato > 0 ? r.frac_seco / r.frac_contato * 100 : 0), 0), "%");
    }
    linha(tb, t("pendulo_r_previsto"), deCadaUm((ctx) => (aj && ctx.indice in aj.prev ? aj.prev[ctx.indice] : null), 0), "SRT");
  },
  ligar() {
    const pe = estado.pendulo;
    el("pendulo-e").addEventListener("input", (ev) => { pe.E = Number(ev.target.value); renderizar(); });
    el("pendulo-tan").addEventListener("input", (ev) => { pe.tan = Number(ev.target.value); renderizar(); });
    el("pendulo-pos").addEventListener("input", (ev) => { queda.parar(); pe.pos = Number(ev.target.value); renderizar(); });
    el("pendulo-x").addEventListener("change", (ev) => { pe.x = ev.target.value; renderizar(); });
    el("pendulo-agua").addEventListener("change", (ev) => { pe.agua = ev.target.checked; if (pe.agua) pe.x = "seco"; else if (pe.x === "seco") pe.x = "frac"; renderizar(); });
    el("pendulo-h0").addEventListener("input", (ev) => { pe.h0 = Number(ev.target.value); renderizar(); });
    el("pendulo-hcrit").addEventListener("input", (ev) => { pe.hcrit_um = Number(ev.target.value); renderizar(); });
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
    if (["mu", "frac", "seco"].includes(args.get("x"))) pe.x = args.get("x");
    if (args.get("agua_p") === "1") { pe.agua = true; if (!args.get("x")) pe.x = "seco"; }
    if (isFinite(v("h0"))) pe.h0 = Math.min(Math.max(v("h0"), 0.01), 0.3);
    if (isFinite(v("hcrit"))) pe.hcrit_um = Math.min(Math.max(v("hcrit"), 0.5), 5);
  },
  parar() { queda.parar(); },
});
