# Histórico do simulador

| Data | O que foi feito |
|---|---|
| 2026-11-10 | Plano aprovado: 4 fenômenos (água, borracha, filtros, pêndulo), primeiro ilustrativo, HTML autônomo ([plano inicial](PLANO_INICIAL_2026-11-10.md)). Etapas 1–3 desenvolvidas dentro do TextureLab. |
| 2026-11-11 | Virou projeto próprio (este repositório), separado do TextureLab. Dados anonimizados (`tools/anonimizar.py`): só o tipo de superfície fica, numerado por MPD. Abas Superfície 3D, Água e Borracha. |
| 2026-11-11 | Aba Borracha: contato de sólido elástico (FFT + gradiente conjugado) ao lado do Winkler, desenho da pegada do pneu e corte da borracha. |
| 2026-11-12 | Organização: histórico e roadmap. |

## Decisões

- O único dado de entrada é `dados/superficies_publicas.json`, gerado pelo exportador do TextureLab e anonimizado. Nenhum nome de via, data, região ou caminho de servidor entra neste repositório.
- Os parâmetros dos modelos ilustrativos são típicos, não calibrados, e a página diz isso.
