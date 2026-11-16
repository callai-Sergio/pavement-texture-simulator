// atrito_psd.js – atrito de histerese da borracha pela teoria de Persson (2001) a partir do espectro de potência C(q)
// (funções puras; também rodam no Node). NÃO VALIDADO CONTRA MEDIÇÃO; NÃO PREVÊ O SRT.
//
// Persson, J. Chem. Phys. 115, 3840 (2001). Bloco de borracha com módulo complexo E(ω), deslizando a velocidade v sob
// pressão nominal σ0 sobre uma superfície rugosa isotrópica com espectro C(q) (convenção: σ² = ∫ d²q C):
//     μ = ½ ∫_{q0}^{q1} dq q³ C(q) P(q) ∫_0^{2π} dφ cos φ · Im[ E(q v cos φ) / ((1 − ν²) σ0) ]
//     P(q) = erf( 1 / (2 √G(q)) )                       (fração de área em contato vista até a escala q)
//     G(q) = ⅛ ∫_{q0}^{q} dq′ q′³ C(q′) ∫_0^{2π} dφ | E(q′ v cos φ) / ((1 − ν²) σ0) |²
// Como Im E é ímpar e |E| é par em ω, as integrais em φ valem 4 ∫_0^{π/2}.
// Cada faixa de q contribui com a perda da borracha na frequência ω = q·v: o gráfico de μ acumulado × q mostra quais
// comprimentos de onda mandam.
// C(q): tabela (q, C) medida, interpolada em log–log; acima do último q medido, EXTRAPOLADA pela lei de potência
// C0·q^(−2(H+1)) ancorada no último ponto, até o corte q1 (SUPOSTO: o resultado cresce com q1).
// Efeito de selamento (Persson, Tartaglino, Albohr, Tosatti, Phys. Rev. B 71, 035428, 2005): no molhado, a borracha
// sela as poças e a água presa alisa a superfície que a borracha "vê". Aqui: as poças fechadas do modo "água retida"
// (priority-flood) são preenchidas, C(q) é recalculado na superfície preenchida e μ é refeito com esse espectro.
"use strict";

// Espectro como função: interpola a tabela em log–log; fora dela, lei de potência (antes: constante = primeiro valor).
function criarEspectro(q, C, hurst) {
  const n = q.length, lq = q.map(Math.log), lc = C.map((v) => Math.log(Math.max(v, 1e-300)));
  const incl = -2 * ((isFinite(hurst) ? hurst : 0.8) + 1);
  const f = (x) => {
    if (x <= q[0]) return C[0];
    if (x >= q[n - 1]) return C[n - 1] * Math.pow(x / q[n - 1], incl);
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (q[m] <= x) a = m; else b = m; }
    const t = (Math.log(x) - lq[a]) / (lq[b] - lq[a]);
    return Math.exp(lc[a] + t * (lc[b] - lc[a]));
  };
  f.q_medido = q[n - 1]; f.q0 = q[0];
  return f;
}

// o: { espectro: f(q) [mm⁴], q0, q1 [1/mm], v_mm_s, sigma0_MPa, nu, modulo: (ω) → { re, im } [MPa], n_q, n_phi }
// Devolve { mu, area (P em q1), q: [], mu_acumulado: [], P: [], G: [] }.
function atritoPersson(o) {
  const nq = o.n_q || 240, nphi = o.n_phi || 48, nu = o.nu === undefined ? 0.5 : o.nu, den = (1 - nu * nu) * o.sigma0_MPa;
  const lq0 = Math.log(o.q0), dl = (Math.log(o.q1) - lq0) / (nq - 1);
  const q = new Float64Array(nq), fmu = new Float64Array(nq), fG = new Float64Array(nq);
  for (let i = 0; i < nq; i++) {
    const qi = Math.exp(lq0 + i * dl), w = qi * o.v_mm_s;
    let sIm = 0, sAbs = 0;
    for (let k = 0; k < nphi; k++) {                                   // ponto médio em 0..π/2, vezes 4
      const phi = (k + 0.5) * Math.PI / (2 * nphi), c = Math.cos(phi), E = o.modulo(w * c);
      sIm += c * E.im; sAbs += E.re * E.re + E.im * E.im;
    }
    const dphi = Math.PI / (2 * nphi), q3C = qi * qi * qi * o.espectro(qi);
    q[i] = qi;
    fmu[i] = q3C * 4 * sIm * dphi / den;                               // integrando de μ sem o P(q) e sem o ½
    fG[i] = q3C * 4 * sAbs * dphi / (den * den) / 8;
  }
  // Integrais em q com dq = q·d(ln q), trapézios.
  const G = new Float64Array(nq), P = new Float64Array(nq), ac = new Float64Array(nq);
  P[0] = 1;
  for (let i = 1; i < nq; i++) {
    G[i] = G[i - 1] + 0.5 * (fG[i] * q[i] + fG[i - 1] * q[i - 1]) * dl;
    P[i] = G[i] > 0 ? erf(1 / (2 * Math.sqrt(G[i]))) : 1;
  }
  for (let i = 1; i < nq; i++) ac[i] = ac[i - 1] + 0.25 * (fmu[i] * P[i] * q[i] + fmu[i - 1] * P[i - 1] * q[i - 1]) * dl;
  return { mu: ac[nq - 1], area: P[nq - 1], q: Array.from(q), mu_acumulado: Array.from(ac), P: Array.from(P), G: Array.from(G) };
}

// Espectro 2D isotrópico a partir do espectro 1D de perfis (o que o TextureLab mede no sentido da via, sem filtro).
// Para superfície isotrópica, C1D(q) = ∫ dq_y C2D(√(q² + q_y²)) (C1D de dois lados, ∫ C1D dq = variância). Se, em torno
// de q, C2D ∝ q^(−2(H+1)), então C1D ∝ q^(−(1+2H)) e
//     C2D(q) = C1D(q) / ( q · √π · Γ(H + ½) / Γ(H + 1) ),      H = (−s − 1)/2,  s = d ln C1D / d ln q  (inclinação local).
// Exata para lei de potência; aproximação de lei de potência local onde o espectro se curva (erro medido em teste).
function lnGama(x) {                                         // Lanczos (g = 7, n = 9)
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGama(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function espectro2DDe1D(q, C1) {
  const n = q.length, lq = q.map(Math.log), lc = C1.map((v) => Math.log(Math.max(v, 1e-300))), C2 = new Array(n), H = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);              // inclinação local por mínimos quadrados em 5 pontos
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let k = a; k <= b; k++) { sx += lq[k]; sy += lc[k]; sxx += lq[k] * lq[k]; sxy += lq[k] * lc[k]; }
    const m = b - a + 1, s = (sxy - sx * sy / m) / (sxx - sx * sx / m);
    H[i] = Math.min(Math.max((-s - 1) / 2, -0.4), 2);                     // Γ(H + ½) exige H > −½
    C2[i] = C1[i] / (q[i] * Math.sqrt(Math.PI) * Math.exp(lnGama(H[i] + 0.5) - lnGama(H[i] + 1)));
  }
  return { q: Array.from(q), C: C2, H_local: H };
}

// Função erro (Abramowitz & Stegun 7.1.26, erro < 1,5·10⁻⁷).
function erf(x) {
  const s = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
}

if (typeof module !== "undefined") module.exports = { criarEspectro, atritoPersson, erf, espectro2DDe1D, lnGama };
