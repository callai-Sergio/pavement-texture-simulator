// aba_borracha.js – bloco de borracha pressionado na textura: sólido elástico (FFT) ou molas de Winkler,
// pneu com a pegada e corte da borracha sobre o pavimento.
// Endereço: &preset=carro|caminhao|livre &pressao=<MPa> &carga=<kN> &e=<MPa> &modelo=solido|winkler
//           &vista=pavimento|borracha &corte=<0–1>
"use strict";

const COR_BORRACHA = [0.17, 0.17, 0.19];                                  // face da borracha sem contato
const PRESSAO_MAX_MPA = 1, DURACAO_CARGA_S = 8;
const NY_C = 64, NX_C = 256;                 // malha do contato (potências de 2 para a FFT): ≈ 0,5 × 0,4 mm
const ESPESSURA_MM = 5;                       // modelo de molas: k = E / espessura (E = 10 MPa → 2 MPa/mm)
const MAX_ITER_CONTATO = 600, ORCAMENTO_MS = 22;
estado.borracha = {
  preset: "carro", geo: PNEUS.carro, pressao: PNEUS.carro.pressao_MPa, carga: PNEUS.carro.carga_kN, E: 10,
  modelo: "solido", vista: "pavimento", corte: 0.5,
};
const carga = criarAnimacao();
let reagendado = false;

// Recorte reduzido à malha do contato e preparado para o modelo de molas (comparação, corte e pegada usam esta malha).
function gradeContato(ctx) {
  const b = ctx.borracha || (ctx.borracha = {});
  if (b.grade) return b.grade;
  const sup = ctx.sup, z = Float64Array.from(reamostrarMedia(ctx.z, sup.ny, sup.nx, NY_C, NX_C));
  b.grade = {
    z, n: z.length, dx: sup.nx * sup.passo_mm / NX_C, dy: sup.ny * sup.passo_mm / NY_C,
    prep: prepararContato(Float64Array.from(z).sort()), bufP: new Float32Array(ctx.z.length),
    bufU: new Float32Array(ctx.z.length), pW: new Float64Array(z.length),
  };
  b.solver = null; b.chave = "";
  return b.grade;
}

// Contato no estado atual dos controles (pressão, E). No sólido, itera dentro do orçamento de tempo e
// devolve o que tiver; 'pronto' diz se convergiu. Usado também pela água sob a borracha (aba Água).
function contatoAtual(ctx, modelo, orcamento_ms) {
  const g = gradeContato(ctx), b = ctx.borracha, bo = estado.borracha, k = bo.E / ESPESSURA_MM, P = bo.pressao;
  const cW = cotaDaBorracha(g.prep, P / k), resW = resumirContato(g.z, cW, k);
  for (let i = 0; i < g.n; i++) g.pW[i] = k * Math.max(g.z[i] - cW, 0);
  const winkler = { c: cW, resumo: resW, p: g.pW, u: null, pronto: true, k };
  if (modelo !== "solido") return { ...winkler, winkler };
  if (!b.solver) b.solver = criarContato({ z: g.z, nx: NX_C, ny: NY_C, dx: g.dx, dy: g.dy, E_MPa: bo.E });
  const chave = P + "|" + bo.E;
  if (chave !== b.chave) { b.solver.definir(P, bo.E); b.chave = chave; }
  const s = b.solver, t0 = performance.now();
  while (!s.convergiu && s.iteracoes < MAX_ITER_CONTATO && performance.now() - t0 < orcamento_ms) s.iterar(2);
  const f = s.campos();
  return { c: f.c, resumo: f.resumo, p: s.p, u: f.u, pronto: s.convergiu || s.iteracoes >= MAX_ITER_CONTATO, winkler, solver: s };
}

// Continua o cálculo no próximo quadro, sem travar a página, enquanto algum contexto não convergiu.
function reagendar(aba) {
  if (reagendado) return;
  reagendado = true;
  // setTimeout (e não requestAnimationFrame): cada fatia é limitada por ORCAMENTO_MS e o navegador desenha entre as
  // fatias; também avança em navegador sem interface e em aba em segundo plano.
  setTimeout(() => { reagendado = false; if (estado.aba === aba) renderizar(); }, 0);
}

function construirMascara(b, p, escala) {                    // imagem ny × nx do contato (sentido da via na vertical)
  if (!b.mascara) { b.mascara = document.createElement("canvas"); b.mascara.width = NY_C; b.mascara.height = NX_C; }
  const cx = b.mascara.getContext("2d"), img = cx.createImageData(NY_C, NX_C), cor = new Float32Array(3);
  for (let ky = 0; ky < NY_C; ky++) {
    for (let kx = 0; kx < NX_C; kx++) {
      const v = p[ky * NX_C + kx], o = (kx * NY_C + ky) * 4;
      if (v > 0) { corPressao(v / escala, cor, 0); img.data[o] = cor[0] * 255; img.data[o + 1] = cor[1] * 255; img.data[o + 2] = cor[2] * 255; img.data[o + 3] = 255; }
    }
  }
  cx.putImageData(img, 0, 0);
  return b.mascara;
}

// Topo da escala de cores: quantil 99,5 % da pressão, para um pico isolado não apagar o resto.
function topoDaEscala(campoP) {
  const ordenado = Float64Array.from(campoP).sort();
  const pmax = ordenado[Math.min(ordenado.length - 1, Math.round(0.995 * (ordenado.length - 1)))];
  return pmax > 0 ? pmax : (ordenado[ordenado.length - 1] || 1);
}

registrarAba({
  id: "borracha",
  legenda: "legenda-pressao",
  renderizar(ctx, principal) {
    const bo = estado.borracha, sup = ctx.sup, z = ctx.z, n = z.length;
    const r = contatoAtual(ctx, bo.modelo, ORCAMENTO_MS / contextos().length), g = ctx.borracha.grade, b = ctx.borracha;
    if (!r.pronto) reagendar("borracha");
    const peg = pegada(bo.carga, bo.pressao, bo.geo.largura_mm);
    b.resumo = { ...r.resumo, pegada: peg, area_real_cm2: r.resumo.fracao_contato * peg.area_mm2 / 100,
      winkler_fracao: r.winkler.resumo.fracao_contato, iteracoes: r.solver ? r.solver.iteracoes : 0, pronto: r.pronto };
    const pmax = topoDaEscala(r.p);
    b.escala = pmax;

    // 3D: pavimento com o contato (ou a face da borracha). No sólido, p e u são interpolados da malha do contato.
    const face = bo.vista === "borracha", mostrado = new Float32Array(n), rgb = new Float32Array(n * 3);
    let pF = null, uF = null;
    if (r.u) { pF = interpolarGrade(r.p, NY_C, NX_C, sup.ny, sup.nx, g.bufP); uF = interpolarGrade(r.u, NY_C, NX_C, sup.ny, sup.nx, g.bufU); }
    for (let i = 0; i < n; i++) {
      const o = i * 3, pv = pF ? pF[i] : r.k * Math.max(z[i] - r.c, 0);
      if (pv > 1e-9) { mostrado[i] = z[i]; corPressao(pv / pmax, rgb, o); }
      else if (face) {
        mostrado[i] = pF ? Math.max(r.c + uF[i], z[i]) : r.c;
        rgb[o] = COR_BORRACHA[0]; rgb[o + 1] = COR_BORRACHA[1]; rgb[o + 2] = COR_BORRACHA[2];
      } else { mostrado[i] = z[i]; rgb[o] = rgb[o + 1] = rgb[o + 2] = CINZA; }
    }
    mostrarNaVisao(ctx, mostrado, rgb);
    if (!principal) return;
    desenharAbbott(el("grafico-borracha"), ctx, r.c, true, "--pressao", estado.B);

    // Desenhos 2D: pneu + pegada ladrilhada com o contato real, e corte pela linha escolhida.
    const mascara = construirMascara(b, r.p, pmax), j = Math.round(bo.corte * (NY_C - 1)), lin = j * NX_C;
    desenharPneu(el("tela-pneu"), {
      largura_mm: bo.geo.largura_mm, raio_mm: bo.geo.raio_mm, carga_kN: bo.carga, comprimento_mm: peg.comprimento_mm,
      area_mm2: peg.area_mm2, mascara, tile_mm: { largura: g.dy * NY_C, comprimento: g.dx * NX_C },
      textos: {
        f: t("borracha_pneu_f", { f: num(bo.carga, 1) }), l: t("borracha_pneu_l", { l: num(peg.comprimento_mm, 0) }),
        a: t("borracha_pneu_a", { a: num(peg.area_mm2 / 100, 0), w: num(bo.geo.largura_mm, 0), l: num(peg.comprimento_mm, 0) }),
        real: t("borracha_pneu_real", { r: num(r.resumo.fracao_contato * 100, 1), ar: num(b.resumo.area_real_cm2, 0) }),
        corta: t("borracha_pneu_corta"),
      },
    });
    const borda = new Float64Array(NX_C);
    for (let i = 0; i < NX_C; i++) borda[i] = r.u ? r.c + r.u[lin + i] : r.c;
    desenharCorte(el("tela-corte"), {
      dx_mm: g.dx, z: g.z.subarray(lin, lin + NX_C), borda, p: r.p.subarray(lin, lin + NX_C), pEscala: pmax, E_MPa: bo.E,
      textos: {
        escala: t("borracha_corte_escala", { v: "{v}" }), borracha: t("borracha_corte_borracha", { e: num(bo.E, bo.E < 10 ? 1 : 0) }),
        pavimento: t("borracha_corte_pavimento"),
      },
    });
  },
  textos() {
    const bo = estado.borracha, tb = el("tabela-borracha");
    el("borracha-preset").value = bo.preset;
    el("borracha-pressao").value = bo.pressao;
    el("borracha-pressao-valor").textContent = num(bo.pressao, 2) + " MPa";
    el("borracha-kn").value = bo.carga;
    el("borracha-kn-valor").textContent = num(bo.carga, 1) + " kN";
    el("borracha-e").value = Math.log10(bo.E);
    el("borracha-e-valor").textContent = num(bo.E, bo.E < 10 ? 1 : 0) + " MPa";
    el("borracha-modelo").value = bo.modelo;
    el("borracha-corte").value = bo.corte;
    el("borracha-vista").value = bo.vista;
    el("borracha-carga").textContent = t(carga.ativa ? "agua_pausar" : "borracha_carregar");
    const rA = estado.A.borracha && estado.A.borracha.resumo;
    el("borracha-estado").textContent = bo.modelo !== "solido" || !rA ? "" :
      t(contextos().every((c) => c.borracha && c.borracha.resumo && c.borracha.resumo.pronto) ? "borracha_convergiu" : "borracha_calculando",
        { n: rA.iteracoes });
    cabecalho(tb);
    if (!rA) return;
    const r = (f, casas) => deCadaUm((ctx) => (ctx.borracha && ctx.borracha.resumo ? f(ctx.borracha.resumo) : null), casas);
    linha(tb, t("borracha_r_pegada"), num(rA.pegada.area_mm2 / 100, 0), "cm²");
    linha(tb, t("borracha_r_area"), r((x) => x.fracao_contato * 100, 1), "%");
    linha(tb, t("borracha_r_area_cm2"), r((x) => x.area_real_cm2, 1), "cm²");
    if (bo.modelo === "solido") linha(tb, t("borracha_r_winkler"), r((x) => x.winkler_fracao * 100, 1), "%");
    linha(tb, t("borracha_r_p_contato"), r((x) => x.pressao_media_no_contato_MPa, 2), "MPa");
    linha(tb, t("borracha_r_p_max"), r((x) => x.pressao_max_MPa, 2), "MPa");
    linha(tb, t("borracha_r_pen_max"), r((x) => x.penetracao_max_mm, 2), "mm");
    linha(tb, t("borracha_r_vazio"), r((x) => x.vazio_mm, 3), "mm = L/m²");
    const esc = estado.A.borracha.escala;
    el("leg-pmax").textContent = (esc < rA.pressao_max_MPa ? "≥ " : "") + num(esc, 2);
  },
  ligar() {
    const bo = estado.borracha, livre = () => { bo.preset = "livre"; };
    el("borracha-preset").addEventListener("change", (ev) => {
      pararAnimacoes();
      const v = ev.target.value;
      bo.preset = v;
      if (PNEUS[v]) { bo.geo = PNEUS[v]; bo.pressao = PNEUS[v].pressao_MPa; bo.carga = PNEUS[v].carga_kN; }
      renderizar();
    });
    el("borracha-pressao").addEventListener("input", (ev) => { pararAnimacoes(); livre(); bo.pressao = Number(ev.target.value); renderizar(); });
    el("borracha-kn").addEventListener("input", (ev) => { livre(); bo.carga = Number(ev.target.value); renderizar(); });
    el("borracha-e").addEventListener("input", (ev) => { bo.E = Math.pow(10, Number(ev.target.value)); renderizar(); });   // escala log
    el("borracha-modelo").addEventListener("change", (ev) => { bo.modelo = ev.target.value; renderizar(); });
    el("borracha-corte").addEventListener("input", (ev) => { bo.corte = Number(ev.target.value); renderizar(); });
    el("borracha-vista").addEventListener("change", (ev) => { bo.vista = ev.target.value; renderizar(); });
    el("borracha-carga").addEventListener("click", () => {
      if (carga.ativa) { carga.parar(); atualizarTextos(); return; }
      livre();
      if (bo.pressao >= PRESSAO_MAX_MPA - 1e-6) bo.pressao = 0;   // já no máximo: recomeça sem carga
      carga.iniciar(bo.pressao, PRESSAO_MAX_MPA, DURACAO_CARGA_S * (1 - bo.pressao / PRESSAO_MAX_MPA), (v) => { bo.pressao = v; renderizar(); });
      atualizarTextos();
    });
    let quadroAjuste = 0;                                          // redesenha os gráficos 2D quando o tamanho muda
    new ResizeObserver(() => {
      cancelAnimationFrame(quadroAjuste);
      quadroAjuste = requestAnimationFrame(() => { if (estado.aba === "borracha" && estado.A) renderizar(); });
    }).observe(el("tela-pneu"));
  },
  lerEndereco(args) {
    const bo = estado.borracha, v = (nome) => parseFloat(args.get(nome)), preset = args.get("preset");
    if (PNEUS[preset]) { bo.preset = preset; bo.geo = PNEUS[preset]; bo.pressao = PNEUS[preset].pressao_MPa; bo.carga = PNEUS[preset].carga_kN; }
    if (isFinite(v("pressao"))) { bo.pressao = Math.min(Math.max(v("pressao"), 0), PRESSAO_MAX_MPA); if (!PNEUS[preset]) bo.preset = "livre"; }
    if (isFinite(v("carga")) && v("carga") > 0) { bo.carga = Math.min(v("carga"), 40); if (!PNEUS[preset]) bo.preset = "livre"; }
    if (isFinite(v("e")) && v("e") > 0) bo.E = Math.min(Math.max(v("e"), 1), 100);
    else if (isFinite(v("k")) && v("k") > 0) bo.E = Math.min(Math.max(v("k") * ESPESSURA_MM, 1), 100);   // endereço antigo (k em MPa/mm)
    if (args.get("modelo") === "winkler") bo.modelo = "winkler";
    if (isFinite(v("corte"))) bo.corte = Math.min(Math.max(v("corte"), 0), 1);
    if (args.get("vista") === "borracha") bo.vista = "borracha";
  },
  parar() { carga.parar(); },
});
