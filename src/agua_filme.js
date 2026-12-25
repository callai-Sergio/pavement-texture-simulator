// agua_filme.js – constantes do filme d'água espremido pela borracha, comuns ao pêndulo e ao pneu.
// 'var' (e não const): no Node, os outros arquivos recebem AGUA_FILME por require, também com var.
"use strict";

var AGUA_FILME = { hcrit_mm: 0.002, eta_MPa_s: 1.0e-9 };   // altura da microtextura (suposta); η da água a 20 °C = 1,0 mPa·s

if (typeof module !== "undefined") module.exports = { AGUA_FILME };
