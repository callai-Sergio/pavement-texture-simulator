// aquaplanagem.js – velocidade de aquaplanagem de um pneu de carro (funções puras; também rodam no Node).
//
// Equação empírica de Gallaway et al. (1979), a usada no modelo PAVDRN (FHWA) e em muitos estudos de drenagem de
// pista. Ajustada com ensaios de pneus de carro de passeio; dá a velocidade em que a roda perde 10 % da rotação
// (spin-down) sobre uma lâmina d'água:
//     V = SD^0,04 · P^0,3 · (TD + 1)^0,06 · A
//     A = max{ 10,409 / WD^0,06 + 3,507 ;  (28,952 / WD^0,06 − 7,817) · TXD^0,14 }
// com V em mph, SD = spin-down (%), P = pressão do pneu (psi), TD = profundidade do sulco (1/32 pol),
// WD = lâmina d'água acima do topo da textura (pol) e TXD = profundidade de textura (pol).
// A textura entra como profundidade média de textura, que vem do MPD pela relação da ISO 13473-1:
//     ETD = 0,2 + 0,8 · MPD   (mm)
"use strict";

const MM_POR_POL = 25.4, KPA_POR_PSI = 6.894757, KMH_POR_MPH = 1.609344;

function texturaPeloMPD(mpd_mm) { return 0.2 + 0.8 * mpd_mm; }

// p_kPa: pressão; sulco_mm: profundidade do sulco; lamina_mm: água acima da textura; txd_mm: profundidade de textura.
function velocidadeAquaplanagem(p_kPa, sulco_mm, lamina_mm, txd_mm, spin_down) {
  const SD = spin_down || 10, P = p_kPa / KPA_POR_PSI, TD = sulco_mm / MM_POR_POL * 32;
  const WD = lamina_mm / MM_POR_POL, TXD = txd_mm / MM_POR_POL, w = Math.pow(WD, 0.06);
  const A = Math.max(10.409 / w + 3.507, (28.952 / w - 7.817) * Math.pow(TXD, 0.14));
  return Math.pow(SD, 0.04) * Math.pow(P, 0.3) * Math.pow(TD + 1, 0.06) * A * KMH_POR_MPH;
}

// Pneus de exemplo (carro de passeio; o modelo não foi ajustado para pneus de caminhão).
const PNEUS_AQUA = {
  novo: { pressao_bar: 2.2, sulco_mm: 8 },
  meio: { pressao_bar: 2.2, sulco_mm: 4 },
  limite: { pressao_bar: 2.2, sulco_mm: 1.6 },      // limite legal na UE e no Brasil
  murcho: { pressao_bar: 1.6, sulco_mm: 4 },
};

if (typeof module !== "undefined") module.exports = { texturaPeloMPD, velocidadeAquaplanagem, PNEUS_AQUA, MM_POR_POL, KPA_POR_PSI, KMH_POR_MPH };
