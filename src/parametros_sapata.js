// parametros_sapata.js – borracha da sapata do pêndulo: FAIXAS NORMATIVAS (derivadas) e modelo viscoelástico.
// Único lugar onde estas faixas são definidas; usado por pendulo.js, atrito_psd.js e incerteza.js.
//
// FAIXA NORMATIVA (derivada): valor restringido pela especificação da borracha da sapata.
// Fonte: EN 13036-4, Tabela 1 (borracha 55/57), conferida em duas reproduções; conferir no texto vigente. Valores usados:
//   dureza 55 ± 5 (Shore A / IRHD) e resiliência de 66 a 73 % a 20 °C; a tabela de 0 a 40 °C entra na seção 4.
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
// 3) Zener de UM RAMO (modelo da versão 1.6, mantido só para comparação; o padrão é o fracionário da seção 4).
//    Sólido linear padrão, um termo de uma série de Prony:
//        E*(ω) = E0 + Σ_i E_i · iωτ_i / (1 + iωτ_i)
//    Para um termo, com r = E∞/E0 (E∞ = E0 + E_1):  tan δ(ω) = (r − 1)·x / (1 + r·x²),  x = ωτ,
//    com pico (r − 1)/(2·√r) em x = 1/√r. τ é calibrado para tan δ(2π·f_reb) cair no valor da faixa (raiz de
//    baixa frequência, x < 1/√r) e E(ω → 0) = E0 é o módulo de Gent. A razão r é SUPOSTA (ordem de grandeza de
//    curvas-mestras de SBR/NR na região de transição). A extrapolação a kHz é o ponto mais incerto do modelo:
//    com ele o atrito absoluto muda várias vezes com r, e ele não reproduz a tabela de 0 a 40 °C da norma.
// Temperatura do ensaio: fixa em 20 °C. O SRT usado na comparação já vem corrigido para a temperatura de referência
// pela norma (informação do autor dos dados). A WLF (seção 4) só serve para ler a tabela da norma: fator_wlf = 1.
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
  razao: 10,                                             // SUPOSTO: E∞ / E0 do Zener de um ramo (comparação)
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

// Zener de um ramo (modelo anterior, mantido para comparação): { E0, termos: [{E, tau}], tan, f_reb, razao }.
function borrachaZener1(o) {
  const p = { E_MPa: E_PADRAO_MPA, tan_delta: TAN_PADRAO, f_reb_Hz: SAPATA.f_reb_Hz, razao: SAPATA.razao, ...o };
  const tau = tauZener(p.tan_delta, p.f_reb_Hz, p.razao);
  if (tau === null) throw new Error("tan δ pedido acima do pico do Zener para esta razão E∞/E0");
  return { modelo: "zener1", E0: p.E_MPa, termos: tau > 0 ? [{ E: (p.razao - 1) * p.E_MPa, tau }] : [], tan: p.tan_delta,
    f_reb_Hz: p.f_reb_Hz, razao: p.razao, tau };
}

// ---------------------------------------------------------------------------------------------------------------
// 4) Zener FRACIONÁRIO (Cole–Cole) calibrado com a TABELA INTEIRA de resiliência da norma (padrão desde a v. atual).
//        E*(ω) = E0 + (E∞ − E0) · z / (1 + z),   z = (iωτ0)^α
//    E0 = Gent; E∞ = plateau vítreo (4,3 GPa, lido na curva DMA de uma sapata de pêndulo em Xiao et al. 2023,
//    Int. J. Pavement Eng. 24(2), doi 10.1080/10298436.2022.2027415; o resultado quase não muda entre E∞/E0 = 300
//    e 1500). α e τ0 são ajustados aos cinco pontos da tabela (0 a 40 °C), levados à frequência equivalente a
//    20 °C pela WLF universal (C1 = 17,44; C2 = 51,6 K, referidas a Tg, SUPOSTA):
//        f_eq(T) = f_reb · 10^(log aT(T) − log aT(20 °C)),   log aT(T) = −C1·(T − Tg) / (C2 + T − Tg)
//    O Zener de um ramo não reproduz a tabela (cresce ∝ f no flanco de baixa frequência; a tabela mostra
//    tan δ ∝ f^0,15–0,25). Para o resto do simulador o modelo vira uma série de Prony (seção 5).
// 5) Série de Prony equivalente: τ_j fixos (2 por década, de 1e-9 a 10 s); pesos iniciais pela distribuição de
//    Cole–Cole, H(s) = ΔE·sin(απ) / [2π·(cosh(α·s) + cos(απ))], s = ln(τ/τ0); depois mínimos quadrados não
//    negativos contra E′ e E″ exatos (erro relativo) de 0,01 Hz a 10 MHz.
// Fonte da tabela: EN 13036-4 (Tabela 1, borracha 55/57), igual à da borracha TRL; reproduzida nos manuais do
// pêndulo (p. ex. Impact AG190, DIT/SA TP345). Conferir no texto vigente da norma.
const TABELA_RESILIENCIA = {
  T_C: [0, 10, 20, 30, 40],
  min: [0.43, 0.58, 0.66, 0.71, 0.74],
  max: [0.49, 0.65, 0.73, 0.77, 0.79],
};
const FRACIONARIO = { E_inf_MPa: 4300, tg_C: -55, faixa_tg_C: [-70, -40], C1: 17.44, C2: 51.6, por_decada: 2, lt_min: -9, lt_max: 3 };

function logAT(T, tg) { return -FRACIONARIO.C1 * (T - tg) / (FRACIONARIO.C2 + T - tg); }
function freqEquivalente(T, f_reb, tg) { return f_reb * Math.pow(10, logAT(T, tg) - logAT(SAPATA.temperatura_C, tg)); }

// Posição s ∈ [0, 1] na faixa de resiliência a partir do tan δ a 20 °C (s = 0: R mínimo, mais perda).
function posicaoNaFaixa(tan20) {
  const R = resilienciaDeTanDelta(tan20), i = TABELA_RESILIENCIA.T_C.indexOf(SAPATA.temperatura_C);
  return (R - TABELA_RESILIENCIA.min[i]) / (TABELA_RESILIENCIA.max[i] - TABELA_RESILIENCIA.min[i]);
}
// Pontos da norma para um tan δ a 20 °C: [{ T, R, tan }], cada temperatura na mesma posição relativa da sua faixa.
function pontosDaNorma(tan20) {
  const s = posicaoNaFaixa(tan20), t = TABELA_RESILIENCIA;
  return t.T_C.map((T, i) => { const R = t.min[i] + s * (t.max[i] - t.min[i]); return { T, R, tan: tanDeltaDaResiliencia(R) }; });
}

function moduloFracionario(omega, p) {
  if (!(omega > 0)) return { re: p.E0, im: 0 };
  const m = Math.pow(omega * p.tau0, p.alpha), a = p.alpha * Math.PI / 2;
  const zr = m * Math.cos(a), zi = m * Math.sin(a), dr = 1 + zr, d2 = dr * dr + zi * zi;   // z / (1 + z)
  const fr = (zr * dr + zi * zi) / d2, fi = zi / d2, dE = p.E_inf - p.E0;
  return { re: p.E0 + dE * fr, im: dE * fi };
}

// Ajuste de α e log10 τ0 aos pontos: grade e dois refinos (determinístico). Erro = RMS de ln(tan modelo / tan norma).
function ajustarFracionario(E0, E_inf, pontos, f_reb, tg) {
  const w = pontos.map((p) => 2 * Math.PI * freqEquivalente(p.T, f_reb, tg)), alvo = pontos.map((p) => Math.log(p.tan));
  const erro = (alpha, lt) => {
    const q = { E0, E_inf, alpha, tau0: Math.pow(10, lt) };
    let s = 0;
    for (let i = 0; i < w.length; i++) { const e = moduloFracionario(w[i], q), d = Math.log(e.im / e.re) - alvo[i]; s += d * d; }
    return Math.sqrt(s / w.length);
  };
  let best = { e: Infinity, a: 0.3, lt: -10 }, da = 0.01, dl = 0.1, aLo = 0.05, aHi = 0.95, lLo = -22, lHi = 0;
  for (let rodada = 0; rodada < 3; rodada++) {
    for (let a = aLo; a <= aHi + 1e-12; a += da) for (let lt = lLo; lt <= lHi + 1e-12; lt += dl) {
      const e = erro(a, lt);
      if (e < best.e) best = { e, a, lt };
    }
    aLo = Math.max(0.02, best.a - 2 * da); aHi = Math.min(0.98, best.a + 2 * da); lLo = best.lt - 2 * dl; lHi = best.lt + 2 * dl;
    da /= 10; dl /= 10;
  }
  return { alpha: best.a, tau0: Math.pow(10, best.lt), erro_rms_log: best.e };
}

// Mínimos quadrados não negativos por descida coordenada nas equações normais (problema convexo, poucas variáveis).
function nnls(A, b, x0, voltas) {
  const n = x0.length, m = b.length, Q = [], g = new Float64Array(n), x = Float64Array.from(x0);
  for (let i = 0; i < n; i++) { Q.push(new Float64Array(n)); for (let k = 0; k < m; k++) g[i] += A[k][i] * b[k]; }
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { let s = 0; for (let k = 0; k < m; k++) s += A[k][i] * A[k][j]; Q[i][j] = Q[j][i] = s; }
  for (let v = 0; v < (voltas || 3000); v++) {
    for (let i = 0; i < n; i++) {
      let r = -g[i];
      for (let j = 0; j < n; j++) r += Q[i][j] * x[j];
      if (Q[i][i] > 0) x[i] = Math.max(0, x[i] - r / Q[i][i]);
    }
  }
  return x;
}

function pronyDoFracionario(p, opcoes) {
  const o = { por_decada: FRACIONARIO.por_decada, lt_min: FRACIONARIO.lt_min, lt_max: FRACIONARIO.lt_max, ...opcoes };
  const n = Math.round((o.lt_max - o.lt_min) * o.por_decada) + 1, dln = Math.LN10 / o.por_decada, dE = p.E_inf - p.E0;
  const taus = [], E = [];
  for (let j = 0; j < n; j++) {
    const tau = Math.pow(10, o.lt_min + j / o.por_decada), s = Math.log(tau / p.tau0);
    taus.push(tau); E.push(dE * Math.sin(p.alpha * Math.PI) / (2 * Math.PI * (Math.cosh(p.alpha * s) + Math.cos(p.alpha * Math.PI))) * dln);
  }
  // escala: E_j = c_j·E_inicial_j (c ≥ 0) melhora o condicionamento
  const A = [], b = [];
  for (let lf = -3; lf <= 7 + 1e-9; lf += 0.125) {
    const w = 2 * Math.PI * Math.pow(10, lf), ex = moduloFracionario(w, p), lr = [], li = [];
    for (let j = 0; j < n; j++) { const x = w * taus[j], d = 1 + x * x; lr.push(E[j] * x * x / d / ex.re); li.push(E[j] * x / d / ex.im); }
    A.push(lr); b.push((ex.re - p.E0) / ex.re); A.push(li); b.push(1);
  }
  const c = nnls(A, b, new Array(n).fill(1));
  return taus.map((tau, j) => ({ E: E[j] * c[j], tau })).filter((t) => t.E > 0);
}

// Borracha da sapata (padrão): Zener fracionário calibrado na tabela da norma, entregue como série de Prony.
// o: { E_MPa, tan_delta (a 20 °C, em f_reb), f_reb_Hz, tg_C, E_inf_MPa, modelo: "fracionario" | "zener1", razao }.
// Devolve { modelo, E0, termos: [{E, tau}], tan, f_reb_Hz, tg_C, E_inf_MPa, alpha, tau0, erro_rms_log, pontos }.
const cacheSapata = new Map();
function borrachaSapata(o) {
  if (o && o.modelo === "zener1") return borrachaZener1(o);
  const p = { E_MPa: E_PADRAO_MPA, tan_delta: TAN_PADRAO, f_reb_Hz: SAPATA.f_reb_Hz, tg_C: FRACIONARIO.tg_C, E_inf_MPa: FRACIONARIO.E_inf_MPa, ...o };
  const chave = [p.E_MPa, p.tan_delta, p.f_reb_Hz, p.tg_C, p.E_inf_MPa].join("|");
  if (cacheSapata.has(chave)) return cacheSapata.get(chave);
  const pontos = pontosDaNorma(p.tan_delta), aj = ajustarFracionario(p.E_MPa, p.E_inf_MPa, pontos, p.f_reb_Hz, p.tg_C);
  const frac = { E0: p.E_MPa, E_inf: p.E_inf_MPa, alpha: aj.alpha, tau0: aj.tau0 };
  const termos = pronyDoFracionario(frac);
  const r = { modelo: "fracionario", E0: p.E_MPa, termos, tan: p.tan_delta, f_reb_Hz: p.f_reb_Hz, tg_C: p.tg_C, E_inf_MPa: p.E_inf_MPa,
    alpha: aj.alpha, tau0: aj.tau0, erro_rms_log: aj.erro_rms_log,
    pontos: pontos.map((q) => { const f = freqEquivalente(q.T, p.f_reb_Hz, p.tg_C); return { ...q, f_eq_Hz: f, tan_modelo: tanDeltaProny(2 * Math.PI * f, p.E_MPa, termos) }; }) };
  if (cacheSapata.size > 200) cacheSapata.clear();
  cacheSapata.set(chave, r);
  return r;
}

if (typeof module !== "undefined") {
  module.exports = { SAPATA, FAIXA_E_MPA, FAIXA_TAN, E_PADRAO_MPA, TAN_PADRAO, moduloGent, tanDeltaDaResiliencia, resilienciaDeTanDelta,
    moduloProny, tanDeltaProny, tauZener, borrachaSapata, borrachaZener1, TABELA_RESILIENCIA, FRACIONARIO, logAT, freqEquivalente,
    posicaoNaFaixa, pontosDaNorma, moduloFracionario, ajustarFracionario, pronyDoFracionario, nnls };
}
