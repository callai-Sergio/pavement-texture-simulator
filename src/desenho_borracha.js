// desenho_borracha.js – desenhos 2D da aba Borracha: pneu + pegada e corte da borracha sobre o pavimento.
// Só usa Canvas 2D; depende de corPressao() (app.js) e achatamento() (pneu.js), chamadas só depois do carregamento.
"use strict";

function preparar2D(cv) {
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.font = "10.5px Montserrat, system-ui, sans-serif";
  return { ctx, W, H };
}

function coresDoTema() {
  const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim();
  const escuro = matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    texto: v("--texto"), suave: v("--suave"), destaque: v("--serie"), serieB: v("--serie-b"), borda: v("--borda"), cartao: v("--cartao"), pressao: v("--pressao"), agua: v("--agua"),
    // Ilustrações na paleta da marca (petróleo, ardósia, beges); no escuro, tons derivados do petróleo.
    pneu: escuro ? "#8a9a9b" : "#2b3d41", borracha: escuro ? "#6d7f80" : "#566768",
    pavimento: escuro ? "#415559" : "#cdc8ba", pegada: escuro ? "#223135" : "#f4f3ef",
  };
}

function rgbPressao(u) {
  const a = new Float32Array(3);
  corPressao(u, a, 0);
  return "rgb(" + Math.round(a[0] * 255) + "," + Math.round(a[1] * 255) + "," + Math.round(a[2] * 255) + ")";
}

function seta(ctx, x, y0, y1, cor) {
  ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1 - 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x - 5, y1 - 9); ctx.lineTo(x + 5, y1 - 9); ctx.closePath(); ctx.fill();
}

// Pneu visto de lado (achatado conforme o comprimento da pegada) e pegada vista de cima, ladrilhada com o contato real.
// d: { largura_mm, raio_mm, carga_kN, comprimento_mm, area_mm2, fracao, mascara (canvas ny × nx, sentido da via na vertical),
//      tile_mm: { largura, comprimento }, textos: { f, l, a, real, corta } }
function desenharPneu(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), meio = Math.round(W * 0.44);

  // ---- vista lateral (escala própria: o diâmetro da roda ocupa 60 % da altura)
  const chao = H * 0.80, esc = (H * 0.60) / (2 * d.raio_mm), L = d.comprimento_mm;
  const R = d.raio_mm * esc, dy = (d.raio_mm - achatamento(d.raio_mm, L)) * esc, hl = Math.min(L / 2, d.raio_mm) * esc;
  const cx = meio / 2 + 4, cy = chao - dy;
  ctx.strokeStyle = K.suave; ctx.lineWidth = 1;
  for (let x = 8; x < meio - 4; x += 7) { ctx.beginPath(); ctx.moveTo(x, chao + 1); ctx.lineTo(x - 5, chao + 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(6, chao); ctx.lineTo(meio - 4, chao); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.atan2(dy, hl), Math.atan2(dy, -hl), true);
  ctx.closePath(); ctx.fillStyle = K.pneu; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.62, 0, 2 * Math.PI); ctx.fillStyle = K.cartao; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.12, 0, 2 * Math.PI); ctx.fillStyle = K.pneu; ctx.fill();
  ctx.strokeStyle = K.pressao; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - hl, chao); ctx.lineTo(cx + hl, chao); ctx.stroke(); ctx.lineCap = "butt";
  seta(ctx, cx, Math.max(4, cy - R - 28), cy - R - 3, K.texto);
  ctx.fillStyle = K.texto; ctx.textAlign = "left"; ctx.fillText(d.textos.f, cx + 8, Math.max(14, cy - R - 14));
  ctx.textAlign = "center"; ctx.fillStyle = K.suave; ctx.fillText(d.textos.l, cx, chao + 18);

  // ---- pegada vista de cima, em escala (220 mm de comprimento enchem a altura; pegadas maiores são cortadas)
  const topo = 44, fim = H - 6, esf = (fim - topo) / 220, w = d.largura_mm * esf, h = L * esf;
  const x0 = meio + (W - meio - w) / 2, hv = Math.min(h, fim - topo);
  ctx.textAlign = "left"; ctx.fillStyle = K.texto; ctx.fillText(d.textos.a, meio + 6, 15);
  ctx.fillStyle = K.pressao; ctx.fillText(d.textos.real, meio + 6, 31);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, topo, w, hv, Math.min(10, w / 6, hv / 2)); ctx.clip();
  ctx.fillStyle = K.pegada; ctx.fillRect(x0, topo, w, hv);
  const tw = d.tile_mm.largura * esf, th = d.tile_mm.comprimento * esf;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  for (let y = topo; y < topo + hv; y += th) for (let x = x0; x < x0 + w; x += tw) ctx.drawImage(d.mascara, x, y, tw + 0.6, th + 0.6);
  ctx.restore();
  ctx.strokeStyle = K.suave; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x0, topo, w, hv, Math.min(10, w / 6, hv / 2)); ctx.stroke();
  if (h > fim - topo) { ctx.fillStyle = K.suave; ctx.textAlign = "center"; ctx.fillText("⋯ " + d.textos.corta, meio + (W - meio) / 2, H - 8); }
}

// Corte vertical pelo recorte: pavimento (cinza), borracha (escura, com a face deformada) e as manchas de contato.
// d: { dx_mm, z, borda (cota da face da borracha em cada ponto), p, pEscala, E_MPa, textos: { escala, borracha, pavimento } }
function desenharCorte(cv, d) {
  const q = preparar2D(cv);
  if (!q) return;
  const { ctx, W, H } = q, K = coresDoTema(), n = d.z.length, mE = 30, mD = 10, mT = 14, mB = 20;
  const sx = (W - mE - mD) / (n * d.dx_mm);
  let zmin = Infinity, zmax = -Infinity, bmax = -Infinity;
  for (let i = 0; i < n; i++) { zmin = Math.min(zmin, d.z[i]); zmax = Math.max(zmax, d.z[i]); bmax = Math.max(bmax, d.borda[i]); }
  const ymin = zmin - 0.15, ymax = Math.max(zmax, bmax) + 0.9, sy = (H - mT - mB) / (ymax - ymin);
  const X = (i) => mE + (i + 0.5) * d.dx_mm * sx, Y = (v) => H - mB - (v - ymin) * sy;

  ctx.beginPath(); ctx.moveTo(mE, mT);
  ctx.lineTo(mE + n * d.dx_mm * sx, mT);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y(d.borda[i]));
  ctx.closePath(); ctx.fillStyle = K.borracha; ctx.fill();

  ctx.beginPath(); ctx.moveTo(mE, H - mB);
  for (let i = 0; i < n; i++) ctx.lineTo(X(i), Y(d.z[i]));
  ctx.lineTo(mE + n * d.dx_mm * sx, H - mB); ctx.closePath(); ctx.fillStyle = K.pavimento; ctx.fill();

  if (d.agua) {                                          // água nos vazios entre a borracha e o pavimento
    ctx.fillStyle = K.agua; ctx.globalAlpha = 0.6; ctx.beginPath();          // área contínua: da face da borracha ao pavimento
    ctx.moveTo(X(0), Y(Math.max(d.borda[0], d.z[0])));
    for (let i = 1; i < n; i++) ctx.lineTo(X(i), Y(Math.max(d.borda[i], d.z[i])));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y(d.z[i]));
    ctx.closePath(); ctx.fill();
    if (d.selado) {                                      // vazios selados pela borracha (não chegam à borda do recorte)
      ctx.fillStyle = d.corSelada; ctx.globalAlpha = 0.85; ctx.beginPath();
      for (let i = 0; i + 1 < n; i++) {
        if (d.selado[i] !== 2 || d.selado[i + 1] !== 2) continue;
        ctx.moveTo(X(i), Y(Math.max(d.borda[i], d.z[i]))); ctx.lineTo(X(i + 1) + 0.5, Y(Math.max(d.borda[i + 1], d.z[i + 1])));
        ctx.lineTo(X(i + 1) + 0.5, Y(d.z[i + 1])); ctx.lineTo(X(i), Y(d.z[i])); ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 3; ctx.lineCap = "round";
  for (let i = 0; i + 1 < n; i++) {
    if (d.p[i] <= 0) continue;
    ctx.strokeStyle = d.agua && d.seco && (d.seco[i] <= 0 || d.seco[i] < (d.limiar === undefined ? 0.5 : d.limiar)) ? "rgb(140,204,247)" : rgbPressao(d.p[i] / d.pEscala);
    ctx.beginPath(); ctx.moveTo(X(i), Y(d.z[i])); ctx.lineTo(X(i + 1), Y(d.z[i + 1])); ctx.stroke();
  }
  ctx.lineCap = "butt";

  // eixo horizontal (mm) e barra de 1 mm na vertical
  ctx.fillStyle = K.suave; ctx.strokeStyle = K.suave; ctx.lineWidth = 1; ctx.textAlign = "center";
  const total = n * d.dx_mm;
  for (let mm = 0; mm <= total + 1e-6; mm += 20) {
    ctx.beginPath(); ctx.moveTo(mE + mm * sx, H - mB); ctx.lineTo(mE + mm * sx, H - mB + 4); ctx.stroke();
    ctx.fillText(String(mm), mE + mm * sx, H - 5);
  }
  ctx.beginPath(); ctx.moveTo(8, Y(ymin + 1)); ctx.lineTo(8, Y(ymin)); ctx.stroke();
  ctx.save(); ctx.translate(20, Y(ymin + 0.5)); ctx.rotate(-Math.PI / 2); ctx.fillText("1 mm", 0, 0); ctx.restore();
  ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.fillText(d.textos.borracha, mE + 8, mT + 14);
  ctx.fillStyle = K.texto; ctx.fillText(d.textos.pavimento, mE + 8, H - mB - 6);
  ctx.textAlign = "right"; ctx.fillStyle = K.suave; ctx.fillText(d.textos.escala.replace("{v}", (sy / sx).toFixed(1)), W - mD, H - mB - 6);
}
