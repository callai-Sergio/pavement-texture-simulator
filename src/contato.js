// contato.js – contato elástico (meio-espaço) de uma borracha lisa com a textura. Funções puras, sem DOM.
//
// A borracha é um sólido elástico contínuo, quase incompressível (ν = 0,5): o que um pico afunda aqui
// também desloca a borracha ao redor, ao contrário do modelo de molas independentes (borracha.js).
//
// Pressão p ≥ 0 sobre a superfície z (mm). O deslocamento da face da borracha é u = K p, com o núcleo de
// Boussinesq para carga periódica, diagonal na transformada de Fourier:
//     û(q) = 2 (1 − ν²) / (E · |q|) · p̂(q),     |q| = 2π √(fx² + fy²)     (ver Johnson, Contact Mechanics, cap. 3)
// A folga é g = u + c − z ≥ 0, com p g = 0 e pressão média imposta (c é a cota do corpo rígido).
// Resolve-se com o gradiente conjugado de Polonsky & Keer (Wear 231, 1999): iteração só no conjunto em contato,
// com FFT para K p. A malha é periódica: o recorte se repete lateralmente (as bordas se tocam).
//
// (*) Camada de espessura finita h colada a uma base rígida (opção 'espessura_mm'; face sem atrito, pressão normal).
// No espaço de Fourier o núcleo do meio-espaço é multiplicado por um fator de correção S(qh):
//     û(q) = 2 (1 − ν²) / (E · |q|) · S(q h) · p̂(q)
//     S(x) = [ (3 − 4ν)·sinh(2x) − 2x ] / [ (3 − 4ν)·cosh(2x) + 2x² + 5 − 12ν + 8ν² ],   x = q·h
// Limites (conferidos em teste; é o que sustenta a fórmula aqui):
//   x → ∞: S → 1 (recupera Boussinesq);
//   x → 0, ν < ½: S → (1 − 2ν)·x / (2(1 − ν)²), isto é, u = h·p / M com M = E(1 − ν)/((1 + ν)(1 − 2ν)) (módulo
//       confinado): molas de Winkler com k = M/h;
//   x → 0, ν = ½: S → 2x³/3, isto é, û = h³·q²·p̂ / E (camada incompressível colada: cada vez mais rígida para ondas
//       longas; equivale a u = −(h³/3G)·∇²p com G = E/3).
// Rotulado na página como ideia não validada nestes dados.
"use strict";

// ---------------------------------------------------------------- FFT 2D radix-2 (tamanhos potência de 2)

function planoFFT(n) {
  const bits = Math.round(Math.log2(n));
  if (1 << bits !== n) throw new Error("FFT: tamanho " + n + " não é potência de 2");
  const rev = new Uint32Array(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
    rev[i] = r;
  }
  for (let k = 0; k < n / 2; k++) { cos[k] = Math.cos(2 * Math.PI * k / n); sin[k] = Math.sin(2 * Math.PI * k / n); }
  return { n, rev, cos, sin };
}

// FFT de uma linha/coluna (início `off`, passo `salto`) no lugar. Direta: e^{-iθ}; inversa: e^{+iθ}, sem escala.
function fft1(P, re, im, off, salto, inversa, br, bi) {
  const n = P.n, sinal = inversa ? 1 : -1;
  for (let i = 0; i < n; i++) { const j = off + P.rev[i] * salto; br[i] = re[j]; bi[i] = im[j]; }
  for (let tam = 2; tam <= n; tam <<= 1) {
    const meio = tam >> 1, passo = n / tam;
    for (let s = 0; s < n; s += tam) {
      for (let k = 0; k < meio; k++) {
        const wr = P.cos[k * passo], wi = sinal * P.sin[k * passo], a = s + k, b = a + meio;
        const tr = br[b] * wr - bi[b] * wi, ti = br[b] * wi + bi[b] * wr;
        br[b] = br[a] - tr; bi[b] = bi[a] - ti; br[a] += tr; bi[a] += ti;
      }
    }
  }
  for (let i = 0; i < n; i++) { const j = off + i * salto; re[j] = br[i]; im[j] = bi[i]; }
}

function criarFFT2D(ny, nx) {
  const px = planoFFT(nx), py = planoFFT(ny), br = new Float64Array(Math.max(nx, ny)), bi = new Float64Array(br.length);
  return function fft2(re, im, inversa) {
    for (let r = 0; r < ny; r++) fft1(px, re, im, r * nx, 1, inversa, br, bi);
    for (let c = 0; c < nx; c++) fft1(py, re, im, c, nx, inversa, br, bi);
    if (inversa) { const e = 1 / (nx * ny); for (let i = 0; i < re.length; i++) { re[i] *= e; im[i] *= e; } }
  };
}

// ---------------------------------------------------------------- contato

// z: alturas (mm), ny × nx (linha = largura, coluna = sentido da via), potências de 2; dx, dy: passos (mm).
// Fator da camada finita colada (ver cabeçalho). x = q·h.
function fatorCamada(x, nu) {
  if (!(x > 0)) return 0;
  if (x > 40) return 1;
  if (x < 1e-3) return nu < 0.5 - 1e-9 ? (1 - 2 * nu) * x / (2 * (1 - nu) * (1 - nu)) : 2 * x * x * x / 3;      // evita cancelamento
  const a = 3 - 4 * nu;
  return (a * Math.sinh(2 * x) - 2 * x) / (a * Math.cosh(2 * x) + 2 * x * x + 5 - 12 * nu + 8 * nu * nu);
}

function criarContato({ z, nx, ny, dx, dy, E_MPa, nu = 0.5, espessura_mm }) {
  const n = nx * ny, fft2 = criarFFT2D(ny, nx);
  const base = new Float64Array(n);                         // 2 / |q|; a componente q = 0 fica de fora (média livre)
  for (let ky = 0; ky < ny; ky++) {
    const fy = (ky <= ny / 2 ? ky : ky - ny) / (ny * dy);
    for (let kx = 0; kx < nx; kx++) {
      const fx = (kx <= nx / 2 ? kx : kx - nx) / (nx * dx), q = 2 * Math.PI * Math.hypot(fx, fy);
      base[ky * nx + kx] = q > 0 ? 2 / q * (espessura_mm > 0 ? fatorCamada(q * espessura_mm, nu) : 1) : 0;
    }
  }
  const re = new Float64Array(n), im = new Float64Array(n);
  const s = {
    nx, ny, n, dx, dy, z, nu, E_MPa, pressao_MPa: 0, p: new Float64Array(n), iteracoes: 0, convergiu: false, erro: Infinity,
  };
  let t = new Float64Array(n), g = new Float64Array(n), r = new Float64Array(n);
  let Gantigo = 0, mantem = false;                           // direção conjugada válida só se o conjunto em contato não mudou

  // saida = K · entrada (mm), com E atual.
  function aplicar(entrada, saida) {
    const f = (1 - nu * nu) / s.E_MPa;
    re.set(entrada); im.fill(0);
    fft2(re, im, false);
    for (let i = 0; i < n; i++) { const k = base[i] * f; re[i] *= k; im[i] *= k; }
    fft2(re, im, true);
    saida.set(re);
  }

  // Muda pressão média (MPa) e/ou módulo (MPa) mantendo a pressão atual como ponto de partida.
  s.definir = function (pressao_MPa, E_MPa) {
    const P = Math.max(pressao_MPa, 0);
    if (E_MPa > 0) s.E_MPa = E_MPa;
    let soma = 0;
    for (let i = 0; i < n; i++) soma += s.p[i];
    if (soma > 0 && P > 0) { const f = P * n / soma; for (let i = 0; i < n; i++) s.p[i] *= f; }
    else s.p.fill(P);
    s.pressao_MPa = P;
    s.iteracoes = 0; s.convergiu = P === 0; s.erro = Infinity; Gantigo = 0; mantem = false;
  };

  // Até `max` passos do gradiente conjugado; para quando a variação relativa de p fica abaixo de `tol`.
  s.iterar = function (max, tol = 5e-4) {
    const P = s.pressao_MPa, p = s.p;
    if (P === 0) { s.convergiu = true; return s; }
    for (let it = 0; it < max && !s.convergiu; it++) {
      aplicar(p, g);                                          // g = u
      let nc = 0, m = 0;
      for (let i = 0; i < n; i++) { g[i] -= z[i]; if (p[i] > 0) { m += g[i]; nc++; } }
      if (nc === 0) { p.fill(P); continue; }
      m /= nc;
      let G = 0;
      for (let i = 0; i < n; i++) { g[i] -= m; if (p[i] > 0) G += g[i] * g[i]; }
      const beta = mantem && Gantigo > 0 ? G / Gantigo : 0;
      for (let i = 0; i < n; i++) t[i] = p[i] > 0 ? g[i] + beta * t[i] : 0;
      aplicar(t, r);
      let mr = 0;
      for (let i = 0; i < n; i++) if (p[i] > 0) mr += r[i];
      mr /= nc;
      let gt = 0, rt = 0;
      for (let i = 0; i < n; i++) if (p[i] > 0) { r[i] -= mr; gt += g[i] * t[i]; rt += r[i] * t[i]; }
      const tau = rt > 0 ? gt / rt : 0;
      let mudou = false, antigo = 0, dif = 0, soma = 0;
      for (let i = 0; i < n; i++) {
        const pa = p[i];
        let pn = pa;
        if (pa > 0) { pn = pa - tau * t[i]; if (pn < 0) { pn = 0; mudou = true; } }
        else if (g[i] < 0) { pn = -tau * g[i]; if (pn > 0) mudou = true; }   // interpenetração: entra no contato
        p[i] = pn; soma += pn; antigo += pa; dif += Math.abs(pn - pa);
      }
      if (soma <= 0) { p.fill(P); mantem = false; continue; }
      const f = P * n / soma;
      for (let i = 0; i < n; i++) p[i] *= f;
      s.erro = dif / (antigo || 1); Gantigo = G; mantem = !mudou; s.iteracoes++;
      if (s.erro < tol) s.convergiu = true;
    }
    return s;
  };

  // Campos finais para a pressão atual: u (deslocamento da face), cota c (corpo rígido), folga g ≥ 0, resumo.
  s.campos = function () {
    const p = s.p, u = new Float64Array(n);
    aplicar(p, u);
    let m = 0, nc = 0;
    for (let i = 0; i < n; i++) if (p[i] > 0) { m += z[i] - u[i]; nc++; }
    let zmax = -Infinity;
    for (let i = 0; i < n; i++) if (z[i] > zmax) zmax = z[i];
    const c = nc ? m / nc : zmax;                           // sem contato (p = 0): a face só encosta no pico mais alto
    let pmax = 0, pen = 0, vazio = 0, soma = 0;
    for (let i = 0; i < n; i++) {
      if (p[i] > 0) { if (p[i] > pmax) pmax = p[i]; if (u[i] > pen) pen = u[i]; soma += p[i]; }
      const folga = c + u[i] - z[i];
      if (folga > 0) vazio += folga;
    }
    return {
      u, c, resumo: {
        cota_mm: c, fracao_contato: nc / n, penetracao_max_mm: pen, pressao_max_MPa: pmax,
        pressao_media_MPa: soma / n, pressao_media_no_contato_MPa: nc ? soma / nc : 0, vazio_mm: vazio / n,
        iteracoes: s.iteracoes, convergiu: s.convergiu,
      },
    };
  };
  s.definir(0, E_MPa);
  return s;
}

// Média ponderada por área (separável) de uma grade ny × nx para ny2 × nx2 (cobertura exata de cada célula).
function reamostrarMedia(z, ny, nx, ny2, nx2) {
  const pesos = (n, n2) => {
    const w = [], razao = n / n2;
    for (let j = 0; j < n2; j++) {
      const a = j * razao, b = (j + 1) * razao, lista = [];
      for (let i = Math.floor(a); i < Math.min(n, Math.ceil(b)); i++) lista.push([i, Math.min(b, i + 1) - Math.max(a, i)]);
      w.push(lista);
    }
    return w;
  };
  const wx = pesos(nx, nx2), wy = pesos(ny, ny2), meio = new Float64Array(ny * nx2), saida = new Float32Array(ny2 * nx2);
  for (let y = 0; y < ny; y++) {
    for (let j = 0; j < nx2; j++) {
      let s = 0, a = 0;
      for (const [i, w] of wx[j]) { s += z[y * nx + i] * w; a += w; }
      meio[y * nx2 + j] = s / a;
    }
  }
  for (let k = 0; k < ny2; k++) {
    for (let j = 0; j < nx2; j++) {
      let s = 0, a = 0;
      for (const [y, w] of wy[k]) { s += meio[y * nx2 + j] * w; a += w; }
      saida[k * nx2 + j] = s / a;
    }
  }
  return saida;
}

// Valor da grade pequena (ny2 × nx2) no ponto (y, x) da grade grande (ny × nx), por interpolação bilinear.
function interpolarGrade(pequena, ny2, nx2, ny, nx, saida) {
  for (let y = 0; y < ny; y++) {
    const fy = Math.min(Math.max((y + 0.5) * ny2 / ny - 0.5, 0), ny2 - 1), y0 = Math.floor(fy), y1 = Math.min(y0 + 1, ny2 - 1), ty = fy - y0;
    for (let x = 0; x < nx; x++) {
      const fx = Math.min(Math.max((x + 0.5) * nx2 / nx - 0.5, 0), nx2 - 1), x0 = Math.floor(fx), x1 = Math.min(x0 + 1, nx2 - 1), tx = fx - x0;
      saida[y * nx + x] = (pequena[y0 * nx2 + x0] * (1 - tx) + pequena[y0 * nx2 + x1] * tx) * (1 - ty)
        + (pequena[y1 * nx2 + x0] * (1 - tx) + pequena[y1 * nx2 + x1] * tx) * ty;
    }
  }
  return saida;
}

if (typeof module !== "undefined") module.exports = { criarFFT2D, criarContato, fatorCamada, reamostrarMedia, interpolarGrade, planoFFT, fft1 };
