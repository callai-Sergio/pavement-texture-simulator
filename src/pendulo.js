// pendulo.js – sapata do pêndulo SRT deslizando sobre um perfil real (funções puras; também rodam no Node).
//
// A aresta da sapata em contato é uma fileira de elementos de borracha independentes (fundação de Winkler, 2D:
// perfil × largura da sapata), presos à sapata e deslizando com ela à velocidade v. Cada elemento é uma mola
// k = E / espessura em paralelo com um amortecedor η = k·τ (Kelvin–Voigt):
//     p = k·g + η·dg/dt,   g = z(x) − c  (penetração),   dg/dt = v·z′(x)   (a sapata anda no sentido +x)
// Elemento solto não exerce pressão e volta à forma com dg/dt = −g/τ; só volta a tocar quando o pavimento o alcança.
// A cota c da sapata em cada passo equilibra a força normal: Σ p·Δx·largura = F.
// Atrito de histerese: a pressão normal à superfície inclinada tem componente horizontal p·z′; com τ > 0 a borracha
// empurra mais os flancos que sobem do que os que descem, e μ_h = Σ p·z′·Δx·largura / F > 0. Com τ = 0 (elástico)
// os flancos se equilibram e μ_h ≈ 0: sobra só a energia de deformação.
//
// τ vem de tan δ num comprimento de onda de referência (1 mm): tan δ = ω·τ, ω = 2π·v/λ. Kelvin–Voigt faz tan δ
// crescer com a frequência – é uma simplificação (a borracha real tem tan δ com pico), dita na página.
//
// Com água (o ensaio real é feito com a superfície molhada): modelo de três zonas de Moore. Cada ponto do pavimento
// entra sob a sapata pela frente coberto por um filme de espessura h0. Enquanto passa sob a sapata, a borracha
// espreme esse filme para os vales ao lado da mancha de contato. Para uma mancha de largura b (no sentido do
// deslizamento) com pressão média p, o filme entre placas paralelas (Reynolds, faixa longa) afina como
//     −dh/dt = p·h³ / (η·b²)   ⇒   h(t) = (1/h0² + 2·p·t / (η·b²))^(−1/2)
// Quando h fica abaixo da altura da microtextura (h_crit, menor que a resolução do perfil), as asperezas furam o
// filme e o contato fica seco, com adesão. Na frente da sapata o contato ainda é molhado (zona de filme espremido);
// atrás, seco (zona de tração). A água não muda a geometria do contato aqui (sem sustentação hidrodinâmica).
"use strict";

if (typeof module !== "undefined") var { AGUA_FILME } = require("./agua_filme.js");   // no navegador vem de agua_filme.js
const AGUA_PENDULO = { h0_mm: 0.05, ...AGUA_FILME };

// Espessura do filme espremido depois de t segundos sob a pressão p (MPa) numa mancha de largura b (mm).
function filmeEspremido(h0, p, t, b, eta) {
  if (!(p > 0) || !(t > 0)) return h0;
  return 1 / Math.sqrt(1 / (h0 * h0) + 2 * p * t / ((eta || AGUA_PENDULO.eta_MPa_s) * b * b));
}

const PENDULO = {
  forca_N: 22.2,           // carga estática da sapata (EN 13036-4)
  largura_mm: 76.2,        // sapata larga
  espessura_mm: 6.35,
  contato_mm: 10,          // comprimento da aresta em contato, no sentido do deslizamento (ordem de grandeza)
  percurso_mm: 126,        // comprimento de deslizamento (124–127 mm)
  v_mm_s: 2900,            // velocidade de deslizamento ≈ 2,9 m/s (cerca de 10 km/h)
  lambda_ref_mm: 1,        // comprimento de onda em que tan δ é dado
  fator: 4,                // redução do perfil nativo (0,011 mm → 0,044 mm) por média
};

// Perfil para o pêndulo: média em blocos de 'fator' amostras e extensão por espelhamento até cobrir percurso + contato.
function prepararPerfilPendulo(x, passo, fator, comprimento_mm) {
  const f = fator || PENDULO.fator, m = Math.floor(x.length / f), red = new Float64Array(m);
  for (let i = 0; i < m; i++) { let s = 0; for (let k = 0; k < f; k++) s += x[i * f + k]; red[i] = s / f; }
  const p = passo * f, n = Math.ceil((comprimento_mm || PENDULO.percurso_mm + PENDULO.contato_mm) / p) + 2, z = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const per = 2 * (m - 1), r = j % per;
    z[j] = red[r < m ? r : per - r];
  }
  return { z, passo: p };
}

// perfil: { z, passo } (um perfil) ou { faixas: [z, z, …], passo } (faixas paralelas sob a mesma sapata rígida: uma
// só cota c equilibra a força somada de todas; cada faixa tem largura = largura da sapata / nº de faixas).
// Borracha:
//   - opcoes.borracha = { E0, termos: [{ E, tau }] } (parametros_sapata.js): série de Prony / Zener. Cada elemento é
//     uma mola k0 = E0/espessura em paralelo com braços de Maxwell (k_j = E_j/espessura, τ_j):
//         p = k0·g + Σ q_j,    dq_j/dt = k_j·dg/dt − q_j/τ_j
//     Integração exata para g linear no passo Δt = Δx/v:  q_j ← q_j·d_j + k_j·φ_j·Δg,  d_j = e^(−Δt/τ_j),
//     φ_j = (1 − d_j)/(Δt/τ_j). Com g = z − c no contato, p = K·(a − c), K = k0 + Σ k_j·φ_j,
//     a = z + (Σ q_j·d_j − Σ k_j·φ_j·g_ant)/K. Elemento solto (p = 0) relaxa com k0·g + Σ q_j = 0, o que dá
//     g_livre = z − a (a face fica em c + g_livre); ele toca de novo quando o pavimento a alcança, isto é, a > c.
//   - sem 'borracha': Kelvin–Voigt (legado e opção de comparação), τ = tau_s, ou tan δ/(2π·f_reb_Hz), ou
//     tan δ/(2π·v/λ_ref). O KV faz tan δ crescer linearmente com a frequência: serve só para comparação.
function criarPendulo(perfil, opcoes) {
  const o = { ...PENDULO, ...opcoes }, faixas = perfil.faixas || [perfil.z], nf = faixas.length, z = faixas[0], dx = perfil.passo;
  const m = Math.max(2, Math.round(o.contato_mm / dx)), passos = Math.min(Math.round(o.percurso_mm / dx), z.length - m - 2);
  const M = m * nf, larguraFaixa = o.largura_mm / nf, dt = dx / o.v_mm_s;
  const prony = o.borracha || null, E0 = prony ? prony.E0 : o.E_MPa, k = E0 / o.espessura_mm;       // N/mm³ (MPa/mm)
  const tau = prony ? (prony.termos[0] ? prony.termos[0].tau : 0)
    : o.tau_s !== undefined ? o.tau_s
      : o.f_reb_Hz ? (o.tan_delta || 0) / (2 * Math.PI * o.f_reb_Hz) : (o.tan_delta || 0) / (2 * Math.PI * o.v_mm_s / o.lambda_ref_mm);
  const tv = tau * o.v_mm_s, decai = tau > 0 ? Math.exp(-dt / tau) : 0;
  const bracos = prony ? prony.termos.filter((b) => b.tau > 0 && b.E > 0).map((b) => {
    const d = Math.exp(-dt / b.tau);
    return { k: b.E / o.espessura_mm, d, kphi: b.E / o.espessura_mm * (1 - d) / (dt / b.tau) };
  }) : [];
  const K = prony ? k + bracos.reduce((s, b) => s + b.kphi, 0) : k, somaKphi = K - k;
  const alvo = o.forca_N / (K * dx * larguraFaixa);                  // Σ (a − c) nos elementos em contato
  const u = new Float64Array(M), p = new Float64Array(M), a = new Float64Array(M), th = new Float64Array(M), zl = new Float64Array(M);
  const q = bracos.map(() => new Float64Array(M));
  const inclin = (zz, j) => (zz[Math.min(j + 1, zz.length - 1)] - zz[Math.max(j - 1, 0)]) / (2 * dx);
  const hist = { s_mm: [], mu: [], frac: [], energia_mJ: [], c: [], seco: [] };
  const agua = o.agua ? { ...AGUA_PENDULO, ...o.agua } : null, hf = new Float64Array(M).fill(NaN), seco = new Uint8Array(M);
  let passo = 0, c = 0, mu = 0;

  function avancar(n) {
    for (let r = 0; r < n && passo < passos; r++, passo++) {
      let thMax = -Infinity, thMin = Infinity, aMin = Infinity;
      for (let f = 0; f < nf; f++) {
        const zz = faixas[f];
        for (let i = 0; i < m; i++) {
          const e = f * m + i, j = passo + 1 + i, zi = zz[j];
          zl[e] = zi;
          if (prony) {
            let B = -somaKphi * u[e];
            for (let b = 0; b < bracos.length; b++) B += q[b][e] * bracos[b].d;
            a[e] = zi + B / K; th[e] = a[e];
          } else {
            const ur = u[e] * decai;
            a[e] = zi + tv * inclin(zz, j); th[e] = Math.min(zi - ur, a[e]);
          }
          if (th[e] > thMax) thMax = th[e];
          if (th[e] < thMin) thMin = th[e];
          if (a[e] < aMin) aMin = a[e];
        }
      }
      // Σ_{θ_i > c} (a_i − c) decresce com c: bissecção entre "todos tocam com folga" e "ninguém toca".
      let hi = thMax, lo = Math.min(thMin, aMin - alvo / M) - 1e-6;
      for (let it = 0; it < 50; it++) {
        const mid = 0.5 * (lo + hi);
        let s = 0;
        for (let e = 0; e < M; e++) if (th[e] > mid) s += a[e] - mid;
        if (s > alvo) lo = mid; else hi = mid;
      }
      c = 0.5 * (lo + hi);
      let ft = 0, toca = 0, en = 0, soma = 0;
      for (let f = 0; f < nf; f++) {
        const zz = faixas[f];
        for (let i = 0; i < m; i++) {
          const e = f * m + i, j = passo + 1 + i;
          let g;
          if (th[e] > c) {
            g = zl[e] - c; p[e] = K * (a[e] - c); toca++; en += g * g; soma += p[e];
            ft += p[e] * inclin(zz, j);
          } else { g = prony ? zl[e] - a[e] : u[e] * decai; p[e] = 0; }
          if (prony) for (let b = 0; b < bracos.length; b++) q[b][e] = q[b][e] * bracos[b].d + bracos[b].kphi * (g - u[e]);
          u[e] = g;
        }
      }
      if (agua) {                                                        // filme em cada mancha de contato contígua
        let secos = 0;
        for (let f = 0; f < nf; f++) {
          for (let i0 = 0; i0 < m;) {
            const e0 = f * m + i0;
            if (!(p[e0] > 0)) { hf[e0] = NaN; seco[e0] = 0; i0++; continue; }
            let i1 = i0, sp = 0;
            while (i1 < m && p[f * m + i1] > 0) sp += p[f * m + i1++];
            const b = (i1 - i0) * dx, pm = sp / (i1 - i0);
            for (let i = i0; i < i1; i++) {
              const t = (m - 1 - i) * dx / o.v_mm_s, e = f * m + i;       // tempo sob a sapata (a frente é i = m − 1)
              hf[e] = filmeEspremido(agua.h0_mm, pm, t, b, agua.eta_MPa_s);
              seco[e] = hf[e] <= agua.hcrit_mm ? 1 : 0;
              secos += seco[e];
            }
            i0 = i1;
          }
        }
        hist.seco.push(secos / M);
      }
      // A bissecção deixa um resíduo mínimo na força; o atrito é normalizado pela força realmente aplicada.
      mu = soma > 0 ? ft / soma : 0;
      hist.s_mm.push((passo + 1) * dx); hist.mu.push(mu); hist.frac.push(toca / M);
      hist.energia_mJ.push(0.5 * k * en * dx * larguraFaixa); hist.c.push(c);
    }
    return passo >= passos;
  }

  function resumo() {
    const n = hist.mu.length || 1, med = (v) => v.reduce((x, y) => x + y, 0) / n;
    // O começo do percurso (um comprimento de contato) ainda carrega a borracha sem histórico: fica fora das médias.
    const ini = Math.min(m, hist.mu.length - 1), corte = (v) => v.slice(ini);
    const mm = (v) => { const w = corte(v); return w.reduce((x, y) => x + y, 0) / (w.length || 1); };
    const r = { mu_h: mm(hist.mu), frac_contato: mm(hist.frac), energia_mJ: mm(hist.energia_mJ), passos: n, mu_bruto: med(hist.mu) };
    if (agua) r.frac_seco = mm(hist.seco);
    return r;
  }

  return {
    avancar, resumo, hist, u, p, a, m, dx, k, K, tau, agua, hf, seco, faixas: nf,
    get passo() { return passo; }, get passos() { return passos; }, get c() { return c; }, get mu() { return mu; },
    get inicio() { return passo; }, z,                     // índice do perfil sob o primeiro elemento (último passo feito)
  };
}

function simularPendulo(perfil, opcoes) {
  const s = criarPendulo(perfil, opcoes);
  while (!s.avancar(1e9));
  return s.resumo();
}

// Reta de mínimos quadrados y = a + b·x, correlação e previsão "deixando um de fora" (cada ponto previsto pela reta
// ajustada sem ele): é o erro honesto com tão poucos pontos.
function ajusteLinear(x, y) {
  const n = x.length;
  const ajustar = (idx) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (const i of idx) { sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; sxy += x[i] * y[i]; syy += y[i] * y[i]; }
    const q = idx.length, vx = sxx - sx * sx / q, vy = syy - sy * sy / q, cxy = sxy - sx * sy / q;
    const b = vx > 0 ? cxy / vx : 0;
    return { a: (sy - b * sx) / q, b, r: vx > 0 && vy > 0 ? cxy / Math.sqrt(vx * vy) : 0 };
  };
  const todos = [...Array(n).keys()], fit = ajustar(todos), loo = [];
  let se = 0;
  for (let i = 0; i < n; i++) {
    const f = ajustar(todos.filter((j) => j !== i)), pr = f.a + f.b * x[i];
    loo.push(pr); se += (pr - y[i]) ** 2;
  }
  const my = y.reduce((s, v) => s + v, 0) / n, dp = Math.sqrt(y.reduce((s, v) => s + (v - my) ** 2, 0) / (n - 1));
  return { ...fit, loo, rmse_loo: Math.sqrt(se / n), dp_y: dp, n };
}

if (typeof module !== "undefined") module.exports = { PENDULO, AGUA_PENDULO, filmeEspremido, prepararPerfilPendulo, criarPendulo, simularPendulo, ajusteLinear };
