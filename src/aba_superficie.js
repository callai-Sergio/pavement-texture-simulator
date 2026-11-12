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
  },
  ligar() {
    el("cor").addEventListener("change", (ev) => { estado.cor = ev.target.value; renderizar(); });
  },
});
