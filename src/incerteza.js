// incerteza.js – propagação de incerteza por Monte Carlo (funções puras; também rodam no Node).
//
// Cada parâmetro incerto é sorteado de forma uniforme e independente na sua faixa; o modelo é avaliado em cada
// sorteio e resumem-se a mediana e os percentis 5 e 95 dos resultados. Semente fixa: o mesmo n dá sempre o mesmo
// resultado. Para comparação, o modelo também é avaliado nos cantos da faixa (todas as combinações de mínimo e
// máximo), o que dá o intervalo coberto pelos extremos.
// A banda mostra a variação permitida pela norma da sapata (E e tan δ, parametros_sapata.js) mais as suposições
// (as outras faixas); não inclui o erro do próprio modelo.
"use strict";

// Gerador mulberry32: determinístico, período 2³², suficiente para algumas centenas de sorteios.
function criarGerador(semente) {
  let a = (semente >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// faixas: { nome: [min, max] } → n objetos { nome: valor }.
function amostrarUniforme(faixas, n, semente) {
  const rand = criarGerador(semente === undefined ? 12345 : semente), nomes = Object.keys(faixas), saida = [];
  for (let i = 0; i < n; i++) {
    const o = {};
    for (const k of nomes) o[k] = faixas[k][0] + (faixas[k][1] - faixas[k][0]) * rand();
    saida.push(o);
  }
  return saida;
}

// Todas as combinações de mínimo e máximo (2^k cantos).
function cantosDaFaixa(faixas) {
  const nomes = Object.keys(faixas), saida = [];
  for (let m = 0; m < (1 << nomes.length); m++) {
    const o = {};
    nomes.forEach((k, i) => { o[k] = faixas[k][(m >> i) & 1]; });
    saida.push(o);
  }
  return saida;
}

// Percentil com interpolação linear entre as ordens (a mesma regra padrão do NumPy).
function percentil(valores, p) {
  const v = Float64Array.from(valores.filter((x) => isFinite(x))).sort(), n = v.length;
  if (!n) return NaN;
  const pos = (n - 1) * p / 100, i = Math.floor(pos), f = pos - i;
  return i + 1 < n ? v[i] + f * (v[i + 1] - v[i]) : v[n - 1];
}

function resumirAmostras(valores) {
  return { mediana: percentil(valores, 50), p5: percentil(valores, 5), p95: percentil(valores, 95), n: valores.length };
}

// f: (parametros) → número. Devolve { mediana, p5, p95, n, valores, canto_min, canto_max }.
function monteCarlo(f, faixas, n, semente) {
  const valores = amostrarUniforme(faixas, n, semente).map(f), c = cantosDaFaixa(faixas).map(f);
  return { ...resumirAmostras(valores), valores, canto_min: Math.min(...c), canto_max: Math.max(...c) };
}

if (typeof module !== "undefined") module.exports = { criarGerador, amostrarUniforme, cantosDaFaixa, percentil, resumirAmostras, monteCarlo };
