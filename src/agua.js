// agua.js – modelo ilustrativo de água sobre a textura (funções puras, usadas na página e nos testes).
//
// Dois modos, ambos estáticos (sem velocidade de escoamento) e com vizinhança de 4 pontos:
//   nível      a água tem a mesma cota em todo o recorte; cada poça é classificada como ligada à
//              borda do recorte (pode escoar) ou presa numa bacia fechada.
//   retida     o que sobra depois de a água escoar pelas bordas: cada bacia fica cheia até o seu
//              ponto de transbordo (preenchimento de depressões, "priority-flood", Barnes et al. 2014).
"use strict";

const SECO = 0, LIGADA = 1, PRESA = 2;

// Classe de cada ponto para a água na cota `nivel` (mm): SECO, LIGADA à borda ou PRESA.
function classificarAgua(z, nx, ny, nivel) {
  const n = nx * ny, classe = new Uint8Array(n), fila = new Int32Array(n);
  let fim = 0;
  const visitar = (i) => { if (classe[i] === SECO && z[i] < nivel) { classe[i] = LIGADA; fila[fim++] = i; } };
  for (let i = 0; i < nx; i++) { visitar(i); visitar(n - nx + i); }
  for (let j = 0; j < ny; j++) { visitar(j * nx); visitar(j * nx + nx - 1); }
  for (let ini = 0; ini < fim; ini++) {
    const p = fila[ini], i = p % nx;
    if (i > 0) visitar(p - 1);
    if (i < nx - 1) visitar(p + 1);
    if (p >= nx) visitar(p - nx);
    if (p < n - nx) visitar(p + nx);
  }
  for (let p = 0; p < n; p++) if (classe[p] === SECO && z[p] < nivel) classe[p] = PRESA;
  return classe;
}

// Cota da água retida em cada ponto depois de escoar pelas bordas (igual a z onde fica seco).
function preencherBacias(z, nx, ny) {
  const n = nx * ny, cota = new Float32Array(n), visto = new Uint8Array(n);
  const monte = new Int32Array(n);                       // heap mínimo de índices, ordenado por cota
  let tam = 0;
  const inserir = (p) => {
    let k = tam++;
    while (k > 0) {
      const pai = (k - 1) >> 1;
      if (cota[monte[pai]] <= cota[p]) break;
      monte[k] = monte[pai]; k = pai;
    }
    monte[k] = p;
  };
  const retirar = () => {
    const topo = monte[0], ult = monte[--tam];
    let k = 0;
    for (;;) {
      let f = 2 * k + 1;
      if (f >= tam) break;
      if (f + 1 < tam && cota[monte[f + 1]] < cota[monte[f]]) f++;
      if (cota[ult] <= cota[monte[f]]) break;
      monte[k] = monte[f]; k = f;
    }
    monte[k] = ult;
    return topo;
  };
  const borda = (p) => { if (!visto[p]) { visto[p] = 1; cota[p] = z[p]; inserir(p); } };
  for (let i = 0; i < nx; i++) { borda(i); borda(n - nx + i); }
  for (let j = 0; j < ny; j++) { borda(j * nx); borda(j * nx + nx - 1); }
  const vizinho = (q, c) => { if (!visto[q]) { visto[q] = 1; cota[q] = z[q] > c ? z[q] : c; inserir(q); } };
  while (tam > 0) {
    const p = retirar(), c = cota[p], i = p % nx;
    if (i > 0) vizinho(p - 1, c);
    if (i < nx - 1) vizinho(p + 1, c);
    if (p >= nx) vizinho(p - nx, c);
    if (p < n - nx) vizinho(p + nx, c);
  }
  return cota;
}

// Resumo da água. `cota` é um número (modo nível) ou um vetor por ponto (modo retida);
// `classe` é opcional (sem ela, toda a água conta como presa).
// lamina_mm: volume por área (mm = L/m²); fracoes de 0 a 1.
function resumirAgua(z, cota, classe, folga) {
  const n = z.length, porPonto = typeof cota !== "number", eps = folga || 0;
  let volume = 0, volumePresa = 0, molhados = 0, profMax = 0;
  for (let p = 0; p < n; p++) {
    const d = (porPonto ? cota[p] : cota) - z[p];
    if (d <= eps) continue;
    molhados++; volume += d;
    if (d > profMax) profMax = d;
    if (!classe || classe[p] === PRESA) volumePresa += d;
  }
  return {
    lamina_mm: volume / n, lamina_presa_mm: volumePresa / n, fracao_molhada: molhados / n,
    fracao_volume_presa: volume > 0 ? volumePresa / volume : 0, profundidade_max_mm: profMax,
  };
}

// Corte na linha j (sentido x): cota do pavimento, topo da água e classe em cada ponto da linha.
// `cota` e `classe` como em resumirAgua; onde fica seco, topo = z e classe = SECO.
function perfilDaAgua(z, nx, j, cota, classe) {
  const o = j * nx, zr = Float32Array.from(z.subarray ? z.subarray(o, o + nx) : z.slice(o, o + nx));
  const topo = new Float32Array(nx), cl = new Uint8Array(nx), porPonto = typeof cota !== "number";
  let molhados = 0;
  for (let i = 0; i < nx; i++) {
    const c = porPonto ? cota[o + i] : cota, k = classe ? classe[o + i] : PRESA;
    if (c > zr[i] && k !== SECO) { topo[i] = c; cl[i] = k; molhados++; } else { topo[i] = zr[i]; cl[i] = SECO; }
  }
  return { z: zr, topo, classe: cl, fracao_molhada: molhados / nx };
}

if (typeof module !== "undefined") module.exports = { SECO, LIGADA, PRESA, classificarAgua, preencherBacias, resumirAgua, perfilDaAgua };
