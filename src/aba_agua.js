// aba_agua.js – lâmina d'água por nível (ligada à borda × presa) e água retida depois do escoamento.
// Endereço: &modo=nivel|retida &nivel=<mm>
"use strict";

const COR_AGUA = { 1: [0.24, 0.545, 0.88], 2: [0.60, 0.31, 0.82] };     // LIGADA, PRESA (iguais à legenda)
const DURACAO_CHUVA_S = 10;
estado.agua = { modo: "nivel", nivel: 0 };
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
    const a = estado.agua, [lo, hi] = faixaDoNivel(), campo = el("agua-nivel");
    campo.min = lo; campo.max = hi;
    el("agua-explica").textContent = t("agua_explica_" + a.modo);
    el("agua-controles").hidden = a.modo !== "nivel";
    el("agua-modo").value = a.modo;
    campo.value = a.nivel;
    el("agua-nivel-valor").textContent = num(a.nivel, 2) + " mm";
    el("agua-chuva").textContent = t(chuva.ativa ? "agua_pausar" : "agua_chuva");
    const ta = el("tabela-agua");
    cabecalho(ta);
    if (!estado.A.agua || !estado.A.agua.resumo) return;
    const r = (f, casas) => deCadaUm((ctx) => (ctx.agua && ctx.agua.resumo ? f(ctx.agua.resumo) : null), casas);
    linha(ta, t("agua_r_lamina"), r((x) => x.lamina_mm, 3), "mm = L/m²");
    linha(ta, t("agua_r_molhada"), r((x) => x.fracao_molhada * 100, 1), "%");
    linha(ta, t("agua_r_seca"), r((x) => (1 - x.fracao_molhada) * 100, 1), "%");
    if (a.modo === "nivel") {
      linha(ta, t("agua_r_presa"), r((x) => x.lamina_presa_mm, 3), "mm");
      linha(ta, t("agua_r_presa_vol"), r((x) => x.fracao_volume_presa * 100, 1), "%");
    }
    linha(ta, t("agua_r_prof"), r((x) => x.profundidade_max_mm, 2), "mm");
  },
  ligar() {
    el("agua-modo").addEventListener("change", (ev) => { chuva.parar(); estado.agua.modo = ev.target.value; renderizar(); });
    el("agua-nivel").addEventListener("input", (ev) => { chuva.parar(); estado.agua.nivel = Number(ev.target.value); renderizar(); });
    el("agua-chuva").addEventListener("click", () => {
      if (chuva.ativa) { chuva.parar(); atualizarTextos(); return; }
      const [lo, hi] = faixaDoNivel(), a = estado.agua;
      if (a.nivel >= hi - 1e-6) a.nivel = lo;                // já cheio: recomeça do fundo
      chuva.iniciar(a.nivel, hi, DURACAO_CHUVA_S * (hi - a.nivel) / (hi - lo), (v) => { a.nivel = v; renderizar(); });
      atualizarTextos();
    });
  },
  lerEndereco(args) {
    if (args.get("modo") === "retida") estado.agua.modo = "retida";
  },
  // Ao trocar de pavimento o nível volta para a mediana (ou para o pedido no endereço, dentro da faixa).
  aoTrocarSuperficie(nivelPedido) {
    const [lo, hi] = faixaDoNivel();
    const inicial = typeof nivelPedido === "number" && isFinite(nivelPedido) ? nivelPedido : quantil(estado.A, 0.5);
    estado.agua.nivel = Math.min(Math.max(inicial, lo), hi);
  },
  parar() { chuva.parar(); },
});
