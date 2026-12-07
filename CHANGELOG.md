# Versões do simulador

Cada versão é a página `build/index.html` (um arquivo, abre sem internet) e o app Android com a mesma página dentro.
O número da versão é o `versionName` do app; o `versionCode` sobe a cada APK novo. Dados, modelos e verificação:
[docs/WHITE_PAPER.md](docs/WHITE_PAPER.md).

Nenhum modelo está validado contra medição de campo (nível C do white paper). Os dois modelos de atrito comparados
com o SRT medido (pêndulo e Persson) **não** o preveem.

## Ainda sem versão

- **SRT escondido nos tipos com um só trecho** (MALA 1, WB 1, PA 1, AC 1): o tipo e a média do SRT bastariam para
  achar o trecho na tabela pública de origem. `tools/acrescentar_srt.py` aplica a regra e `test_publicacao.py` a
  confere. O ajuste SRT × modelo da página passa a usar 11 pavimentos; a conclusão (não prevê o SRT) não muda.

## 1.6 — 2026-11-20 (tag `v1.6`, versionCode 7)

PR #12.

**Novo**
- **Gêmeo sintético** em "Comparar com": a página gera, a partir do recorte do pavimento escolhido, uma superfície
  com o mesmo espectro de potência, gaussiana (fases aleatórias) ou IAAFT (também as mesmas alturas), como no estudo
  `estudos/sinteticas`. Componente periódica de Moisan, semente fixa, gerado num Worker; todas as abas comparam a
  real com o gêmeo. Na tabela de parâmetros: os só de espectro (Sq, SF Sq, Hurst) são os de A; os de altura (Ssk,
  Sku, Sk, Spk, Svk, Rsk, g-factor) são os de A na IAAFT e calculados no gêmeo na gaussiana; MPD = oficial de A ×
  razão entre os MPD dos dois recortes.
- **Aba Filtros na comparação:** cadeia A, perfil com os filtros S/L e terços de oitava mostram as duas superfícies
  (um quadro sobre o outro, mesma escala vertical na cadeia A e nos terços).
- **Espectro de potência dos cinco pontos de medição** (TextureLab 1D, MP1–MP5) na aba Filtros, das duas superfícies;
  o MP de onde veio o recorte fica mais forte.
- Pressão do pneu também em psi (abas Borracha e Água) e em psi ao lado de bar na aquaplanagem.

## 1.5 — 2026-11-16 (tag `v1.5`, versionCode 6)

Rodada de melhorias de código (PR #8 e PR #9). Estado anterior na tag `v-antes-faixas`.

**Novo**
- **Aba Atrito (PSD):** atrito de histerese pela teoria de Persson (2001) a partir do espectro de potência, seco e
  com o selamento das poças pela borracha (Persson et al., 2005).
- **Aba Séries:** varre um parâmetro nos 16 pavimentos com gráfico, tabela e CSV; série de Monte Carlo com dois
  parâmetros incertos.
- **Espectro de potência dos 80 pontos de medição:** Sq, Hurst oficial do TextureLab (H_macro) e espectro 1D
  oficial no pacote; a aba Superfície mostra Sq e Hurst dos cinco pontos de cada trecho.
- **Pista molhada na aba Borracha:** a água leva a fração (V/Vp)² da carga, o contato é recalculado com a pressão que
  sobra e zera na aquaplanagem; cada mancha de contato seca ou fica molhada.
- **Outflow meter virtual** (princípio da ASTM E2380) na aba Água.
- **Curva IFI** (PIARC / ASTM E1960) na aba Pêndulo.
- **Incerteza por Monte Carlo** no pêndulo, no atrito por espectro e na aquaplanagem (banda de 5 a 95 % e cantos
  da faixa).
- **Janela de escala global** (λ mínimo e máximo) na aba Filtros, que alimenta contato, água, pêndulo e atrito;
  espectro em log–log e anisotropia.
- **Área de contato × resolução** e, como opção, borracha em camada de espessura finita (ideia não validada).

**Mudou**
- **Pêndulo:** borracha de Zener/Prony nas faixas da norma (E de 2,46 a 3,61 MPa; tan δ de 0,100 a 0,132), 8 faixas
  paralelas do recorte 3D sob a mesma sapata; o Kelvin–Voigt fica só para comparação. A correlação com o SRT foi
  refeita: continua sem prever (erro deixando um de fora igual ao desvio do SRT).
- **Aquaplanagem:** conferida no relatório original de Gallaway (FHWA-RD-79-30): o número é o início com 10 % de
  perda de rotação, com banda de ±8 km/h, avisos de validade, ramo de lâmina fina do PAVDRN, NASA/Horne e lâmina
  calculada pela chuva.
- **Hurst e espectro alinhados com o TextureLab:** o pacote usa o H_macro oficial; a inclinação do recorte SL5 fica
  só como comparação.
- **Pêndulo molhado:** a água preenche os vales no desenho (só ilustração); o modo passa a dizer que mostra onde a
  água fica e não prevê o SRT.

## 1.2 — 2026-11-15 (versionCode 3)

PR #7.
- **Pêndulo molhado:** três zonas de Moore, filme espremido pela equação de Reynolds.
- **Aquaplanagem de pneu** na aba Água (Gallaway et al., 1979; textura pelo MPD).
- **White paper** (`docs/WHITE_PAPER.md`) com os níveis de verificação A, B e C.

As versões 1.3 (pista molhada) e 1.4 (primeira metade da rodada de melhorias) só existiram como APK de teste nas
branches; o conteúdo delas está na 1.5.

## 1.1 — 2026-11-12 (versionCode 2)

PR #6.
- Comparação lado a lado com as duas vistas 3D do mesmo tamanho, rótulo do pavimento em cada gráfico e botão para
  trocar os lados.
- Aba Água: intensidade da chuva e tempo para chegar a uma lâmina, encher a textura e encher as bacias.
- Um ponto de medição por mistura (MPD mais próximo da mediana do trecho).

Última versão testada num celular.

## 1.0 — 2026-11-12 (versionCode 1)

PRs #1 a #5: primeira versão completa.
- Abas Superfície (3D), Água, Borracha (molas de Winkler e sólido elástico por FFT), Filtros (cadeia A da
  ISO 13473-1 até o MPD) e Pêndulo (com o SRT medido, só a média do trecho).
- 16 pavimentos anonimizados; português, inglês e alemão; layout de celular e toque na vista 3D.
- Identidade visual "Sérgio Callai", autor e citação, licença CC BY-NC 4.0.
- App Android (WebView, sem permissões, Android 7.0 ou mais novo).
