// filtros.js – cadeia de filtros de perfil e de superfície (funções puras; também rodam no Node para os testes).
//
//  - Passa-baixa da ISO 13473-1 (Anexo D, Fórmula D.1): Butterworth de 2ª ordem (bilinear) aplicado ida e volta,
//    com as duas primeiras amostras inalteradas em cada passagem. É a mesma conta do TextureLab (iso13473_lp).
//  - MSD por segmento de 100 mm: supressão de rampa (reta de mínimos quadrados), picos das duas metades, MSD =
//    média dos dois picos − nível médio. MPD = média dos MSD.
//  - Filtro gaussiano de perfil ISO 16610-21: s(x) = exp(−π (x / (α λc))²) / (α λc), α = √(ln 2 / π); na
//    borda os pesos são renormalizados (só os pontos que existem). Transmite 50 % em λ = λc.
//  - Espectro em terços de oitava pela FFT (janela de Hann), em dB re 1 µm. Ilustrativo: NÃO é o método da
//    ISO 13473-4 (bancos de filtros), só mostra onde está a energia e o que cada filtro tira.
"use strict";

const ALFA_GAUSS = Math.sqrt(Math.LN2 / Math.PI);

// Perfil codificado (int16 em µm, base64) → lista de Float64Array em mm, NaN onde não há dado.
function decodificarPerfil(d) {
  const bin = typeof atob === "function" ? atob(d.b64) : Buffer.from(d.b64, "base64").toString("binary");
  const forma = d.forma.length === 1 ? [1, d.forma[0]] : d.forma, [m, n] = forma, k = d.escala_um / 1000, linhas = [];
  for (let r = 0; r < m; r++) {
    const x = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const o = 2 * (r * n + i), u = bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8), v = u >= 32768 ? u - 65536 : u;
      x[i] = v === d.sem_dado ? NaN : v * k;
    }
    linhas.push(x);
  }
  return linhas;
}

// Coeficientes do Butterworth de 2ª ordem passa-baixa com corte 1/design_mm (bilinear com pré-distorção,
// iguais aos de scipy.signal.butter(2, 1/design, fs=1/passo)).
function butter2(passo, design_mm) {
  const K = Math.tan(Math.PI * passo / design_mm), r2 = Math.SQRT2, norm = 1 / (1 + r2 * K + K * K);
  const b0 = K * K * norm;
  return { b0, b1: 2 * b0, b2: b0, a1: 2 * (K * K - 1) * norm, a2: (1 - r2 * K + K * K) * norm };
}

function passaBaixaISO13473(x, passo, design_mm) {
  const { b0, a1, a2 } = butter2(passo, design_mm), A0 = 1 / b0, A1 = -a2, A2 = -a1, n = x.length;
  const passagem = (u) => {
    const y = Float64Array.from(u);
    for (let i = 2; i < n; i++) y[i] = (u[i] + 2 * u[i - 1] + u[i - 2]) / A0 + A1 * y[i - 2] + A2 * y[i - 1];
    return y;
  };
  return passagem(passagem(x).reverse()).reverse();
}

// Segmentos de 'segmento_mm' centralizados no perfil (como no TextureLab) e o MSD de cada um.
function segmentosMSD(lp, passo, segmento_mm) {
  const np = Math.round(segmento_mm / passo), n = lp.length, nseg = Math.floor(n / np), inicio = Math.floor((n - nseg * np) / 2);
  const meio = Math.floor(np / 2), segs = [];
  // Reta de mínimos quadrados em t = 0…np−1 (fórmulas fechadas).
  const st = np * (np - 1) / 2, stt = (np - 1) * np * (2 * np - 1) / 6, det = np * stt - st * st;
  for (let s = 0; s < nseg; s++) {
    const a = inicio + s * np;
    let sy = 0, sty = 0, ok = true;
    for (let t = 0; t < np; t++) { const y = lp[a + t]; if (!isFinite(y)) ok = false; sy += y; sty += t * y; }
    if (!ok) { segs.push({ inicio: a, fim: a + np, msd: NaN }); continue; }
    const incl = (np * sty - st * sy) / det, base = (sy - incl * st) / np;
    let m1 = -Infinity, m2 = -Infinity, i1 = 0, i2 = 0, soma = 0;
    for (let t = 0; t < np; t++) {
      const r = lp[a + t] - (base + incl * t);
      soma += r;
      if (t < meio) { if (r > m1) { m1 = r; i1 = a + t; } } else if (r > m2) { m2 = r; i2 = a + t; }
    }
    const media = soma / np;
    segs.push({ inicio: a, fim: a + np, msd: (m1 + m2) / 2 - media, pico1: i1, pico2: i2, rampa: [base, incl], media,
      altura1: m1, altura2: m2 });
  }
  return { inicio, pontos: np, segmentos: segs };
}

// Linha média gaussiana (passa-baixa) de corte λc. Para cortes longos o perfil é antes reduzido por média em blocos
// (a linha média é suave) e o resultado volta por interpolação linear: mesmo resultado, muito menos conta.
function gaussPerfil(x, passo, corte_mm) {
  const n = x.length, f = Math.max(1, Math.floor(corte_mm / (passo * 150)));
  if (f > 1) {
    const m = Math.floor(n / f), red = new Float64Array(m);
    for (let i = 0; i < m; i++) { let s = 0; for (let k = 0; k < f; k++) s += x[i * f + k]; red[i] = s / f; }
    const g = gaussPerfil(red, passo * f, corte_mm), saida = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const p = (i - (f - 1) / 2) / f, a = Math.min(Math.max(Math.floor(p), 0), m - 1), b = Math.min(a + 1, m - 1), w = Math.min(Math.max(p - a, 0), 1);
      saida[i] = g[a] * (1 - w) + g[b] * w;
    }
    return saida;
  }
  const meia = Math.max(1, Math.ceil(corte_mm / passo)), w = new Float64Array(meia + 1), al = ALFA_GAUSS * corte_mm;
  for (let k = 0; k <= meia; k++) { const u = k * passo / al; w[k] = Math.exp(-Math.PI * u * u); }
  const saida = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, sw = 0;
    const a = Math.max(0, i - meia), b = Math.min(n - 1, i + meia);
    for (let j = a; j <= b; j++) { const p = w[Math.abs(j - i)]; s += p * x[j]; sw += p; }
    saida[i] = s / sw;
  }
  return saida;
}

// Banda entre os filtros S e L: S tira os comprimentos de onda curtos (S = 0: sem filtro S), L os longos.
function filtrarSL(x, passo, S_mm, L_mm) {
  const suave = S_mm > 0 ? gaussPerfil(x, passo, S_mm) : Float64Array.from(x);
  const media = gaussPerfil(suave, passo, L_mm), n = x.length, banda = new Float64Array(n);
  for (let i = 0; i < n; i++) banda[i] = suave[i] - media[i];
  return { suave, media, banda };
}

// Altura média, rms, assimetria e curtose (a média é subtraída), opcionalmente sem 'margem' pontos em cada ponta.
function estatisticas(x, margem) {
  const a = margem || 0, b = x.length - a;
  let s = 0, n = 0;
  for (let i = a; i < b; i++) if (isFinite(x[i])) { s += x[i]; n++; }
  const m = s / n;
  let s2 = 0, s3 = 0, s4 = 0, sa = 0;
  for (let i = a; i < b; i++) {
    if (!isFinite(x[i])) continue;
    const d = x[i] - m, d2 = d * d;
    s2 += d2; s3 += d2 * d; s4 += d2 * d2; sa += Math.abs(d);
  }
  const q = Math.sqrt(s2 / n);
  return { a: sa / n, q, sk: q > 0 ? s3 / n / (q * q * q) : 0, ku: q > 0 ? s4 / n / (q * q * q * q) : 0, n };
}

// FFT complexa radix 2 (no lugar).
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// Centros dos terços de oitava em comprimento de onda (série de base 10: λ = 10^(k/10) mm).
function centrosTercos(lmin, lmax) {
  const c = [];
  for (let k = Math.ceil(10 * Math.log10(lmin)); k <= Math.floor(10 * Math.log10(lmax)); k++) c.push(Math.pow(10, k / 10));
  return c;
}

// Nível rms por terço de oitava (dB re 1 µm). Tira a reta média, janela de Hann (energia corrigida), sem zeros extras
// além da potência de 2.
function espectroTercos(x, passo, centros) {
  const n = x.length;
  let st = 0, sy = 0, stt = 0, sty = 0;
  for (let i = 0; i < n; i++) { st += i; sy += x[i]; stt += i * i; sty += i * x[i]; }
  const incl = (n * sty - st * sy) / (n * stt - st * st), base = (sy - incl * st) / n;
  let N = 1; while (N < n) N <<= 1;
  const re = new Float64Array(N), im = new Float64Array(N);
  let sw2 = 0;
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); re[i] = (x[i] - base - incl * i) * w; sw2 += w * w; }
  fft(re, im);
  const df = 1 / (N * passo), b = Math.pow(2, 1 / 6);
  return centros.map((lc) => {
    const fa = 1 / (lc * b), fb = b / lc;
    let p = 0;
    for (let k = Math.max(1, Math.ceil(fa / df)); k <= Math.min(N / 2 - 1, Math.floor(fb / df)); k++) p += 2 * (re[k] * re[k] + im[k] * im[k]);
    const rms_um = Math.sqrt(p / (N * sw2)) * 1000;        // Parseval (N pontos da FFT) com a energia da janela
    return { lambda_mm: lc, rms_um, nivel_dB: rms_um > 0 ? 20 * Math.log10(rms_um) : -Infinity };
  });
}

// Transmissão do filtro gaussiano no comprimento de onda λ: passa-baixa (o que o S deixa) e passa-alta (o que o L deixa).
function transmissaoGauss(lambda_mm, corte_mm, passaAlta) {
  const g = Math.exp(-Math.PI * Math.pow(ALFA_GAUSS * corte_mm / lambda_mm, 2));
  return passaAlta ? 1 - g : g;
}

// Gaussiano 2D separável (ISO 16610-61) com renormalização na borda; devolve a superfície suavizada (passa-baixa).
function gauss2D(z, nx, ny, passo, corte_mm) {
  const meia = Math.max(1, Math.ceil(corte_mm / passo)), w = new Float64Array(meia + 1), al = ALFA_GAUSS * corte_mm;
  for (let k = 0; k <= meia; k++) { const u = k * passo / al; w[k] = Math.exp(-Math.PI * u * u); }
  const tmp = new Float64Array(nx * ny), saida = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const o = j * nx;
    for (let i = 0; i < nx; i++) {
      let s = 0, sw = 0;
      for (let k = Math.max(0, i - meia); k <= Math.min(nx - 1, i + meia); k++) { const p = w[Math.abs(k - i)]; s += p * z[o + k]; sw += p; }
      tmp[o + i] = s / sw;
    }
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      let s = 0, sw = 0;
      for (let k = Math.max(0, j - meia); k <= Math.min(ny - 1, j + meia); k++) { const p = w[Math.abs(k - j)]; s += p * tmp[k * nx + i]; sw += p; }
      saida[j * nx + i] = s / sw;
    }
  }
  return saida;
}

// Estatísticas de uma superfície sem uma margem (pontos) em cada borda, onde o filtro ainda sente a borda.
function estatisticas2D(z, nx, ny, margem) {
  const m = Math.min(margem, Math.floor((Math.min(nx, ny) - 2) / 2)), v = [];
  for (let j = m; j < ny - m; j++) for (let i = m; i < nx - m; i++) v.push(z[j * nx + i]);
  return estatisticas(v, 0);
}

// Janela de escala global [λ_min, λ_max] (filtros S e L gaussianos, ISO 16610-61 na superfície e -21 no perfil):
// λ_min > 0 tira os comprimentos de onda mais curtos (passa-baixa S); λ_max > 0 tira os mais longos (subtrai a linha
// média L). Zero desliga o lado correspondente: janela (0, 0) devolve a superfície como está.
// É esta janela que alimenta o contato, a água, o pêndulo e o espectro. A cadeia A da ISO 13473-1 (passa-baixa de
// Butterworth) serve SÓ ao MPD e não alimenta os modelos de atrito, porque tira justamente as ondas curtas.
function janelaDeEscala2D(z, nx, ny, passo, lmin_mm, lmax_mm) {
  if (!(lmin_mm > 0) && !(lmax_mm > 0)) return z;
  const suave = lmin_mm > 0 ? gauss2D(z, nx, ny, passo, lmin_mm) : Float64Array.from(z);
  if (!(lmax_mm > 0)) return suave;
  const media = gauss2D(suave, nx, ny, passo, lmax_mm);
  for (let i = 0; i < suave.length; i++) suave[i] -= media[i];
  return suave;
}
function janelaDeEscalaPerfil(x, passo, lmin_mm, lmax_mm) {
  if (!(lmin_mm > 0) && !(lmax_mm > 0)) return x;
  const suave = lmin_mm > 0 ? gaussPerfil(x, passo, lmin_mm) : Float64Array.from(x);
  if (!(lmax_mm > 0)) return suave;
  const media = gaussPerfil(suave, passo, lmax_mm);
  for (let i = 0; i < suave.length; i++) suave[i] -= media[i];
  return suave;
}
// Fator pelo qual a janela multiplica C(q) no número de onda q (transmissão de amplitude ao quadrado).
function transmissaoJanela(q, lmin_mm, lmax_mm) {
  const lam = 2 * Math.PI / q;
  let a = 1;
  if (lmin_mm > 0) a *= transmissaoGauss(lam, lmin_mm, false);
  if (lmax_mm > 0) a *= transmissaoGauss(lam, lmax_mm, true);
  return a * a;
}

// Família Sk da ISO 13565-2 / 25178-2, como no TextureLab (rk_family): curva de material ratio em 10001 pontos,
// zona de 40 % com a secante de menor inclinação, reta de mínimos quadrados nela, Spk e Svk pelos triângulos.
function familiaSk(h) {
  const o = Float64Array.from(h).filter(isFinite).sort(), N = o.length, n = 10001, mr = new Float64Array(n), c = new Float64Array(n);
  for (let i = 0; i < n; i++) {                       // c(Mr) = quantil 1 − Mr/100 (interpolação linear, como o NumPy)
    mr[i] = 100 * i / (n - 1);
    const pos = (1 - mr[i] / 100) * (N - 1), k = Math.floor(pos), f = pos - k;
    c[i] = k + 1 < N ? o[k] * (1 - f) + o[k + 1] * f : o[N - 1];
  }
  const w = Math.round(40 / (mr[1] - mr[0]));
  let i0 = 0;
  for (let i = 1; i + w < n; i++) if (c[i + w] - c[i] > c[i0 + w] - c[i0]) i0 = i;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = i0; i <= i0 + w; i++) { sx += mr[i]; sy += c[i]; sxx += mr[i] * mr[i]; sxy += mr[i] * c[i]; }
  const m = w + 1, k = (m * sxy - sx * sy) / (m * sxx - sx * sx), q = (sy - k * sx) / m, zTopo = q, zBase = k * 100 + q;
  const cruza = (z) => { for (let i = 1; i < n; i++) if (c[i] <= z) return mr[i - 1] + (mr[i] - mr[i - 1]) * (c[i - 1] - z) / (c[i - 1] - c[i] || 1); return 100; };
  const mr1 = cruza(zTopo), mr2 = cruza(zBase);
  let a1 = 0, a2 = 0;
  for (let i = 1; i < n; i++) {
    if (mr[i] <= mr1) a1 += 0.5 * (Math.max(c[i - 1] - zTopo, 0) + Math.max(c[i] - zTopo, 0)) * (mr[i] - mr[i - 1]);
    if (mr[i - 1] >= mr2) a2 += 0.5 * (Math.max(zBase - c[i - 1], 0) + Math.max(zBase - c[i], 0)) * (mr[i] - mr[i - 1]);
  }
  return { k: zTopo - zBase, pk: mr1 > 0 ? 2 * a1 / mr1 : 0, vk: mr2 < 100 ? 2 * a2 / (100 - mr2) : 0 };
}

// g-factor (DIN ISO 10844 Anexo B) de um segmento: % do perfil, do mais alto ao mais baixo, onde se cruza z_meio.
function gFactor(seg) {
  const z = Float64Array.from(seg).sort().reverse(), n = z.length, zm = (z[0] + z[n - 1]) / 2;
  for (let i = 1; i < n; i++) if (z[i] <= zm) return 100 * ((i - 1) + (z[i - 1] - zm) / (z[i - 1] - z[i] || 1)) / (n - 1);
  return 100;
}

if (typeof module !== "undefined") {
  module.exports = { janelaDeEscala2D, janelaDeEscalaPerfil, transmissaoJanela, ALFA_GAUSS, decodificarPerfil, butter2, passaBaixaISO13473, segmentosMSD, gaussPerfil, filtrarSL,
    estatisticas, familiaSk, gFactor, fft, centrosTercos, espectroTercos, transmissaoGauss, gauss2D, estatisticas2D };
}
