// aquaplanagem.js – velocidade de aquaplanagem de um pneu de carro (funções puras; também rodam no Node).
//
// 1) Gallaway et al. (1979), relatório de síntese FHWA-RD-79-30 (Fase II: FHWA-RD-79-31), equação ajustada a 1 038
//    pontos de cerca de 1 300 ensaios com pneus de carro de passeio:
//        V = SD^0,04 · P^0,3 · (TD + 1)^0,06 · A
//        A = max{ 10,409 / WD^0,06 + 3,507 ;  (28,952 / WD^0,06 − 7,817) · TXD^0,14 }
//    V em mph, SD = perda de rotação (spin-down, %), P = pressão do pneu (psi), TD = sulco (1/32 pol),
//    WD = lâmina d'água acima das asperezas (pol), TXD = profundidade de textura (pol, método da massa de silicone).
//    Com SD = 10 % é o INÍCIO da aquaplanagem segundo o critério do relatório, não a perda total de contato.
//    "Aproximadamente 99 % das observações ficam a ±5 mph (8 km/h) do previsto; r = 0,85." Ensaios de 45 a 77 mph
//    (72 a 124 km/h). Forma em SI equivalente: V(km/h) = 0,9143 · SD^0,04 · P(kPa)^0,3 · (TD(mm) + 25,4/32)^0,06 · A.
// 2) Ramo de lâmina fina do PAVDRN (FHWA, anos 1990), para WD < 2,4 mm (0,095 pol):  V = 26,04 · WD^−0,259 (mph, pol).
//    Estudos da FDOT apontam que ele superestima a velocidade nessa faixa.
// 3) NASA / Horne (pneus de avião, aquaplanagem dinâmica plena): V = 6,36 · √p (km/h, kPa). Não depende da textura
//    nem da lâmina.
// 4) Lâmina d'água pela chuva (Gallaway et al., 1979; HEC-21):
//        WD = 3,38·10⁻³ · TXD^0,11 · L^0,43 · I^0,59 · (1/S)^0,42 − TXD
//    WD e TXD em pol, L = comprimento do caminho de drenagem (pés), I = intensidade da chuva (pol/h), S = declividade
//    (pé/pé). Valor negativo: a água fica dentro da textura (lâmina zero acima das asperezas).
// A textura entra pelo MPD oficial convertido em profundidade estimada (ISO 13473-1): ETD = 0,2 + 0,8 · MPD (mm).
// ETD estima a mancha de areia; Gallaway mediu TXD com massa de silicone: a conversão é uma aproximação.
"use strict";

const MM_POR_POL = 25.4, KPA_POR_PSI = 6.894757, KMH_POR_MPH = 1.609344, M_POR_PE = 0.3048;
const BANDA_GALLAWAY_KMH = 8;                       // ±5 mph: ≈ 99 % dos pontos do ajuste
const FAIXA_ENSAIOS_KMH = [72, 124];                // 45–77 mph
const LAMINA_FINA_MM = 2.4;                         // 0,095 pol: abaixo, Gallaway extrapola; PAVDRN usa o ramo fino

function texturaPeloMPD(mpd_mm) { return 0.2 + 0.8 * mpd_mm; }

// p_kPa: pressão; sulco_mm: profundidade do sulco; lamina_mm: água acima da textura; txd_mm: profundidade de textura.
function velocidadeAquaplanagem(p_kPa, sulco_mm, lamina_mm, txd_mm, spin_down) {
  const SD = spin_down || 10, P = p_kPa / KPA_POR_PSI, TD = sulco_mm / MM_POR_POL * 32;
  const WD = lamina_mm / MM_POR_POL, TXD = txd_mm / MM_POR_POL, w = Math.pow(WD, 0.06);
  const A = Math.max(10.409 / w + 3.507, (28.952 / w - 7.817) * Math.pow(TXD, 0.14));
  return Math.pow(SD, 0.04) * Math.pow(P, 0.3) * Math.pow(TD + 1, 0.06) * A * KMH_POR_MPH;
}

function velocidadePavdrnFina(lamina_mm) { return 26.04 * Math.pow(lamina_mm / MM_POR_POL, -0.259) * KMH_POR_MPH; }

function velocidadeHorne(p_kPa) { return 6.36 * Math.sqrt(p_kPa); }

// intensidade_mmh, comprimento_m (caminho de drenagem), declividade (m/m), txd_mm → lâmina acima da textura (mm, ≥ 0).
function laminaPelaChuva(txd_mm, comprimento_m, intensidade_mmh, declividade) {
  const TXD = txd_mm / MM_POR_POL, L = comprimento_m / M_POR_PE, I = intensidade_mmh / MM_POR_POL;
  const WD = 3.38e-3 * Math.pow(TXD, 0.11) * Math.pow(L, 0.43) * Math.pow(I, 0.59) * Math.pow(1 / declividade, 0.42) - TXD;
  return Math.max(0, WD * MM_POR_POL);
}

// Avisos de validade para os valores escolhidos.
function avisosAquaplanagem(lamina_mm, v_kmh) {
  return { lamina_fina: lamina_mm < LAMINA_FINA_MM, velocidade_fora: v_kmh < FAIXA_ENSAIOS_KMH[0] || v_kmh > FAIXA_ENSAIOS_KMH[1] };
}

// Pneus de exemplo (carro de passeio; o modelo não foi ajustado para pneus de caminhão).
const PNEUS_AQUA = {
  novo: { pressao_bar: 2.2, sulco_mm: 8 },
  meio: { pressao_bar: 2.2, sulco_mm: 4 },
  limite: { pressao_bar: 2.2, sulco_mm: 1.6 },      // limite legal na UE e no Brasil
  murcho: { pressao_bar: 1.6, sulco_mm: 4 },
};

if (typeof module !== "undefined") {
  module.exports = { texturaPeloMPD, velocidadeAquaplanagem, velocidadePavdrnFina, velocidadeHorne, laminaPelaChuva,
    avisosAquaplanagem, PNEUS_AQUA, BANDA_GALLAWAY_KMH, FAIXA_ENSAIOS_KMH, LAMINA_FINA_MM, MM_POR_POL, KPA_POR_PSI, KMH_POR_MPH, M_POR_PE };
}
