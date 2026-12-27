// notas.js – notas de alteração do app (APP.notas): botão no rodapé com a versão e janela com a lista por versão.
// A página completa não tem notas próprias (as dela estão no CHANGELOG.md) e fica sem o botão.
"use strict";

const SIMULADOR_COMPLETO = "https://callai-sergio.github.io/pavement-texture-simulator/build/";

function criarNotas() {
  const criar = (tag, props) => Object.assign(document.createElement(tag), props);
  const janela = criar("dialog", { id: "notas", className: "tutorial" }), caixa = criar("div", { className: "tutorial-caixa" });
  const topo = criar("div", { className: "tutorial-topo" }), corpo = criar("div", { className: "tutorial-corpo", id: "notas-corpo" });
  const titulo = criar("h2", { id: "notas-titulo" }), fechar = criar("button", { type: "button", id: "notas-fechar", textContent: "✕" });
  janela.setAttribute("aria-labelledby", "notas-titulo");
  topo.append(titulo, fechar); caixa.append(topo, corpo); janela.append(caixa); document.body.append(janela);
  const botao = criar("button", { type: "button", id: "notas-abrir", className: "botao-notas" });
  el("rodape").after(botao);
  botao.addEventListener("click", () => janela.showModal());
  fechar.addEventListener("click", () => janela.close());
  janela.addEventListener("click", (ev) => { if (ev.target === janela) janela.close(); });            // clique no fundo

  return function textosDasNotas() {
    botao.textContent = t("notas_botao", { v: APP.notas[0].versao });
    titulo.textContent = t("notas_titulo");
    fechar.title = t("tutorial_fechar"); fechar.setAttribute("aria-label", t("tutorial_fechar"));
    corpo.textContent = "";
    for (const nota of APP.notas) {
      const [a, m, d] = nota.data, data = new Date(a, m - 1, d).toLocaleDateString(idiomaAtual === "en" ? "en-GB" : idiomaAtual, { day: "numeric", month: "long", year: "numeric" });
      const lista = criar("ul", { className: "notas-lista" });
      for (const texto of nota[idiomaAtual] || nota.pt) lista.append(criar("li", { textContent: texto }));
      corpo.append(criar("h3", { textContent: t("notas_versao", { v: nota.versao, data }) }), lista);
    }
    const p = criar("p", { className: "sub" });
    p.append(criar("a", { href: SIMULADOR_COMPLETO, target: "_blank", rel: "noopener", textContent: t("notas_completo") }));
    corpo.append(p);
  };
}
const textosDasNotas = APP.notas ? criarNotas() : () => {};
