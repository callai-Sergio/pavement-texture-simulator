// desenho_pendulo.js – desenhos 2D da aba Pêndulo: pêndulo + sapata sobre o perfil, traços ao longo do percurso
// e SRT medido × modelo. Usa preparar2D(), coresDoTema() e rgbPressao() de desenho_borracha.js.
"use strict";

// d: { sim, progresso (0–1), textos: { borracha, pavimento, escala } }
function desenharSapata(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), s = d.sim, z = s.z, dx = s.dx;

  // ---- pêndulo esquemático (à esquerda): o braço gira e a sapata raspa o chão no meio do arco
  const wp = Math.min(W * 0.26, 170), cx = wp / 2, topo = 14, R = H - 44, chao = topo + R + 6;
  const th = (d.progresso - 0.5) * 0.5;                                  // ±0,25 rad durante o contato
  const px = cx + R * Math.sin(th), py = topo + R * Math.cos(th);
  ctx.strokeStyle = K.suave; ctx.lineWidth = 1;
  for (let x = 6; x < wp - 4; x += 7) { ctx.beginPath(); ctx.moveTo(x, chao + 1); ctx.lineTo(x - 5, chao + 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(4, chao); ctx.lineTo(wp - 4, chao); ctx.stroke();
  ctx.strokeStyle = K.pressao; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - R * Math.sin(0.25), chao); ctx.lineTo(cx + R * Math.sin(0.25), chao); ctx.stroke();
  ctx.strokeStyle = K.pneu; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, topo); ctx.lineTo(px, py); ctx.stroke();
  ctx.fillStyle = K.pneu; ctx.beginPath(); ctx.arc(cx, topo, 4, 0, 2 * Math.PI); ctx.fill();
  ctx.save(); ctx.translate(px, py); ctx.rotate(-th);
  ctx.fillStyle = K.borracha; ctx.fillRect(-11, -4, 22, 8);
  ctx.restore();

  // ---- zoom: perfil sob a sapata, com a face da borracha deformada
  const x0 = s.inicio * dx, Lc = s.m * dx, mE = wp + 14, mD = 10, mT = 16, mB = 20, folga = 3;
  const a = Math.max(0, Math.floor((x0 - folga) / dx)), b = Math.min(z.length - 1, Math.ceil((x0 + Lc + folga) / dx));
  let zmin = Infinity, zmax = -Infinity;
  for (let j = a; j <= b; j++) { zmin = Math.min(zmin, z[j]); zmax = Math.max(zmax, z[j]); }
  const ymin = zmin - 0.1, ymax = zmax + 0.45, sx = (W - mE - mD) / ((b - a) * dx), sy = (H - mT - mB) / (ymax - ymin);
  const X = (mm) => mE + (mm - a * dx) * sx, Y = (v) => H - mB - (v - ymin) * sy;
  ctx.beginPath(); ctx.moveTo(X(a * dx), H - mB);
  for (let j = a; j <= b; j++) ctx.lineTo(X(j * dx), Y(z[j]));
  ctx.lineTo(X(b * dx), H - mB); ctx.closePath(); ctx.fillStyle = K.pavimento; ctx.fill();
  // borracha: topo plano, face = c + u (solta) ou o próprio pavimento (em contato)
  const face = (i) => (s.p[i] > 0 ? z[s.inicio + i] : s.c + s.u[i]);
  ctx.beginPath(); ctx.moveTo(X(x0), mT); ctx.lineTo(X(x0 + Lc), mT);
  for (let i = s.m - 1; i >= 0; i--) ctx.lineTo(X((s.inicio + i) * dx), Y(face(i)));
  ctx.closePath(); ctx.fillStyle = K.borracha; ctx.fill();
  if (s.agua) {
    // Água: enche os vales entre os picos do trecho desenhado (nível = o menor dos picos mais altos de cada lado) e
    // deixa um filme sobre o resto; sob a sapata não passa da face da borracha. É ilustração de onde a água fica:
    // o modelo só usa o filme sobre as manchas de contato (em 3D parte desta água escoaria pelos lados).
    const n = b - a + 1, esq = new Float64Array(n), dir = new Float64Array(n), hv = Math.max(s.agua.h0_mm, 2.5 / sy);
    for (let k = 0; k < n; k++) esq[k] = Math.max(k ? esq[k - 1] : -Infinity, z[a + k]);
    for (let k = n - 1; k >= 0; k--) dir[k] = Math.max(k < n - 1 ? dir[k + 1] : -Infinity, z[a + k]);
    const topo = (k) => {
      const j = a + k, i = j - s.inicio, sob = i >= 0 && i < s.m;
      let w = Math.max(Math.min(esq[k], dir[k]), z[j] + hv);
      if (sob) w = s.p[i] > 0 ? z[j] : Math.min(w, face(i));
      return Math.max(w, z[j]);
    };
    ctx.fillStyle = K.agua; ctx.globalAlpha = 0.6; ctx.beginPath();
    ctx.moveTo(X(a * dx), Y(topo(0)));
    for (let k = 1; k < n; k++) ctx.lineTo(X((a + k) * dx), Y(topo(k)));
    for (let k = n - 1; k >= 0; k--) ctx.lineTo(X((a + k) * dx), Y(z[a + k]));
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
  let pmax = 0;
  for (let i = 0; i < s.m; i++) pmax = Math.max(pmax, s.p[i]);
  ctx.lineWidth = 3; ctx.lineCap = "round";
  for (let i = 0; i + 1 < s.m; i++) {
    if (s.p[i] <= 0) continue;
    ctx.strokeStyle = s.agua && !s.seco[i] ? K.agua : rgbPressao(s.p[i] / (pmax || 1));       // com água: azul = ainda molhado
    ctx.beginPath(); ctx.moveTo(X((s.inicio + i) * dx), Y(z[s.inicio + i])); ctx.lineTo(X((s.inicio + i + 1) * dx), Y(z[s.inicio + i + 1])); ctx.stroke();
  }
  ctx.lineCap = "butt";
  // seta do sentido de deslizamento e textos
  ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.fillText(d.textos.borracha + "  →", X(x0) + 6, mT + 13);
  ctx.fillStyle = K.texto; ctx.fillText(d.textos.pavimento, mE + 4, H - mB - 5);
  if (s.agua) {                                        // legenda: seco (cor da pressão) × molhado (azul)
    let lx = X(x0) + 6; const ly = mT + 29;                // segunda linha dentro da borracha, abaixo do rótulo
    for (const [txt, cor] of [[d.textos.seco, rgbPressao(0.75)], [d.textos.molhado, K.agua]]) {
      ctx.fillStyle = cor; ctx.fillRect(lx, ly - 9, 9, 9); lx += 13;
      ctx.fillStyle = "#fff"; ctx.fillText(txt, lx, ly); lx += ctx.measureText(txt).width + 12;
    }
  }
  ctx.fillStyle = K.suave; ctx.textAlign = "right"; ctx.fillText(d.textos.escala.replace("{v}", (sy / sx).toFixed(0)), W - mD, H - mB - 5);
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let mm = Math.ceil(a * dx / 2) * 2; mm <= b * dx; mm += 2) {
    ctx.beginPath(); ctx.strokeStyle = K.suave; ctx.moveTo(X(mm), H - mB); ctx.lineTo(X(mm), H - mB + 4); ctx.stroke();
    if (X(mm) < W - 28) ctx.fillText(String(mm), X(mm), H - mB + 5);
  }
  ctx.textAlign = "right"; ctx.fillText("mm", W - 6, H - mB + 5); ctx.textBaseline = "alphabetic";
}

// d: { hist: { s_mm, mu, frac }, ate, mostrarMu, textos: { mu, frac, x } }
function desenharPercurso(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), h = d.hist, n = h.s_mm.length, mE = 38, mD = 38, mT = 24, mB = 22;
  if (!n) return;
  const total = h.s_mm[n - 1], X = (s) => mE + s / total * (W - mE - mD);
  let muMax = 0.02;
  for (const v of h.mu) muMax = Math.max(muMax, Math.abs(v));
  muMax = Math.ceil(muMax * 20) / 20;
  const Yf = (f) => mT + (1 - f) * (H - mT - mB), Ym = (m) => mT + (muMax - m) / (2 * muMax) * (H - mT - mB);
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.strokeRect(mE + 0.5, mT + 0.5, W - mE - mD, H - mT - mB);
  const traco = (v, Y, cor, ate) => {
    ctx.strokeStyle = cor; ctx.lineWidth = 1.2; ctx.beginPath();
    const salto = Math.max(1, Math.floor(n / (2 * W)));
    for (let i = 0; i < Math.min(n, ate); i += salto) ctx[i ? "lineTo" : "moveTo"](X(h.s_mm[i]), Y(v[i]));
    ctx.stroke();
  };
  const seco = d.mostrarSeco && h.seco.length === n;
  ctx.globalAlpha = 0.25; traco(h.frac, Yf, K.destaque, n); if (seco) traco(h.seco, Yf, rgbPressao(0.75), n); if (d.mostrarMu) traco(h.mu, Ym, K.pressao, n); ctx.globalAlpha = 1;
  traco(h.frac, Yf, K.destaque, d.ate); if (seco) traco(h.seco, Yf, rgbPressao(0.75), d.ate); if (d.mostrarMu) traco(h.mu, Ym, K.pressao, d.ate);
  const xa = X(h.s_mm[Math.min(d.ate, n) - 1] || 0);
  ctx.strokeStyle = K.texto; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(xa, mT); ctx.lineTo(xa, H - mB); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif"; ctx.textBaseline = "middle";
  ctx.fillStyle = K.destaque; ctx.textAlign = "left";
  for (const f of [0, 0.5, 1]) ctx.fillText(String(Math.round(f * 100)) + " %", W - mD + 3, Yf(f));
  if (d.mostrarMu) { ctx.fillStyle = K.pressao; ctx.textAlign = "right"; for (const m of [-muMax, 0, muMax]) ctx.fillText(m.toFixed(2), mE - 3, Ym(m)); }
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  const itens = [[d.textos.frac, K.destaque], ...(seco ? [[d.textos.seco, rgbPressao(0.75)]] : []), ...(d.mostrarMu ? [[d.textos.mu, K.pressao]] : [])];
  for (let px = 10.5; px >= 8; px -= 0.5) {             // a legenda encolhe até caber na largura
    ctx.font = px + "px Montserrat, system-ui, sans-serif";
    if (itens.reduce((s, [txt]) => s + ctx.measureText(txt).width + 12, 0) <= W - 8) break;
  }
  let x = 4;
  for (const [txt, cor] of itens) { ctx.fillStyle = cor; ctx.fillText(txt, x, 15); x += ctx.measureText(txt).width + 12; }
  ctx.font = "10.5px Montserrat, system-ui, sans-serif";
  ctx.fillStyle = K.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let s = 0; s <= total; s += 20) if (X(s) < W - 95) ctx.fillText(String(s), X(s), H - mB + 4);
  ctx.textAlign = "right"; ctx.fillText(d.textos.x, W - 4, H - mB + 4); ctx.textBaseline = "alphabetic";
}

// d: { pontos: [{x, y|null, nome, atual, outro}], ajuste: {a, b, prev…}|null, textos: { x, y, calculando, ajuste } }
function desenharDispersao(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), mE = 34, mD = 12, mT = 30, mB = 30;
  const pts = d.pontos;
  if (!pts.length) { ctx.fillStyle = K.suave; ctx.fillText(d.textos.calculando, mE, H / 2); return; }
  const xs = pts.map((p) => p.x), ys = pts.filter((p) => p.y !== null).map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); const dxr = (x1 - x0) || 1; x0 -= 0.08 * dxr; x1 += 0.08 * dxr;
  const y0 = Math.floor((Math.min(...ys) - 4) / 10) * 10, y1 = Math.ceil((Math.max(...ys) + 4) / 10) * 10;
  const X = (v) => mE + (v - x0) / (x1 - x0) * (W - mE - mD), Y = (v) => mT + (y1 - v) / (y1 - y0) * (H - mT - mB);
  ctx.strokeStyle = K.borda; ctx.lineWidth = 1; ctx.fillStyle = K.suave; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let v = y0; v <= y1; v += 10) { ctx.beginPath(); ctx.moveTo(mE, Y(v)); ctx.lineTo(W - mD, Y(v)); ctx.stroke(); ctx.fillText(String(v), mE - 4, Y(v)); }
  if (d.ajuste) {
    ctx.strokeStyle = K.suave; ctx.setLineDash([5, 4]); ctx.beginPath();
    ctx.moveTo(X(x0), Y(d.ajuste.a + d.ajuste.b * x0)); ctx.lineTo(X(x1), Y(d.ajuste.a + d.ajuste.b * x1)); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.textBaseline = "alphabetic"; ctx.font = "10.5px Montserrat, system-ui, sans-serif";
  for (const p of pts) {
    const cor = p.atual ? K.destaque : p.outro ? K.pressao : K.texto, y = p.y !== null ? p.y : (d.ajuste ? d.ajuste.a + d.ajuste.b * p.x : null);
    if (y === null) continue;
    ctx.beginPath(); ctx.arc(X(p.x), Y(y), p.atual || p.outro ? 5 : 3.2, 0, 2 * Math.PI);
    if (p.y === null) { ctx.strokeStyle = cor; ctx.lineWidth = 1.2; ctx.stroke(); } else { ctx.fillStyle = cor; ctx.fill(); }
    if (p.atual || p.outro) {                                     // rótulo à esquerda do ponto quando não cabe à direita
      const cabe = X(p.x) + 7 + ctx.measureText(p.nome).width <= W - 2;
      ctx.fillStyle = cor; ctx.textAlign = cabe ? "left" : "right"; ctx.fillText(p.nome, X(p.x) + (cabe ? 7 : -7), Y(y) - 5);
    }
  }
  ctx.font = "10.5px Montserrat, system-ui, sans-serif"; ctx.fillStyle = K.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
  const nt = 4;
  for (let i = 0; i <= nt; i++) { const v = x0 + (x1 - x0) * i / nt; ctx.fillText(Math.abs(x1 - x0) < 0.5 ? v.toFixed(3) : v.toFixed(0), X(v), H - mB + 4); }
  ctx.fillText(d.textos.x, (mE + W - mD) / 2, H - 13);
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillStyle = K.texto; ctx.fillText(d.textos.y, mE, 12);
  const nota = d.ajuste ? d.textos.ajuste : d.textos.calculando;
  for (let px = 10.5; px >= 8 && (ctx.font = px + "px Montserrat, system-ui, sans-serif", ctx.measureText(nota).width > W - mE - 4); px -= 0.5);
  ctx.fillStyle = K.suave; ctx.fillText(nota, mE, 25);
}
