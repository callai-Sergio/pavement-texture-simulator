// desenho_curvas.js – gráfico genérico de curvas (eixos lineares ou logarítmicos), usado pelas abas novas.
// Usa preparar2D() e coresDoTema() de desenho_borracha.js.
"use strict";

// d: { series: [{ nome, cor, corLegenda, alfa, fino, pontos: [[x, y]], tracejado, banda: [[x, ymin, ymax]], ponto: [x, y] }], logX, logY,
//      x: rótulo, y: rótulo, verticais: [{ x, texto }], horizontais: [{ y, texto }], yMin, yMax, nota }
function desenharCurvas(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), mE = 44, mD = 12, mT = 26, mB = 30;
  const fx = d.logX ? Math.log10 : (v) => v, fy = d.logY ? Math.log10 : (v) => v;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of d.series) {
    for (const [x, y] of s.pontos) {
      if (!isFinite(x) || !isFinite(y) || (d.logX && x <= 0) || (d.logY && y <= 0)) continue;
      x0 = Math.min(x0, fx(x)); x1 = Math.max(x1, fx(x)); y0 = Math.min(y0, fy(y)); y1 = Math.max(y1, fy(y));
    }
    for (const [, a, b] of s.banda || []) { if (!d.logY || a > 0) y0 = Math.min(y0, fy(a)); y1 = Math.max(y1, fy(b)); }
  }
  if (!isFinite(x0) || !isFinite(y0)) { ctx.fillStyle = K.suave; ctx.fillText(d.nota || "…", mE, H / 2); return; }
  if (d.yMin !== undefined) y0 = fy(d.yMin);
  if (d.yMax !== undefined) y1 = fy(d.yMax);
  if (d.logY) { y0 = Math.floor(y0); y1 = Math.ceil(y1); } else { const f = (y1 - y0) || 1; y1 += 0.06 * f; if (d.yMin === undefined) y0 -= 0.02 * f; }
  if (x1 === x0) x1 = x0 + 1;
  if (y1 === y0) y1 = y0 + 1;
  const X = (v) => mE + (fx(v) - x0) / (x1 - x0) * (W - mE - mD), Y = (v) => mT + (y1 - fy(v)) / (y1 - y0) * (H - mT - mB);
  const pot = (e) => (e === 0 ? "1" : e === 1 ? "10" : "10" + String(e).replace("-", "⁻").replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]));
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.fillStyle = K.suave; ctx.textBaseline = "middle"; ctx.textAlign = "right";
  if (d.logY) {
    const salto = Math.max(1, Math.ceil((y1 - y0) / 6));
    for (let e = Math.ceil(y0); e <= y1; e += salto) { const y = mT + (y1 - e) / (y1 - y0) * (H - mT - mB); ctx.beginPath(); ctx.moveTo(mE, y); ctx.lineTo(W - mD, y); ctx.stroke(); ctx.fillText(pot(e), mE - 4, y); }
  } else {
    const bruto = (y1 - y0) / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto))), passo = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto);
    for (let v = Math.ceil(y0 / passo) * passo; v <= y1 + 1e-12; v += passo) {
      const y = mT + (y1 - v) / (y1 - y0) * (H - mT - mB);
      ctx.beginPath(); ctx.moveTo(mE, y); ctx.lineTo(W - mD, y); ctx.stroke(); ctx.fillText(num(v, passo < 0.1 ? 2 : passo < 1 ? 1 : 0), mE - 4, y);
    }
  }
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  if (d.logX) {
    for (let e = Math.ceil(x0); e <= x1; e++) { const x = mE + (e - x0) / (x1 - x0) * (W - mE - mD); ctx.beginPath(); ctx.moveTo(x, H - mB); ctx.lineTo(x, H - mB + 4); ctx.stroke(); ctx.fillText(pot(e), x, H - mB + 5); }
  } else {
    const bruto = (x1 - x0) / 5, mag = Math.pow(10, Math.floor(Math.log10(bruto))), passo = [1, 2, 5, 10].map((m) => m * mag).find((p) => p >= bruto);
    for (let v = Math.ceil(x0 / passo) * passo; v <= x1 + 1e-12; v += passo) { const x = mE + (v - x0) / (x1 - x0) * (W - mE - mD); ctx.fillText(num(v, passo < 1 ? 1 : 0), x, H - mB + 5); }
  }
  ctx.fillText(d.x || "", (mE + W - mD) / 2, H - 13);
  ctx.save(); ctx.beginPath(); ctx.rect(mE, mT, W - mE - mD, H - mT - mB); ctx.clip();
  for (const s of d.series) {
    if (s.banda && s.banda.length) {
      ctx.fillStyle = s.cor; ctx.globalAlpha = 0.16; ctx.beginPath();
      s.banda.forEach(([x, , b], i) => ctx[i ? "lineTo" : "moveTo"](X(x), Y(b)));
      for (let i = s.banda.length - 1; i >= 0; i--) ctx.lineTo(X(s.banda[i][0]), Y(d.logY ? Math.max(s.banda[i][1], Math.pow(10, y0)) : s.banda[i][1]));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = s.cor; ctx.globalAlpha = s.alfa === undefined ? 1 : s.alfa; ctx.lineWidth = s.fino ? 1.2 : 1.9; ctx.setLineDash(s.tracejado ? [5, 4] : []); ctx.beginPath();
    let pena = false;
    for (const [x, y] of s.pontos) {
      if (!isFinite(y) || (d.logY && y <= 0) || (d.logX && x <= 0)) { pena = false; continue; }
      ctx[pena ? "lineTo" : "moveTo"](X(x), Y(y)); pena = true;
    }
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (s.ponto && isFinite(s.ponto[1])) { ctx.fillStyle = s.cor; ctx.beginPath(); ctx.arc(X(s.ponto[0]), Y(s.ponto[1]), 4.5, 0, 2 * Math.PI); ctx.fill(); }
  }
  ctx.strokeStyle = K.texto; ctx.fillStyle = K.texto; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.textBaseline = "top";
  for (const v of d.verticais || []) {
    if (fx(v.x) < x0 || fx(v.x) > x1) continue;
    ctx.beginPath(); ctx.moveTo(X(v.x), mT); ctx.lineTo(X(v.x), H - mB); ctx.stroke();
    ctx.textAlign = X(v.x) > W * 0.7 ? "right" : "left"; ctx.fillText(v.texto || "", X(v.x) + (X(v.x) > W * 0.7 ? -4 : 4), mT + 3);
  }
  ctx.textBaseline = "bottom"; ctx.textAlign = "right";
  for (const h of d.horizontais || []) { ctx.beginPath(); ctx.moveTo(mE, Y(h.y)); ctx.lineTo(W - mD, Y(h.y)); ctx.stroke(); ctx.fillText(h.texto || "", W - mD - 3, Y(h.y) - 2); }
  ctx.setLineDash([]); ctx.restore();
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  const leg = [[d.y || "", K.texto], ...d.series.filter((s) => s.nome).map((s) => [(s.tracejado ? "- - " : "") + s.nome, s.corLegenda || s.cor])];
  for (let px = 10.5; px >= 7.5; px -= 0.5) {
    ctx.font = px + "px Montserrat, system-ui, sans-serif";
    if (leg.reduce((s, [txt]) => s + ctx.measureText(txt).width + 10, 4) <= W - 2) break;
  }
  let x = 4;
  for (const [txt, cor] of leg) { ctx.fillStyle = cor; ctx.fillText(txt, x, 14); x += ctx.measureText(txt).width + 10; }
  ctx.font = "10.5px Montserrat, system-ui, sans-serif";
}
