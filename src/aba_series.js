// aba_series.js – séries de simulações (modo avançado): varre um parâmetro e mostra tabela, gráfico e CSV; ou, com
// mais de um parâmetro incerto, usa o Monte Carlo (incerteza.js) em vez de varrer um por vez.
// Endereço: &serie=contato_pressao|contato_e|aqua_lamina|aqua_pressao|pendulo_h0|mc_contato
// Os modelos são os das outras abas, com os valores escolhidos nelas (janela de escala incluída). O contato usa o
// modelo de molas (instantâneo), para a série sair na hora.
"use strict";

estado.series = { serie: "contato_pressao" };
const SERIES_PONTOS = 12;

function linhaGeometrica(a, b, n) { return Array.from({ length: n }, (_, i) => a * Math.pow(b / a, i / (n - 1))); }
function linhaLinear(a, b, n) { return Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)); }

// Recorte de um pavimento reduzido à malha do contato e preparado para o modelo de molas (em cache por janela).
function gradeSerie(indice) {
  const cache = gradeSerie.cache || (gradeSerie.cache = {}), chave = indice + "|" + estado.janela.min + "|" + estado.janela.max;
  if (cache[chave]) return cache[chave];
  const s = DADOS.superficies[indice], z = Float64Array.from(reamostrarMedia(alturasComJanela(s), s.ny, s.nx, NY_C, NX_C));
  return (cache[chave] = { z, prep: prepararContato(Float64Array.from(z).sort()) });
}
function contatoMolas(indice, pressao, E) {
  const g = gradeSerie(indice), k = E / ESPESSURA_MM;
  return resumirContato(g.z, cotaDaBorracha(g.prep, pressao / k), k).fracao_contato * 100;
}

// Definição de cada série: eixo x, unidade, valores e a função y(índice do pavimento, x).
function definicaoDaSerie(id) {
  const bo = estado.borracha, q = estado.aqua, pe = estado.pendulo;
  const txd = (i) => texturaPeloMPD(DADOS.superficies[i].parametros.MPD);
  switch (id) {
    case "contato_e": return { x: t("borracha_e"), ux: "MPa", y: t("series_y_contato"), uy: "%", logX: true, casas: 1, todos: true,
      xs: linhaGeometrica(1, 30, SERIES_PONTOS), f: (i, v) => contatoMolas(i, bo.pressao, v), fixo: t("series_fixo_p", { p: num(bo.pressao, 2) }) };
    case "aqua_lamina": return { x: t("aqua_lamina"), ux: "mm", y: t("aqua_r_vp"), uy: "km/h", casas: 0, todos: true,
      xs: linhaLinear(0.5, 10, SERIES_PONTOS), f: (i, v) => velocidadeAquaplanagem(q.pressao_bar * 100, q.sulco_mm, v, txd(i)),
      fixo: t("series_fixo_pneu", { p: num(q.pressao_bar, 1), s: num(q.sulco_mm, 1) }) };
    case "aqua_pressao": return { x: t("aqua_pressao"), ux: "bar", y: t("aqua_r_vp"), uy: "km/h", casas: 0, todos: true,
      xs: linhaLinear(1.2, 3.5, SERIES_PONTOS), f: (i, v) => velocidadeAquaplanagem(v * 100, q.sulco_mm, q.lamina_mm, txd(i)),
      fixo: t("series_fixo_lamina", { l: num(q.lamina_mm, 1), s: num(q.sulco_mm, 1) }) };
    case "pendulo_h0": return { x: t("pendulo_h0"), ux: "mm", y: t("pendulo_r_seco"), uy: "%", logX: true, casas: 1, todos: false,
      xs: linhaGeometrica(0.005, 0.3, 8), fixo: t("series_fixo_pendulo", { e: num(pe.E, 2), hc: num(pe.hcrit_um, 2) }),
      f: (i, v) => simularPendulo(perfilPendulo(i), { borracha: borrachaSapata({ E_MPa: pe.E, tan_delta: pe.tan, f_reb_Hz: pe.f_reb, razao: pe.razao }),
        agua: { h0_mm: v, hcrit_mm: pe.hcrit_um / 1000 } }).frac_seco * 100 };
    case "mc_contato": return { mc: true, y: t("series_y_contato"), uy: "%", casas: 1, todos: true,
      faixas: { P: [0.85 * bo.pressao, 1.15 * bo.pressao], E: [0.75 * bo.E, 1.25 * bo.E] }, f: (i, p) => contatoMolas(i, p.P, p.E),
      fixo: t("series_fixo_mc", { p: num(bo.pressao, 2), e: num(bo.E, 1) }) };
    default: return { x: t("borracha_pressao"), ux: "MPa", y: t("series_y_contato"), uy: "%", casas: 1, todos: true,
      xs: linhaLinear(0.05, 1, SERIES_PONTOS), f: (i, v) => contatoMolas(i, v, bo.E), fixo: t("series_fixo_e", { e: num(bo.E, 1) }) };
  }
}

// Roda a série: { def, indices, linhas } (varredura: linhas[k] = [x, y por pavimento]; Monte Carlo: uma linha por pavimento).
function rodarSerie() {
  const def = definicaoDaSerie(estado.series.serie);
  const indices = def.todos ? DADOS.superficies.map((_, i) => i) : contextos().map((c) => c.indice);
  if (def.mc) {
    const n = Math.max(estado.mc.n, 20);
    return { def, indices, n, linhas: indices.map((i) => { const b = monteCarlo((p) => def.f(i, p), def.faixas, n); return [i, b.mediana, b.p5, b.p95, b.canto_min, b.canto_max]; }) };
  }
  return { def, indices, linhas: def.xs.map((v) => [v, ...indices.map((i) => def.f(i, v))]) };
}

// CSV com ponto decimal e vírgula como separador; primeira linha = cabeçalho, comentários com "#".
function csvDaSerie(r) {
  const nome = (i) => nomeDaSuperficie(DADOS.superficies[i]), def = r.def, L = [];
  L.push("# TextureLab – " + t("aba_series") + ": " + (def.mc ? t("series_mc_contato") : def.y + " × " + def.x));
  L.push("# " + def.fixo + (janelaAtiva() ? "; " + t("janela_ativa", { a: estado.janela.min, b: estado.janela.max || "inf" }) : ""));
  if (def.mc) {
    L.push(["pavimento", "mediana_" + def.uy, "p5", "p95", "canto_min", "canto_max", "n=" + r.n].join(","));
    for (const l of r.linhas) L.push([nome(l[0]), ...l.slice(1).map((v) => v.toFixed(3))].join(","));
  } else {
    L.push([def.x + " (" + def.ux + ")", ...r.indices.map((i) => nome(i) + " (" + def.uy + ")")].map((s) => '"' + s + '"').join(","));
    for (const l of r.linhas) L.push(l.map((v) => (isFinite(v) ? Number(v.toPrecision(6)) : "")).join(","));
  }
  return L.join("\n");
}

registrarAba({
  id: "series",
  legenda: "legenda",
  renderizar(ctx, principal) {
    const z = ctx.z, rgb = new Float32Array(z.length * 3), [lo, hi] = estado.A.faixa;
    for (let i = 0; i < z.length; i++) corViridis((z[i] - lo) / (hi - lo), rgb, i * 3);
    mostrarNaVisao(ctx, z, rgb);
    if (!principal) return;
    const r = (estado.series.resultado = rodarSerie()), def = r.def, K = coresDoTema(), A = estado.A.indice, B = estado.B ? estado.B.indice : -1;
    if (def.mc) {                                                        // barras de erro: mediana e 5–95 % por pavimento
      const pts = r.linhas.map((l, k) => [k + 1, l[1]]), banda = r.linhas.map((l, k) => [k + 1, l[2], l[3]]);
      desenharCurvas(el("tela-series"), { series: [{ nome: t("mc_r_banda"), cor: K.destaque, pontos: pts, banda }], x: t("series_eixo_pavimento"), y: def.y + " (" + def.uy + ")", yMin: 0 });
    } else {
      const series = [];
      r.indices.forEach((i, c) => {
        const destaque = i === A || i === B;
        if (!destaque) series.push({ cor: K.borda, fino: true, pontos: r.linhas.map((l) => [l[0], l[c + 1]]) });
      });
      r.indices.forEach((i, c) => {
        if (i === A || i === B) series.push({ nome: nomeDaSuperficie(DADOS.superficies[i]), cor: i === A ? K.destaque : K.pressao, pontos: r.linhas.map((l) => [l[0], l[c + 1]]) });
      });
      desenharCurvas(el("tela-series"), { series, logX: !!def.logX, x: def.x + " (" + def.ux + ")", y: def.y + " (" + def.uy + ")", yMin: def.uy === "%" ? 0 : undefined });
    }
  },
  textos() {
    const r = estado.series.resultado, tb = el("tabela-series");
    el("series-serie").value = estado.series.serie;
    el("leg-min").textContent = num(estado.A.faixa[0], 2); el("leg-max").textContent = num(estado.A.faixa[1], 2);
    tb.innerHTML = "";
    if (!r) return;
    const def = r.def, nome = (i) => nomeDaSuperficie(DADOS.superficies[i]);
    el("series-fixo").textContent = def.fixo + (def.mc ? "" : " " + t(def.todos ? "series_todos" : "series_so_mostrados"));
    const cab = tb.createTHead().insertRow(), th = (txt) => { const c = document.createElement("th"); c.textContent = txt; cab.appendChild(c); };
    if (def.mc) {
      ["", t("mc_r_banda") + " (" + def.uy + ")", t("mc_r_cantos")].forEach(th);
      for (const l of r.linhas) { const tr = tb.insertRow(); [nome(l[0]), num(l[1], 1) + " [" + num(l[2], 1) + " – " + num(l[3], 1) + "]", num(l[4], 1) + " – " + num(l[5], 1)].forEach((v) => { tr.insertCell().textContent = v; }); }
    } else {
      const cols = contextos().map((c) => r.indices.indexOf(c.indice));
      [def.x + " (" + def.ux + ")", ...contextos().map((c) => nomeDaSuperficie(c.sup) + " (" + def.uy + ")")].forEach(th);
      for (const l of r.linhas) { const tr = tb.insertRow(); [num(l[0], l[0] < 1 ? 3 : 2), ...cols.map((c) => num(l[c + 1], def.casas))].forEach((v) => { tr.insertCell().textContent = v; }); }
    }
    const csv = csvDaSerie(r);
    el("series-csv").textContent = csv; el("series-csv").value = csv;      // textContent: fica também no HTML salvo
  },
  ligar() {
    el("series-serie").addEventListener("change", (ev) => { estado.series.serie = ev.target.value; renderizar(); });
    el("series-baixar").addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([el("series-csv").value], { type: "text/csv" }));
      a.download = "texturelab_" + estado.series.serie + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
    });
    el("series-copiar").addEventListener("click", () => {
      const cx = el("series-csv");
      cx.select();
      const ok = () => { el("series-copiar").textContent = t("series_copiado"); setTimeout(atualizarTextos, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cx.value).then(ok, () => { document.execCommand("copy"); ok(); });
      else { document.execCommand("copy"); ok(); }
    });
    let quadro = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => { if (estado.aba === "series" && estado.A) renderizar(); });
    }).observe(el("tela-series"));
  },
  lerEndereco(args) {
    if (["contato_pressao", "contato_e", "aqua_lamina", "aqua_pressao", "pendulo_h0", "mc_contato"].includes(args.get("serie"))) estado.series.serie = args.get("serie");
  },
});
