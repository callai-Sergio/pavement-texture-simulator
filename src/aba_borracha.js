// aba_borracha.js – bloco de borracha pressionado na textura: sólido elástico (FFT) ou molas de Winkler,
// pneu com a pegada e corte da borracha sobre o pavimento.
// Endereço: &preset=carro|caminhao|livre &pressao=<MPa> &carga=<kN> &e=<MPa> &modelo=solido|winkler
//           &vista=pavimento|borracha &corte=<0–1>
//           &molhado=1 &lamina=<mm> &vel=<km/h> &sulco=<mm> &pos_pegada=<0–1>   (água sob o pneu: agua_pneu.js e aquaplanagem.js)
//           &camada=<mm>   ((*) camada de borracha de espessura finita colada a base rígida; sem isso, meio-espaço)
"use strict";

const COR_BORRACHA = [0.17, 0.17, 0.19];                                  // face da borracha sem contato
const PRESSAO_MAX_MPA = 1, DURACAO_CARGA_S = 8;
const NY_C = 64, NX_C = 256;                 // malha do contato (potências de 2 para a FFT): ≈ 0,5 × 0,4 mm
const ESPESSURA_MM = 5;                       // modelo de molas: k = E / espessura (E = 10 MPa → 2 MPa/mm)
const MAX_ITER_CONTATO = 600, ORCAMENTO_MS = 22;
estado.borracha = {
  preset: "carro", geo: PNEUS.carro, pressao: PNEUS.carro.pressao_MPa, carga: PNEUS.carro.carga_kN, E: 10,
  modelo: "solido", vista: "pavimento", corte: 0.5,
  agua: false, lamina: 1, v: 60, sulco: 8, pos: 0.5,       // pos: posição na pegada (0 = entrada, 1 = saída)
  camada: 0,                                   // (*) espessura da camada finita (mm); 0 = meio-espaço
};
const NIVEIS_RESOLUCAO = [16, 32, 64, 128, 256];   // larguras de malha (no sentido da via) da curva área × resolução
const COR_MOLHADO = [0.55, 0.80, 0.97];                                   // contato que ainda tem filme d'água

const rA0 = () => estado.A && estado.A.borracha && estado.A.borracha.resumo;
// Água sob o pneu (null se a pista está seca): velocidade de aquaplanagem e fração da carga levada pela água.
function aguaPneu(ctx) {
  const bo = estado.borracha;
  if (!bo.agua) return null;
  const vp = velocidadeAquaplanagem(bo.pressao * 1000, bo.sulco, bo.lamina, texturaPeloMPD(ctx.sup.parametros.MPD));
  return { vp, f: cargaNaAgua(bo.v, vp) };
}
const carga = criarAnimacao(), passagem = criarAnimacao();
const DURACAO_PASSAGEM_S = 5;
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
  const g = gradeContato(ctx), b = ctx.borracha, bo = estado.borracha, k = bo.E / ESPESSURA_MM, ag = aguaPneu(ctx);
  const P = ag ? bo.pressao * (1 - ag.f) : bo.pressao;                     // com água: só o que a água não carrega
  if (P <= 1e-4) {                                                         // aquaplanagem: nenhum contato
    let zmax = -Infinity; for (let i = 0; i < g.n; i++) zmax = Math.max(zmax, g.z[i]);
    g.pW.fill(0);
    const nada = { c: zmax, resumo: resumirContato(g.z, zmax, k), p: g.pW, u: null, pronto: true, k };
    return { ...nada, winkler: nada };
  }
  const cW = cotaDaBorracha(g.prep, P / k), resW = resumirContato(g.z, cW, k);
  for (let i = 0; i < g.n; i++) g.pW[i] = k * Math.max(g.z[i] - cW, 0);
  const winkler = { c: cW, resumo: resW, p: g.pW, u: null, pronto: true, k };
  if (modelo !== "solido") return { ...winkler, winkler };
  if (!b.solver || b.camada !== bo.camada) {
    b.solver = criarContato({ z: g.z, nx: NX_C, ny: NY_C, dx: g.dx, dy: g.dy, E_MPa: bo.E, espessura_mm: bo.camada || undefined });
    b.camada = bo.camada; b.chave = "";
  }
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
    const pmax = topoDaEscala(r.p) || 1;
    b.escala = pmax;
    const ag = aguaPneu(ctx);
    let sm = null;
    if (ag) {
      sm = contatoSecoMolhado(r.p, NX_C, NY_C, { dx: g.dx, h0: Math.max(bo.lamina, 0.01), hcrit: AGUA_PENDULO.hcrit_mm,
        T: peg.comprimento_mm / (bo.v / 3.6 * 1000), eta: AGUA_PENDULO.eta_MPa_s });
      // Na posição s da pegada (tempo s·T desde a entrada) a mancha está seca se s·T ≥ t_s, ou seja, se seco ≥ 1 − s.
      // Vazios selados (Persson): regiões sem contato cercadas de contato, que não chegam à borda do recorte.
      const limiar = 1 - bo.pos, parede = Float64Array.from(r.p, (v) => (v > 0 ? 1 : 0)), sel = classificarAgua(parede, NX_C, NY_C, 0.5);
      let secasPos = 0, vazios = 0, selados = 0;
      for (let q = 0; q < g.n; q++) {
        if (r.p[q] > 0) { if (sm.seco[q] > 0 && sm.seco[q] >= limiar) secasPos++; }
        else { vazios++; if (sel[q] === PRESA) selados++; }
      }
      sm.limiar = limiar; sm.selado = sel;
      Object.assign(b.resumo, { vp: ag.vp, f_agua: ag.f, fracao_seca: sm.fracao_seca, fracao_seca_pos: secasPos / g.n,
        fracao_selada: vazios ? selados / vazios : 0, T_ms: peg.comprimento_mm / (bo.v / 3.6 * 1000) * 1000 });
    }

    // 3D: pavimento com o contato (ou a face da borracha). No sólido, p e u são interpolados da malha do contato.
    const face = bo.vista === "borracha", mostrado = new Float32Array(n), rgb = new Float32Array(n * 3);
    let pF = null, uF = null;
    if (r.u) { pF = interpolarGrade(r.p, NY_C, NX_C, sup.ny, sup.nx, g.bufP); uF = interpolarGrade(r.u, NY_C, NX_C, sup.ny, sup.nx, g.bufU); }
    for (let i = 0; i < n; i++) {
      const o = i * 3, pv = pF ? pF[i] : r.k * Math.max(z[i] - r.c, 0);
      if (pv > 1e-9 && sm) {                                               // com água: seco (pressão) × ainda molhado
        const ix = i % sup.nx, jy = (i - ix) / sup.nx, q = Math.min(NY_C - 1, Math.floor(jy * NY_C / sup.ny)) * NX_C + Math.min(NX_C - 1, Math.floor(ix * NX_C / sup.nx));
        mostrado[i] = z[i];
        if (sm.seco[q] > 0 && sm.seco[q] >= sm.limiar) corPressao(pv / pmax, rgb, o); else { rgb[o] = COR_MOLHADO[0]; rgb[o + 1] = COR_MOLHADO[1]; rgb[o + 2] = COR_MOLHADO[2]; }
      } else if (pv > 1e-9) { mostrado[i] = z[i]; corPressao(pv / pmax, rgb, o); }
      else if (sm && !face) {                                              // água nos vazios: escoa (azul) × selada (roxo)
        const ix = i % sup.nx, jy = (i - ix) / sup.nx, q = Math.min(NY_C - 1, Math.floor(jy * NY_C / sup.ny)) * NX_C + Math.min(NX_C - 1, Math.floor(ix * NX_C / sup.nx));
        const cor = COR_AGUA[sm.selado[q] === PRESA ? 2 : 1];
        mostrado[i] = z[i]; rgb[o] = cor[0]; rgb[o + 1] = cor[1]; rgb[o + 2] = cor[2];
      }
      else if (face) {
        mostrado[i] = pF ? Math.max(r.c + uF[i], z[i]) : r.c;
        rgb[o] = COR_BORRACHA[0]; rgb[o + 1] = COR_BORRACHA[1]; rgb[o + 2] = COR_BORRACHA[2];
      } else { mostrado[i] = z[i]; rgb[o] = rgb[o + 1] = rgb[o + 2] = CINZA; }
    }
    mostrarNaVisao(ctx, mostrado, rgb);
    if (!principal) return;
    desenharAbbott(el("grafico-borracha"), ctx, r.c, true, "--pressao", estado.B);
    desenharResolucao();
    if (ag) desenharContatoVelocidade(el("grafico-borracha-agua"), curvasContatoVelocidade(), bo.v,
      { x: t("borracha_agua_eixo_x"), real: t("borracha_agua_real"), seco: t("borracha_agua_seco") });

    // Desenhos 2D: pneu + pegada ladrilhada com o contato real, e corte pela linha escolhida.
    const mascara = construirMascara(b, r.p, pmax), j = Math.round(bo.corte * (NY_C - 1)), lin = j * NX_C;
    if (ag) desenharPneuAgua(el("tela-pneu"), {
      v_kmh: bo.v, vp_kmh: ag.vp, lamina_mm: bo.lamina, sulco_mm: bo.sulco,
      textos: { v: t("aqua_texto_v", { v: num(bo.v, 0) }), vp: t("aqua_texto_vp", { v: num(ag.vp, 0) }) + " · " + t("borracha_agua_carga", { f: num(ag.f * 100, 0) }),
        adere: t("aqua_adere"), aquaplana: t("aqua_aquaplana"), pegada: t("aqua_texto_pegada", { p: "{p}" }) },
    });
    else desenharPneu(el("tela-pneu"), {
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
      agua: !!sm, seco: sm ? sm.seco.subarray(lin, lin + NX_C) : null, limiar: sm ? sm.limiar : 0.5,
      selado: sm ? sm.selado.subarray(lin, lin + NX_C) : null, corSelada: "rgb(" + COR_AGUA[2].map((v) => Math.round(v * 255)).join(",") + ")",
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
    el("borracha-pressao-valor").textContent = pressaoPneu(bo.pressao);
    el("borracha-kn").value = bo.carga;
    el("borracha-kn-valor").textContent = num(bo.carga, 1) + " kN";
    el("borracha-e").value = Math.log10(bo.E);
    el("borracha-e-valor").textContent = num(bo.E, bo.E < 10 ? 1 : 0) + " MPa";
    el("borracha-modelo").value = bo.modelo;
    el("borracha-corte").value = bo.corte;
    el("borracha-vista").value = bo.vista;
    el("borracha-carga").textContent = t(carga.ativa ? "agua_pausar" : "borracha_carregar");
    el("borracha-camada-tipo").value = bo.camada > 0 ? "camada" : "meio";
    el("borracha-camada-campo").hidden = !(bo.camada > 0) || bo.modelo !== "solido";
    el("borracha-camada-bloco").hidden = bo.modelo !== "solido";
    el("borracha-camada").value = bo.camada || 5; el("borracha-camada-valor").textContent = num(bo.camada || 5, 1) + " mm";
    el("borracha-agua").checked = bo.agua;
    el("borracha-agua-controles").hidden = !bo.agua;
    el("borracha-agua-grafico").hidden = !bo.agua;
    el("borracha-lamina").value = bo.lamina; el("borracha-lamina-valor").textContent = num(bo.lamina, 1) + " mm";
    el("borracha-vel").value = bo.v; el("borracha-vel-valor").textContent = num(bo.v, 0) + " km/h";
    el("borracha-pos").value = bo.pos;
    el("borracha-pos-valor").textContent = num(bo.pos * 100, 0) + " %" + (rA0() && isFinite(rA0().T_ms) ? " · " + num(bo.pos * rA0().T_ms, 1) + " ms" : "");
    el("borracha-passar").textContent = t(passagem.ativa ? "agua_pausar" : "borracha_passar");
    el("borracha-sulco").value = bo.sulco; el("borracha-sulco-valor").textContent = num(bo.sulco, 1) + " mm";
    el("borracha-agua-fora").hidden = !(bo.agua && bo.pressao > 0.35);
    el("legenda-molhado").hidden = !(bo.agua && estado.aba === "borracha" && visoes.A);
    if (bo.agua) el("legenda-pressao").hidden = true;
    const rA = estado.A.borracha && estado.A.borracha.resumo;
    el("borracha-estado").textContent = bo.modelo !== "solido" || !rA ? "" :
      t(contextos().every((c) => c.borracha && c.borracha.resumo && c.borracha.resumo.pronto) ? "borracha_convergiu" : "borracha_calculando",
        { n: rA.iteracoes });
    cabecalho(tb);
    if (!rA) return;
    const r = (f, casas) => deCadaUm((ctx) => (ctx.borracha && ctx.borracha.resumo ? f(ctx.borracha.resumo) : null), casas);
    linha(tb, t("borracha_r_pegada"), num(rA.pegada.area_mm2 / 100, 0), "cm²");
    if (bo.agua) {
      linha(tb, t("aqua_r_vp"), r((x) => x.vp, 0), "km/h");
      linha(tb, t("borracha_r_agua_carga"), r((x) => x.f_agua * 100, 0), "%");
    }
    linha(tb, t("borracha_r_area") + " " + t("borracha_r_malha", { d: num(estado.A.borracha.grade.dx, 2) }), r((x) => x.fracao_contato * 100, 1), "%");
    if (bo.agua) {
      linha(tb, t("borracha_r_area_seca"), r((x) => x.fracao_seca * 100, 1), "%");
      linha(tb, t("borracha_r_seca_pos", { p: num(bo.pos * 100, 0) }), r((x) => x.fracao_seca_pos * 100, 1), "%");
      linha(tb, t("borracha_r_selada"), r((x) => x.fracao_selada * 100, 1), "%");
    }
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
    el("borracha-agua").addEventListener("change", (ev) => { bo.agua = ev.target.checked; renderizar(); });
    el("borracha-camada-tipo").addEventListener("change", (ev) => { bo.camada = ev.target.value === "camada" ? 5 : 0; renderizar(); });
    el("borracha-camada").addEventListener("input", (ev) => { bo.camada = Number(ev.target.value); renderizar(); });
    el("borracha-lamina").addEventListener("input", (ev) => { bo.lamina = Number(ev.target.value); renderizar(); });
    el("borracha-vel").addEventListener("input", (ev) => { bo.v = Number(ev.target.value); renderizar(); });
    el("borracha-sulco").addEventListener("input", (ev) => { bo.sulco = Number(ev.target.value); renderizar(); });
    el("borracha-pos").addEventListener("input", (ev) => { passagem.parar(); bo.pos = Number(ev.target.value); renderizar(); });
    el("borracha-passar").addEventListener("click", () => {
      if (passagem.ativa) { passagem.parar(); atualizarTextos(); return; }
      if (bo.pos >= 1 - 1e-6) bo.pos = 0;                         // já na saída: recomeça da entrada
      passagem.iniciar(bo.pos, 1, DURACAO_PASSAGEM_S * (1 - bo.pos), (v) => { bo.pos = v; renderizar(); });
      atualizarTextos();
    });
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
    if (args.get("molhado") === "1") bo.agua = true;
    if (isFinite(v("camada")) && v("camada") > 0) bo.camada = Math.min(Math.max(v("camada"), 0.5), 30);
    if (isFinite(v("lamina"))) bo.lamina = Math.min(Math.max(v("lamina"), 0.1), 10);
    if (isFinite(v("vel"))) bo.v = Math.min(Math.max(v("vel"), 0), 160);
    if (isFinite(v("sulco"))) bo.sulco = Math.min(Math.max(v("sulco"), 0), 10);
    if (isFinite(v("pos_pegada"))) bo.pos = Math.min(Math.max(v("pos_pegada"), 0), 1);
  },
  parar() { carga.parar(); passagem.parar(); },
});

// Contato real e seco × velocidade (0 → 160 km/h) para os pavimentos mostrados. Usa o modelo de molas, que é instantâneo
// (o sólido elástico levaria segundos por ponto); a tabela e o 3D usam o modelo escolhido.
function curvasContatoVelocidade() {
  const bo = estado.borracha, k = bo.E / ESPESSURA_MM, peg = pegada(bo.carga, bo.pressao, bo.geo.largura_mm), K = coresDoTema();
  return contextos().map((ctx, ic) => {
    const g = gradeContato(ctx), ag = aguaPneu(ctx), real = [], seco = [], pp = new Float64Array(g.n);
    for (let v = 0; v <= 160; v += 4) {
      const P = bo.pressao * (1 - cargaNaAgua(v, ag.vp));
      if (P <= 1e-4) { real.push([v, 0]); seco.push([v, 0]); continue; }
      const c = cotaDaBorracha(g.prep, P / k);
      for (let i = 0; i < g.n; i++) pp[i] = k * Math.max(g.z[i] - c, 0);
      const sm = contatoSecoMolhado(pp, NX_C, NY_C, { dx: g.dx, h0: Math.max(bo.lamina, 0.01), hcrit: AGUA_PENDULO.hcrit_mm,
        T: v > 0 ? peg.comprimento_mm / (v / 3.6 * 1000) : Infinity, eta: AGUA_PENDULO.eta_MPa_s });
      real.push([v, sm.fracao_contato * 100]); seco.push([v, sm.fracao_seca * 100]);
    }
    return { nome: nomeDaSuperficie(ctx.sup), cor: ic ? K.pressao : K.destaque, real, seco, vp: ag.vp };
  });
}

// Curva área de contato × resolução: o contato é refeito com o recorte reduzido por média de blocos a malhas cada vez
// mais grossas. A área de contato real NÃO converge com a resolução (quanto mais fina a malha, menor a área): toda
// fração de contato mostrada vale para a malha citada. Um nível por vez, sem travar a página.
function curvaResolucao(ctx) {
  const bo = estado.borracha, b = ctx.borracha || (ctx.borracha = {}), ag = aguaPneu(ctx), P = ag ? bo.pressao * (1 - ag.f) : bo.pressao;
  const chave = [P, bo.E, bo.modelo, bo.camada].join("|");
  if (!b.res || b.res.chave !== chave) b.res = { chave, pontos: [], nivel: 0 };
  return b.res;
}
function avancarResolucao(ctx) {
  const bo = estado.borracha, c = curvaResolucao(ctx), sup = ctx.sup;
  if (c.nivel >= NIVEIS_RESOLUCAO.length) return false;
  const nx = NIVEIS_RESOLUCAO[c.nivel++], ny = nx / 4, P = Number(c.chave.split("|")[0]);
  const z = Float64Array.from(reamostrarMedia(ctx.z, sup.ny, sup.nx, ny, nx)), dx = sup.nx * sup.passo_mm / nx, dy = sup.ny * sup.passo_mm / ny;
  let fracao = 0;
  if (P > 1e-4) {
    if (bo.modelo === "solido") {
      const s = criarContato({ z, nx, ny, dx, dy, E_MPa: bo.E, espessura_mm: bo.camada || undefined });
      s.definir(P, bo.E); s.iterar(MAX_ITER_CONTATO);
      fracao = s.campos().resumo.fracao_contato;
    } else {
      const k = bo.E / ESPESSURA_MM, cW = cotaDaBorracha(prepararContato(Float64Array.from(z).sort()), P / k);
      fracao = resumirContato(z, cW, k).fracao_contato;
    }
  }
  c.pontos.push([dx, fracao * 100]);
  return true;
}
let resolucaoAgendada = false;
function desenharResolucao() {
  const K = coresDoTema(), series = contextos().map((ctx, i) => {
    const c = curvaResolucao(ctx);
    return { nome: nomeDaSuperficie(ctx.sup), cor: i ? K.pressao : K.destaque, pontos: c.pontos.slice().sort((a, b) => a[0] - b[0]), ponto: c.pontos[c.pontos.length - 1] };
  });
  desenharCurvas(el("grafico-borracha-res"), { series, logX: true, x: t("borracha_res_eixo"), y: "%", yMin: 0 });
  if (resolucaoAgendada || !contextos().some((ctx) => curvaResolucao(ctx).nivel < NIVEIS_RESOLUCAO.length)) return;
  resolucaoAgendada = true;
  setTimeout(() => {
    resolucaoAgendada = false;
    if (estado.aba !== "borracha") return;
    for (const ctx of contextos()) if (avancarResolucao(ctx)) break;
    desenharResolucao();
  }, 30);
}
