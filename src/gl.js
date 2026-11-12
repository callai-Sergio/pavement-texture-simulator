// gl.js – vista 3D de uma superfície em grade (WebGL 2 puro, sem bibliotecas).
// Eixos do mundo: x = sentido da via (mm), y = largura (mm), z = altura (mm), z para cima.
"use strict";

const Mat4 = {
  perspectiva(fovy, aspecto, perto, longe) {
    const f = 1 / Math.tan(fovy / 2), d = 1 / (perto - longe);
    return new Float32Array([f / aspecto, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) * d, -1, 0, 0, 2 * longe * perto * d, 0]);
  },
  olhar(olho, alvo, cima) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const norm = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
    const z = norm(sub(olho, alvo)), x = norm(cruz(cima, z)), y = cruz(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -ponto(x, olho), -ponto(y, olho), -ponto(z, olho), 1]);
  },
  mult(a, b) {                                   // a · b, matrizes em ordem de colunas
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k];
      o[c * 4 + l] = s;
    }
    return o;
  },
};

const VIRIDIS = [[0.267, 0.005, 0.329], [0.231, 0.322, 0.545], [0.129, 0.569, 0.549], [0.369, 0.788, 0.384], [0.992, 0.906, 0.145]];

// Cor viridis para u em [0, 1], gravada em saida[i..i+2].
function corViridis(u, saida, i) {
  const p = Math.min(Math.max(u, 0), 1) * (VIRIDIS.length - 1);
  const k = Math.min(Math.floor(p), VIRIDIS.length - 2), f = p - k;
  for (let c = 0; c < 3; c++) saida[i + c] = VIRIDIS[k][c] + (VIRIDIS[k + 1][c] - VIRIDIS[k][c]) * f;
}

function criarVisao3D(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return null;

  const compilar = (tipo, fonte) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compilar(gl.VERTEX_SHADER, `#version 300 es
    in vec2 aXY; in float aZ; in vec3 aNormal; in vec3 aCor;
    uniform mat4 uMVP; uniform float uExagero;
    out vec3 vNormal; out vec3 vCor;
    void main() {
      gl_Position = uMVP * vec4(aXY, aZ * uExagero, 1.0);
      vNormal = aNormal; vCor = aCor;
    }`));
  gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec3 vNormal; in vec3 vCor;
    uniform vec3 uLuz;
    out vec4 saida;
    void main() {
      float difusa = max(dot(normalize(vNormal), uLuz), 0.0);
      saida = vec4(vCor * (0.30 + 0.80 * difusa), 1.0);
    }`));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const uMVP = gl.getUniformLocation(prog, "uMVP");
  const uExagero = gl.getUniformLocation(prog, "uExagero");
  const uLuz = gl.getUniformLocation(prog, "uLuz");

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = {};
  for (const [nome, tamanho] of [["aXY", 2], ["aZ", 1], ["aNormal", 3], ["aCor", 3]]) {
    const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, nome);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, tamanho, gl.FLOAT, false, 0, 0);
    buffers[nome] = b;
  }
  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.enable(gl.DEPTH_TEST);

  const e = {
    nx: 0, ny: 0, passo: 1, z: null, nIndices: 0, exagero: 1,
    cx: 1, cy: 1,                                   // tamanho do recorte em mm
    azimute: 0, elevacao: 0, distancia: 1, alvo: [0, 0, 0],
    fundo: [0.9, 0.9, 0.9], sujo: false, quadros: 0, aoMudar: null,
  };
  const avisar = () => { if (e.aoMudar) e.aoMudar(); };   // câmera mudou pelo usuário (comparação: a outra vista acompanha)

  const enviar = (nome, dados) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[nome]);
    gl.bufferData(gl.ARRAY_BUFFER, dados, gl.DYNAMIC_DRAW);
  };

  // Normais por diferenças centrais, já com o exagero vertical aplicado.
  function atualizarNormais() {
    const { nx, ny, z, passo, exagero } = e, n = new Float32Array(nx * ny * 3);
    for (let j = 0; j < ny; j++) {
      const ja = Math.max(j - 1, 0), jb = Math.min(j + 1, ny - 1);
      for (let i = 0; i < nx; i++) {
        const ia = Math.max(i - 1, 0), ib = Math.min(i + 1, nx - 1);
        const gx = (z[j * nx + ib] - z[j * nx + ia]) / ((ib - ia) * passo) * exagero;
        const gy = (z[jb * nx + i] - z[ja * nx + i]) / ((jb - ja) * passo) * exagero;
        const inv = 1 / Math.hypot(gx, gy, 1), k = (j * nx + i) * 3;
        n[k] = -gx * inv; n[k + 1] = -gy * inv; n[k + 2] = inv;
      }
    }
    enviar("aNormal", n);
  }

  function desenhar() {
    e.sujo = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(e.fundo[0], e.fundo[1], e.fundo[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!e.nIndices) return;
    const ce = Math.cos(e.elevacao), olho = [
      e.alvo[0] + e.distancia * ce * Math.cos(e.azimute),
      e.alvo[1] + e.distancia * ce * Math.sin(e.azimute),
      e.alvo[2] + e.distancia * Math.sin(e.elevacao)];
    const proj = Mat4.perspectiva(35 * Math.PI / 180, w / h, e.distancia * 0.02, e.distancia * 20);
    gl.uniformMatrix4fv(uMVP, false, Mat4.mult(proj, Mat4.olhar(olho, e.alvo, [0, 0, 1])));
    gl.uniform1f(uExagero, e.exagero);
    const l = [-0.45, -0.55, 0.70], nl = Math.hypot(l[0], l[1], l[2]);
    gl.uniform3f(uLuz, l[0] / nl, l[1] / nl, l[2] / nl);
    gl.drawElements(gl.TRIANGLES, e.nIndices, gl.UNSIGNED_INT, 0);
    e.quadros++;
  }

  function pedirQuadro() {
    if (e.sujo) return;
    e.sujo = true;
    requestAnimationFrame(desenhar);
  }

  function reiniciarVista() {
    e.azimute = -Math.PI / 2 + 0.35; e.elevacao = 0.62; e.alvo = [0, 0, 0];
    // Distância para o recorte caber na largura e na altura da tela.
    const aspecto = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
    const meiaAltura = Math.tan(35 * Math.PI / 360);
    e.distancia = 0.62 * Math.max(e.cx / (meiaAltura * aspecto), (e.cy + e.cx * 0.25) / meiaAltura);
    pedirQuadro();
    avisar();
  }

  // z: Float32Array (ny × nx, linha a linha) em mm; passo em mm.
  function definirSuperficie(z, nx, ny, passo) {
    const mudouGrade = nx !== e.nx || ny !== e.ny || passo !== e.passo;
    Object.assign(e, { z, nx, ny, passo, cx: (nx - 1) * passo, cy: (ny - 1) * passo });
    if (mudouGrade) {
      const xy = new Float32Array(nx * ny * 2);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        xy[(j * nx + i) * 2] = i * passo - e.cx / 2;
        xy[(j * nx + i) * 2 + 1] = j * passo - e.cy / 2;
      }
      enviar("aXY", xy);
      const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
      let k = 0;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c;
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      e.nIndices = idx.length;
      reiniciarVista();
    }
    enviar("aZ", z);
    atualizarNormais();
    pedirQuadro();
  }

  // Arrastar gira; Shift (ou botão direito) move o alvo no plano da via; roda aproxima.
  // Toque: um dedo gira; dois dedos movem (ponto médio) e aproximam (pinça); toque duplo volta à vista inicial.
  const dedos = new Map();
  let arrasto = null, pinca = null, ultimoToque = 0;
  const mover = (dx, dy) => {
    const k = e.distancia * 1.3 / (canvas.clientHeight || 1), s = Math.sin(e.azimute), c = Math.cos(e.azimute);
    e.alvo[0] += (s * dx - c * dy) * k;
    e.alvo[1] += (-c * dx - s * dy) * k;
  };
  const aproximar = (fator) => {
    const base = Math.max(e.cx, e.cy);
    e.distancia = Math.min(Math.max(e.distancia * fator, base * 0.03), base * 6);
  };
  const estadoPinca = () => {
    const [p, q] = [...dedos.values()];
    return { mx: (p.x + q.x) / 2, my: (p.y + q.y) / 2, d: Math.hypot(p.x - q.x, p.y - q.y) || 1 };
  };
  canvas.addEventListener("pointerdown", (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ev.pointerType === "touch") {
      if (dedos.size === 1) {
        const agora = performance.now();
        if (agora - ultimoToque < 300) { reiniciarVista(); avisar(); }
        ultimoToque = agora;
      }
      if (dedos.size === 2) { arrasto = null; pinca = estadoPinca(); return; }
      if (dedos.size > 2) return;
    }
    arrasto = { x: ev.clientX, y: ev.clientY, mover: ev.shiftKey || ev.button === 2 };
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!dedos.has(ev.pointerId)) return;
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinca && dedos.size === 2) {
      const n = estadoPinca();
      mover(n.mx - pinca.mx, n.my - pinca.my);
      aproximar(pinca.d / n.d);
      pinca = n;
    } else if (arrasto) {
      const dx = ev.clientX - arrasto.x, dy = ev.clientY - arrasto.y;
      arrasto.x = ev.clientX; arrasto.y = ev.clientY;
      if (arrasto.mover) mover(dx, dy);
      else {
        e.azimute -= dx * 0.006;
        e.elevacao = Math.min(Math.max(e.elevacao + dy * 0.006, 0.05), Math.PI / 2 - 0.01);
      }
    } else return;
    pedirQuadro();
    avisar();
  });
  const soltar = (ev) => {
    dedos.delete(ev.pointerId);
    pinca = null;
    arrasto = null;
    if (dedos.size === 1) {                                    // sobrou um dedo: continua girando a partir dele
      const [p] = dedos.values();
      arrasto = { x: p.x, y: p.y, mover: false };
    }
  };
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);
  canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
  canvas.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    aproximar(Math.exp(ev.deltaY * 0.0012));
    pedirQuadro();
    avisar();
  }, { passive: false });
  canvas.addEventListener("dblclick", reiniciarVista);
  new ResizeObserver(pedirQuadro).observe(canvas);

  return {
    definirSuperficie,
    // Troca só as alturas desenhadas (mesma grade), por exemplo a superfície da água.
    definirAlturas(z) { e.z = z; enviar("aZ", z); atualizarNormais(); pedirQuadro(); },
    definirCores(rgb) { enviar("aCor", rgb); pedirQuadro(); },
    definirExagero(v) { e.exagero = v; atualizarNormais(); pedirQuadro(); },
    definirFundo(rgb) { e.fundo = rgb; pedirQuadro(); },
    reiniciarVista,
    desenhar,
    // Câmera (para a vista de comparação acompanhar a principal).
    get camera() { return { azimute: e.azimute, elevacao: e.elevacao, distancia: e.distancia, alvo: e.alvo.slice() }; },
    set camera(c) { Object.assign(e, { azimute: c.azimute, elevacao: c.elevacao, distancia: c.distancia, alvo: c.alvo.slice() }); pedirQuadro(); },
    set aoMudarCamera(f) { e.aoMudar = f; },
    get quadros() { return e.quadros; },
  };
}
