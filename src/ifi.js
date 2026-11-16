// ifi.js – Índice Internacional de Atrito (IFI): curva atrito × velocidade a partir do MPD e do SRT (funções puras).
//
// Modelo do experimento PIARC (Wambold et al., 1995), prática ASTM E1960:
//     Sp  = 14,2 + 89,7 · MPD                    constante de velocidade (km/h), MPD em mm (ASTM E1845)
//     FR60 = FRS · exp((S − 60) / Sp)            atrito medido à velocidade de deslizamento S levado a 60 km/h
//     F60 = A + B · FR60                         A, B: constantes de calibração do equipamento
//     F(S′) = F60 · exp((60 − S′) / Sp)          curva de atrito em qualquer velocidade de deslizamento
// Para o pêndulo, FRS = BPN (aqui o SRT) e S = 10 km/h. As constantes A e B do pêndulo são SUPOSTAS e ajustáveis:
// a literatura cita A = 0,056 e B = 0,008 (experimento PIARC) e também A = 0,0436 e B = 0,0095; a conferir no
// texto da norma ou num relatório de calibração.
// Relação empírica do experimento PIARC; as constantes dependem do método de macrotextura; NÃO VALIDADA nestes pavimentos.
"use strict";

const IFI = { a_sp: 14.2, b_sp: 89.7, A: 0.056, B: 0.008, S_pendulo_kmh: 10 };

function velocidadeSp(mpd_mm) { return IFI.a_sp + IFI.b_sp * mpd_mm; }
function f60(frs, S_kmh, sp, A, B) { return (A === undefined ? IFI.A : A) + (B === undefined ? IFI.B : B) * frs * Math.exp((S_kmh - 60) / sp); }
function atritoIFI(F60, sp, S_kmh) { return F60 * Math.exp((60 - S_kmh) / sp); }

// Curva F(S) de 0 a s_max km/h para um pavimento com MPD e SRT.
function curvaIFI(mpd_mm, srt, opcoes) {
  const o = { A: IFI.A, B: IFI.B, s_max: 120, passo: 2, ...opcoes }, sp = velocidadeSp(mpd_mm), F = f60(srt, IFI.S_pendulo_kmh, sp, o.A, o.B), pontos = [];
  for (let s = 0; s <= o.s_max + 1e-9; s += o.passo) pontos.push([s, atritoIFI(F, sp, s)]);
  return { sp, F60: F, pontos };
}

if (typeof module !== "undefined") module.exports = { IFI, velocidadeSp, f60, atritoIFI, curvaIFI };
