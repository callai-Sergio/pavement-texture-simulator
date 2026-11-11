// borracha.js – contato ilustrativo de um bloco de borracha com a textura (funções puras).
//
// Fundação elástica de Winkler: a borracha é uma camada de molas independentes sobre uma base rígida
// e plana. Onde o pavimento passa da cota c da face da borracha, a pressão local é
//     p = k · (z − c)        k = rigidez da fundação (MPa/mm), da ordem de E / espessura
// e é zero no resto. A cota c é a que faz a pressão média no recorte igual à pressão aplicada, ou
// seja, penetração média = pressão / k. Não há acoplamento lateral: a borracha vizinha de um ponto
// carregado não se deforma (é o que o contato de meio-espaço elástico corrige na fase quantitativa).
"use strict";

// Alturas em ordem crescente + somas parciais do fim para o começo (soma[i] = o[i] + … + o[n−1]).
function prepararContato(ordenado) {
  const n = ordenado.length, soma = new Float64Array(n + 1);
  for (let i = n - 1; i >= 0; i--) soma[i] = soma[i + 1] + ordenado[i];
  return { o: ordenado, soma };
}

// Cota c (mm) da face da borracha para a penetração média pedida (mm, média sobre o recorte inteiro).
// Solução exata: a penetração total é linear em c entre duas alturas consecutivas.
function cotaDaBorracha(prep, penetracaoMedia) {
  const { o, soma } = prep, n = o.length, alvo = Math.max(penetracaoMedia, 0) * n;
  const total = (i) => soma[i] - (n - i) * o[i];          // penetração total com c = o[i]; decresce com i
  let a = 0, b = n - 1;                                    // menor i com total(i) <= alvo
  while (a < b) {
    const m = (a + b) >> 1;
    if (total(m) <= alvo) b = m; else a = m + 1;
  }
  return (soma[a] - alvo) / (n - a);
}

// Resumo do contato para a face da borracha na cota c e rigidez k (MPa/mm).
function resumirContato(z, c, k) {
  const n = z.length;
  let contato = 0, penetracao = 0, penMax = 0, vazio = 0;
  for (let p = 0; p < n; p++) {
    const d = z[p] - c;
    if (d > 0) { contato++; penetracao += d; if (d > penMax) penMax = d; } else vazio -= d;
  }
  return {
    cota_mm: c, fracao_contato: contato / n, penetracao_media_mm: penetracao / n, penetracao_max_mm: penMax,
    pressao_media_MPa: k * penetracao / n, pressao_max_MPa: k * penMax,
    pressao_media_no_contato_MPa: contato ? k * penetracao / contato : 0,
    vazio_mm: vazio / n,                                   // volume livre sob a borracha por área (mm = L/m²)
  };
}

if (typeof module !== "undefined") module.exports = { prepararContato, cotaDaBorracha, resumirContato };
