// nucleo.js – estado da página, dados embutidos e utilidades comuns a todas as abas.
//
// Cada aba é um objeto registrado com registrarAba({ id, legenda, renderizar, textos, ligar, lerEndereco,
// aoTrocarSuperficie, aoMudarJanela, parar }).
// Os ajustes da aba (nível da água, pressão, cortes dos filtros…) ficam em estado.<aba>; o que depende do
// pavimento fica no CONTEXTO da superfície (ctx), para a comparação lado a lado ter dois contextos: A e B.
"use strict";

const CINZA = 0.74;
// Cores da água, iguais às das legendas: ligada à borda (1 = LIGADA), presa (2 = PRESA) e contato que ainda tem filme d'água.
const COR_AGUA = { 1: [0.24, 0.545, 0.88], 2: [0.60, 0.31, 0.82] };
const COR_MOLHADO = [0.55, 0.80, 0.97];
const el = (id) => document.getElementById(id);
const DADOS = JSON.parse(el("dados").textContent);
const ABAS = [];
const estado = { aba: "superficie", exagero: 1, cor: "altura", A: null, B: null };
const visoes = { A: null, B: null };

function registrarAba(aba) { ABAS.push(aba); }
function abaAtual() { return ABAS.find((a) => a.id === estado.aba); }
function contextos() { return estado.B ? [estado.A, estado.B] : [estado.A]; }

// Escala de pressão (igual à barra da legenda): amarelo claro → laranja → vermelho → vinho.
const ESCALA_PRESSAO = [[1.0, 0.90, 0.42], [0.96, 0.55, 0.17], [0.82, 0.16, 0.12], [0.36, 0.04, 0.18]];

function corPressao(u, saida, i) {
  const p = Math.min(Math.max(u, 0), 1) * (ESCALA_PRESSAO.length - 1);
  const k = Math.min(Math.floor(p), ESCALA_PRESSAO.length - 2), f = p - k;
  for (let c = 0; c < 3; c++) saida[i + c] = ESCALA_PRESSAO[k][c] + (ESCALA_PRESSAO[k + 1][c] - ESCALA_PRESSAO[k][c]) * f;
}

// Escala divergente (azul → cinza → vermelho), u de −1 a 1: o que um filtro tira, para baixo ou para cima.
function corDivergente(u, saida, i) {
  const v = Math.min(Math.max(u, -1), 1), a = Math.abs(v), alvo = v < 0 ? [0.17, 0.42, 0.78] : [0.80, 0.22, 0.17];
  for (let c = 0; c < 3; c++) saida[i + c] = CINZA + (alvo[c] - CINZA) * a;
}

// Alturas em mm (Float32Array, ny × nx) a partir do int16 em base64 (little-endian).
function decodificarAlturas(sup) {
  if (sup.zSint) return Float32Array.from(sup.zSint);       // gêmeo sintético: alturas geradas na página
  const bin = atob(sup.z_b64), n = sup.nx * sup.ny, z = new Float32Array(n);
  const k = sup.escala_um / 1000;
  for (let i = 0; i < n; i++) {
    const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    z[i] = (v >= 32768 ? v - 65536 : v) * k;
  }
  return z;
}

// Contexto de uma superfície: alturas, quantis e os caches que cada aba pendura nele (ctx.agua, ctx.borracha…).
// Janela de escala global (aba Filtros): λ_min e λ_max em mm; 0 = sem filtro desse lado.
estado.janela = { min: 0, max: 0 };
function janelaAtiva() { return estado.janela.min > 0 || estado.janela.max > 0; }
// Alturas do recorte já com a janela de escala (é o que os modelos usam).
function alturasComJanela(sup, bruto) {
  const z = bruto || decodificarAlturas(sup);
  return janelaAtiva() ? Float32Array.from(janelaDeEscala2D(Float64Array.from(z), sup.nx, sup.ny, sup.passo_mm, estado.janela.min, estado.janela.max)) : z;
}

function criarContexto(indice) {
  const sup = superficie(indice), zBruto = decodificarAlturas(sup), z = alturasComJanela(sup, zBruto), ordenado = Float32Array.from(z).sort();
  const ctx = { indice, sup, z, zBruto, ordenado, faixa: null };
  ctx.faixa = [quantil(ctx, 0.01), quantil(ctx, 0.99)];      // vales extremos saturam em vez de achatar as cores
  return ctx;
}

// ---------------------------------------------------------------- gêmeos sintéticos
// "Comparar com" → gêmeo sintético do pavimento A: mesmo espectro do recorte, fases aleatórias (S2) ou IAAFT (S3,
// também as mesmas alturas). Índice "S2:<a>" / "S3:<a>"; gerado num Worker (o S3 leva alguns segundos) e guardado.
const SINTETICAS = {};
const TIPOS_SINTETICOS = ["S2", "S3"];
function superficie(indice) { return typeof indice === "string" ? SINTETICAS[indice] : DADOS.superficies[indice]; }

// Parâmetros do gêmeo, comparáveis aos oficiais do pavimento A. Regra:
//  - só do espectro (Sq da SL5 e da SF, Hurst): iguais aos de A, porque o gêmeo tem o mesmo espectro;
//  - da distribuição de alturas (Ssk, Sku, Sk, Spk, Svk, Rsk e g-factor dos perfis):
//      IAAFT → iguais aos de A (mesmas alturas);
//      gaussiana → calculados no próprio gêmeo, como o TextureLab faz, com as alturas escaladas para o Sq oficial de A
//      (os adimensionais não dependem da escala);
//  - MPD: o oficial de A vezes a razão entre o MPD do gêmeo e o da componente periódica de A (mesmo preparo), porque
//    o recorte sozinho (SL5, linhas de 100 mm) dá cerca de metade do MPD oficial. MPD do recorte = cadeia A
//    (passa-baixa de 2,4 mm) com um segmento por linha.
function mpdDoRecorte(z, nx, ny, passo) {
  const msd = [];
  for (let j = 0; j < ny; j++) {
    const lp = passaBaixaISO13473(Float64Array.from(z.subarray(j * nx, (j + 1) * nx)), passo, 2.4);
    for (const s of segmentosMSD(lp, passo, (nx - 1) * passo).segmentos) if (isFinite(s.msd)) msd.push(s.msd);
  }
  return msd.length ? msd.reduce((a, b) => a + b, 0) / msd.length : NaN;
}

// Perfis do recorte (cada linha = um segmento de 100 mm, rampa tirada, sem passa-baixa): médias de Rsk e g-factor.
function perfisDoRecorte(z, nx, ny) {
  let rsk = 0, g = 0;
  for (let j = 0; j < ny; j++) {
    const x = Float64Array.from(z.subarray(j * nx, (j + 1) * nx));
    let st = 0, sy = 0, stt = 0, sty = 0;
    for (let i = 0; i < nx; i++) { st += i; sy += x[i]; stt += i * i; sty += i * x[i]; }
    const b = (nx * sty - st * sy) / (nx * stt - st * st), a = (sy - b * st) / nx;
    for (let i = 0; i < nx; i++) x[i] -= a + b * i;
    rsk += estatisticas(x, 0).sk; g += gFactor(x);
  }
  return { rsk: rsk / ny, g: g / ny };
}

function parametrosDoGemeo(base, tipo, zB, zA) {
  const par = {}, o = base.parametros, { nx, ny, passo_mm } = base, num_ = (v) => (v !== null && v !== undefined && isFinite(v) ? v : null);
  for (const k in o) par[k] = null;
  const mA = mpdDoRecorte(zA, nx, ny, passo_mm), mB = mpdDoRecorte(zB, nx, ny, passo_mm);
  par.MPD = num_(o.MPD) !== null && mA > 0 && isFinite(mB) ? o.MPD * mB / mA : null;
  for (const k of ["SL5_Sq", "SF_Sq", "H_macro"]) if (k in o) par[k] = num_(o[k]);                 // mesmo espectro
  const alturas = ["SL5_Ssk", "SL5_Sku", "SL5_Sk", "SL5_Spk", "SL5_Svk", "perfil_Rsk_media", "g_factor_media"];
  if (tipo === "S3") { for (const k of alturas) if (k in o) par[k] = num_(o[k]); return par; }        // mesmas alturas
  const e = estatisticas2D(zB, nx, ny, 0), esc = num_(o.SL5_Sq) !== null && e.q > 0 ? o.SL5_Sq / e.q : 1;
  const sk = familiaSk(Float64Array.from(zB, (v) => v * esc)), pf = perfisDoRecorte(zB, nx, ny);
  Object.assign(par, { SL5_Ssk: e.sk, SL5_Sku: e.ku, SL5_Sk: sk.k, SL5_Spk: sk.pk, SL5_Svk: sk.vk, perfil_Rsk_media: pf.rsk, g_factor_media: pf.g });
  for (const k in par) if (!(k in o)) delete par[k];
  return par;
}

function montarSintetica(a, tipo, r) {
  const base = DADOS.superficies[a], sup = {
    sintetica: tipo, base, tipo: base.tipo, nx: base.nx, ny: base.ny, passo_mm: base.passo_mm, mp: base.mp, frac_invalidos: 0,
    zSint: r.z, perfis: {}, srt: null, psd_medicoes: [], iteracoes: r.iteracoes, erroEspectro: r.erroEspectro, ms: r.ms,
  };
  sup.parametros = parametrosDoGemeo(base, tipo, r.z, r.referencia);
  return (SINTETICAS[tipo + ":" + a] = sup);
}

// Gera no Worker (código das funções puras de contato.js, psd.js e sinteticas.js); sem Worker, gera aqui mesmo.
let trabalhador = null;
function pedirSintetica(a, tipo) {
  const base = DADOS.superficies[a], z = decodificarAlturas(base), args = [z, base.nx, base.ny, tipo, 1 + a];
  const t0 = Date.now(), fim = (r) => montarSintetica(a, tipo, { ...r, ms: Date.now() - t0 });
  try {
    if (!trabalhador) {
      const fonte = [planoFFT, fft1, removerPlano, criarFFTQualquer, criarFFT2DQualquer, componentePeriodica, aleatorio, trocarPorPostos, gemeoSintetico]
        .map(String).join("\n") + "\nonmessage = (e) => { const r = gemeoSintetico(...e.data.args); postMessage({ id: e.data.id, z: r.z, referencia: r.referencia, iteracoes: r.iteracoes, erroEspectro: r.erroEspectro }, [r.z.buffer, r.referencia.buffer]); };";
      trabalhador = new Worker(URL.createObjectURL(new Blob(['"use strict";\n' + fonte], { type: "text/javascript" })));
      trabalhador.pendentes = {};
      trabalhador.onmessage = (e) => { const p = trabalhador.pendentes[e.data.id]; delete trabalhador.pendentes[e.data.id]; if (p) p(e.data); };
    }
    const id = tipo + ":" + a;
    return new Promise((ok) => { trabalhador.pendentes[id] = (r) => ok(fim(r)); trabalhador.postMessage({ id, args }); });
  } catch (e) {
    return new Promise((ok) => setTimeout(() => ok(fim(gemeoSintetico(...args))), 30));
  }
}

// Quantil p (0–1) das alturas do recorte.
function quantil(ctx, p) {
  const o = ctx.ordenado;
  return o[Math.min(o.length - 1, Math.max(0, Math.round(p * (o.length - 1))))];
}

// Pacote anonimizado traz "nome" (ex.: "SMA 2"); o pacote bruto do TextureLab só traz trecho e revestimento.
function nomeDaSuperficie(s) {
  if (s.sintetica) return nomeDaSuperficie(s.base) + " · " + t("sint_curto_" + s.sintetica);
  return s.nome || (s.trecho + " · " + s.revestimento);
}

// Linha de tabela: nome | valor de A | (valor de B) — com a unidade em letra menor.
// Na comparação a unidade vai para o nome, para as duas colunas de valores caberem.
function linha(tabela, nome, valores, unidade) {
  const tr = tabela.insertRow(), lista = Array.isArray(valores) ? valores : [valores], duas = lista.length > 1;
  const cn = tr.insertCell();
  cn.textContent = nome;
  if (duas && unidade) cn.appendChild(Object.assign(document.createElement("small"), { textContent: " (" + unidade + ")" }));
  for (const valor of lista) {
    const c = tr.insertCell();
    c.textContent = valor;
    if (unidade && !duas) c.appendChild(Object.assign(document.createElement("small"), { textContent: " " + unidade }));
  }
  if (!duas && estado.B) tr.cells[1].colSpan = 2;            // valor comum às duas superfícies
}

// Cabeçalho com os nomes de A e B quando a comparação está ligada.
function cabecalho(tabela) {
  tabela.textContent = "";
  if (!estado.B) return;
  const tr = tabela.createTHead().insertRow();
  tr.appendChild(document.createElement("th"));
  for (const ctx of contextos()) tr.appendChild(Object.assign(document.createElement("th"), { textContent: nomeDaSuperficie(ctx.sup) }));
}

// Lê um campo do resumo de cada contexto e devolve a lista de textos formatados.
// Controles que um app pode não ter: sem o elemento na página, não fazem nada.
function mostrarValor(id, valor, texto) {                  // valor do controle e o texto ao lado (<id>-valor)
  if (el(id)) el(id).value = valor;
  if (texto !== undefined && el(id + "-valor")) el(id + "-valor").textContent = texto;
}
function esconder(id, sim) { if (el(id)) el(id).hidden = sim; }
function escrever(id, texto) { if (el(id)) el(id).textContent = texto; }
function ouvir(id, evento, f) { if (el(id)) el(id).addEventListener(evento, f); }

function deCadaUm(f, casas) {
  return contextos().map((ctx) => { const v = f(ctx); return typeof v === "string" ? v : num(v, casas); });
}

// Curva de Abbott do recorte com uma cota marcada. Pinta a área entre a cota e a curva:
// abaixo da cota (água) ou acima dela (material que penetra na borracha). 'outro' desenha a curva de B tracejada.
function desenharAbbott(cv, ctx, nivel, acima, corArea, outro) {
  const o = ctx.ordenado;
  if (!cv.clientWidth) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
  const cor = (v) => css.getPropertyValue(v).trim();
  g.scale(dpr, dpr);
  const m = { e: 40, d: 14, c: 8, b: 30 }, lw = W - m.e - m.d, lh = H - m.c - m.b;
  let zmin = o[0], zmax = o[o.length - 1];
  if (outro) { zmin = Math.min(zmin, outro.ordenado[0]); zmax = Math.max(zmax, outro.ordenado[outro.ordenado.length - 1]); }
  const X = (mr) => m.e + mr * lw, Y = (z) => m.c + (zmax - z) / (zmax - zmin) * lh;
  const N = 200, altura = (oo, i) => oo[Math.round((1 - i / N) * (oo.length - 1))];   // i/N = fração de material

  nivel = Math.min(Math.max(nivel, zmin), zmax);           // fora da faixa (contato total): marca na borda
  g.fillStyle = cor(corArea); g.globalAlpha = 0.45;
  g.beginPath();
  g.moveTo(X(0), Y(nivel));
  for (let i = 0; i <= N; i++) g.lineTo(X(i / N), Y(acima ? Math.max(altura(o, i), nivel) : Math.min(altura(o, i), nivel)));
  g.lineTo(X(1), Y(nivel)); g.closePath(); g.fill();
  g.globalAlpha = 1;

  g.strokeStyle = cor("--borda"); g.lineWidth = 1;
  g.strokeRect(m.e + 0.5, m.c + 0.5, lw, lh);
  if (outro) {
    g.strokeStyle = cor("--serie-b"); g.lineWidth = 1.5; g.setLineDash([5, 4]);   // comparação: B na cor dele
    g.beginPath();
    for (let i = 0; i <= N; i++) g[i ? "lineTo" : "moveTo"](X(i / N), Y(altura(outro.ordenado, i)));
    g.stroke(); g.setLineDash([]);
  }
  g.strokeStyle = cor(outro ? "--serie" : "--texto"); g.lineWidth = 1.5;
  g.beginPath();
  for (let i = 0; i <= N; i++) g[i ? "lineTo" : "moveTo"](X(i / N), Y(altura(o, i)));
  g.stroke();
  g.strokeStyle = cor(corArea); g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(m.e, Y(nivel)); g.lineTo(m.e + lw, Y(nivel)); g.stroke();

  g.fillStyle = cor("--suave"); g.font = "10.5px Montserrat, system-ui, sans-serif";
  g.textAlign = "right"; g.textBaseline = "middle";
  for (const v of [zmax, 0, zmin]) if (v === 0 || Math.abs(Y(v) - Y(0)) > 12) g.fillText(num(v, 1), m.e - 5, Y(v));
  g.textAlign = "center"; g.textBaseline = "top";
  for (const v of [0, 50, 100]) g.fillText(String(v), X(v / 100), m.c + lh + 4);
  g.fillText(t("agua_eixo_x"), m.e + lw / 2, m.c + lh + 16);
}

// Animação simples de 0 → fim em 'duracao_s'. passo(valor) devolve false para parar antes do fim.
function criarAnimacao() {
  let quadro = 0, ativa = false;
  return {
    get ativa() { return ativa; },
    iniciar(de, ate, duracao_s, passo) {
      cancelAnimationFrame(quadro);
      ativa = true;
      let v = de, antes = performance.now();
      const f = (agora) => {
        v = Math.min(ate, v + (agora - antes) / 1000 * (ate - de) / duracao_s);
        antes = agora;
        if (v >= ate) ativa = false;
        if (passo(v) === false) ativa = false;
        if (ativa) quadro = requestAnimationFrame(f);
        else atualizarTextos();
      };
      quadro = requestAnimationFrame(f);
    },
    parar() { cancelAnimationFrame(quadro); ativa = false; },
  };
}

// Desenha a superfície (alturas + cores) na visão do contexto.
function mostrarNaVisao(ctx, alturas, rgb) {
  const v = ctx === estado.B ? visoes.B : visoes.A;
  if (v) { v.definirAlturas(alturas); v.definirCores(rgb); }
}

// ---------------------------------------------------------------- incerteza (Monte Carlo) sem travar a página
// bandaMC devolve o resumo quando pronto (ou null enquanto calcula; ao terminar, os textos são refeitos).
// f: (parâmetros sorteados) → número ou lista de números. Resultado: lista de { mediana, p5, p95, canto_min, canto_max }.
estado.mc = { n: APP.monteCarlo ? 60 : 0 };
const filaMC = [];
let mcAgendado = false;
function bandaMC(ctx, nome, chave, faixas, f) {
  const n = estado.mc.n;
  if (!(n > 0)) return null;
  const c = ctx.mc || (ctx.mc = {}), k = chave + "|" + n + "|" + JSON.stringify(faixas);
  let tarefa = c[nome];
  if (!tarefa || tarefa.chave !== k) {
    const cantos = cantosDaFaixa(faixas);
    tarefa = c[nome] = { chave: k, nc: cantos.length, amostras: [...cantos, ...amostrarUniforme(faixas, n)], valores: [], f, pronto: null, aba: estado.aba };
    filaMC.push(tarefa);
  }
  if (!tarefa.pronto && !mcAgendado) { mcAgendado = true; setTimeout(avancarMC, 20); }
  return tarefa.pronto;
}
function avancarMC() {
  mcAgendado = false;
  const t0 = performance.now();
  let terminou = false;
  while (filaMC.length && performance.now() - t0 < 25) {
    const tr = filaMC[0];
    if (tr.aba !== estado.aba) { filaMC.shift(); tr.chave = ""; continue; }          // trocou de aba: descarta
    const v = tr.f(tr.amostras[tr.valores.length]);
    tr.valores.push(Array.isArray(v) ? v : [v]);
    if (tr.valores.length === tr.amostras.length) {
      tr.pronto = tr.valores[0].map((_, j) => {
        const cantos = tr.valores.slice(0, tr.nc).map((x) => x[j]), sorteios = tr.valores.slice(tr.nc).map((x) => x[j]);
        return { ...resumirAmostras(sorteios), canto_min: Math.min(...cantos), canto_max: Math.max(...cantos) };
      });
      filaMC.shift(); terminou = true;
    }
  }
  if (terminou) atualizarTextos();
  if (filaMC.length && !mcAgendado) { mcAgendado = true; setTimeout(avancarMC, 0); }
}
// "mediana [p5 – p95]" e "mín – máx" dos cantos, ou "…" enquanto calcula.
function textoBanda(b, casas, escala) {
  const k = escala || 1;
  return b ? num(b.mediana * k, casas) + " [" + num(b.p5 * k, casas) + " – " + num(b.p95 * k, casas) + "]" : estado.mc.n > 0 ? "…" : "–";
}
function textoCantos(b, casas, escala) {
  const k = escala || 1;
  return b ? num(b.canto_min * k, casas) + " – " + num(b.canto_max * k, casas) : estado.mc.n > 0 ? "…" : "–";
}
