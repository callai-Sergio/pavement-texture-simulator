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

const AGUA_PENDULO = { h0_mm: 0.05, hcrit_mm: 0.002, eta_MPa_s: 1.0e-9 };   // η da água a 20 °C = 1,0 mPa·s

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

function criarPendulo(perfil, opcoes) {
  const o = { ...PENDULO, ...opcoes }, z = perfil.z, dx = perfil.passo;
  const m = Math.max(2, Math.round(o.contato_mm / dx)), passos = Math.min(Math.round(o.percurso_mm / dx), z.length - m - 2);
  const k = o.E_MPa / o.espessura_mm;                                // N/mm³ (MPa/mm)
  const tau = o.tau_s !== undefined ? o.tau_s : (o.tan_delta || 0) / (2 * Math.PI * o.v_mm_s / o.lambda_ref_mm);
  const tv = tau * o.v_mm_s, decai = tau > 0 ? Math.exp(-dx / o.v_mm_s / tau) : 0;
  const alvo = o.forca_N / (k * dx * o.largura_mm);                  // Σ (a − c) nos elementos em contato
  const u = new Float64Array(m), p = new Float64Array(m), a = new Float64Array(m), th = new Float64Array(m), zl = new Float64Array(m);
  const inclin = (j) => (z[Math.min(j + 1, z.length - 1)] - z[Math.max(j - 1, 0)]) / (2 * dx);
  const hist = { s_mm: [], mu: [], frac: [], energia_mJ: [], c: [], seco: [] };
  const agua = o.agua ? { ...AGUA_PENDULO, ...o.agua } : null, hf = new Float64Array(m).fill(NaN), seco = new Uint8Array(m);
  let passo = 0, c = 0, mu = 0;

  function avancar(n) {
    for (let r = 0; r < n && passo < passos; r++, passo++) {
      let thMax = -Infinity, thMin = Infinity, aMin = Infinity;
      for (let i = 0; i < m; i++) {
        const j = passo + 1 + i, zi = z[j], zp = inclin(j), ur = u[i] * decai;
        zl[i] = zi; a[i] = zi + tv * zp; th[i] = Math.min(zi - ur, a[i]);
        if (th[i] > thMax) thMax = th[i];
        if (th[i] < thMin) thMin = th[i];
        if (a[i] < aMin) aMin = a[i];
      }
      // Σ_{θ_i > c} (a_i − c) decresce com c: bissecção entre "todos tocam com folga" e "ninguém toca".
      let hi = thMax, lo = Math.min(thMin, aMin - alvo / m) - 1e-6;
      for (let it = 0; it < 50; it++) {
        const mid = 0.5 * (lo + hi);
        let s = 0;
        for (let i = 0; i < m; i++) if (th[i] > mid) s += a[i] - mid;
        if (s > alvo) lo = mid; else hi = mid;
      }
      c = 0.5 * (lo + hi);
      let ft = 0, toca = 0, en = 0, soma = 0;
      for (let i = 0; i < m; i++) {
        const j = passo + 1 + i;
        if (th[i] > c) {
          const g = zl[i] - c;
          u[i] = g; p[i] = k * (a[i] - c); toca++; en += g * g; soma += p[i];
          ft += p[i] * inclin(j);
        } else { u[i] *= decai; p[i] = 0; }
      }
      if (agua) {                                                        // filme em cada mancha de contato contígua
        let secos = 0;
        for (let i0 = 0; i0 < m;) {
          if (!(p[i0] > 0)) { hf[i0] = NaN; seco[i0] = 0; i0++; continue; }
          let i1 = i0, sp = 0;
          while (i1 < m && p[i1] > 0) sp += p[i1++];
          const b = (i1 - i0) * dx, pm = sp / (i1 - i0);
          for (let i = i0; i < i1; i++) {
            const t = (m - 1 - i) * dx / o.v_mm_s;                         // tempo sob a sapata (a frente é i = m − 1)
            hf[i] = filmeEspremido(agua.h0_mm, pm, t, b, agua.eta_MPa_s);
            seco[i] = hf[i] <= agua.hcrit_mm ? 1 : 0;
            secos += seco[i];
          }
          i0 = i1;
        }
        hist.seco.push(secos / m);
      }
      // A bissecção deixa um resíduo mínimo na força; o atrito é normalizado pela força realmente aplicada.
      mu = soma > 0 ? ft / soma : 0;
      hist.s_mm.push((passo + 1) * dx); hist.mu.push(mu); hist.frac.push(toca / m);
      hist.energia_mJ.push(0.5 * k * en * dx * o.largura_mm); hist.c.push(c);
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
    avancar, resumo, hist, u, p, a, m, dx, k, tau, agua, hf, seco,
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
