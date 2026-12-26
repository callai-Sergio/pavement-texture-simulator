// aba_pendulo.js – sapata do pêndulo SRT deslizando sobre o perfil real, SRT medido e a comparação com o modelo.
// Endereço: &e_sapata=<MPa> &tan=<tan δ> &pos=<0–1> &x=mu|frac|seco &agua_p=1 &h0=<mm> &hcrit=<µm>
//           &visco=frac|zener|kv &f_reb=<Hz> &tg=<°C> &razao=<E∞/E0 do Zener de um ramo> &janela=3d|nativo
// E e tan δ ficam dentro das FAIXAS NORMATIVAS (derivadas) de parametros_sapata.js.
"use strict";

estado.pendulo = { E: E_PADRAO_MPA, tan: TAN_PADRAO, pos: 1, x: "frac", agua: false, h0: AGUA_PENDULO.h0_mm, hcrit_um: AGUA_PENDULO.hcrit_mm * 1000,
  visco: "frac", f_reb: SAPATA.f_reb_Hz, tg: FRACIONARIO.tg_C, razao: SAPATA.razao, janela: "3d" };
estado.ifi = { A: IFI.A, B: IFI.B };
const FAIXAS_3D = 8;                                     // faixas paralelas tiradas do recorte 3D
const queda = criarAnimacao();
const DURACAO_QUEDA_S = 4;
const dispersao = { chave: "", res: [], fila: 0, timer: 0 };

function chavePendulo() { const pe = estado.pendulo; return [pe.E, pe.tan, pe.agua, pe.h0, pe.hcrit_um, pe.visco, pe.f_reb, pe.tg, pe.razao, pe.janela, estado.janela.min, estado.janela.max].join("|"); }
// Borracha da sapata conforme o modelo escolhido: Zener fracionário (padrão) ou Zener de um ramo (comparação).
// Com Kelvin–Voigt no pêndulo, as outras abas (atrito por espectro) usam o fracionário.
function borrachaPendulo(E, tan, tg) {
  const pe = estado.pendulo;
  return pe.visco === "zener" ? borrachaSapata({ modelo: "zener1", E_MPa: E, tan_delta: tan, f_reb_Hz: pe.f_reb, razao: pe.razao })
    : borrachaSapata({ E_MPa: E, tan_delta: tan, f_reb_Hz: pe.f_reb, tg_C: tg === undefined ? pe.tg : tg });
}
function opcoesPendulo() {
  const pe = estado.pendulo;
  const o = pe.visco === "kv" ? { E_MPa: pe.E, tan_delta: pe.tan, f_reb_Hz: pe.f_reb } : { borracha: borrachaPendulo(pe.E, pe.tan) };
  if (pe.agua) o.agua = { h0_mm: pe.h0, hcrit_mm: pe.hcrit_um / 1000 };
  return o;
}

// Janela da sapata: FAIXAS_3D linhas paralelas do recorte 3D (0,176 mm, sob a mesma sapata rígida) ou o perfil
// nativo único (0,044 mm). Nos dois casos os 100 mm são espelhados até cobrir o percurso de 126 mm.
function perfilPendulo(indice) {
  const s = superficie(indice), N = s.perfis && s.perfis.nativo, janela = estado.pendulo.janela;
  const cache = perfilPendulo.cache || (perfilPendulo.cache = {}), chave = janela + indice + "|" + estado.janela.min + "|" + estado.janela.max;
  if (cache[chave]) return cache[chave];
  if (janela === "nativo") {
    if (!N) return null;
    const bruto = decodificarPerfil(N)[0].map((v) => (isFinite(v) ? v : 0));
    return (cache[chave] = prepararPerfilPendulo(Array.from(janelaDeEscalaPerfil(bruto, N.passo_mm, estado.janela.min, estado.janela.max)), N.passo_mm));
  }
  const z = estado.A && estado.A.indice === indice ? estado.A.z : estado.B && estado.B.indice === indice ? estado.B.z : alturasComJanela(s);
  const faixas = [];
  let passo = s.passo_mm;
  for (let f = 0; f < FAIXAS_3D; f++) {
    const j = Math.round((f + 0.5) * s.ny / FAIXAS_3D - 0.5), pf = prepararPerfilPendulo(Array.from(z.subarray(j * s.nx, (j + 1) * s.nx)), s.passo_mm, 1);
    faixas.push(pf.z); passo = pf.passo;
  }
  return (cache[chave] = { faixas, passo });
}

// Manchas de contato sob a sapata no passo atual (todas as faixas), para o gráfico do filme espremido.
function manchasSobASapata(sim) {
  const pe = estado.pendulo, m = sim.m, p = new Float64Array(m), todas = [];
  for (let f = 0; f < sim.faixas; f++) {
    for (let i = 0; i < m; i++) p[i] = sim.p[f * m + i];
    todas.push(...filmeNaLinha(p, sim.dx, PENDULO.v_mm_s, pe.h0, pe.hcrit_um / 1000, AGUA_PENDULO.eta_MPa_s).manchas);
  }
  return todas;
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
    if (r) pontos.push({ x: valorX(r), y: s.srt ? s.srt.media : null, ymin: s.srt && s.srt.min, ymax: s.srt && s.srt.max, nome: nomeDaSuperficie(s), atual: i === estado.A.indice, outro: estado.B && i === estado.B.indice });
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
    const naJanela = (xm) => {                                            // posição sob a sapata de uma imagem espelhada da coluna
      for (let k = Math.floor(x0 / per) - 1; k <= Math.ceil(x1 / per) + 1; k++) {
        const a = k * per + xm, b = k * per - xm;
        if (a >= x0 && a <= x1) return a;
        if (b >= x0 && b <= x1) return b;
      }
      return null;
    };
    const pos = [];
    for (let i = 0; i < nx; i++) { const xx = naJanela(i * sup.passo_mm); if (xx !== null) { cols.push(i); pos.push(xx); } }
    const ordem = cols.map((_, k) => k).sort((a, b) => pos[a] - pos[b]).map((k) => cols[k]);   // de trás para a frente da sapata
    if (cols.length) {
      const v = [];
      for (const i of cols) for (let j = 0; j < ny; j++) v.push(z[j * nx + i]);
      const kk = estado.pendulo.E / PENDULO.espessura_mm;                          // 3D: molas elásticas com o E quase estático
      const P = PENDULO.forca_N / (PENDULO.largura_mm * PENDULO.contato_mm);       // pressão nominal da sapata
      const c = cotaDaBorracha(prepararContato(Float64Array.from(v).sort()), P / kk);
      let pmax = 0;
      for (const i of cols) for (let j = 0; j < ny; j++) pmax = Math.max(pmax, kk * (z[j * nx + i] - c));
      const pe = estado.pendulo, molhado = pe.agua, linhaP = new Float64Array(ordem.length);
      const secoEm = molhado ? new Uint8Array(n) : null;                  // com água: o filme espremido em cada linha
      if (molhado) for (let j = 0; j < ny; j++) {
        ordem.forEach((i, k) => { linhaP[k] = Math.max(kk * (z[j * nx + i] - c), 0); });
        const f = filmeNaLinha(linhaP, sup.passo_mm, PENDULO.v_mm_s, pe.h0, pe.hcrit_um / 1000, AGUA_PENDULO.eta_MPa_s);
        ordem.forEach((i, k) => { secoEm[j * nx + i] = f.seco[k]; });
      }
      for (const i of cols) for (let j = 0; j < ny; j++) {
        const p = kk * (z[j * nx + i] - c), o = (j * nx + i) * 3;
        if (p > 0 && molhado && !secoEm[j * nx + i]) { rgb[o] = COR_MOLHADO[0]; rgb[o + 1] = COR_MOLHADO[1]; rgb[o + 2] = COR_MOLHADO[2]; }
        else if (p > 0) corPressao(p / (pmax || 1), rgb, o);
        else if (molhado) { rgb[o] = COR_AGUA[1][0]; rgb[o + 1] = COR_AGUA[1][1]; rgb[o + 2] = COR_AGUA[1][2]; }   // água nos vales
        else { rgb[o] = 0.55; rgb[o + 1] = 0.57; rgb[o + 2] = 0.62; }
      }
    }
  }
  mostrarNaVisao(ctx, z, rgb);
}

// Curva IFI: constantes A e B e tabela com Sp e F60.
function textosIFI() {
  el("ifi-a").value = estado.ifi.A; el("ifi-a-valor").textContent = num(estado.ifi.A, 4);
  el("ifi-b").value = estado.ifi.B; el("ifi-b-valor").textContent = num(estado.ifi.B, 4);
  const ti = el("tabela-ifi"), I = (f, casas) => deCadaUm((c) => (c.sup.srt ? f(curvaIFI(c.sup.parametros.MPD, c.sup.srt.media, estado.ifi)) : t("pendulo_sem_srt")), casas);
  cabecalho(ti);
  linha(ti, t("ifi_r_sp"), I((c) => c.sp, 0), "km/h");
  linha(ti, t("ifi_r_f60"), I((c) => c.F60, 2), "");
}

// Seco × molhado: muda também o eixo da comparação com o SRT (contato seco só existe com água).
function definirAgua(molhado) {
  const pe = estado.pendulo;
  pe.agua = molhado;
  if (molhado) pe.x = "seco"; else if (pe.x === "seco") pe.x = "frac";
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
      if (pe.agua) desenharFilme(el("tela-filme"), {
        manchas: manchasSobASapata(sim), T_s: PENDULO.contato_mm / PENDULO.v_mm_s, h0: pe.h0, hcrit: pe.hcrit_um / 1000, eta: AGUA_PENDULO.eta_MPa_s,
        textos: { x: t("pendulo_filme_x"), y: t("pendulo_filme_y"), hcrit: t("pendulo_filme_hcrit", { v: num(pe.hcrit_um, 1) }),
          seco: t("pendulo_agua_seco"), molhado: t("pendulo_agua_molhado"), resumo: t("pendulo_filme_resumo", { p: "{p}", n: "{n}" }) },
      });
      desenharPercurso(el("tela-percurso"), {
        hist: c.hist, ate: sim.passo, mostrarMu: true, mostrarSeco: pe.agua,
        textos: { mu: t("pendulo_traco_mu"), frac: t("pendulo_traco_frac"), x: t("pendulo_traco_x"), seco: t("pendulo_traco_seco") },
      });
    }
    desenharDispersaoAtual();
    if (!el("grafico-ifi")) return;                                    // o app do pêndulo não tem a curva IFI
    const K = coresDoTema();                                           // curva IFI: do MPD oficial e do SRT medido
    desenharCurvas(el("grafico-ifi"), { x: t("ifi_eixo_x"), y: "F", yMin: 0, nota: t("pendulo_sem_srt"),
      series: contextos().filter((c) => c.sup.srt).map((c) => ({ nome: nomeDaSuperficie(c.sup), cor: c === estado.A ? K.destaque : K.serieB,
        pontos: curvaIFI(c.sup.parametros.MPD, c.sup.srt.media, estado.ifi).pontos })),
      verticais: [{ x: 60, texto: "F60" }] });
  },
  textos() {
    const pe = estado.pendulo;
    el("pendulo-e").min = FAIXA_E_MPA[0].toFixed(2); el("pendulo-e").max = FAIXA_E_MPA[1].toFixed(2);
    el("pendulo-tan").min = FAIXA_TAN[0].toFixed(3); el("pendulo-tan").max = FAIXA_TAN[1].toFixed(3);
    el("pendulo-e").value = pe.E;
    el("pendulo-e-valor").textContent = num(pe.E, 2) + " MPa";
    el("pendulo-visco").value = pe.visco; el("pendulo-janela").value = pe.janela;
    el("pendulo-freb").value = Math.log10(pe.f_reb); el("pendulo-freb-valor").textContent = num(pe.f_reb, 0) + " Hz";
    el("pendulo-razao").value = Math.log10(pe.razao); el("pendulo-razao-valor").textContent = num(pe.razao, pe.razao < 10 ? 1 : 0);
    el("pendulo-razao-campo").hidden = pe.visco !== "zener";
    el("pendulo-tg").value = pe.tg; el("pendulo-tg-valor").textContent = num(pe.tg, 0) + " °C";
    el("pendulo-tg-campo").hidden = pe.visco !== "frac";
    el("pendulo-kv-aviso").hidden = pe.visco !== "kv";
    el("pendulo-zener1-aviso").hidden = pe.visco !== "zener";
    const fd = PENDULO.v_mm_s / 1, wd = 2 * Math.PI * fd, bz = pe.visco === "kv" ? null : borrachaPendulo(pe.E, pe.tan);
    el("pendulo-khz").textContent = t("pendulo_khz", { f: num(fd / 1000, 1),
      tan: num(bz ? tanDeltaProny(wd, bz.E0, bz.termos) : pe.tan * fd / pe.f_reb, 2), e: num(bz ? moduloProny(wd, bz.E0, bz.termos).re : pe.E, 1) })
      + (pe.visco === "frac" ? " " + t("pendulo_xiao") : "");
    const bn = pe.visco === "frac" ? bz : borrachaSapata({ E_MPa: pe.E, tan_delta: pe.tan, f_reb_Hz: pe.f_reb, tg_C: pe.tg });
    const bc = pe.visco === "frac" ? bn : bz;
    el("pendulo-norma").textContent = t("pendulo_norma", { erro: num(bn.erro_rms_log * 100, 0), alpha: num(bn.alpha, 2),
      pontos: bn.pontos.map((p) => { const m = bc ? tanDeltaProny(2 * Math.PI * p.f_eq_Hz, bc.E0, bc.termos) : pe.tan * p.f_eq_Hz / pe.f_reb;
        return num(p.T, 0) + " °C (" + num(p.f_eq_Hz, 0) + " Hz): " + num(m, 3) + " / " + num(p.tan, 3); }).join(" · ") });
    el("pendulo-tan").value = pe.tan;
    el("pendulo-tan-valor").textContent = num(pe.tan, 3);
    el("pendulo-pos").value = pe.pos;
    el("pendulo-x").value = eixoX();
    el("pendulo-x-seco").hidden = el("pendulo-x-seco").disabled = !pe.agua;
    if (el("pendulo-agua")) el("pendulo-agua").checked = pe.agua;      // no app do pêndulo são duas guias, sem a caixa
    el("pendulo-agua-controles").hidden = !pe.agua;
    el("quadro-filme").hidden = !pe.agua;
    el("faixa-pendulo").classList.toggle("tres", !pe.agua);
    el("faixa-pendulo").classList.toggle("quatro", pe.agua);
    el("pendulo-h0").value = pe.h0;
    el("pendulo-h0-valor").textContent = num(pe.h0, 2) + " mm";
    el("pendulo-hcrit").value = pe.hcrit_um;
    el("pendulo-hcrit-valor").textContent = num(pe.hcrit_um, 2) + " µm";
    el("pendulo-soltar").textContent = t(queda.ativa ? "agua_pausar" : "pendulo_soltar");
    el("leg-pmax").textContent = t("pendulo_relativa");
    if (el("grafico-ifi")) textosIFI();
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
    const mc = (ctx) => {
      const pf = perfilPendulo(ctx.indice);
      if (!pf) return null;
      const faixas = { E: FAIXA_E_MPA, tan: FAIXA_TAN };
      if (pe.visco === "frac") faixas.tg = FRACIONARIO.faixa_tg_C;
      if (pe.agua) { faixas.h0 = [0.75 * pe.h0, 1.25 * pe.h0]; faixas.hc = [0.75 * pe.hcrit_um, 1.25 * pe.hcrit_um]; }
      return bandaMC(ctx, "pendulo", chavePendulo(), faixas, (p) => {
        const o = pe.visco === "kv" ? { E_MPa: p.E, tan_delta: p.tan, f_reb_Hz: pe.f_reb }
          : { borracha: borrachaPendulo(p.E, p.tan, p.tg) };
        if (pe.agua) o.agua = { h0_mm: p.h0, hcrit_mm: p.hc / 1000 };
        const r = simularPendulo(pf, o);
        return [r.mu_h, r.frac_contato, r.frac_seco || 0];
      });
    };
    if (APP.monteCarlo) {
      linha(tb, "μ_h: " + t("mc_r_banda"), deCadaUm((ctx) => { const b = mc(ctx); return textoBanda(b && b[0], 3); }), "");
      linha(tb, "μ_h: " + t("mc_r_cantos"), deCadaUm((ctx) => { const b = mc(ctx); return textoCantos(b && b[0], 3); }), "");
      linha(tb, t("pendulo_r_frac") + ": " + t("mc_r_banda"), deCadaUm((ctx) => { const b = mc(ctx); return textoBanda(b && b[1], 1, 100); }), "%");
      if (pe.agua) linha(tb, t("pendulo_r_seco") + ": " + t("mc_r_banda"), deCadaUm((ctx) => { const b = mc(ctx); return textoBanda(b && b[2], 1, 100); }), "%");
    }
    linha(tb, t("pendulo_r_previsto"), deCadaUm((ctx) => (aj && ctx.indice in aj.prev ? aj.prev[ctx.indice] : null), 0), "SRT");
  },
  ligar() {
    const pe = estado.pendulo;
    el("pendulo-e").addEventListener("input", (ev) => { pe.E = Number(ev.target.value); renderizar(); });
    el("pendulo-visco").addEventListener("change", (ev) => { pe.visco = ev.target.value; renderizar(); });
    el("pendulo-janela").addEventListener("change", (ev) => { pe.janela = ev.target.value; renderizar(); });
    el("pendulo-freb").addEventListener("input", (ev) => { pe.f_reb = Math.pow(10, Number(ev.target.value)); renderizar(); });
    el("pendulo-razao").addEventListener("input", (ev) => { pe.razao = Math.pow(10, Number(ev.target.value)); renderizar(); });
    el("pendulo-tg").addEventListener("input", (ev) => { pe.tg = Number(ev.target.value); renderizar(); });
    el("pendulo-tan").addEventListener("input", (ev) => { pe.tan = Number(ev.target.value); renderizar(); });
    el("pendulo-pos").addEventListener("input", (ev) => { queda.parar(); pe.pos = Number(ev.target.value); renderizar(); });
    if (el("grafico-ifi")) {
      el("ifi-a").addEventListener("input", (ev) => { estado.ifi.A = Number(ev.target.value); renderizar(); });
      el("ifi-b").addEventListener("input", (ev) => { estado.ifi.B = Number(ev.target.value); renderizar(); });
    }
    el("pendulo-x").addEventListener("change", (ev) => { pe.x = ev.target.value; renderizar(); });
    if (el("pendulo-agua")) el("pendulo-agua").addEventListener("change", (ev) => { definirAgua(ev.target.checked); atualizarTextos(); renderizar(); });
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
    if (isFinite(v("e_sapata"))) pe.E = Math.min(Math.max(v("e_sapata"), FAIXA_E_MPA[0]), FAIXA_E_MPA[1]);   // só dentro da faixa normativa
    if (isFinite(v("tan"))) pe.tan = Math.min(Math.max(v("tan"), FAIXA_TAN[0]), FAIXA_TAN[1]);
    if (["frac", "zener", "kv"].includes(args.get("visco"))) pe.visco = args.get("visco");
    if (isFinite(v("tg"))) pe.tg = Math.min(Math.max(v("tg"), FRACIONARIO.faixa_tg_C[0]), FRACIONARIO.faixa_tg_C[1]);
    if (["3d", "nativo"].includes(args.get("janela"))) pe.janela = args.get("janela");
    if (isFinite(v("f_reb"))) pe.f_reb = Math.min(Math.max(v("f_reb"), 5), 300);
    if (isFinite(v("razao"))) pe.razao = Math.min(Math.max(v("razao"), 2), 300);
    if (isFinite(v("pos"))) pe.pos = Math.min(Math.max(v("pos"), 0), 1);
    if (["mu", "frac", "seco"].includes(args.get("x"))) pe.x = args.get("x");
    if (args.get("agua_p") === "1") { pe.agua = true; if (!args.get("x")) pe.x = "seco"; }
    if (isFinite(v("h0"))) pe.h0 = Math.min(Math.max(v("h0"), 0.01), 0.3);
    if (isFinite(v("hcrit"))) pe.hcrit_um = Math.min(Math.max(v("hcrit"), 0.5), 5);
  },
  parar() { queda.parar(); },
  // Janela de escala nova: os perfis e a dispersão guardados não valem mais.
  aoMudarJanela() { perfilPendulo.cache = {}; dispersao.chave = ""; },
});
