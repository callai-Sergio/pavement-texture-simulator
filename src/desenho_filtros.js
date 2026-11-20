// desenho_filtros.js – desenhos 2D da aba Filtros: cadeia A até o MSD, perfil nativo com os filtros S/L, espectro.
// Usa preparar2D() e coresDoTema() de desenho_borracha.js.
"use strict";

function faixaDe(listas) {
  let lo = Infinity, hi = -Infinity;
  for (const x of listas) for (let i = 0; i < x.length; i++) if (isFinite(x[i])) { lo = Math.min(lo, x[i]); hi = Math.max(hi, x[i]); }
  if (!(hi > lo)) { lo -= 0.5; hi += 0.5; }
  return [lo, hi];
}

function eixoX(ctx, K, X, y, total, passoMarca, rotulo, W) {
  ctx.fillStyle = K.suave; ctx.strokeStyle = K.suave; ctx.lineWidth = 1; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let v = 0; v <= total + 1e-9; v += passoMarca) {
    ctx.beginPath(); ctx.moveTo(X(v), y); ctx.lineTo(X(v), y + 4); ctx.stroke();
    if (X(v) < W - 34) ctx.fillText(String(Math.round(v * 100) / 100), X(v), y + 5);
  }
  ctx.textAlign = "right"; ctx.fillText(rotulo, W - 8, y + 5);
  ctx.textBaseline = "alphabetic";
}

function barraVertical(ctx, K, x, Y, mm) {                     // barra de escala vertical (mm)
  ctx.strokeStyle = K.suave; ctx.fillStyle = K.suave; ctx.lineWidth = 1;
  const y0 = Y(0), y1 = Y(mm);
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
  ctx.save(); ctx.translate(x + 11, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center";
  ctx.fillText(mm + " mm", 0, 0); ctx.restore();
}

// Um quadro por superfície, empilhados no mesmo canvas (comparação lado a lado): itens = [{ nome, cor, d }].
// Cada desenho recebe a sua faixa do canvas como 'regiao'; o nome vai no canto direito, na cor da superfície.
function desenharPorSuperficie(cv, itens, desenhar) {
  const q = preparar2D(cv);
  if (!q || !itens.length) return;
  if (itens.length === 1) { desenhar(cv, itens[0].d, q); return; }
  const { ctx, W, H } = q, K = coresDoTema(), h = H / itens.length;
  itens.forEach((it, i) => {
    ctx.save();
    ctx.translate(0, i * h);
    ctx.beginPath(); ctx.rect(0, 0, W, h); ctx.clip();
    desenhar(cv, it.d, { ctx, W, H: h });
    ctx.font = "600 10.5px Montserrat, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
    const largura = ctx.measureText(it.nome).width;
    ctx.fillStyle = K.cartao; ctx.globalAlpha = 0.85; ctx.fillRect(W - 12 - largura, h - 38, largura + 8, 15); ctx.globalAlpha = 1;
    ctx.fillStyle = it.cor; ctx.fillText(it.nome, W - 8, h - 26);
    ctx.restore();
  });
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1;
  for (let i = 1; i < itens.length; i++) { ctx.beginPath(); ctx.moveTo(0, i * h + 0.5); ctx.lineTo(W, i * h + 0.5); ctx.stroke(); }
}

// d: { passo, limpo, lp, msd: segmentosMSD(...), faixa: [lo, hi] (opcional, comum às superfícies), textos: { msd, limpo, lp, picos, x } }
function desenharCadeiaA(cv, d, regiao) {
  const q = regiao || preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), n = d.lp.length, mE = 30, mD = 10, mT = 34, mB = 22;
  const total = (n - 1) * d.passo, [lo, hi] = d.faixa || faixaDe([d.limpo, d.lp]);
  const X = (mm) => mE + mm / total * (W - mE - mD), Y = (v) => mT + (hi - v) / (hi - lo) * (H - mT - mB);
  // segmentos ao fundo
  d.msd.segmentos.forEach((s, k) => {
    ctx.fillStyle = k % 2 ? K.pegada : K.cartao;
    ctx.fillRect(X(s.inicio * d.passo), mT - 4, X(s.fim * d.passo) - X(s.inicio * d.passo), H - mT - mB + 4);
  });
  const linhaPerfil = (x, cor, lw) => {
    ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.beginPath();
    for (let i = 0; i < n; i++) ctx[i ? "lineTo" : "moveTo"](X(i * d.passo), Y(x[i]));
    ctx.stroke();
  };
  linhaPerfil(d.limpo, K.suave, 0.8);
  linhaPerfil(d.lp, K.texto, 1.4);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif";
  for (const s of d.msd.segmentos) {
    if (!isFinite(s.msd)) continue;
    const np = s.fim - s.inicio, meio = s.inicio + Math.floor(np / 2), rampa = (i, dz) => s.rampa[0] + s.rampa[1] * (i - s.inicio) + dz;
    ctx.setLineDash([4, 3]); ctx.strokeStyle = K.suave; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(s.inicio * d.passo), Y(rampa(s.inicio, s.media))); ctx.lineTo(X((s.fim - 1) * d.passo), Y(rampa(s.fim - 1, s.media))); ctx.stroke();
    ctx.setLineDash([]); ctx.strokeStyle = K.pressao; ctx.lineWidth = 1.5;
    for (const [a, b, h] of [[s.inicio, meio, s.altura1], [meio, s.fim - 1, s.altura2]]) {
      ctx.beginPath(); ctx.moveTo(X(a * d.passo), Y(rampa(a, h))); ctx.lineTo(X(b * d.passo), Y(rampa(b, h))); ctx.stroke();
    }
    ctx.fillStyle = K.pressao;
    for (const p of [s.pico1, s.pico2]) { ctx.beginPath(); ctx.arc(X(p * d.passo), Y(d.lp[p]), 3.5, 0, 2 * Math.PI); ctx.fill(); }
    ctx.textAlign = "center"; ctx.fillStyle = K.texto;
    ctx.fillText(d.textos.msd.replace("{v}", s.msd.toLocaleString(idiomaAtual, { minimumFractionDigits: 2, maximumFractionDigits: 2 })),
      X((s.inicio + np / 2) * d.passo), mT - 8);
  }
  barraVertical(ctx, K, 8, (v) => Y(lo) - (Y(lo) - Y(lo + 1)) * v, 1);
  eixoX(ctx, K, X, H - mB, total, 50, d.textos.x, W);
  ctx.textAlign = "left"; ctx.fillStyle = K.suave; ctx.fillText(d.textos.legenda, mE + 4, 14);
}

// d: { passo, x, suave, media, banda, S, zoom_mm, textos: { bruto, suave, media, banda, x } }
function desenharPerfilSL(cv, d, regiao) {
  const q = regiao || preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), n = d.x.length, total = (n - 1) * d.passo, mE = 30, mD = 10, mB = 22;
  const meio = total / 2, z = Math.min(d.zoom_mm, total), x0 = meio - z / 2, i0 = Math.max(0, Math.floor(x0 / d.passo)), i1 = Math.min(n - 1, Math.ceil((x0 + z) / d.passo));
  const X = (mm) => mE + (mm - x0) / z * (W - mE - mD);
  const sub = (a) => a.subarray(i0, i1 + 1);
  const hTopo = (H - mB) * 0.56, [lo1, hi1] = faixaDe([sub(d.x), sub(d.media)]), [lo2, hi2] = faixaDe([sub(d.banda)]);
  const esc = Math.min((hTopo - 22) / (hi1 - lo1), (H - mB - hTopo - 10) / (hi2 - lo2));      // mesma escala vertical nos dois
  const Y1 = (v) => 20 + (hTopo - 22) / 2 - (v - (lo1 + hi1) / 2) * esc;
  const Y2 = (v) => hTopo + 6 + (H - mB - hTopo - 10) / 2 - (v - (lo2 + hi2) / 2) * esc;
  const curva = (a, Y, cor, lw) => {
    ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.beginPath();
    const salto = Math.max(1, Math.floor((i1 - i0) / (2 * W)));
    for (let i = i0; i <= i1; i += salto) ctx[i === i0 ? "moveTo" : "lineTo"](X(i * d.passo), Y(a[i]));
    ctx.stroke();
  };
  curva(d.x, Y1, K.suave, 0.8);
  if (d.S > 0) curva(d.suave, Y1, K.destaque, 1.2);
  curva(d.media, Y1, K.pressao, 2);
  ctx.strokeStyle = K.borda; ctx.beginPath(); ctx.moveTo(mE, hTopo); ctx.lineTo(W - mD, hTopo); ctx.stroke();
  ctx.strokeStyle = K.borda; ctx.beginPath(); ctx.moveTo(mE, Y2(0)); ctx.lineTo(W - mD, Y2(0)); ctx.stroke();
  curva(d.banda, Y2, K.texto, 1.2);
  barraVertical(ctx, K, 8, (v) => Y2(lo2) - v * esc, esc > 60 ? 0.1 : 1);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif"; ctx.textAlign = "left";
  let x = mE + 4;
  for (const [txt, cor] of [[d.textos.bruto, K.suave], ...(d.S > 0 ? [[d.textos.suave, K.destaque]] : []), [d.textos.media, K.pressao]]) {
    ctx.fillStyle = cor; ctx.fillText(txt, x, 13); x += ctx.measureText(txt).width + 14;
  }
  ctx.fillStyle = K.texto; ctx.fillText(d.textos.banda, mE + 4, hTopo + 14);
  const marca = z > 50 ? 20 : z > 20 ? 5 : z > 5 ? 1 : 0.5;
  ctx.fillStyle = K.suave; ctx.strokeStyle = K.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let v = Math.ceil(x0 / marca) * marca; v <= x0 + z + 1e-9; v += marca) {
    ctx.beginPath(); ctx.moveTo(X(v), H - mB); ctx.lineTo(X(v), H - mB + 4); ctx.stroke();
    if (X(v) < W - 34) ctx.fillText(String(Math.round(v * 10) / 10), X(v), H - mB + 5);
  }
  ctx.textAlign = "right"; ctx.fillText(d.textos.x, W - 8, H - mB + 5); ctx.textBaseline = "alphabetic";
}

// d: { antes: [{lambda_mm, nivel_dB}], depois: [...], S, L, yMin, yMax (opcionais), textos: { antes, depois, transmissao, x, y } }
function desenharEspectro(cv, d, regiao) {
  const q = regiao || preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), mE = 34, mD = 30, mT = 26, mB = 22, nb = d.antes.length;
  const niveis = d.antes.concat(d.depois).map((b) => b.nivel_dB).filter(isFinite);
  const yMax = d.yMax !== undefined ? d.yMax : Math.ceil(Math.max(...niveis) / 10) * 10, yMin = d.yMin !== undefined ? d.yMin : Math.max(yMax - 70, Math.floor(Math.min(...niveis) / 10) * 10);
  const lw = (W - mE - mD) / nb, X = (k) => mE + (nb - 1 - k) * lw;                // λ longo à esquerda
  const Y = (db) => mT + (yMax - Math.max(db, yMin)) / (yMax - yMin) * (H - mT - mB);
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.fillStyle = K.suave; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  const passoDB = (H - mT - mB) / ((yMax - yMin) / 10) < 16 ? 20 : 10;   // quadro baixo (comparação): marcas de 20 dB
  for (let v = yMax; v >= yMin; v -= passoDB) {
    ctx.beginPath(); ctx.moveTo(mE, Y(v)); ctx.lineTo(W - mD, Y(v)); ctx.stroke();
    ctx.fillText(String(v), mE - 4, Y(v));
  }
  d.antes.forEach((b, k) => {
    ctx.fillStyle = K.borda; ctx.fillRect(X(k) + 1, Y(b.nivel_dB), lw - 2, Y(yMin) - Y(b.nivel_dB));
    const v = d.depois[k].nivel_dB;
    ctx.fillStyle = K.destaque; ctx.fillRect(X(k) + lw * 0.25, Y(v), lw * 0.5, Y(yMin) - Y(v));
  });
  // transmissão S × L (0–100 %, escala da direita)
  ctx.strokeStyle = K.pressao; ctx.lineWidth = 2; ctx.beginPath();
  const T = (lam) => (d.S > 0 ? transmissaoGauss(lam, d.S, false) : 1) * transmissaoGauss(lam, d.L, true);
  const nPts = 200, l0 = Math.log10(d.antes[0].lambda_mm), l1 = Math.log10(d.antes[nb - 1].lambda_mm);
  for (let i = 0; i <= nPts; i++) {
    const lg = l0 + (l1 - l0) * i / nPts, x = X(0) + lw / 2 - (lg - l0) / (l1 - l0) * (X(0) - X(nb - 1));
    const y = mT + (1 - T(Math.pow(10, lg))) * (H - mT - mB);
    ctx[i ? "lineTo" : "moveTo"](x, y);
  }
  ctx.stroke();
  ctx.fillStyle = K.pressao; ctx.textAlign = "left";
  ctx.fillText("100 %", W - mD + 2, mT); ctx.fillText("0", W - mD + 2, H - mB);
  ctx.fillStyle = K.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
  d.antes.forEach((b, k) => {
    const lam = b.lambda_mm, k10 = ((Math.round(10 * Math.log10(lam)) % 10) + 10) % 10;
    if ((k10 === 0 || k10 === 3 || k10 === 7) && X(k) + lw / 2 < W - 46) ctx.fillText(lam >= 1 ? String(Math.round(lam)) : String(Math.round(lam * 100) / 100), X(k) + lw / 2, H - mB + 4);
  });
  ctx.textAlign = "right"; ctx.fillText(d.textos.x, W - 4, H - mB + 4);
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.font = "10.5px Montserrat, system-ui, sans-serif";
  let x = mE;
  for (const [txt, cor] of [[d.textos.antes, K.suave], [d.textos.depois, K.destaque], [d.textos.transmissao, K.pressao]]) {
    ctx.fillStyle = cor; ctx.fillText(txt, x, 14); x += ctx.measureText(txt).width + 12;
  }
}
