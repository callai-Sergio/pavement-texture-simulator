// escoamento.js – escoamento de filme fino no vazio entre a borracha e o pavimento (funções puras; rodam no Node).
//
// Equação de Reynolds (lubrificação, fluido incompressível, sem inércia): o fluxo por unidade de largura é
//     q = −(h³ / 12 μ) ∇p          e a conservação dá   ∇·(h³ ∇p) = 0,
// com h = folga local (face da borracha − pavimento, zero onde há contato). A célula é periódica (como o contato
// por FFT), então impomos um gradiente médio G numa direção e resolvemos a flutuação periódica φ:
//     p = −G·x + φ,   ∇·(h³ (∇φ − G e_x)) = 0.
// Volumes finitos nos centros das células; condutância de cada face = média harmônica de h³ dos dois vizinhos
// (zero se um deles está em contato). Sistema simétrico resolvido por gradiente conjugado com pré-condicionador
// diagonal; células sem nenhuma face aberta ficam fora.
// Transmissividade efetiva T = ⟨fluxo⟩·12μ / G (mm³): para placas paralelas com folga h0, T = h0³.
// Folga equivalente h_eq = T^(1/3): a folga uniforme que deixaria passar a mesma água.
"use strict";

function resolverEscoamento(h, nx, ny, dx, dy, direcao, opcoes) {
  const o = { tol: 1e-9, maxIter: 4000, ...opcoes }, n = nx * ny, h3 = new Float64Array(n);
  for (let i = 0; i < n; i++) h3[i] = h[i] > 0 ? h[i] * h[i] * h[i] : 0;
  const harm = (a, b) => (a > 0 && b > 0 ? 2 * a * b / (a + b) : 0);
  // Condutâncias das faces leste (i → i+1) e norte (j → j+1), periódicas, já com a geometria da célula.
  const ke = new Float64Array(n), kn = new Float64Array(n);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = j * nx + i;
    ke[p] = harm(h3[p], h3[j * nx + (i + 1) % nx]) * dy / dx;
    kn[p] = harm(h3[p], h3[((j + 1) % ny) * nx + i]) * dx / dy;
  }
  const oeste = (p) => { const i = p % nx; return p - i + (i + nx - 1) % nx; };
  const sul = (p) => (p + n - nx) % n;
  const diag = new Float64Array(n), b = new Float64Array(n);
  // Termo do gradiente imposto: através de uma face leste a pressão imposta cai G·dx (direção x) ou nada (y).
  const ax = direcao === "x", gx = ax ? dx : 0, gy = ax ? 0 : dy;     // G = 1
  for (let p = 0; p < n; p++) {
    const w = oeste(p), s = sul(p);
    diag[p] = ke[p] + ke[w] + kn[p] + kn[s];
    // Σ K (p_viz − p_p) = 0 com p = −G·x + φ:  Σ K (φ_viz − φ_p) = K_e·G·dx − K_w·G·dx (idem norte/sul em y),
    // isto é, (D − vizinhos)·φ = −(K_e − K_w)·G·dx − (K_n − K_s)·G·dy.
    b[p] = -(ke[p] * gx - ke[w] * gx + kn[p] * gy - kn[s] * gy);
  }
  const ativo = (p) => diag[p] > 0;
  const A = (v, out) => {                                              // out = (D − vizinhos)·v nas células ativas
    for (let p = 0; p < n; p++) {
      if (!ativo(p)) { out[p] = 0; continue; }
      const i = p % nx, e = p - i + (i + 1) % nx, w = oeste(p), nn = (p + nx) % n, s = sul(p);
      out[p] = diag[p] * v[p] - ke[p] * v[e] - ke[w] * v[w] - kn[p] * v[nn] - kn[s] * v[s];
    }
  };
  // Gradiente conjugado com Jacobi. O sistema é singular (φ + constante): b tem soma zero, o CG converge para uma
  // das soluções e o fluxo não depende da constante.
  const x = new Float64Array(n), r = Float64Array.from(b), z = new Float64Array(n), d = new Float64Array(n), Ad = new Float64Array(n);
  let rz = 0, bn = 0;
  for (let p = 0; p < n; p++) { if (!ativo(p)) r[p] = 0; z[p] = ativo(p) ? r[p] / diag[p] : 0; d[p] = z[p]; rz += r[p] * z[p]; bn += r[p] * r[p]; }
  bn = Math.sqrt(bn);
  let it = 0, res = bn;
  while (bn > 0 && it < o.maxIter) {
    A(d, Ad);
    let dAd = 0;
    for (let p = 0; p < n; p++) dAd += d[p] * Ad[p];
    if (!(dAd > 0)) break;
    const alfa = rz / dAd;
    let rr = 0, rzn = 0;
    for (let p = 0; p < n; p++) { x[p] += alfa * d[p]; r[p] -= alfa * Ad[p]; rr += r[p] * r[p]; }
    it++;
    res = Math.sqrt(rr);
    if (res <= o.tol * bn) break;
    for (let p = 0; p < n; p++) { z[p] = ativo(p) ? r[p] / diag[p] : 0; rzn += r[p] * z[p]; }
    const beta = rzn / rz;
    rz = rzn;
    for (let p = 0; p < n; p++) d[p] = z[p] + beta * d[p];
  }
  // Fluxo pelas faces (×12μ): q_e = K_e·(G·dx − (φ_e − φ_p)) / dy por unidade de largura… somado sobre uma "seção".
  // A vazão total que atravessa cada coluna de faces leste é a mesma (conservação); usamos a média de todas.
  let Q = 0;
  const fluxo = new Float32Array(n);                                   // |q| médio da célula (para desenhar)
  const qe = new Float64Array(n), qn = new Float64Array(n);
  for (let p = 0; p < n; p++) {
    const i = p % nx, e = p - i + (i + 1) % nx, nn = (p + nx) % n;
    qe[p] = ke[p] * (gx - (x[e] - x[p]));                              // vazão pela face leste (célula inteira)
    qn[p] = kn[p] * (gy - (x[nn] - x[p]));
    Q += ax ? qe[p] : qn[p];
  }
  for (let p = 0; p < n; p++) {
    const qx = 0.5 * (qe[p] + qe[oeste(p)]) / dy, qy = 0.5 * (qn[p] + qn[sul(p)]) / dx;
    fluxo[p] = Math.hypot(qx, qy);
  }
  // Q somado em todas as faces = (vazão por seção) × (número de seções). Vazão por seção / largura = T·G.
  const secoes = ax ? nx : ny, largura = ax ? ny * dy : nx * dx;
  const T = Q / secoes / largura;
  return { T, h_eq: T > 0 ? Math.cbrt(T) : 0, fluxo, iteracoes: it, residuo: bn > 0 ? res / bn : 0, phi: x };
}

// Volume do vazio que de fato carrega água (|q| acima de 1 % do percentil 99) e o que fica parado (bolsões).
function resumirEscoamento(h, fluxo, dxdy) {
  const n = h.length, ord = Float64Array.from(fluxo).sort(), ref = ord[Math.floor(0.99 * (n - 1))] || 0;
  let vol = 0, parado = 0, vazio = 0;
  for (let i = 0; i < n; i++) {
    if (h[i] <= 0) continue;
    vazio++; vol += h[i];
    if (fluxo[i] < 0.01 * ref) parado += h[i];
  }
  return { volume_mm: vol / n, fracao_parada: vol > 0 ? parado / vol : 0, fracao_vazio: vazio / n, area_celula_mm2: dxdy };
}

// ---------------------------------------------------------------- ensaio virtual de outflow meter
//
// Outflow meter (princípio da ASTM E2380): um cilindro com um anel de borracha na base é apoiado no pavimento e cheio
// de água; mede-se o tempo para o nível cair entre duas marcas. A água sai pela textura, sob o anel.
// Modelo: escoamento de Reynolds radial, quase estático, sob um anel de raios r_i e r_o, com a transmissividade
// efetiva T do vazio sob a borracha (isotrópica: média geométrica de T_x e T_y). Com carga hidráulica h(t):
//     Q = 2π·T·ρ·g·h / (12·μ·ln(r_o/r_i)),      A_c·dh/dt = −Q
//     ⇒ h(t) = h1·e^(−t/τ),  τ = 12·μ·A_c·ln(r_o/r_i) / (2π·T·ρ·g),   tempo entre as marcas = τ·ln(h1/h2).
// Só escoamento laminar de filme fino: em textura aberta o escoamento real tem inércia e turbulência, e o tempo real
// é maior do que este. As dimensões do aparelho são SUPOSTAS e ajustáveis (a conferir na ASTM E2380).
const OUTFLOW = { r_i_mm: 25, anel_mm: 12, area_cilindro_mm2: Math.PI * 25 * 25, h1_mm: 150, h2_mm: 50, mu_Pa_s: 1.0e-3, rho_kg_m3: 998, g_m_s2: 9.81 };

// T em mm³ (transmissividade efetiva). Devolve o tempo em s (Infinity se nada passa).
function tempoOutflow(T_mm3, opcoes) {
  const o = { ...OUTFLOW, ...opcoes };
  if (!(T_mm3 > 0)) return Infinity;
  const T = T_mm3 * 1e-9, Ac = o.area_cilindro_mm2 * 1e-6, ro = o.r_i_mm + o.anel_mm;
  const tau = 12 * o.mu_Pa_s * Ac * Math.log(ro / o.r_i_mm) / (2 * Math.PI * T * o.rho_kg_m3 * o.g_m_s2);
  return tau * Math.log(o.h1_mm / o.h2_mm);
}

if (typeof module !== "undefined") module.exports = { resolverEscoamento, resumirEscoamento, tempoOutflow, OUTFLOW };
