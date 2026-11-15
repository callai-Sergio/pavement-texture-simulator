// psd.js – espectro de potência (PSD) de uma superfície e expoente de Hurst (funções puras; também rodam no Node).
// Usa criarFFT2D de contato.js.
//
// Convenção de Persson: C(q) = (1/(2π)²) ∫ d²x ⟨h(x)·h(0)⟩ e^(−i q·x), de modo que a variância é
//     σ² = ∫ d²q C(q)   ( = 2π ∫ q·C(q) dq para superfície isotrópica).
// Na malha (N_x × N_y pontos, passos Δx, Δy, lados L = N·Δ), com ĥ = FFT 2D das alturas:
//     C(q_x, q_y) = Δx·Δy / (4π²·N_x·N_y) · |ĥ|² / ⟨w²⟩,     Δq_x = 2π/L_x,  Δq_y = 2π/L_y,
// e Σ C·Δq_x·Δq_y = variância (Parseval; exato sem janela, ⟨w²⟩ = 1).
// Passos: (1) falhas de leitura (NaN) trocadas pela média; (2) plano de mínimos quadrados removido; (3) janela de
// Hann 2D (opcional; ⟨w²⟩ compensa a perda de energia); (4) preenchimento com zeros até potências de 2 (não altera
// a soma, só interpola o espectro); (5) FFT 2D; (6) média radial em faixas logarítmicas de |q|.
// Superfície autoafim com expoente de Hurst H: C(q) ∝ q^(−2(H+1)); H sai da inclinação de log C × log q.
// Sq aqui é o desvio-padrão das alturas depois de removido o plano.
"use strict";

function proximaPotencia2(n) { let p = 1; while (p < n) p <<= 1; return p; }

// Remove o plano de mínimos quadrados (no lugar); devolve { a, bx, by } (z ≈ a + bx·i + by·j, índices centrados).
function removerPlano(z, nx, ny) {
  let sz = 0, sxz = 0, syz = 0;
  const cx = (nx - 1) / 2, cy = (ny - 1) / 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = z[j * nx + i]; sz += v; sxz += (i - cx) * v; syz += (j - cy) * v; }
  const n = nx * ny, sxx = n * (nx * nx - 1) / 12, syy = n * (ny * ny - 1) / 12;
  const a = sz / n, bx = sxx > 0 ? sxz / sxx : 0, by = syy > 0 ? syz / syy : 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] -= a + bx * (i - cx) + by * (j - cy);
  return { a, bx, by };
}

// PSD 2D. z: alturas (mm), ny × nx; dx, dy (mm). opcoes: { janela: "hann" | "nenhuma", plano: true }.
// Devolve { C (Float64Array NY × NX, ordem da FFT), NX, NY, dqx, dqy, variancia, sq, falhas }.
function psd2D(z, nx, ny, dx, dy, opcoes) {
  const o = { janela: "hann", plano: true, ...opcoes }, n = nx * ny, h = new Float64Array(n);
  let soma = 0, bons = 0;
  for (let i = 0; i < n; i++) if (isFinite(z[i])) { soma += z[i]; bons++; }
  const media = bons ? soma / bons : 0;
  for (let i = 0; i < n; i++) h[i] = isFinite(z[i]) ? z[i] : media;
  if (o.plano) removerPlano(h, nx, ny); else for (let i = 0; i < n; i++) h[i] -= media;
  let variancia = 0;
  for (let i = 0; i < n; i++) variancia += h[i] * h[i];
  variancia /= n;
  let w2 = 1;
  if (o.janela === "hann") {
    const wx = new Float64Array(nx), wy = new Float64Array(ny);
    for (let i = 0; i < nx; i++) wx[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / nx);
    for (let j = 0; j < ny; j++) wy[j] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (j + 0.5) / ny);
    w2 = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const w = wx[i] * wy[j]; h[j * nx + i] *= w; w2 += w * w; }
    w2 /= n;
  }
  const NX = proximaPotencia2(nx), NY = proximaPotencia2(ny), re = new Float64Array(NX * NY), im = new Float64Array(NX * NY);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) re[j * NX + i] = h[j * nx + i];
  criarFFT2D(NY, NX)(re, im, false);
  // Com zeros até NX × NY o espectro é amostrado em Δq = 2π/(N·Δ): Σ C·Δq_x·Δq_y continua igual à variância.
  const dqx = 2 * Math.PI / (NX * dx), dqy = 2 * Math.PI / (NY * dy), k = dx * dy / (4 * Math.PI * Math.PI * nx * ny * w2);
  const C = new Float64Array(NX * NY);
  for (let i = 0; i < C.length; i++) C[i] = k * (re[i] * re[i] + im[i] * im[i]);
  return { C, NX, NY, dqx, dqy, variancia, sq: Math.sqrt(variancia), falhas: 1 - bons / n };
}

// Média radial em 'faixas' faixas logarítmicas de |q| entre q_min (maior comprimento de onda da malha) e Nyquist.
// Devolve { q (centro geométrico, 1/mm), C (mm⁴), n (células por faixa) }, só faixas com células.
function psdRadial(P, dx, dy, faixas) {
  const nb = faixas || 40, { C, NX, NY, dqx, dqy } = P;
  const qmax = Math.PI / Math.max(dx, dy);                  // Nyquist da direção mais grossa
  const q0 = Math.max(dqx, dqy) * 1.5, lq0 = Math.log(q0), passo = (Math.log(qmax) - lq0) / nb;
  const soma = new Float64Array(nb), cont = new Float64Array(nb);
  for (let j = 0; j < NY; j++) {
    const qy = (j <= NY / 2 ? j : j - NY) * dqy;
    for (let i = 0; i < NX; i++) {
      const qx = (i <= NX / 2 ? i : i - NX) * dqx, q = Math.hypot(qx, qy);
      if (q < q0 || q >= qmax) continue;
      const b = Math.min(nb - 1, Math.floor((Math.log(q) - lq0) / passo));
      soma[b] += C[j * NX + i]; cont[b]++;
    }
  }
  const q = [], c = [], n = [];
  for (let b = 0; b < nb; b++) if (cont[b] > 0) { q.push(Math.exp(lq0 + (b + 0.5) * passo)); c.push(soma[b] / cont[b]); n.push(cont[b]); }
  return { q, C: c, n, qmin: q0, qmax };
}

// Hurst pela reta de mínimos quadrados de log C × log q nas faixas com q_a ≤ q ≤ q_b: C ∝ q^(−2(H+1)).
function hurstDoPSD(R, q_a, q_b) {
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < R.q.length; i++) {
    if (R.q[i] < (q_a || 0) || R.q[i] > (q_b || Infinity) || !(R.C[i] > 0)) continue;
    const x = Math.log(R.q[i]), y = Math.log(R.C[i]);
    n++; sx += x; sy += y; sxx += x * x; sxy += x * y;
  }
  if (n < 3) return { H: NaN, inclinacao: NaN, C0: NaN, n };
  const b = (sxy - sx * sy / n) / (sxx - sx * sx / n), a = (sy - b * sx) / n;
  return { H: -b / 2 - 1, inclinacao: b, C0: Math.exp(a), n };                // C(q) ≈ C0·q^inclinacao
}

// Anisotropia: em cada faixa logarítmica de |q|, razão entre o C médio no setor ao longo de x (|q_x| > |q_y|) e o do
// setor ao longo de y; devolve a média geométrica das faixas. 1 = isotrópica. Comparar médias na mesma faixa de |q|
// evita o viés de um recorte retangular (o lado comprido tem mais modos de onda longa).
function anisotropiaDoPSD(P, dx, dy, faixas) {
  const nb = faixas || 12, { C, NX, NY, dqx, dqy } = P, qmax = Math.PI / Math.max(dx, dy), q0 = Math.max(dqx, dqy) * 1.5;
  const lq0 = Math.log(q0), passo = (Math.log(qmax) - lq0) / nb;
  const sx = new Float64Array(nb), sy = new Float64Array(nb), cx = new Float64Array(nb), cy = new Float64Array(nb);
  for (let j = 0; j < NY; j++) {
    const qy = (j <= NY / 2 ? j : j - NY) * dqy;
    for (let i = 0; i < NX; i++) {
      const qx = (i <= NX / 2 ? i : i - NX) * dqx, q = Math.hypot(qx, qy);
      if (q < q0 || q >= qmax) continue;
      const b = Math.min(nb - 1, Math.floor((Math.log(q) - lq0) / passo));
      if (Math.abs(qx) > Math.abs(qy)) { sx[b] += C[j * NX + i]; cx[b]++; } else if (Math.abs(qy) > Math.abs(qx)) { sy[b] += C[j * NX + i]; cy[b]++; }
    }
  }
  let soma = 0, n = 0;
  for (let b = 0; b < nb; b++) if (cx[b] > 2 && cy[b] > 2 && sx[b] > 0 && sy[b] > 0) { soma += Math.log((sx[b] / cx[b]) / (sy[b] / cy[b])); n++; }
  return n ? Math.exp(soma / n) : NaN;
}

// Tudo de uma vez para uma superfície: { q, C, hurst, C0, inclinacao, sq, anisotropia, falhas, qmin, qmax }.
function resumirPSD(z, nx, ny, dx, dy, opcoes) {
  const P = psd2D(z, nx, ny, dx, dy, opcoes), R = psdRadial(P, dx, dy, opcoes && opcoes.faixas), h = hurstDoPSD(R, opcoes && opcoes.q_a, opcoes && opcoes.q_b);
  return { q: R.q, C: R.C, hurst: h.H, C0: h.C0, inclinacao: h.inclinacao, sq: P.sq, anisotropia: anisotropiaDoPSD(P, dx, dy), falhas: P.falhas, qmin: R.qmin, qmax: R.qmax };
}

if (typeof module !== "undefined") {
  var criarFFT2D = require("./contato.js").criarFFT2D;   // no navegador vem de contato.js
  module.exports = { psd2D, psdRadial, hurstDoPSD, anisotropiaDoPSD, resumirPSD, removerPlano, proximaPotencia2 };
}
