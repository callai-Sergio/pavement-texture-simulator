# Histórico do simulador

| Data | O que foi feito |
|---|---|
| 2026-11-10 | Plano aprovado: 4 fenômenos (água, borracha, filtros, pêndulo), primeiro ilustrativo, HTML autônomo ([plano inicial](PLANO_INICIAL_2026-11-10.md)). Etapas 1–3 desenvolvidas dentro do TextureLab. |
| 2026-11-11 | Virou projeto próprio (este repositório), separado do TextureLab. Dados anonimizados (`tools/anonimizar.py`): só o tipo de superfície fica, numerado por MPD. Abas Superfície 3D, Água e Borracha. |
| 2026-11-11 | Aba Borracha: contato de sólido elástico (FFT + gradiente conjugado) ao lado do Winkler, desenho da pegada do pneu e corte da borracha. |
| 2026-11-12 | Organização: histórico e roadmap. |
| 2026-11-12 | Abas Filtros e Pêndulo (SRT só como média do trecho), comparação lado a lado, celular, identidade visual, autor e app Android: versões 1.0 e 1.1 (PRs #2 a #6). |
| 2026-11-15 | Pêndulo molhado, aquaplanagem de pneu e white paper: versão 1.2 (PR #7). |
| 2026-11-16 | Pista molhada no pneu e rodada de melhorias (faixas normativas da sapata, espectro dos 80 pontos, Persson, Monte Carlo, IFI, outflow, janela de escala, séries): versão 1.5, tag `v1.5` (PRs #8 e #9). |
| 2026-11-17 | Notas de versão (`CHANGELOG.md`) e release 1.5. |

## Decisões

- O único dado de entrada é `dados/superficies_publicas.json`, gerado pelo exportador do TextureLab e anonimizado. Nenhum nome de via, data, região ou caminho de servidor entra neste repositório.
- Os parâmetros dos modelos ilustrativos são típicos, não calibrados, e a página diz isso.
