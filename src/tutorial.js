// tutorial.js – botão "?" do cabeçalho: janela com um tutorial curto (o que é cada coisa e de onde vêm os dados).
// Texto em i18n_tutorial.js. Abre na seção da aba atual; fecha com ✕, Esc ou clique fora.
"use strict";

function montarTutorial() {
  const corpo = el("tutorial-corpo"), indice = el("tutorial-indice");
  corpo.textContent = ""; indice.textContent = "";
  const marcas = {
    n: DADOS.superficies.length,
    iaaft: TIPOS_SINTETICOS.includes("S3") ? t("tutorial_iaaft") : "",
  };
  const trocar = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (k in marcas ? marcas[k] : m));
  for (const secao of APP.tutorial || TUTORIAL) {
    if (secao.aba && !ABAS.some((a) => a.id === secao.aba)) continue;          // só as abas que esta página tem
    const sec = document.createElement("section");
    sec.id = "tutorial-" + secao.id;
    const titulo = secao.titulo[idiomaAtual] || secao.titulo.pt;
    sec.appendChild(Object.assign(document.createElement("h3"), { textContent: titulo }));
    const dl = document.createElement("dl");
    for (const item of secao.itens) {
      const [termo, texto] = item[idiomaAtual] || item.pt;
      dl.appendChild(Object.assign(document.createElement("dt"), { textContent: termo }));
      dl.appendChild(Object.assign(document.createElement("dd"), { textContent: trocar(texto) }));
    }
    sec.appendChild(dl);
    corpo.appendChild(sec);
    const a = Object.assign(document.createElement("a"), { href: "#" + sec.id, textContent: titulo.replace(/^(Aba|Reiter) /, "").replace(/ tab$/, "") });
    a.addEventListener("click", (ev) => { ev.preventDefault(); sec.scrollIntoView({ block: "start" }); });
    indice.appendChild(a);
  }
  const mais = document.createElement("p");
  mais.className = "sub";
  mais.append(t("tutorial_mais") + " ");
  mais.appendChild(Object.assign(document.createElement("a"), {
    href: "https://github.com/callai-Sergio/pavement-texture-simulator/blob/main/docs/MODELOS.md",
    target: "_blank", rel: "noopener", textContent: "docs/MODELOS.md",
  }));
  corpo.appendChild(mais);
}

function abrirTutorial() {
  const janela = el("tutorial");
  el("tutorial-titulo").textContent = t("tutorial_titulo");
  el("tutorial-fechar").setAttribute("aria-label", t("tutorial_fechar"));
  el("tutorial-fechar").title = t("tutorial_fechar");
  el("tutorial-indice").setAttribute("aria-label", t("tutorial_indice"));
  montarTutorial();
  if (janela.showModal) janela.showModal(); else janela.setAttribute("open", "");
  const alvo = el("tutorial-" + guiaAtual().id);
  el("tutorial-corpo").scrollTop = 0;
  if (alvo && estado.aba !== "superficie") alvo.scrollIntoView({ block: "start" });
}

function fecharTutorial() {
  const janela = el("tutorial");
  if (janela.close) janela.close(); else janela.removeAttribute("open");
}

(function ligarTutorial() {
  const botao = el("tutorial-abrir"), janela = el("tutorial");
  botao.addEventListener("click", abrirTutorial);
  el("tutorial-fechar").addEventListener("click", fecharTutorial);
  janela.addEventListener("click", (ev) => { if (ev.target === janela) fecharTutorial(); });   // clique no fundo
  // O rótulo do botão segue o idioma (definirIdioma preenche os [data-t]; aqui só o title e o aria-label).
  const definirIdiomaAntes = definirIdioma;
  definirIdioma = function (l) {
    definirIdiomaAntes(l);
    botao.title = t("tutorial_titulo");
    botao.setAttribute("aria-label", t("tutorial_titulo"));
  };
})();
