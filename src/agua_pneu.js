// agua_pneu.js – água sob o pneu: carga carregada pela água, contato que sobra e contato seco × molhado
// (funções puras; também rodam no Node).
//
// 1) Carga na água. A água que entra sob a pegada gera uma pressão hidrodinâmica da ordem de ½·ρ·V². A sustentação
//    cresce com V² e iguala a carga na velocidade de aquaplanagem Vp (é a base da fórmula de Horne e do modelo de
//    três zonas de Moore). Fração da carga levada pela água:   f = min(1, (V / Vp)²).
//    O pavimento recebe a pressão que sobra, p·(1 − f): o contato real é recalculado com ela e encolhe até zero em Vp.
// 2) Contato seco × molhado. Em cada mancha de contato (região contígua da malha), a borracha espreme o filme
//    (Reynolds, placas paralelas, como no pêndulo). O tempo para o filme cair de h0 até a altura da microtextura é
//        t_s = η·b² / (2·p) · (1/h_crit² − 1/h0²)
//    (b = extensão da mancha no sentido da via, p = pressão média nela). A mancha passa pela pegada em T = L / V; fica
//    seca na fração 1 − t_s/T da passagem (zero se t_s ≥ T). Contato seco = soma das manchas × essa fração.
"use strict";

function cargaNaAgua(v_kmh, vp_kmh) { return vp_kmh > 0 ? Math.min(1, (v_kmh / vp_kmh) ** 2) : 1; }

function tempoParaSecar(h0, hcrit, p, b, eta) {
  if (h0 <= hcrit) return 0;
  return (eta || 1.0e-9) * b * b / (2 * p) * (1 / (hcrit * hcrit) - 1 / (h0 * h0));
}

// Manchas de contato (vizinhança de 4) numa malha ny × nx (linha = j, coluna = i, i no sentido da via).
function manchasDeContato(p, nx, ny) {
  const n = nx * ny, rotulo = new Int32Array(n).fill(-1), fila = new Int32Array(n), manchas = [];
  for (let s = 0; s < n; s++) {
    if (!(p[s] > 0) || rotulo[s] >= 0) continue;
    const id = manchas.length;
    let ini = 0, fim = 0, soma = 0, imin = Infinity, imax = -Infinity;
    rotulo[s] = id; fila[fim++] = s;
    while (ini < fim) {
      const q = fila[ini++], i = q % nx, j = (q - i) / nx;
      soma += p[q]; if (i < imin) imin = i; if (i > imax) imax = i;
      const viz = [i > 0 ? q - 1 : -1, i < nx - 1 ? q + 1 : -1, j > 0 ? q - nx : -1, j < ny - 1 ? q + nx : -1];
      for (const w of viz) if (w >= 0 && p[w] > 0 && rotulo[w] < 0) { rotulo[w] = id; fila[fim++] = w; }
    }
    manchas.push({ celulas: fim, p_media: soma / fim, colunas: imax - imin + 1 });
  }
  return { rotulo, manchas };
}

// o: { dx (mm, sentido da via), h0, hcrit, T (s), eta } → { fracao_contato, fracao_seca, seco (fração seca por célula) }
function contatoSecoMolhado(p, nx, ny, o) {
  const { rotulo, manchas } = manchasDeContato(p, nx, ny), n = nx * ny, seco = new Float32Array(n);
  const parte = manchas.map((m) => {
    const ts = tempoParaSecar(o.h0, o.hcrit, m.p_media, m.colunas * o.dx, o.eta);
    return o.T > 0 ? Math.max(0, 1 - ts / o.T) : 0;
  });
  let contato = 0, somaSeca = 0;
  for (let q = 0; q < n; q++) if (rotulo[q] >= 0) { contato++; seco[q] = parte[rotulo[q]]; somaSeca += seco[q]; }
  return { fracao_contato: contato / n, fracao_seca: somaSeca / n, seco, manchas: manchas.length };
}

// Filme espremido numa linha sob a sapata (como no pêndulo): p em ordem de x, com a frente da sapata no fim (o ponto
// i passou (m − 1 − i)·dx / v segundos sob ela). Cada trecho contíguo com p > 0 é uma mancha de largura b e pressão
// média pm. → { h (mm, NaN fora do contato), seco (1 onde h ≤ h_crit), manchas: [{ i0, i1, b, pm, t0, t1 }] }
function filmeNaLinha(p, dx, v_mm_s, h0, hcrit, eta) {
  const m = p.length, h = new Float64Array(m).fill(NaN), seco = new Uint8Array(m), manchas = [];
  const filme = (pm, t, b) => (pm > 0 && t > 0 ? 1 / Math.sqrt(1 / (h0 * h0) + 2 * pm * t / ((eta || 1.0e-9) * b * b)) : h0);
  for (let i0 = 0; i0 < m;) {
    if (!(p[i0] > 0)) { i0++; continue; }
    let i1 = i0, sp = 0;
    while (i1 < m && p[i1] > 0) sp += p[i1++];
    const b = (i1 - i0) * dx, pm = sp / (i1 - i0);
    for (let i = i0; i < i1; i++) { h[i] = filme(pm, (m - 1 - i) * dx / v_mm_s, b); seco[i] = h[i] <= hcrit ? 1 : 0; }
    manchas.push({ i0, i1, b, pm, t0: (m - i1) * dx / v_mm_s, t1: (m - 1 - i0) * dx / v_mm_s });
    i0 = i1;
  }
  return { h, seco, manchas };
}

if (typeof module !== "undefined") module.exports = { cargaNaAgua, tempoParaSecar, manchasDeContato, contatoSecoMolhado, filmeNaLinha };
