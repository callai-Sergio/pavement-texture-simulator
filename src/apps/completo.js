// apps/completo.js – o que a página completa (Laboratório) tem: tudo. Cada app tem o seu arquivo em apps/ com o mesmo APP:
//   monteCarlo, gemeos  se a página mostra a incerteza por Monte Carlo e os gêmeos sintéticos
//   guias               guias do cabeçalho, se não forem as abas (ver app.js)
//   preparar(), textos()  o que o app liga antes de ler o endereço e o que atualiza a cada mudança
//   tutorial            seções do tutorial, se não forem as de i18n_tutorial.js
//   notas               notas de alteração mostradas no rodapé (ver notas.js)
"use strict";

const APP = { id: "completo", monteCarlo: true, gemeos: true };
