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
| 8 | Versão para celular: layout estreito (até 390 px) e toque na vista 3D (girar, pinça, mover, toque duplo) | pronta |
| 9 | Identidade visual (design system Sérgio Callai) e app Android (APK com a página dentro, `android/build_apk.sh`) | pronta; o APK 1.1 funcionou no celular do autor; o 1.5 ainda não foi aberto num aparelho |
| 10 | Pêndulo molhado (três zonas de Moore) e aquaplanagem de pneu (Gallaway 1979) na aba Água | pronta |
| 11 | Pneu na pista molhada na aba Borracha: carga na água (V/Vp)², contato que sobra, seco × molhado | pronta |
| 12 | Rodada de melhorias de código (branch `feat/faixas-normativas`, tag de retorno `v-antes-faixas`): aquaplanagem com banda e validade, espectro C(q) dos 80 pontos, atrito de Persson e selamento, pêndulo com Zener nas faixas normativas, área × resolução e camada finita, outflow virtual, curva IFI, Monte Carlo, janela de escala global, séries com CSV | pronta; na main desde 2026-11-16 (versão 1.5, tag `v1.5`) |
| — | White paper: [WHITE_PAPER.md](WHITE_PAPER.md) (dados, modelos, verificação, limites) | pronto |
| — | Conferir no texto das normas: borracha da sapata (EN 13036-4 / ASTM E303), dimensões do outflow meter (ASTM E2380), constantes A e B do pêndulo no IFI (ASTM E1960) | a fazer |
| — | Confirmar o SRT e publicar a página | pronta: SRT público confirmado pelo autor; página em https://callai-sergio.github.io/pavement-texture-simulator/build/ (2026-12-07) |

## Antes de publicar

- **Autor e citação**: preenchidos (README e rodapé da página); falta só o endereço da página publicada na citação.
- **SRT e reidentificação.** O pacote público traz só a média do SRT de cada trecho (inteiro); o valor por ponto
  de medição saiu (2026-11-12). A tabela de SRT de origem é pública e tem estado e data de cada trecho; só com a
  média, achar a linha é bem mais difícil, mas para os tipos que só têm um trecho (PA, AC, WB, MALA) o tipo e a média
  ainda podem bastar. Se isso não for aceitável, rodar o pacote sem `tools/acrescentar_srt.py` (a aba Pêndulo
  continua, sem o gráfico com o SRT).
- **ISO 2.** A data da textura e a do SRT diferem em 6 dias; o par foi feito por ser a única pista ISO que sobrou.

Detalhes de cada fenômeno: [plano inicial](historico/PLANO_INICIAL_2026-11-10.md), seções 4 e 7; modelos e validação:
[MODELOS.md](MODELOS.md).
