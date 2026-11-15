// parametros_sapata.js – borracha da sapata do pêndulo: FAIXAS NORMATIVAS (derivadas) e modelo viscoelástico.
// Único lugar onde estas faixas são definidas; usado por pendulo.js, atrito_psd.js e incerteza.js.
//
// FAIXA NORMATIVA (derivada): valor restringido pela especificação da borracha da sapata, a 20 °C.
// Fonte da especificação: A CONFERIR NO TEXTO VIGENTE (EN 13036-4 / ASTM E303). Valores usados:
//   dureza 55 ± 5 (Shore A / IRHD) e resiliência de 66 a 73 % a 20 °C.
//
// 1) Módulo quase estático pela relação de Gent (1958) entre dureza Shore A (S) e módulo de Young:
//        E = 0,0981·(56 + 7,62336·S) / (0,137505·(254 − 2,54·S))   [MPa]
//    S = 50 / 55 / 60  →  E ≈ 2,46 / 2,97 / 3,61 MPa.   Faixa: 2,5 a 3,6 MPa; padrão = centro (S = 55).
// 2) tan δ pela resiliência de rebote R (fração da energia devolvida). Num meio ciclo de um oscilador com
//    amortecimento pequeno a energia perdida é ≈ π·tan δ, logo
//        R ≈ exp(−π·tan δ)   ⇔   tan δ ≈ −ln(R) / π
//    R = 73 % → 0,100;  R = 66 % → 0,132.   Faixa: 0,10 a 0,13.
//    Vale NA FREQUÊNCIA DO ENSAIO DE RESILIÊNCIA (f_reb, SUPOSTA e ajustável: o contato do rebote dura alguns
//    milissegundos, dezenas de Hz), NÃO nas frequências de kHz do deslizamento.
// 3) Dependência com a frequência: SUPOSTA. Sólido linear padrão (Zener), um termo de uma série de Prony:
//        E*(ω) = E0 + Σ_i E_i · iωτ_i / (1 + iωτ_i)
//    Para um termo, com r = E∞/E0 (E∞ = E0 + E_1):  tan δ(ω) = (r − 1)·x / (1 + r·x²),  x = ωτ,
//    com pico (r − 1)/(2·√r) em x = 1/√r. τ é calibrado para tan δ(2π·f_reb) cair no valor da faixa (raiz de
//    baixa frequência, x < 1/√r) e E(ω → 0) = E0 é o módulo de Gent. A razão r é SUPOSTA (ordem de grandeza de
//    curvas-mestras de SBR/NR na região de transição). A extrapolação a kHz é o ponto mais incerto do modelo:
//    sem ensaio dinâmico (DMA) da borracha da sapata, não há como restringi-la.
// Temperatura: fixa em 20 °C. O SRT usado na comparação já vem corrigido para a temperatura de referência pela
// norma (informação do autor dos dados). Não há deslocamento tempo–temperatura (WLF) neste modelo: fator = 1.
"use strict";

function moduloGent(shoreA) { return 0.0981 * (56 + 7.62336 * shoreA) / (0.137505 * (254 - 2.54 * shoreA)); }
function tanDeltaDaResiliencia(R) { return -Math.log(R) / Math.PI; }
function resilienciaDeTanDelta(tan) { return Math.exp(-Math.PI * tan); }

const SAPATA = {
  temperatura_C: 20,
  shore: [50, 55, 60],                                   // mínimo, centro, máximo
  resiliencia: [0.66, 0.73],
  fonte: "a conferir no texto vigente (EN 13036-4 / ASTM E303)",
  f_reb_Hz: 30,                                          // SUPOSTO: frequência equivalente do ensaio de resiliência
  razao: 10,                                             // SUPOSTO: E∞ / E0 do termo de Zener
  fator_wlf: 1,                                          // sem deslocamento de temperatura nesta versão
};
const FAIXA_E_MPA = [moduloGent(SAPATA.shore[0]), moduloGent(SAPATA.shore[2])];
const FAIXA_TAN = [tanDeltaDaResiliencia(SAPATA.resiliencia[1]), tanDeltaDaResiliencia(SAPATA.resiliencia[0])];
const E_PADRAO_MPA = moduloGent(SAPATA.shore[1]);
const TAN_PADRAO = 0.5 * (FAIXA_TAN[0] + FAIXA_TAN[1]);

// Módulo complexo de uma série de Prony: { re, im } em MPa. termos = [{ E, tau }]. Zener = um termo.
function moduloProny(omega, E0, termos) {
  let re = E0, im = 0;
  for (const m of termos) { const x = omega * m.tau, d = 1 + x * x; re += m.E * x * x / d; im += m.E * x / d; }
  return { re, im };
}
function tanDeltaProny(omega, E0, termos) { const e = moduloProny(omega, E0, termos); return e.im / e.re; }

// τ do Zener para tan δ(2π·f_reb) = tan_alvo, dado r = E∞/E0 (raiz de baixa frequência). null se o alvo passa do pico.
function tauZener(tan_alvo, f_reb_Hz, razao) {
  const r = razao, t = tan_alvo, disc = (r - 1) * (r - 1) - 4 * r * t * t;
  if (!(r > 1) || disc < 0) return null;
  if (t <= 0) return 0;
  const x = ((r - 1) - Math.sqrt(disc)) / (2 * r * t);
  return x / (2 * Math.PI * f_reb_Hz);
}

// Borracha da sapata como Zener calibrado: { E0, termos: [{E, tau}], tan, f_reb, razao }.
function borrachaSapata(o) {
  const p = { E_MPa: E_PADRAO_MPA, tan_delta: TAN_PADRAO, f_reb_Hz: SAPATA.f_reb_Hz, razao: SAPATA.razao, ...o };
  const tau = tauZener(p.tan_delta, p.f_reb_Hz, p.razao);
  if (tau === null) throw new Error("tan δ pedido acima do pico do Zener para esta razão E∞/E0");
  return { E0: p.E_MPa, termos: tau > 0 ? [{ E: (p.razao - 1) * p.E_MPa, tau }] : [], tan: p.tan_delta, f_reb_Hz: p.f_reb_Hz, razao: p.razao, tau };
}

if (typeof module !== "undefined") {
  module.exports = { SAPATA, FAIXA_E_MPA, FAIXA_TAN, E_PADRAO_MPA, TAN_PADRAO, moduloGent, tanDeltaDaResiliencia, resilienciaDeTanDelta,
    moduloProny, tanDeltaProny, tauZener, borrachaSapata };
}
