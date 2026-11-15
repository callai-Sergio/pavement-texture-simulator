// desenho_aqua.js – pneu rodando sobre a lâmina d'água e velocidade de aquaplanagem × lâmina.
// Usa preparar2D(), coresDoTema(), rgbPressao() e seta() de desenho_borracha.js.
"use strict";

// d: { v_kmh, vp_kmh, lamina_mm, sulco_mm, textos: { v, vp, adere, aquaplana, molhada, seca } }
// Ilustração: a parte da pegada sobre a água cresce como (V / Vp)², a razão entre a pressão dinâmica da água e a do pneu.
function desenharPneuAgua(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema();
  const razao = Math.min(d.v_kmh / d.vp_kmh, 1.5), molhada = Math.min(1, razao * razao), aquaplana = razao >= 1;
  const chao = H - 30, R = Math.min((H - 80) / 2, W * 0.2), cx = W * 0.42;
  const sobe = aquaplana ? Math.min(10, 4 + (razao - 1) * 20) : 0, cy = chao - R + 3 - sobe;
  const esp = Math.max(4, Math.min(16, d.lamina_mm * 2.2));              // lâmina exagerada para aparecer
  ctx.fillStyle = K.pavimento; ctx.fillRect(0, chao, W, H - chao);
  // água: lâmina à frente (direita, o pneu anda para a direita), cunha sob a parte da pegada molhada, rastro mais fino atrás
  const hl = R * 0.42, xf = cx + hl, xm = xf - 2 * hl * molhada;
  ctx.fillStyle = K.agua; ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.moveTo(W, chao); ctx.lineTo(W, chao - esp); ctx.lineTo(xf + R * 0.5, chao - esp);
  ctx.quadraticCurveTo(xf + R * 0.15, chao - esp * 1.6, xf, chao - esp * 0.6); ctx.lineTo(xf, chao); ctx.closePath(); ctx.fill();   // onda à frente
  ctx.fillRect(0, chao - esp * 0.35, cx - hl - 6, esp * 0.35);
  ctx.globalAlpha = 1;
  // pneu (banda com sulcos) e roda
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fillStyle = K.pneu; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.arc(cx, cy, R - Math.max(2, d.sulco_mm * 1.2), 0, 2 * Math.PI, true); ctx.clip();
  ctx.strokeStyle = K.cartao; ctx.lineWidth = 2;
  for (let a = 0; a < 2 * Math.PI; a += Math.PI / 14) { ctx.beginPath(); ctx.moveTo(cx + R * 0.7 * Math.cos(a), cy + R * 0.7 * Math.sin(a)); ctx.lineTo(cx + R * 1.1 * Math.cos(a), cy + R * 1.1 * Math.sin(a)); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.6, 0, 2 * Math.PI); ctx.fillStyle = K.cartao; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.12, 0, 2 * Math.PI); ctx.fillStyle = K.pneu; ctx.fill();
  // cunha d'água entrando sob a pegada (desenhada por cima do pneu): alta na frente, some onde a pegada fica seca
  ctx.fillStyle = K.agua; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.moveTo(xf + 2, chao); ctx.lineTo(xf + 2, chao - esp * 0.6 - sobe); ctx.lineTo(xm, chao - sobe); ctx.lineTo(xm, chao); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  // pegada: seca (laranja) atrás, molhada (azul) na frente
  ctx.lineWidth = 5; ctx.lineCap = "round";
  if (!aquaplana) { ctx.strokeStyle = K.pressao; ctx.beginPath(); ctx.moveTo(cx - hl, chao); ctx.lineTo(xm, chao); ctx.stroke(); }
  ctx.strokeStyle = K.agua; ctx.beginPath(); ctx.moveTo(Math.max(xm, cx - hl), chao - sobe); ctx.lineTo(xf, chao - sobe); ctx.stroke();
  ctx.lineCap = "butt";
  // seta de velocidade e textos
  ctx.strokeStyle = K.texto; ctx.fillStyle = K.texto; ctx.lineWidth = 1.5;
  const ys = cy - R - 12, x0 = cx - 26, x1 = cx + 30;
  ctx.beginPath(); ctx.moveTo(x0, ys); ctx.lineTo(x1, ys); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1 + 6, ys); ctx.lineTo(x1, ys - 4); ctx.lineTo(x1, ys + 4); ctx.closePath(); ctx.fill();
  ctx.textAlign = "left"; ctx.font = "600 12px Montserrat, system-ui, sans-serif";
  ctx.fillText(d.textos.v, x1 + 12, ys + 4);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif"; ctx.fillStyle = K.suave;
  ctx.fillText(d.textos.vp, 8, 16);
  ctx.font = "700 12px Montserrat, system-ui, sans-serif"; ctx.fillStyle = aquaplana ? K.agua : K.texto;
  ctx.fillText(aquaplana ? d.textos.aquaplana : d.textos.adere, 8, 33);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = K.suave;
  ctx.fillText(d.textos.pegada.replace("{p}", Math.round(molhada * 100)), cx, H - 10);
}

// Contato real (linha cheia) e seco (tracejada), em % do recorte, contra a velocidade; Vp marcado; velocidade atual.
// curvas: [{ nome, cor, real: [[v, %]], seco: [[v, %]], vp }]
function desenharContatoVelocidade(cv, curvas, v_kmh, textos) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), mE = 30, mD = 8, mT = 22, mB = 28;
  let y1 = 5;
  for (const c of curvas) for (const [, y] of c.real) y1 = Math.max(y1, y);
  y1 = Math.ceil(y1 / 5) * 5;
  const X = (v) => mE + v / 160 * (W - mE - mD), Y = (y) => mT + (1 - y / y1) * (H - mT - mB);
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.fillStyle = K.suave; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let y = 0; y <= y1 + 1e-9; y += y1 / 4) { ctx.beginPath(); ctx.moveTo(mE, Y(y)); ctx.lineTo(W - mD, Y(y)); ctx.stroke(); ctx.fillText(num(y, 0) + "%", mE - 3, Y(y)); }
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let v = 0; v <= 160; v += 40) ctx.fillText(String(v), X(v), H - mB + 3);
  ctx.fillText(textos.x, (mE + W - mD) / 2, H - 13);
  ctx.strokeStyle = K.texto; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(v_kmh), mT); ctx.lineTo(X(v_kmh), H - mB); ctx.stroke(); ctx.setLineDash([]);
  for (const c of curvas) {
    for (const [serie, traco] of [[c.real, []], [c.seco, [4, 3]]]) {
      ctx.strokeStyle = c.cor; ctx.lineWidth = 1.8; ctx.setLineDash(traco); ctx.beginPath();
      serie.forEach(([v, y], i) => ctx[i ? "lineTo" : "moveTo"](X(v), Y(y))); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (c.vp <= 160) { ctx.fillStyle = c.cor; ctx.beginPath(); ctx.arc(X(c.vp), Y(0), 4, 0, 2 * Math.PI); ctx.fill(); }
  }
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  let x = 4;
  const itens = [...curvas.map((c) => [c.nome, c.cor]), ["— " + textos.real, K.suave], ["- - " + textos.seco, K.suave]];
  for (const [txt, cor] of itens) { ctx.fillStyle = cor; ctx.fillText(txt, x, 13); x += ctx.measureText(txt).width + 10; }
}

// d: { curvas: [{ nome, cor, pontos: [[lamina, v]], atual: [lamina, v] }], v_kmh, textos: { x, y, v } }
function desenharCurvaAqua(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), mE = 36, mD = 12, mT = 26, mB = 30;
  let y1 = Math.max(d.v_kmh, d.horne || 0);
  for (const c of d.curvas) for (const [, v] of c.pontos) y1 = Math.max(y1, v + (d.banda || 0));
  for (const [, v] of d.pavdrn || []) y1 = Math.max(y1, v);
  const y0 = 40; y1 = Math.min(200, Math.ceil((y1 + 5) / 20) * 20);
  const x0 = 0, x1 = 10;
  const X = (v) => mE + (v - x0) / (x1 - x0) * (W - mE - mD), Y = (v) => mT + (y1 - v) / (y1 - y0) * (H - mT - mB);
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.fillStyle = K.suave; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let v = y0; v <= y1; v += 20) { ctx.beginPath(); ctx.moveTo(mE, Y(v)); ctx.lineTo(W - mD, Y(v)); ctx.stroke(); ctx.fillText(String(v), mE - 4, Y(v)); }
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let v = 0; v <= 10; v += 2) ctx.fillText(String(v), X(v), H - mB + 4);
  ctx.fillText(d.textos.x, (mE + W - mD) / 2, H - 14);
  // velocidade escolhida
  ctx.strokeStyle = K.texto; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(mE, Y(d.v_kmh)); ctx.lineTo(W - mD, Y(d.v_kmh)); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = K.texto; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(d.textos.v, W - mD - 2, Y(d.v_kmh) - 2);
  ctx.save(); ctx.beginPath(); ctx.rect(mE, mT, W - mE - mD, H - mT - mB); ctx.clip();
  if (d.fina) {                                          // lâmina fina: extrapolação de Gallaway
    ctx.fillStyle = K.suave; ctx.globalAlpha = 0.08; ctx.fillRect(mE, mT, X(d.fina) - mE, H - mT - mB); ctx.globalAlpha = 1;
  }
  for (const c of d.curvas) {
    if (d.banda) {                                       // ±8 km/h: ≈ 99 % dos pontos do ajuste de Gallaway
      ctx.fillStyle = c.cor; ctx.globalAlpha = 0.16; ctx.beginPath();
      c.pontos.forEach(([l, v], i) => ctx[i ? "lineTo" : "moveTo"](X(l), Y(v + d.banda)));
      for (let i = c.pontos.length - 1; i >= 0; i--) ctx.lineTo(X(c.pontos[i][0]), Y(c.pontos[i][1] - d.banda));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = c.cor; ctx.lineWidth = 2; ctx.beginPath();
    c.pontos.forEach(([l, v], i) => ctx[i ? "lineTo" : "moveTo"](X(l), Y(v)));
    ctx.stroke();
    if (c.atual && c.atual[0] <= x1) { ctx.fillStyle = c.cor; ctx.beginPath(); ctx.arc(X(Math.max(c.atual[0], 0.05)), Y(c.atual[1]), 4.5, 0, 2 * Math.PI); ctx.fill(); }
  }
  if (d.pavdrn && d.pavdrn.length) {
    ctx.strokeStyle = K.texto; ctx.lineWidth = 1.4; ctx.setLineDash([6, 3]); ctx.beginPath();
    d.pavdrn.forEach(([l, v], i) => ctx[i ? "lineTo" : "moveTo"](X(l), Y(v))); ctx.stroke(); ctx.setLineDash([]);
  }
  if (d.horne) {
    ctx.strokeStyle = K.suave; ctx.lineWidth = 1.4; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(mE, Y(d.horne)); ctx.lineTo(W - mD, Y(d.horne)); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  let x = mE;
  ctx.fillStyle = K.texto; ctx.fillText(d.textos.y, 4, 14); x = 4 + ctx.measureText(d.textos.y).width + 12;
  const leg = [...d.curvas.map((c) => [c.nome + " ±" + (d.banda || 0), c.cor]), ...(d.pavdrn && d.pavdrn.length ? [["– – " + d.textos.pavdrn, K.texto]] : []), ...(d.horne ? [["··· " + d.textos.horne, K.suave]] : [])];
  for (let px = 10.5; px >= 8; px -= 0.5) {
    ctx.font = px + "px Montserrat, system-ui, sans-serif";
    if (x + leg.reduce((s, [txt]) => s + ctx.measureText(txt).width + 10, 0) <= W - 4) break;
  }
  for (const [txt, cor] of leg) { ctx.fillStyle = cor; ctx.fillText(txt, x, 14); x += ctx.measureText(txt).width + 10; }
  ctx.font = "10.5px Montserrat, system-ui, sans-serif";
}
