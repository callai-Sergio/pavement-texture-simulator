// pneu.js – geometria da pegada do pneu (funções puras): de onde vem a área de apoio nominal.
//
// Pressão de enchimento ≈ pressão média sobre a pegada (desprezando a rigidez da carcaça): A = F / p.
// A pegada tem a largura do pneu; o comprimento é A / largura. O contato REAL com o pavimento é só uma fração dela.
"use strict";

const PNEUS = {
  carro: { largura_mm: 205, raio_mm: 316, carga_kN: 4, pressao_MPa: 0.22 },        // 205/55 R16, um quarto de ≈ 1,6 t
  caminhao: { largura_mm: 295, raio_mm: 520, carga_kN: 30, pressao_MPa: 0.80 },    // 295/80 R22,5, roda de eixo duplo
};
const PRESSAO_MIN_MPA = 0.02;

function pegada(carga_kN, pressao_MPa, largura_mm) {
  const p = Math.max(pressao_MPa, PRESSAO_MIN_MPA), area = carga_kN * 1000 / p;    // N ÷ MPa = mm²
  return { area_mm2: area, comprimento_mm: area / largura_mm };
}

// Rebaixamento do pneu: quanto o fundo da roda é achatado para a pegada de comprimento L caber (mm).
function achatamento(raio_mm, comprimento_mm) {
  const m = Math.min(comprimento_mm / 2, raio_mm);
  return raio_mm - Math.sqrt(raio_mm * raio_mm - m * m);
}

if (typeof module !== "undefined") module.exports = { PNEUS, PRESSAO_MIN_MPA, pegada, achatamento };
