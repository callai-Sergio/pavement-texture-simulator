# Versões do simulador

Cada versão é a página `build/index.html` (um arquivo, abre sem internet) e o app Android com a mesma página dentro.
O número da versão é o `versionName` do app; o `versionCode` sobe a cada APK novo. Dados, modelos e verificação:
[docs/WHITE_PAPER.md](docs/WHITE_PAPER.md).

Nenhum modelo está validado contra medição de campo (nível C do white paper). Os dois modelos de atrito comparados
com o SRT medido (pêndulo e Persson) **não** o preveem.

## 1.7 — 27/12/2026 (versionCode 8)

**Três apps publicados:** Pêndulo SRT (`build/pendulo/`), Água no pavimento (`build/agua/`) e o simulador completo, no
mesmo endereço de antes (`build/`). Cada um tem links para os outros ao lado das guias, no mesmo idioma e pavimento.
`python tools/gerar.py --todos` monta as três páginas; `android/build_apk.sh <app>` monta o APK de cada uma.

**App Água no pavimento, versão 0.1** (27/12/2026)
- Primeira versão do app só da água, separado do simulador completo. Modelos e pavimentos são os mesmos.
- Três guias (Chuva e poças, Sob o pneu, Aquaplanagem) no lugar da lista "Modo" e da caixa de pista molhada.
- Pneu, lâmina d'água e velocidade são escolhidos uma vez e valem para as duas guias do pneu. No simulador completo
  continuam valores separados.
- A lâmina calculada pela chuva vale também para o contato sob o pneu. A lâmina inicial é de 2,5 mm, dentro da faixa
  dos ensaios.
- Tutorial próprio, só com o que o app tem, e nota de alterações no rodapé ("Versão 0.1 · O que mudou").
- Continuam só no simulador completo: borracha seca em detalhe, pneu de caminhão, incerteza (Monte Carlo), gêmeo
  sintético e as abas Superfície, Filtros, Pêndulo, Atrito e Séries.

**Correções no simulador completo**
- Água sob a borracha e outflow meter: o contato é sempre o da borracha parada. Antes, com a pista molhada ligada na aba
  Borracha, a carga levada pela água reduzia o contato e mudava o tempo sem avisar (SMA 4: 35 s virava 18 s).
- Água sob a borracha: mudar a espessura da camada de borracha (aba Borracha) refaz o escoamento.
- Nomes compridos de controles quebram em duas linhas, em vez de criar rolagem lateral no painel.

**App Pêndulo SRT, versão 0.1** (27/12/2026)
- Primeira versão do app só do pêndulo, separado do simulador completo. Modelos, pavimentos e números são os mesmos.
- Guias Seco e Molhado no lugar da caixa "Superfície molhada".
- No celular, a posição da sapata e "Soltar o pêndulo" ficam logo abaixo do 3D.
- Ajustes da borracha e do perfil recolhidos em "Avançado", com os mesmos valores iniciais.
- Tutorial próprio, só com o que o app tem, e nota de alterações no rodapé ("Versão 0.1 · O que mudou").
- Continuam só no simulador completo: curva IFI, incerteza (Monte Carlo), gêmeo sintético e as abas Superfície, Água,
  Borracha, Filtros, Atrito e Séries. O simulador completo continua existindo; nele só a legenda do gráfico "Ao longo do
  percurso" mudou: encolhe mais antes de cortar o texto quando a coluna é estreita.

**Preparação para dividir em apps** (só organização do código; a página não muda)
- `tools/gerar.py --app completo|pendulo|agua`: cada app é uma lista de abas, com os scripts e os trechos de HTML de cada
  uma.
- `modelo.html` virou `moldura.html` mais `src/abas/<aba>.palco.html` e `<aba>.painel.html`.
- O contato da borracha usado por várias abas saiu de `aba_borracha.js` para `contato_pagina.js`; as cores da água foram
  para `nucleo.js` e as constantes do filme d'água para `agua_filme.js`.

**Tutorial** (botão "? Tutorial" no cabeçalho)
- Janela com um tutorial curto em PT/EN/DE: o que é o simulador, de onde vêm os dados (medição, recorte, parâmetros
  oficiais, SRT), o topo da página, cada aba, o painel lateral e um glossário (MPD, Abbott, g-factor, Sq, C(q), Hurst,
  filtros S/L, SRT, IFI, histerese, aquaplanagem). Abre na seção da aba atual; `&tutorial` abre a página com ele.
  O número de pavimentos e o gêmeo IAAFT vêm da própria página (a demo do site mostra 4 e só o gaussiano).

**Cores das duas superfícies** (comparação)
- A superfície A fica em azul e a B em vinho (`--serie-b`), no 3D (moldura e etiqueta do nome) e em todos os gráficos
  com as duas (Abbott, filtros, atrito, borracha, água, séries, IFI, dispersão SRT). O laranja volta a ser só pressão.
  O mapa de cores das alturas não muda.

**Água no perfil e no contato** (branch `feat/agua-perfil-contato`; só visualização, o cálculo de atrito não muda)
- Água: caixa "Mostrar perfil (corte)" abre um corte 2D na linha escolhida (marcada em laranja no 3D), com a água até o
  nível (azul = liga à borda, roxo = presa) e a linha do nível; sobe junto com o botão Chuva; também no modo retida e
  na comparação (`perfil=1`, `perfil_pos`).
- Pêndulo molhado: no 3D, o contato que ainda tem filme fica azul-claro; gráfico novo "Filme espremido (Moore)" com
  h(t) de cada mancha sob a sapata e a linha da microtextura.
- Borracha molhada: "Posição na pegada" (entrada → saída) com animação: as manchas secam quando t ≥ t_s (zonas de
  Moore; a posição 50 % é a vista antiga). Vazios cercados de contato que não chegam à borda do recorte aparecem em roxo
  como água selada (Persson), com a linha "Vazio selado pela borracha" (`pos_pegada`).
- Pêndulo, gráfico SRT medido × modelo: cada trecho ganha a barra mínimo–máximo do SRT dos 5 pontos de medição (o
  pacote passa a ter `srt.min` e `srt.max`, além da média; os valores por ponto continuam fora).

**Borracha da sapata: Zener fracionário calibrado na tabela inteira da norma**
- A EN 13036-4 dá a resiliência Lüpke de 0 a 40 °C (43–49 / 58–65 / 66–73 / 71–77 / 74–79 %). Pela WLF universal
  (Tg suposta, padrão −55 °C) essa tabela vira tan δ de cerca de 3 Hz a 650 Hz a 20 °C. O modelo novo,
  E* = E0 + (E∞ − E0)·z/(1 + z), z = (iωτ0)^α, com E0 de Gent e E∞ = 4,3 GPa (plateau vítreo do DMA de uma sapata em
  Xiao et al. 2023), ajusta α e τ0 aos cinco pontos (erro RMS de 9 % no padrão). Para o pêndulo e o atrito por espectro
  ele vira uma série de Prony de 24 termos (erro < 0,1 %).
- O Zener de um ramo (E∞/E0 = 10 suposto) não reproduzia a tabela: dava tan δ ≈ 1,4 a 0 °C, onde a norma pede ≈ 0,25.
  Fica como opção de comparação (`visco=zener`).
- A 2,9 kHz: tan δ 0,68 → 0,27 e E′ 17,9 → 6,9 MPa (Xiao et al.: ≈ 0,32 e 11 MPa).
- Pêndulo nos 15 pavimentos com SRT: μ_h médio 0,286 → 0,075; r (μ_h) −0,45 → −0,30, erro LOO 9,4 → 10,4; fração de
  contato r 0,47 → 0,55, erro LOO 10,4 → 9,9. Atrito por espectro: μ 0,6–2,2 → 0,28–1,26; r −0,37 → −0,34. Nenhum
  dos dois prevê o SRT (erro LOO ≈ desvio do SRT, 9,9).
- Página: o slider "E∞/E0" vira "Tg (suposto)" (o E∞/E0 só aparece no Zener de um ramo); painel com o ajuste às cinco
  temperaturas da norma e a referência de Xiao et al.; endereço `&visco=frac|zener|kv &tg=<°C>`. Monte Carlo sorteia
  também Tg (−70 a −40 °C).
- O pêndulo fica cerca de 2 vezes mais lento (24 braços de Maxwell em vez de 1).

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
