# TextureLab — plano da simulação visual no navegador

Plano de 2026-11-10. Nada foi implementado ainda.

## 1. O que será entregue

Um único arquivo **`simulacao.html`** que abre com duplo clique no PC, sem servidor, sem instalação e sem internet. Ele traz embutidas as superfícies reais medidas e quatro simulações, escolhidas por abas:

| Aba | O que mostra |
|---|---|
| **Borracha** | Bloco de borracha pressionado contra a superfície 3D: mapa de contato, área de contato e penetração em função da pressão |
| **Pêndulo** | Sapata do pêndulo deslizando sobre um perfil real, com a deformação da borracha ao longo do percurso e o SRT medido ao lado |
| **Água** | Lâmina d'água subindo na superfície 3D: volume retido, ilhas secas e água presa × água que escoa pela borda |
| **Filtros** | Como o perfil bruto vira MPD, Rsk e espectro: cada etapa da cadeia A e os filtros S/L, com o comprimento de corte ajustável |

Em todas as abas há um seletor de pavimento e a opção de comparar dois pavimentos lado a lado.

## 2. Decisões já tomadas

- **Fenômenos:** os quatro, como opções na mesma página.
- **Fidelidade:** começa ilustrativa (modelos simples em tempo real sobre dados reais). A versão quantitativa vem depois e só vai para o servidor se o navegador não der conta.
- **Entrega:** HTML autônomo.

Escolhas que fiz por padrão (diga se quiser outra):

- **Dados:** `Resultados_v3.4.1`, uma medição por pavimento (15 pavimentos, o MP com MPD mais próximo da mediana do pavimento).
- **Idiomas:** PT, EN e DE, como no visualizador.
- **Lugar no repositório:** `tools/gerar_simulacao.py` (gerador) e `TextureLab/simulacao/` (modelo da página), em um branch novo `feature/visual-simulation`.

## 3. Dados disponíveis e o que entra no HTML

Tudo já existe nos resultados; nenhum recálculo dos LAZ é necessário para a fase ilustrativa.

| Dado | Origem | Uso |
|---|---|---|
| Superfície SL5, 383 × 2803 pontos, passo 0,088 mm (≈ 34 × 247 mm) | `visualizacao.npz` → `SL5_previa` | Borracha, Água |
| Perfil nativo, 9091 pontos em 100 mm (passo 0,011 mm) | `nativo_perfil` | Filtros, Pêndulo |
| Perfis da cadeia A, 5 × 513 pontos, passo 0,5 mm | `A_perfil_limpo`, `A_perfil_passa_baixa` | Filtros |
| Curva de Abbott e histograma | `SL5_abbott_*`, `SL5_hist_*` | Água, Borracha (conferência) |
| Parâmetros oficiais (MPD, Ssk, Rsk, g, Hurst…) | `resumo.json` | Mostrados ao lado dos valores ao vivo |
| SRT do pêndulo por ponto de medição | tabela de SRT por ponto de medição (privada, fora do repositório; precisa ser anonimizada antes de publicar) | Pêndulo |

Para caber no arquivo, cada superfície é recortada para 34 × 100 mm e reduzida a passo 0,176 mm (192 × 568 pontos, inteiros de 16 bits). São cerca de 0,3 MB por pavimento e **5–6 MB no total**, incluindo a biblioteca 3D embutida.

Limite conhecido: uma das pistas de ensaio ISO (ISO 4) não tem pêndulo, então a aba Pêndulo mostra a simulação dele sem SRT medido.

## 4. As quatro simulações (fase ilustrativa)

### 4.1 Borracha sobre a textura

> **Atualização 2026-11-11:** o modelo de molas (Winkler) descrito abaixo continua na página como "modelo simples",
> mas o padrão agora é o **sólido elástico** (meio-espaço, FFT e gradiente conjugado de Polonsky–Keer em `src/contato.js`,
> verificado contra Hertz e contra um programa quadrático do SciPy). A aba ganhou o desenho do pneu (pegada A = F ÷ p, contato real)
> e um corte da borracha sobre o perfil. Controles: veículo (carro/caminhão), pressão, carga, módulo E.
- **Modelo:** fundação elástica de Winkler. Cada ponto da borracha é uma mola independente; a pressão local é proporcional à penetração. A aproximação do bloco é ajustada até a pressão média bater com a escolhida.
- **Controles:** pressão média (0,05–1 MPa) e rigidez da borracha.
- **Saídas:** mapa de pressão sobre o 3D, área de contato (%), penetração máxima, e a posição correspondente na curva de Abbott.
- **Limite do modelo:** ignora que a borracha vizinha também se deforma, então superestima o contato nos vales estreitos.

### 4.2 Pêndulo SRT
- **Modelo:** aresta da sapata (76 mm de largura, cerca de 126 mm de percurso, força normal de cerca de 22 N) como fileira de molas sobre o perfil 2D, deslizando em animação.
- **Saídas:** penetração e pontos de contato a cada instante, e a energia de deformação acumulada no percurso como índice relativo.
- **Ao lado:** o SRT medido naquele ponto. O índice da simulação é rotulado como ilustrativo e não como previsão de SRT.

### 4.3 Água na textura
- **Modelo:** enchimento por nível. Para cada altura da lâmina, marca o que está submerso e separa, por conectividade, a água que alcança a borda (escoa) da que fica presa em bacias.
- **Controles:** altura da lâmina ou animação de chuva enchendo.
- **Saídas:** volume de água por área (mm = L/m²), fração de ilhas secas, fração presa × drenável, ponto correspondente na curva de Abbott.
- **Limite do modelo:** é estático, sem velocidade de escoamento, e a faixa de 34 mm é estreita para falar de drenagem real da pista.

### 4.4 Cadeia de filtros
- **Perfil:** bruto → remoção de spikes → passa-baixa de 2,4 mm → segmento de 100 mm → picos das duas metades → MSD.
- **Areal (em 1D sobre o perfil nativo):** filtros de Gauss S e L com cortes ajustáveis, mostrando o que cada filtro tira e como Rsk e Rq mudam.
- **Conferência:** com os cortes padrão, o valor ao vivo aparece ao lado do valor oficial do `resumo.json`. Eles não serão idênticos, porque a página usa um perfil de exemplo e não a medição inteira.

## 5. Técnica

- **Gerador** (`tools/gerar_simulacao.py`): lê uma pasta de projeto, escolhe as medições, recorta e quantiza os dados e grava o HTML a partir do modelo. Roda no servidor com o venv do pipeline.
- **Página:** JavaScript puro. 3D com three.js embutido no arquivo (para funcionar sem internet); perfis e gráficos em canvas 2D.
- **Desempenho:** os modelos ilustrativos custam uma passagem pelos ~109 mil pontos por quadro, o que roda em tempo real em qualquer PC.
- **Testes:** as funções de cálculo em JS são conferidas contra NumPy (área de contato × Abbott, volume de água × histograma, MSD × pipeline), e a página é aberta sem interface no Chrome do servidor para pegar erros de execução.

## 6. Etapas

| # | Etapa | Resultado | Esforço |
|---|---|---|---|
| 1 | Gerador + esqueleto da página (seletor, 3D da superfície, idiomas) | `simulacao.html` que mostra os 15 pavimentos em 3D | 2–3 h |
| 2 | Aba Água | Primeira simulação completa (é a mais simples e valida o 3D) | 2 h |
| 3 | Aba Borracha | Contato de Winkler com mapa de pressão | 2–3 h |
| 4 | Aba Filtros | Cadeia A e filtros S/L ao vivo | 3 h |
| 5 | Aba Pêndulo | Animação da sapata + SRT medido | 3 h |
| 6 | Comparação lado a lado, testes, PR | Versão ilustrativa fechada | 2 h |
| 7 | **Fase quantitativa** (só depois de usar a ilustrativa) | Ver seção 7 | a definir |

Você pode abrir e opinar ao fim de cada etapa; o arquivo é regenerado inteiro a cada vez.

## 7. Fase quantitativa (depois)

- **Borracha:** contato de meio-espaço elástico por FFT (método de gradiente conjugado). Numa malha de 256 × 256 deve rodar no próprio navegador em poucos segundos; em resolução maior, ou com viscoelasticidade, o cálculo é feito no servidor para uma grade de pressões e os mapas prontos são embutidos no HTML, que continua autônomo.
- **Pêndulo:** perda por histerese com borracha viscoelástica, calibrada contra os SRT medidos. Com 15 pavimentos, a validação é fraca e isso precisa ficar dito.
- **Água:** escoamento de filme fino sobre a superfície, calculado no servidor.
- Cada modelo quantitativo precisa de um caso de validação (por exemplo, esfera de Hertz para o contato) antes de aparecer com números.

## 8. Pontos de atenção

- `texturelab_next` está no branch `feature/robust-skewness` e existe uma pasta `Resultados_v3.5` criada hoje às 15:01 com 8 medições. Este plano não toca em nenhum dos dois; o trabalho usa um branch novo a partir do `master`.
- Os parâmetros dos modelos ilustrativos (rigidez da borracha, força do pêndulo) são valores típicos e não calibrados; a página dirá isso.
