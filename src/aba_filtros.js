// aba_filtros.js – como o perfil bruto vira MPD, e o que os filtros S e L deixam da textura.
// Endereço: &faixa=<1–5> &lp=<mm> &s=<mm|0> &l=<mm> &mostrar=banda|tirado_l|tirado_s &zoom=<mm>
"use strict";

const S_LISTA = [0, 0.025, 0.05, 0.08, 0.25, 0.5, 0.8];        // 0 = sem filtro S
const L_LISTA = [0.25, 0.5, 0.8, 1, 2.5, 5, 8, 25];
const L_MAX_3D = 5;                                              // o recorte publicado já é SL5: o L no 3D vai até 5 mm
const ZOOM_LISTA = [100, 25, 5];
const JANELA_MIN = [0, 0.5, 0.8, 1, 2, 2.5], JANELA_MAX = [0, 25, 10, 8, 5, 2.5];   // 0 = sem filtro; o recorte tem passo de 0,176 mm
estado.filtros = { faixa: 2, lp: 2.4, S: 0.05, L: 5, mostrar: "banda", zoom: 100 };

function perfisDe(ctx) {
  if (ctx.perfis) return ctx.perfis;
  if (ctx.sup.sintetica) {                 // gêmeo sintético: os "perfis" são linhas do próprio recorte (passo da malha)
    const s = ctx.sup, js = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => Math.round(f * (s.ny - 1)));
    const linhaZ = (j) => Float64Array.from(ctx.zBruto.subarray(j * s.nx, (j + 1) * s.nx));
    return (ctx.perfis = { A: { passo: s.passo_mm, y: js.map((j) => j * s.passo_mm), limpo: js.map(linhaZ) }, nativo: { passo: s.passo_mm, x: linhaZ(js[2]) } });
  }
  const p = ctx.sup.perfis || {}, A = p.cadeia_A, N = p.nativo;
  ctx.perfis = {
    A: A ? { passo: A.passo_mm, y: A.y_mm, limpo: decodificarPerfil(A.limpo) } : null,
    nativo: N ? { passo: N.passo_mm, x: decodificarPerfil(N)[0].map((v) => (isFinite(v) ? v : 0)) } : null,
  };
  return ctx.perfis;
}

// Tudo o que a aba calcula para um contexto, guardado por chave (só recalcula o que mudou).
function calcularFiltros(ctx) {
  const f = estado.filtros, p = perfisDe(ctx), c = ctx.filtros || (ctx.filtros = {});
  if (p.A && c.chaveA !== f.lp) {
    c.chaveA = f.lp;
    c.lp = p.A.limpo.map((x) => passaBaixaISO13473(x, p.A.passo, f.lp));
    c.msd = c.lp.map((x) => segmentosMSD(x, p.A.passo, 100));
    const todos = c.msd.flatMap((m) => m.segmentos.map((s) => s.msd)).filter(isFinite);
    c.mpd = todos.reduce((a, b) => a + b, 0) / todos.length;
    c.nseg = todos.length;
  }
  const chaveSL = f.S + "|" + f.L;
  if (p.nativo && c.chaveSL !== chaveSL) {
    c.chaveSL = chaveSL;
    c.sl = filtrarSL(p.nativo.x, p.nativo.passo, f.S, f.L);
    c.statsPerfil = estatisticas(c.sl.banda, Math.ceil(f.L / p.nativo.passo / 2));
    const centros = centrosTercos(0.04, 25);
    c.espAntes = c.espAntes || espectroTercos(p.nativo.x, p.nativo.passo, centros);
    c.espDepois = espectroTercos(c.sl.banda, p.nativo.passo, centros);
  }
  const L3 = Math.min(f.L, L_MAX_3D), chave3 = f.S + "|" + L3;
  if (c.chave3 !== chave3) {
    c.chave3 = chave3;
    const sup = ctx.sup, z = Float64Array.from(ctx.zBruto);            // demonstração local: sempre sobre o recorte como medido
    const suave = f.S > 0 ? gauss2D(z, sup.nx, sup.ny, sup.passo_mm, f.S) : z;
    const media = L3 < L_MAX_3D ? gauss2D(suave, sup.nx, sup.ny, sup.passo_mm, L3) : null;
    const n = z.length, banda = new Float32Array(n), tiradoL = new Float32Array(n), tiradoS = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      banda[i] = suave[i] - (media ? media[i] : 0);
      tiradoL[i] = media ? media[i] : 0;
      tiradoS[i] = z[i] - suave[i];
    }
    c.banda = banda; c.tiradoL = tiradoL; c.tiradoS = tiradoS;
    c.stats3D = estatisticas2D(banda, sup.nx, sup.ny, Math.ceil(L3 / sup.passo_mm));
  }
  const jk = estado.janela.min + "|" + estado.janela.max;
  if (c.chavePSD !== jk) {                                             // espectro do recorte: como medido e com a janela global
    c.chavePSD = jk;
    const sup = ctx.sup;
    c.psdBruto = c.psdBruto || resumirPSD(ctx.zBruto, sup.nx, sup.ny, sup.passo_mm, sup.passo_mm, { q_a: 1.5, q_b: 12 });
    c.psdJanela = janelaAtiva() ? resumirPSD(ctx.z, sup.nx, sup.ny, sup.passo_mm, sup.passo_mm, { q_a: 1.5, q_b: 12 }) : null;
    const b = Float64Array.from(ctx.zBruto, (v) => (isFinite(v) ? v : 0)), pl = removerPlano(b, sup.nx, sup.ny);
    c.inclinacao = [pl.bx / sup.passo_mm * 100, pl.by / sup.passo_mm * 100];          // % ao longo e através da via
  }
  return c;
}

registrarAba({
  id: "filtros",
  legenda: "legenda-filtros",
  renderizar(ctx, principal) {
    const f = estado.filtros, c = calcularFiltros(ctx), n = ctx.z.length, rgb = new Float32Array(n * 3);
    const campo = f.mostrar === "tirado_l" ? c.tiradoL : f.mostrar === "tirado_s" ? c.tiradoS : c.banda;
    let lim = 0;                                                    // escala simétrica pelo quantil 99 % do |valor|
    { const a = Float32Array.from(campo, Math.abs).sort(); lim = a[Math.floor(0.99 * (a.length - 1))] || 1e-6; }
    if (ctx === estado.A) c.lim = lim;
    const limA = estado.A.filtros && estado.A.filtros.lim || lim;
    for (let i = 0; i < n; i++) {
      if (f.mostrar === "banda") corViridis(0.5 + campo[i] / (2 * limA), rgb, i * 3);
      else corDivergente(campo[i] / limA, rgb, i * 3);
    }
    // 'tirado' é mostrado sobre a própria forma (exagerada) para se ver; a banda é a superfície que fica.
    mostrarNaVisao(ctx, f.mostrar === "banda" ? campo : Float32Array.from(campo, (v) => v * (f.mostrar === "tirado_s" ? 5 : 1)), rgb);
    if (!principal) return;
    const K = coresDoTema(), cores = (cx) => (cx === estado.A ? K.destaque : K.pressao);
    const comPerfis = contextos().map((cx) => ({ cx, cc: calcularFiltros(cx), pp: perfisDe(cx) }));
    const comA = comPerfis.filter((o) => o.pp.A), comN = comPerfis.filter((o) => o.pp.nativo);
    const faixaA = faixaDe(comA.flatMap(({ cc, pp }) => { const k = Math.min(f.faixa - 1, pp.A.limpo.length - 1); return [pp.A.limpo[k], cc.lp[k]]; }));
    desenharPorSuperficie(el("tela-cadeia"), comA.map(({ cx, cc, pp }) => {
      const k = Math.min(f.faixa - 1, pp.A.limpo.length - 1);
      return { nome: nomeDaSuperficie(cx.sup), cor: cores(cx), d: {
        passo: pp.A.passo, limpo: pp.A.limpo[k], lp: cc.lp[k], msd: cc.msd[k], faixa: comA.length > 1 ? faixaA : null,
        textos: { msd: t("filtros_msd_rotulo"), x: "mm", legenda: t("filtros_cadeia_legenda", { y: num(pp.A.y[k], 1), lp: num(f.lp, 1) }) },
      } };
    }), desenharCadeiaA);
    desenharPorSuperficie(el("tela-perfil"), comN.map(({ cx, cc, pp }) => ({ nome: nomeDaSuperficie(cx.sup), cor: cores(cx), d: {
      passo: pp.nativo.passo, x: pp.nativo.x, suave: cc.sl.suave, media: cc.sl.media, banda: cc.sl.banda, S: f.S, zoom_mm: f.zoom,
      textos: { bruto: t("filtros_bruto"), suave: t("filtros_suave", { s: num(f.S, 3) }), media: t("filtros_media", { l: num(f.L, f.L < 1 ? 2 : 1) }),
        banda: t("filtros_banda_rotulo"), x: "mm" },
    } })), desenharPerfilSL);
    const niveis = comN.flatMap(({ cc }) => cc.espAntes.concat(cc.espDepois).map((b) => b.nivel_dB)).filter(isFinite);
    const yMax = Math.ceil(Math.max(...niveis) / 10) * 10, yMin = Math.max(yMax - 70, Math.floor(Math.min(...niveis) / 10) * 10);
    desenharPorSuperficie(el("tela-espectro"), comN.map(({ cx, cc }) => ({ nome: nomeDaSuperficie(cx.sup), cor: cores(cx), d: {
      antes: cc.espAntes, depois: cc.espDepois, S: f.S, L: f.L, yMax: comN.length > 1 ? yMax : undefined, yMin: comN.length > 1 ? yMin : undefined,
      textos: { antes: t("filtros_esp_antes"), depois: t("filtros_esp_depois"), transmissao: t("filtros_esp_transmissao"), x: "λ (mm)" },
    } })), desenharEspectro);
    {
      // Recorte (2D) de cada superfície por cima; ao fundo, o espectro 1D do TextureLab de TODOS os pontos de medição
      // (MP1–MP5), finos e claros, com o MP de onde veio o recorte mais forte.
      const series = [], fundo = [];
      contextos().forEach((cx, i) => {
        const cc = calcularFiltros(cx), cor = cores(cx);
        series.push({ nome: nomeDaSuperficie(cx.sup), cor, pontos: cc.psdBruto.q.map((q, k) => [q, cc.psdBruto.C[k]]) });
        if (cc.psdJanela) series.push({ nome: i ? "" : t("filtros_psd_janela"), cor, tracejado: true, pontos: cc.psdJanela.q.map((q, k) => [q, cc.psdJanela.C[k]]) });
        for (const m of cx.sup.psd_medicoes || []) {
          if (!m.q1d) continue;
          const e2 = espectro2DDe1D(m.q1d, m.C1d);
          fundo.push({ nome: fundo.length ? "" : t("filtros_psd_ponto"), corLegenda: K.suave, cor, fino: true, alfa: m.mp === cx.sup.mp ? 0.9 : 0.35,
            pontos: e2.q.map((q, k) => [q, e2.C[k]]) });
        }
      });
      series.unshift(...fundo);
      const j = estado.janela;
      desenharCurvas(el("tela-psd"), { series, logX: true, logY: true, x: t("atrito_eixo_q"), y: "C(q) (mm⁴)",
        verticais: [...(j.min > 0 ? [{ x: 2 * Math.PI / j.min, texto: "λ min" }] : []), ...(j.max > 0 ? [{ x: 2 * Math.PI / j.max, texto: "λ max" }] : [])] });
    }
  },
  textos() {
    const f = estado.filtros;
    el("filtros-faixa").value = f.faixa;
    el("filtros-lp").value = f.lp;
    el("filtros-lp-valor").textContent = num(f.lp, 1) + " mm";
    el("filtros-s").value = S_LISTA.indexOf(f.S);
    el("filtros-s-valor").textContent = f.S > 0 ? num(f.S, f.S < 0.1 ? 3 : 2) + " mm" : t("filtros_sem");
    el("filtros-l").value = L_LISTA.indexOf(f.L);
    el("filtros-l-valor").textContent = num(f.L, f.L < 1 ? 2 : 1) + " mm";
    el("filtros-mostrar").value = f.mostrar;
    el("filtros-zoom").value = f.zoom;
    el("filtros-aviso-l").hidden = f.L <= L_MAX_3D;
    const lim = estado.A.filtros && estado.A.filtros.lim;
    el("leg-f-min").textContent = lim ? "−" + num(lim, 2) : "";
    el("leg-f-max").textContent = lim ? "+" + num(lim, 2) : "";
    el("leg-f-barra").className = "barra" + (f.mostrar === "banda" ? "" : " divergente");

    const ta = el("tabela-cadeia"), ts = el("tabela-sl");
    cabecalho(ta); cabecalho(ts);
    const F = (g, casas) => deCadaUm((ctx) => (ctx.filtros ? g(ctx.filtros, ctx) : null), casas);
    const k = f.faixa - 1;
    linha(ta, t("filtros_r_msd1"), F((c) => c.msd && c.msd[k] && c.msd[k].segmentos[0] ? c.msd[k].segmentos[0].msd : null, 3), "mm");
    linha(ta, t("filtros_r_msd2"), F((c) => c.msd && c.msd[k] && c.msd[k].segmentos[1] ? c.msd[k].segmentos[1].msd : null, 3), "mm");
    linha(ta, t("filtros_r_mpd_amostra", { n: (estado.A.filtros && estado.A.filtros.nseg) || 0 }), F((c) => c.mpd, 3), "mm");
    linha(ta, t("filtros_r_mpd_oficial"), F((c, ctx) => ctx.sup.parametros.MPD, 3), "mm");
    linha(ts, t("filtros_r_rq"), F((c) => c.statsPerfil && c.statsPerfil.q, 3), "mm");
    linha(ts, t("filtros_r_rsk"), F((c) => c.statsPerfil && c.statsPerfil.sk, 2), "");
    linha(ts, t("filtros_r_rku"), F((c) => c.statsPerfil && c.statsPerfil.ku, 1), "");
    linha(ts, t("filtros_r_sq", { l: num(Math.min(f.L, L_MAX_3D), f.L < 1 ? 2 : 1) }), F((c) => c.stats3D.q, 3), "mm");
    linha(ts, t("filtros_r_ssk"), F((c) => c.stats3D.sk, 2), "");
    linha(ts, t("filtros_r_sku"), F((c) => c.stats3D.ku, 1), "");
    linha(ts, t("filtros_r_oficial_sq"), F((c, ctx) => ctx.sup.parametros.SL5_Sq, 3), "mm");
    linha(ts, t("filtros_r_oficial_ssk"), F((c, ctx) => ctx.sup.parametros.SL5_Ssk, 2), "");
    const tj = el("tabela-janela"), j = estado.janela;
    el("janela-min").value = JANELA_MIN.indexOf(j.min); el("janela-min-valor").textContent = j.min > 0 ? num(j.min, 2) + " mm" : t("filtros_sem");
    el("janela-max").value = JANELA_MAX.indexOf(j.max); el("janela-max-valor").textContent = j.max > 0 ? num(j.max, 1) + " mm" : t("filtros_sem");
    cabecalho(tj);
    linha(tj, t("janela_r_sq"), F((c) => (c.psdJanela || c.psdBruto).sq, 3), "mm");
    linha(tj, t("janela_r_hurst_oficial"), F((c, ctx) => ctx.sup.parametros.H_macro, 2), "");
    linha(tj, t("janela_r_hurst"), F((c) => c.psdBruto.hurst, 2), "");
    linha(tj, t("janela_r_anis"), F((c) => c.psdBruto.anisotropia, 2), "");
    linha(tj, t("janela_r_inclinacao"), F((c) => num(c.inclinacao[0], 3) + " / " + num(c.inclinacao[1], 3)), "%");
    linha(tj, t("janela_r_falhas"), F((c, ctx) => (ctx.sup.frac_invalidos || 0) * 100, 2), "%");
  },
  ligar() {
    const f = estado.filtros, sel = el("filtros-faixa");
    for (let i = 1; i <= 5; i++) sel.add(new Option(String(i), i));
    sel.addEventListener("change", () => { f.faixa = Number(sel.value); renderizar(); });
    el("filtros-lp").addEventListener("input", (ev) => { f.lp = Number(ev.target.value); renderizar(); });
    el("filtros-s").addEventListener("input", (ev) => {
      f.S = S_LISTA[Number(ev.target.value)];
      if (f.S >= f.L) f.L = L_LISTA.find((l) => l > f.S * 2) || L_LISTA[L_LISTA.length - 1];
      renderizar();
    });
    el("filtros-l").addEventListener("input", (ev) => {
      f.L = L_LISTA[Number(ev.target.value)];
      if (f.S * 2 >= f.L) f.S = [...S_LISTA].reverse().find((s) => s * 2 < f.L) || 0;
      renderizar();
    });
    el("janela-min").addEventListener("change", (ev) => definirJanela(JANELA_MIN[Number(ev.target.value)], estado.janela.max));
    el("janela-max").addEventListener("change", (ev) => definirJanela(estado.janela.min, JANELA_MAX[Number(ev.target.value)]));
    el("filtros-mostrar").addEventListener("change", (ev) => { f.mostrar = ev.target.value; renderizar(); });
    const z = el("filtros-zoom");
    for (const v of ZOOM_LISTA) z.add(new Option(v + " mm", v));
    z.addEventListener("change", () => { f.zoom = Number(z.value); renderizar(); });
    el("filtros-s").max = S_LISTA.length - 1;
    el("filtros-l").max = L_LISTA.length - 1;
    let quadro = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => { if (estado.aba === "filtros" && estado.A) renderizar(); });
    }).observe(el("tela-cadeia"));
  },
  lerEndereco(args) {
    const f = estado.filtros, v = (n) => parseFloat(args.get(n));
    if (isFinite(v("faixa"))) f.faixa = Math.min(Math.max(Math.round(v("faixa")), 1), 5);
    if (isFinite(v("lp"))) f.lp = Math.min(Math.max(v("lp"), 1), 6);
    if (args.has("s") && S_LISTA.includes(v("s"))) f.S = v("s");
    if (args.has("l") && L_LISTA.includes(v("l"))) f.L = v("l");
    if (f.S * 2 >= f.L) f.S = 0;
    if (["banda", "tirado_l", "tirado_s"].includes(args.get("mostrar"))) f.mostrar = args.get("mostrar");
    if (ZOOM_LISTA.includes(v("zoom"))) f.zoom = v("zoom");
  },
});
