# Roadmap do simulador

| # | Etapa | Estado |
|---|---|---|
| 1 | Gerador + vista 3D, PT/EN/DE | pronta |
| 2 | Aba Água | pronta |
| 3 | Aba Borracha (Winkler + sólido elástico, pegada do pneu) | pronta |
| 4 | Aba Filtros: cadeia A até o MSD/MPD, filtros S/L ao vivo, espectro | pronta |
| 5 | Aba Pêndulo com o SRT medido (anonimizado; ISO 4 sem pêndulo) | pronta |
| 6 | Comparação lado a lado, testes de página e de publicação | pronta |
| 7 | Fase quantitativa: pêndulo viscoelástico e água sob a borracha (filme fino), cada um com caso de validação | pronta (ver [MODELOS.md](MODELOS.md)) |
| 8 | Versão para celular (toque, layout estreito) | a fazer, depois |
| — | Preencher autor/citação no README, decidir sobre o SRT (abaixo) e publicar a página | a decidir |

## Antes de publicar

- **Autor e citação** no README (hoje há um marcador).
- **SRT e reidentificação.** O pacote público traz, por superfície, o SRT do ponto de medição e a média do trecho
  (inteiros). A tabela de SRT de origem é pública e tem estado e data de cada trecho; com o tipo de revestimento e
  esses dois números, alguém pode achar a linha correspondente e, com ela, a região e a data. Para os tipos que só
  têm um trecho (PA, AC, WB, MALA) isso já é possível só pelo tipo. Decidir: manter, publicar só a média, ou tirar o SRT.
- **ISO 2.** A data da textura e a do SRT diferem em 6 dias; o par foi feito por ser a única pista ISO que sobrou.

Detalhes de cada fenômeno: [plano inicial](historico/PLANO_INICIAL_2026-11-10.md), seções 4 e 7; modelos e validação:
[MODELOS.md](MODELOS.md).
