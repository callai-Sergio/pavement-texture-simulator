// contato_pagina.js – contato da borracha com o pavimento na página: estado da borracha (pressão, E, modelo, água sob o
// pneu), malha do contato e a solução em fatias de tempo. Comum às abas Borracha, Água (água sob a borracha) e Séries;
// a física está em contato.js (sólido elástico), borracha.js (molas) e agua_pneu.js (carga levada pela água).
"use strict";

const NY_C = 64, NX_C = 256;                 // malha do contato (potências de 2 para a FFT): ≈ 0,5 × 0,4 mm
const ESPESSURA_MM = 5;                       // modelo de molas: k = E / espessura (E = 10 MPa → 2 MPa/mm)
const MAX_ITER_CONTATO = 600, ORCAMENTO_MS = 22;
estado.borracha = {
  preset: "carro", geo: PNEUS.carro, pressao: PNEUS.carro.pressao_MPa, carga: PNEUS.carro.carga_kN, E: 10,
  modelo: "solido", vista: "pavimento", corte: 0.5,
  agua: false, lamina: 1, v: 60, sulco: 8, pos: 0.5,       // pos: posição na pegada (0 = entrada, 1 = saída)
  camada: 0,                                   // (*) espessura da camada finita (mm); 0 = meio-espaço
};

// Água sob o pneu (null se a pista está seca): velocidade de aquaplanagem e fração da carga levada pela água.
function aguaPneu(ctx) {
  const bo = estado.borracha;
  if (!bo.agua) return null;
  const lamina = laminaSobPneu(ctx);
  const vp = lamina > 0 ? velocidadeAquaplanagem(bo.pressao * 1000, bo.sulco, lamina, texturaPeloMPD(ctx.sup.parametros.MPD)) : Infinity;
  return { vp, f: cargaNaAgua(bo.v, vp) };
}
// Lâmina acima da textura: a da aba Borracha, ou a da função laminaDe (app da água: pode vir da chuva, uma por pavimento).
function laminaSobPneu(ctx) { const bo = estado.borracha; return bo.laminaDe ? bo.laminaDe(ctx) : bo.lamina; }
let reagendado = false;

// Recorte reduzido à malha do contato e preparado para o modelo de molas (comparação, corte e pegada usam esta malha).
function gradeContato(ctx) {
  const b = ctx.borracha || (ctx.borracha = {});
  if (b.grade) return b.grade;
  const sup = ctx.sup, z = Float64Array.from(reamostrarMedia(ctx.z, sup.ny, sup.nx, NY_C, NX_C));
  b.grade = {
    z, n: z.length, dx: sup.nx * sup.passo_mm / NX_C, dy: sup.ny * sup.passo_mm / NY_C,
    prep: prepararContato(Float64Array.from(z).sort()), bufP: new Float32Array(ctx.z.length),
    bufU: new Float32Array(ctx.z.length), pW: new Float64Array(z.length),
  };
  b.solver = null; b.chave = "";
  return b.grade;
}

// Contato no estado atual dos controles (pressão, E). No sólido, itera dentro do orçamento de tempo e
// devolve o que tiver; 'pronto' diz se convergiu. Usado também pela água sob a borracha (aba Água), que é um ensaio
// parado: com 'parada' a água não carrega nada, mesmo com a pista molhada ligada na aba Borracha.
function contatoAtual(ctx, modelo, orcamento_ms, parada) {
  const g = gradeContato(ctx), b = ctx.borracha, bo = estado.borracha, k = bo.E / ESPESSURA_MM, ag = parada ? null : aguaPneu(ctx);
  const P = ag ? bo.pressao * (1 - ag.f) : bo.pressao;                     // com água: só o que a água não carrega
  if (P <= 1e-4) {                                                         // aquaplanagem: nenhum contato
    let zmax = -Infinity; for (let i = 0; i < g.n; i++) zmax = Math.max(zmax, g.z[i]);
    g.pW.fill(0);
    const nada = { c: zmax, resumo: resumirContato(g.z, zmax, k), p: g.pW, u: null, pronto: true, k };
    return { ...nada, winkler: nada };
  }
  const cW = cotaDaBorracha(g.prep, P / k), resW = resumirContato(g.z, cW, k);
  for (let i = 0; i < g.n; i++) g.pW[i] = k * Math.max(g.z[i] - cW, 0);
  const winkler = { c: cW, resumo: resW, p: g.pW, u: null, pronto: true, k };
  if (modelo !== "solido") return { ...winkler, winkler };
  if (!b.solver || b.camada !== bo.camada) {
    b.solver = criarContato({ z: g.z, nx: NX_C, ny: NY_C, dx: g.dx, dy: g.dy, E_MPa: bo.E, espessura_mm: bo.camada || undefined });
    b.camada = bo.camada; b.chave = "";
  }
  const chave = P + "|" + bo.E;
  if (chave !== b.chave) { b.solver.definir(P, bo.E); b.chave = chave; }
  const s = b.solver, t0 = performance.now();
  while (!s.convergiu && s.iteracoes < MAX_ITER_CONTATO && performance.now() - t0 < orcamento_ms) s.iterar(2);
  const f = s.campos();
  return { c: f.c, resumo: f.resumo, p: s.p, u: f.u, pronto: s.convergiu || s.iteracoes >= MAX_ITER_CONTATO, winkler, solver: s };
}

// Continua o cálculo no próximo quadro, sem travar a página, enquanto algum contexto não convergiu.
function reagendar(aba) {
  if (reagendado) return;
  reagendado = true;
  // setTimeout (e não requestAnimationFrame): cada fatia é limitada por ORCAMENTO_MS e o navegador desenha entre as
  // fatias; também avança em navegador sem interface e em aba em segundo plano.
  setTimeout(() => { reagendado = false; if (estado.aba === aba) renderizar(); }, 0);
}
