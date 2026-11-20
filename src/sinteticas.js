// sinteticas.js – superfícies sintéticas com o mesmo espectro de um recorte real (o "gêmeo sintético"), como no
// estudo estudos/sinteticas: S2 = fases aleatórias (superfície gaussiana com exatamente o mesmo espectro);
// S3 = IAAFT (Schreiber & Schmitz 1996): mesmo espectro (aprox.) e exatamente as mesmas alturas.
// Passos: falhas → média; plano de mínimos quadrados removido; componente periódica de Moisan (J. Math. Imaging Vis.
// 39, 2011), para as bordas do recorte não criarem a cruz no espectro; |FFT| guardado; fases de um ruído branco
// (semente fixa, a mesma superfície a cada vez); IAAFT alterna espectro e alturas até estabilizar.
// Funções puras (também rodam no Node). Usa planoFFT/fft1 de contato.js e removerPlano de psd.js.
"use strict";

// FFT 1D de tamanho qualquer, no lugar, sobre (off, off + salto, …). Sem escala na inversa (como fft1).
// Potência de 2: radix 2 direto. Senão Bluestein: x_j·k = (j² + k² − (k − j)²)/2 vira uma convolução, feita com
// FFT radix 2 de tamanho m ≥ 2n − 1.
function criarFFTQualquer(n) {
  if ((n & (n - 1)) === 0) {
    const P = planoFFT(n), br = new Float64Array(n), bi = new Float64Array(n);
    return (re, im, off, salto, inversa) => fft1(P, re, im, off, salto, inversa, br, bi);
  }
  let m = 1;
  while (m < 2 * n - 1) m <<= 1;
  const P = planoFFT(m), wr = new Float64Array(n), wi = new Float64Array(n);
  for (let k = 0; k < n; k++) { const a = Math.PI * ((k * k) % (2 * n)) / n; wr[k] = Math.cos(a); wi[k] = Math.sin(a); }   // e^{+iπk²/n}
  const Br = new Float64Array(m), Bi = new Float64Array(m), tr = new Float64Array(m), ti = new Float64Array(m);
  for (let k = 0; k < n; k++) { Br[k] = wr[k]; Bi[k] = wi[k]; if (k) { Br[m - k] = wr[k]; Bi[m - k] = wi[k]; } }
  fft1(P, Br, Bi, 0, 1, false, tr, ti);                 // b simétrico ⇒ FFT(b̄) = conj(FFT(b)): serve às duas direções
  const ar = new Float64Array(m), ai = new Float64Array(m);
  return function (re, im, off, salto, inversa) {
    const s = inversa ? 1 : -1;                          // direta: a_j = x_j e^{−iπj²/n}, b = e^{+iπl²/n}
    ar.fill(0); ai.fill(0);
    for (let j = 0; j < n; j++) {
      const xr = re[off + j * salto], xi = im[off + j * salto], cr = wr[j], ci = s * wi[j];
      ar[j] = xr * cr - xi * ci; ai[j] = xr * ci + xi * cr;
    }
    fft1(P, ar, ai, 0, 1, false, tr, ti);
    for (let k = 0; k < m; k++) {
      const bi = -s * Bi[k], xr = ar[k] * Br[k] - ai[k] * bi, xi = ar[k] * bi + ai[k] * Br[k];
      ar[k] = xr; ai[k] = xi;
    }
    fft1(P, ar, ai, 0, 1, true, tr, ti);
    for (let k = 0; k < n; k++) {
      const yr = ar[k] / m, yi = ai[k] / m, cr = wr[k], ci = s * wi[k];
      re[off + k * salto] = yr * cr - yi * ci; im[off + k * salto] = yr * ci + yi * cr;
    }
  };
}

// FFT 2D de tamanho qualquer (ny × nx, linha = largura). A inversa divide por nx·ny.
function criarFFT2DQualquer(ny, nx) {
  const fx = criarFFTQualquer(nx), fy = criarFFTQualquer(ny);
  return function (re, im, inversa) {
    for (let r = 0; r < ny; r++) fx(re, im, r * nx, 1, inversa);
    for (let c = 0; c < nx; c++) fy(re, im, c, nx, inversa);
    if (inversa) { const e = 1 / (nx * ny); for (let i = 0; i < re.length; i++) { re[i] *= e; im[i] *= e; } }
  };
}

// Componente periódica de Moisan: u = p + s, com s suave e p sem os saltos de borda (o recorte "fecha" nas bordas).
function componentePeriodica(u, nx, ny, fft2) {
  const n = nx * ny, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < nx; i++) { const d = u[(ny - 1) * nx + i] - u[i]; re[i] += d; re[(ny - 1) * nx + i] -= d; }
  for (let j = 0; j < ny; j++) { const d = u[j * nx + nx - 1] - u[j * nx]; re[j * nx] += d; re[j * nx + nx - 1] -= d; }
  fft2(re, im, false);
  for (let ky = 0; ky < ny; ky++) {
    const cy = 2 * Math.cos(2 * Math.PI * ky / ny);
    for (let kx = 0; kx < nx; kx++) {
      const k = ky * nx + kx, den = cy + 2 * Math.cos(2 * Math.PI * kx / nx) - 4;
      if (k === 0) { re[k] = 0; im[k] = 0; } else { re[k] /= den; im[k] /= den; }
    }
  }
  fft2(re, im, true);
  const p = new Float64Array(n);
  for (let i = 0; i < n; i++) p[i] = u[i] - re[i];
  return p;
}

// Gerador pseudoaleatório com semente (mulberry32) e normal pela transformação de Box-Muller.
function aleatorio(semente) {
  let a = semente >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Reordena 'alvo' (ordenado) segundo os postos de x: x passa a ter as alturas de 'alvo' na ordem dos seus valores.
// O posto vem de busca binária numa cópia ordenada (bem mais rápido que ordenar índices com comparador);
// empates (raros depois da FFT) vão para o posto livre seguinte. 'posto' (Uint32Array) recebe o posto de cada ponto.
function trocarPorPostos(x, alvo, posto, aux, usado) {
  const n = x.length;
  aux.set(x); aux.sort(); usado.fill(0);
  for (let i = 0; i < n; i++) {
    const v = x[i];
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (aux[m] < v) lo = m + 1; else hi = m; }
    while (lo < n - 1 && usado[lo]) lo++;
    usado[lo] = 1; posto[i] = lo;
  }
  for (let i = 0; i < n; i++) x[i] = alvo[posto[i]];
}

// Gêmeo sintético de z (mm, ny × nx). tipo: "S2" (fases aleatórias) ou "S3" (IAAFT). Devolve
// { z: Float32Array (média zero), referencia: componente periódica do original (Float64Array), iteracoes, erroEspectro }.
// erroEspectro = desvio relativo rms de |FFT| contra o original (0 em S2, pequeno em S3).
function gemeoSintetico(zIn, nx, ny, tipo, semente, maxIteracoes) {
  const n = nx * ny, z = new Float64Array(n);
  let soma = 0, bons = 0;
  for (let i = 0; i < n; i++) if (isFinite(zIn[i])) { soma += zIn[i]; bons++; }
  const media = bons ? soma / bons : 0;
  for (let i = 0; i < n; i++) z[i] = isFinite(zIn[i]) ? zIn[i] : media;
  removerPlano(z, nx, ny);
  const fft2 = criarFFT2DQualquer(ny, nx), p = componentePeriodica(z, nx, ny, fft2);
  let mp = 0;
  for (let i = 0; i < n; i++) mp += p[i];
  mp /= n;
  for (let i = 0; i < n; i++) p[i] -= mp;
  const re = Float64Array.from(p), im = new Float64Array(n);
  fft2(re, im, false);
  const amp = new Float64Array(n);
  for (let i = 0; i < n; i++) amp[i] = Math.hypot(re[i], im[i]);
  amp[0] = 0;
  // Fases de um ruído branco real: a FFT dele é hermitiana, e com |FFT| simétrico a inversa sai real.
  const r = aleatorio(semente || 1);
  for (let i = 0; i < n; i += 2) {
    const u1 = Math.max(r(), 1e-300), u2 = r(), raio = Math.sqrt(-2 * Math.log(u1));
    re[i] = raio * Math.cos(2 * Math.PI * u2);
    if (i + 1 < n) re[i + 1] = raio * Math.sin(2 * Math.PI * u2);
  }
  im.fill(0);
  fft2(re, im, false);
  const impor = () => {                                  // troca |FFT| pelo do original, mantém a fase
    for (let i = 0; i < n; i++) {
      const m = Math.hypot(re[i], im[i]);
      if (m > 0) { re[i] *= amp[i] / m; im[i] *= amp[i] / m; } else { re[i] = amp[i]; im[i] = 0; }
    }
    fft2(re, im, true);
  };
  impor();
  const x = Float64Array.from(re);
  let iteracoes = 0;
  if (tipo === "S3") {
    const alvo = Float64Array.from(p).sort(), ordem = new Uint32Array(n), aux = new Float64Array(n), usado = new Uint8Array(n), max = maxIteracoes || 12;
    let anterior = null;
    while (iteracoes < max) {
      trocarPorPostos(x, alvo, ordem, aux, usado);                    // mesmas alturas
      iteracoes++;
      if (anterior && ordem.every((v, i) => v === anterior[i])) break;   // postos não mudam mais: convergiu
      anterior = Uint32Array.from(ordem);
      re.set(x); im.fill(0);
      fft2(re, im, false);
      impor();                                            // mesmo espectro
      x.set(re);
    }
    trocarPorPostos(x, alvo, ordem, aux, usado);                      // termina com as alturas exatas do original
  }
  if (tipo !== "S3") return { z: Float32Array.from(x), referencia: p, iteracoes, erroEspectro: 0 };   // S2: espectro exato
  re.set(x); im.fill(0);                                  // S3: quanto o espectro final se afasta do original
  fft2(re, im, false);
  let e2 = 0, a2 = 0;
  for (let i = 1; i < n; i++) { const d = Math.hypot(re[i], im[i]) - amp[i]; e2 += d * d; a2 += amp[i] * amp[i]; }
  return { z: Float32Array.from(x), referencia: p, iteracoes, erroEspectro: a2 > 0 ? Math.sqrt(e2 / a2) : 0 };
}

if (typeof module !== "undefined") {
  var { planoFFT, fft1 } = require("./contato.js");     // no navegador vêm de contato.js e psd.js
  var { removerPlano } = require("./psd.js");
  module.exports = { criarFFTQualquer, criarFFT2DQualquer, componentePeriodica, gemeoSintetico, aleatorio };
}
