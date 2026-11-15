// aba_superficie.js – superfície pura, colorida por altura ou em cinza.
"use strict";

registrarAba({
  id: "superficie",
  legenda: "legenda",
  renderizar(ctx) {
    const z = ctx.z, rgb = new Float32Array(z.length * 3), [lo, hi] = estado.A.faixa;     // mesma escala em A e B
    if (estado.cor === "cinza") rgb.fill(CINZA);
    else for (let i = 0; i < z.length; i++) corViridis((z[i] - lo) / (hi - lo), rgb, i * 3);
    mostrarNaVisao(ctx, z, rgb);
  },
  textos() {
    el("leg-min").textContent = num(estado.A.faixa[0], 2);
    el("leg-max").textContent = num(estado.A.faixa[1], 2);
    el("legenda").hidden = estado.cor !== "altura";
    // Os cinco pontos de medição do trecho (Sq e Hurst do espectro da superfície inteira): a variação dentro do trecho.
    const tb = el("tabela-mps"), tem = contextos().every((c) => c.sup.psd_medicoes && c.sup.psd_medicoes.length);
    el("bloco-mps").hidden = !tem || estado.aba !== "superficie";
    if (tem) {
      cabecalho(tb);
      const mps = [...new Set(contextos().flatMap((c) => c.sup.psd_medicoes.map((m) => m.mp)))].sort();
      for (const mp of mps) {
        linha(tb, mp, deCadaUm((c) => {
          const m = c.sup.psd_medicoes.find((x) => x.mp === mp);
          return m ? "Sq " + num(m.sq_mm, 3) + " · H " + (m.hurst === null ? "–" : num(m.hurst, 2)) + (mp === c.sup.mp ? " ◄" : "") : "–";
        }), "");
      }
    }
  },
  ligar() {
    el("cor").addEventListener("change", (ev) => { estado.cor = ev.target.value; renderizar(); });
  },
});
