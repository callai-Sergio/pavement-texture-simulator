# Simulador de textura de pavimento: dados, modelos e verificação

*White paper técnico · Sérgio Copetti Callai · novembro de 2026 · versão do simulador: 1.6 (tag v1.6; histórico das versões em CHANGELOG.md)*

## Resumo

O simulador é uma página web autônoma (também empacotada como app Android) que mostra, sobre 16 superfícies de
pavimento medidas a laser, o que a textura faz com a água, com a borracha de um pneu e com a sapata do pêndulo SRT.

Nenhum número da página é digitado à mão ou inventado. Todo valor mostrado vem de uma de três fontes:

1. **Dados medidos**, exportados pelo TextureLab: as alturas da superfície, os perfis, os parâmetros oficiais
   (MPD, Sq, Ssk…) e o SRT medido.
2. **Cálculos reproduzidos do TextureLab**: o passa-baixa da ISO 13473-1 e o MSD/MPD. A página refaz esses cálculos
   e confere com a saída do TextureLab.
3. **Modelos físicos** que rodam no navegador sobre esses dados: contato, escoamento, pêndulo, aquaplanagem.

A pergunta "o modelo está certo?" tem três respostas diferentes, e o documento separa as três:

| Nível | O que garante | Onde se aplica |
|---|---|---|
| **A. Reproduz o TextureLab** | mesmo dado e mesmo algoritmo dão o mesmo número | parâmetros oficiais, passa-baixa, MSD/MPD |
| **B. Implementação verificada** | o código resolve corretamente a equação escolhida (comparado com solução exata ou com outra implementação independente) | todos os modelos |
| **C. Comparado com medição real** | o modelo prevê o que se mede no campo | só o pêndulo × SRT medido, e o resultado é **negativo** |

O nível B não implica o nível C. Um modelo pode resolver sua equação com precisão de 10⁻⁹ e ainda assim não prever
o campo, porque a equação simplifica a física. Hoje **nenhum modelo do simulador está validado contra medições de
campo como ferramenta de previsão**. O único teste desse tipo (o pêndulo contra o SRT de 15 pavimentos) mostrou que
o modelo **não** prevê o SRT, e a página diz isso. O simulador é uma ferramenta para **entender e comparar** texturas,
não para certificar pavimentos.

---

## 1. Objetivo

Mostrar a pesquisadores, projetistas e estudantes **por que** a textura importa, com dados reais e modelos
explícitos:
- onde a água fica e quanto tempo de chuva leva para encher a textura;
- quanto da borracha toca de fato o pavimento;
- como a água escapa sob o pneu;
- como a textura entra no atrito medido pelo pêndulo;
- a partir de que velocidade um pneu aquaplana.

Escolhas que decorrem desse objetivo:
- **Página autônoma** (um arquivo HTML, sem servidor nem internet): pode ser enviada por e-mail, aberta no celular
  ou instalada como app.
- **Modelos que rodam em menos de um segundo no navegador**: o usuário mexe num controle e vê o efeito na hora.
  Modelos de elementos finitos ficaram de fora por isso.
- **Cada modelo vem com seus limites escritos na própria página**, ao lado do resultado.

## 2. Os dados

### 2.1 Origem

As 16 superfícies são medições a laser processadas pelo TextureLab (núcleo 3.5.0). O simulador **não lê** os dados
brutos. Ele lê um pacote JSON gerado pela ferramenta de exportação do TextureLab (`exportar_superficies.py`), que é o
único ponto de contato entre os dois programas. Por superfície, o pacote traz:

| Conteúdo | Como sai do TextureLab | Precisão no pacote |
|---|---|---|
| Superfície 3D | superfície SL5 (já filtrada pelo TextureLab), recorte central de 100 × 32 mm, reduzida por média de blocos para passo de 0,176 mm | inteiros de 16 bits, 1 µm |
| Perfil nativo | um perfil de 100 mm no passo original (0,011 mm) | 1 µm |
| Perfis da cadeia A | 5 perfis "limpos" e os mesmos após o passa-baixa do TextureLab | 1 µm |
| Parâmetros oficiais | MPD, g-factor, Rsk, Sq, Ssk, Sku, Sk, Spk, Svk, Sq da cadeia SF, Hurst | como calculados pelo TextureLab, na medição inteira |
| SRT | média do trecho, em inteiro (ver 2.3) | 1 unidade SRT |

Os parâmetros oficiais aparecem na página **exatamente** como o TextureLab os calculou, sobre a medição inteira e
na resolução total, e não sobre o recorte. A página indica isso.

### 2.2 Um ponto de medição por mistura

Cada trecho tem cinco pontos de medição (MP1–MP5). Entra o ponto cujo MPD fica **mais próximo da mediana** dos MPDs
do trecho; em caso de empate, o de número menor. Motivos:
- **Tamanho:** cada superfície ocupa cerca de 350 kB, e as 80 medições levariam a página de 5,6 para cerca de 28 MB.
- **Representatividade:** o ponto mediano evita mostrar o mais liso ou o mais rugoso.

Consequência: a variação dentro do trecho não aparece. "Típico" significa típico em MPD, não necessariamente em
Ssk ou Rsk.

### 2.3 Anonimização e SRT

Nomes de rodovias, regiões, datas e nomes de arquivo foram removidos (`tools/anonimizar.py`). As superfícies se
chamam pelo tipo e por um número ordenado pelo MPD ("SMA 3", "PA 1"). A chave que liga os nomes públicos aos reais
fica fora do repositório. Testes automáticos conferem que nenhum nome, data ou caminho real aparece no pacote, na
página ou no código.

**Como o SRT foi ligado às superfícies:**
- O SRT vem de uma tabela pública agregada de medições de pêndulo.
- A ligação usa o tipo de revestimento e a data: primeiro os pares exatos, depois a data mais próxima (até 10 dias),
  desde que a escolha seja única.
- Só um par não foi exato: o ISO 2, com 6 dias de diferença.
- O ISO 4 não tem SRT.
- Vai só a **média do trecho**. O valor por ponto foi retirado porque facilitaria reidentificar o trecho na tabela
  de origem.

### 2.4 Os dados conferem com o TextureLab?

Sim, nos dois testes possíveis:

- **Passa-baixa:** a página reaplica o passa-baixa da ISO 13473-1 aos perfis limpos e compara com o perfil filtrado
  pelo TextureLab que veio no pacote. A diferença máxima nas 16 superfícies é de **0,96 µm**, abaixo do
  arredondamento de 1 µm do pacote. Comparado diretamente com as funções do TextureLab (passa-baixa e MSD), a
  diferença é menor que **10⁻¹⁰ mm**.
- **MPD:** a página calcula o MPD com os 5 perfis de exemplo e compara com o MPD oficial, que o TextureLab calcula
  com todas as faixas da medição. Os dois não precisam ser iguais, mas devem ficar próximos:

| Superfície | MPD oficial (mm) | MPD dos 5 perfis (mm) | Diferença |
|---|---|---|---|
| SMA 1 | 0,770 | 0,743 | −3,5 % |
| SMA 2 | 0,776 | 0,742 | −4,4 % |
| SMA 3 | 0,777 | 0,823 | +5,9 % |
| SMA 4 | 0,830 | 0,819 | −1,4 % |
| SMA 5 | 1,032 | 1,028 | −0,3 % |
| SMA 6 | 1,111 | 1,140 | +2,6 % |
| MALA 1 | 0,744 | 0,748 | +0,5 % |
| WB 1 | 0,681 | 0,664 | −2,5 % |
| PA 1 | 1,402 | 1,318 | −6,0 % |
| AC 1 | 0,870 | 0,892 | +2,5 % |
| DSHV 1 | 0,732 | 0,701 | −4,2 % |
| DSHV 2 | 1,033 | 1,017 | −1,6 % |
| ISO 1 | 0,353 | 0,364 | +3,1 % |
| ISO 2 | 0,469 | 0,445 | −5,2 % |
| ISO 3 | 0,548 | 0,512 | −6,6 % |
| ISO 4 | 0,738 | 0,739 | +0,1 % |

A diferença média é de 3,2 % e a máxima de 6,6 %. Ela é esperada, porque 10 segmentos de 100 mm são uma amostra
pequena da medição.

## 3. Como os modelos foram verificados

Os modelos são funções em JavaScript puro, as mesmas que a página usa. Os testes (`tests/`, com pytest) rodam essas
funções no Node.js e comparam o resultado com uma referência **independente**: outra implementação em
Python/NumPy/SciPy, uma solução analítica conhecida ou a saída do TextureLab. Os testes também abrem a página
montada num Chrome sem interface e conferem cada aba, a comparação lado a lado, o layout de celular e os três
idiomas.

Estado atual (tag v1.6): **123 testes passam**. Dois ficam pulados sem as variáveis que apontam para o código do
TextureLab e para a chave privada de anonimização, e passam quando elas são definidas.

| Modelo | Referência independente | Tolerância |
|---|---|---|
| Passa-baixa ISO 13473-1 | coeficientes do SciPy; fórmula da norma em NumPy; funções do TextureLab; saída do TextureLab no pacote | 10⁻¹² (coeficientes); 10⁻¹¹ mm; 1,5 µm (pacote, arredondado) |
| MSD por segmento | algoritmo do TextureLab reescrito em NumPy | 10⁻¹⁰ mm |
| Filtro gaussiano (ISO 16610-21/-61) | transmissão analítica exp(−π(αλc/λ)²), 50 % no corte; convolução direta | 0,01 no ganho; 10⁻¹² |
| Espectro em terços de oitava | nível conhecido de uma senoide | 0,5 dB |
| Janela de escala global | identidade em (0, 0); ganho de 50 % nos cortes; senoides dentro e fora; transmissão² no espectro | exato; 0,01 |
| Água por nível | rotulagem de componentes conexas (SciPy) | exato |
| Água retida (bacias) | relaxação até o ponto fixo (definição do preenchimento); tigela simples | 10⁻⁵ |
| Contato de molas (Winkler) | solução por Brent (SciPy) | 10⁻⁶ mm |
| Contato elástico (meio-espaço) | FFT do NumPy; **esfera de Hertz** (solução analítica); problema completo como programa quadrático (SciPy SLSQP) | 10⁻¹²; 3 % no raio e na pressão máxima de Hertz; 2·10⁻⁴ relativo |
| (*) Camada finita colada | os três limites de S(qh); camada fina compressível = Winkler com módulo confinado; camada espessa = meio-espaço | 0,2 %; 3 %; 10⁻⁶ |
| Contato: referência autoafim | A ∝ p a baixa pressão, κ entre Persson (1,60) e as soluções numéricas (≈ 2) | κ em 1,55–2,6; variação < 20 % |
| Pegada do pneu | A = F/p | exato |
| Escoamento sob a borracha (Reynolds) | placas paralelas (T = h³); faixas em série (média harmônica) e em paralelo (média aritmética); linha de contato bloqueando; giro de 90° | 10⁻⁸ a 10⁻¹² |
| Curva IFI | caso feito à mão; fórmulas em Python | 2·10⁻⁴; 10⁻¹² |
| Monte Carlo | variância zero; semente fixa; percentis do NumPy; uniformidade e independência do sorteio | 10⁻¹² |
| Outflow meter virtual | placas paralelas: forma fechada e integração numérica do esvaziamento (SciPy) | 10⁻⁹; 10⁻⁶ |
| Pêndulo elástico | contato de Winkler exato em cada passo | 10⁻⁹ mm |
| Pêndulo viscoelástico (Kelvin–Voigt) | solução fechada em contato total numa senoide | 10⁻⁶ relativo |
| Pêndulo viscoelástico (Zener/Prony) | solução fechada μ_h = k″(ω)·h²·q·L·b/(2·F); sem braços = Winkler; faixas iguais = um perfil | 0,2 % (2ª ordem no passo); 10⁻⁹ |
| Espectro de potência C(q), Hurst, anisotropia | Parseval; FFT do NumPy; senoide; ruído autoafim com Hurst conhecido; implementação independente em NumPy na exportação | 10⁻¹⁰; 10⁻⁹; 0,06 em H; 10⁻⁷ |
| Espectro 1D → 2D | lei de potência (exata); espectro com joelho de forma fechada; 1D oficial × 2D da SL5 nos 16 pavimentos | 10⁻⁶; 3 % longe do joelho; mediana da razão entre 0,7 e 1,4 |
| Atrito por espectro (Persson) | limite elástico; integral feita à mão; a fórmula integrada com SciPy (quad); selamento em superfícies sintéticas | 10⁻⁴; 0,2 % |
| Borracha da sapata (faixas normativas) | Gent em Shore 50/55/60; R ↔ tan δ; tan δ analítico do Zener e módulo complexo em NumPy; calibração em f_reb | 0,05 MPa; 0,001; 10⁻¹⁰ |
| Filme espremido (pêndulo molhado) | integração numérica da equação de Reynolds (SciPy, LSODA) | 10⁻⁶ relativo |
| Água sob o pneu | tempo para secar = inverso exato do filme espremido; manchas = componentes conexas (SciPy); limites | 10⁻⁹ relativo; exato |
| Aquaplanagem (Gallaway) | texto do relatório original; a equação nas unidades originais numa grade de 144 casos; forma em SI; números de conferência (3,09 e 0,9143) | 10⁻⁹ relativo |
| Lâmina pela chuva, PAVDRN lâmina fina, Horne | as equações nas unidades originais (81 casos); forma métrica da literatura | 10⁻⁹ relativo; 0,6 km/h |
| Ajuste SRT × modelo | regressão e "deixando um de fora" em NumPy | exato |
| Gêmeo sintético (FFT de tamanho qualquer, Moisan, fases aleatórias, IAAFT); família Sk e g-factor | numpy.fft em malhas de 7 a 568 pontos; s harmônica no interior; mesmo \|FFT\| e mesmas alturas | 10⁻⁸ relativo; 10⁻⁸; 10⁻⁴ (S2), erro espectral < 10 % e alturas exatas (S3); Sk, Spk, Svk e g contra as fórmulas do TextureLab: 2·10⁻³ |

Além das referências, cada modelo tem **testes de tendência física**: mais pressão dá mais contato, borracha mais
rígida dá menos contato, mais amortecimento dá mais atrito, mais lâmina d'água baixa a velocidade de aquaplanagem,
e assim por diante.

Os testes encontraram e corrigiram erros reais durante o desenvolvimento:
- **Espectro:** estava 2,6 dB alto por um erro de normalização.
- **Pêndulo:** a sapata estava deslocada de uma amostra.
- **Escoamento:** o termo de fonte tinha o sinal trocado.
- **Comparação lado a lado:** as duas vistas 3D tinham tamanhos diferentes no celular, o que fazia a mesma câmera
  parecer ter outro zoom.

## 4. Os modelos

Para cada modelo: o que faz, a equação, por que foi escolhido, de onde vêm os parâmetros, como foi verificado e o
que ele **não** faz.

### 4.1 Filtros (aba Filtros)

**O que faz.** Mostra passo a passo como um perfil vira MPD, conforme a cadeia A da ISO 13473-1:
- **Cadeia A:** perfil limpo → passa-baixa (Butterworth de 2ª ordem aplicado ida e volta, o mesmo do TextureLab) →
  segmentos de 100 mm → retirada da rampa → pico de cada metade → MSD → MPD.
- **Filtros S e L ao vivo:** gaussianos (ISO 16610-21 para perfil, -61 para superfície, com renormalização na
  borda), aplicados ao perfil e ao 3D.
- **Espectro em terços de oitava:** janela de Hann.

**Por que assim.** É o cálculo que o TextureLab faz. A página precisa chegar ao mesmo número para que o usuário
confie nos passos intermediários.

**Verificação.** Nível A (seção 2.4) e nível B (tabela da seção 3).

**Janela de escala global.** A aba Filtros agora também **alimenta os modelos**. Dois controles, λ mínimo (filtro S
gaussiano) e λ máximo (filtro L gaussiano), ISO 16610-21 no perfil e -61 na superfície, definem os comprimentos de onda
que entram no contato, na água, no pêndulo e no atrito por espectro. No espectro do ponto inteiro, a janela entra pela
transmissão dos filtros ao quadrado. Exemplo: no PA 1 o contato real vai de 8,7 % (sem janela) a 10,5 % (λ ≥ 1 mm) e
15,6 % (λ de 2,5 a 8 mm). A janela ativa aparece ao lado do ponto de medição em todas as abas.

**A cadeia A não alimenta os modelos.** O passa-baixa de Butterworth da ISO 13473-1 serve **só** ao MPD. Ele não entra
nos modelos de atrito porque remove justamente as ondas curtas; o MPD mostrado não muda com a janela.

**Espectro e anisotropia.** Ao lado do espectro em terços de oitava há o espectro de potência em log–log (recorte como
medido, recorte com a janela e ponto inteiro do pacote). A tabela mostra o Hurst, a anisotropia (razão entre o
espectro ao longo da via e o transversal, por faixa de λ), a inclinação residual removida e as falhas de leitura.
Antes da FFT: falhas trocadas pela média, plano removido e janela de Hann.

**Verificação da janela.** Janela (0, 0) é a identidade; λ máximo muito maior que o recorte só tira a média; senoides
dentro da janela passam e fora são cortadas; no corte o ganho é de 50 % para S e para L; a transmissão usada no
espectro é o quadrado do ganho.

**Limites.** A página usa 5 perfis de exemplo; o MPD oficial usa todos. O recorte 3D tem passo de 0,176 mm, então λ
mínimo abaixo de 0,5 mm não faz sentido nele.

### 4.2 Água sobre a textura (aba Água: nível e água retida)

**O que faz.**
- **Por nível:** enche a superfície até uma cota e classifica cada poça como **ligada à borda** (pode escoar) ou
  **presa** numa bacia fechada.
- **Água retida:** calcula o que sobra depois que a água escoa pelas bordas: cada bacia fica cheia até o seu ponto de
  transbordo. É o preenchimento de depressões do tipo *priority-flood* (Barnes et al., 2014), padrão em hidrologia
  de terrenos.

**Tempo de chuva.** Tempo = lâmina média ÷ intensidade, supondo que toda a chuva fica no pavimento. É um **tempo
mínimo**, um balanço de massa sem escoamento, infiltração nem evaporação. "Textura cheia" é o nível no quantil
99,5 % das alturas, para que um pico isolado não domine o resultado.

**Por que assim.** É geometria pura sobre a superfície medida, sem parâmetro ajustável. Mostra o volume de vazios
da textura de forma direta.

**Limites.** O modelo é estático, sem velocidade de escoamento, sem drenagem pelos poros (importante no asfalto
poroso) e sem inclinação da pista. O recorte tem só 32 mm de largura, então quase toda poça grande alcança a borda.

### 4.3 Borracha sobre a textura (aba Borracha)

**O que faz.** Um bloco de borracha lisa é pressionado contra o recorte, como um pedaço da pegada do pneu. A página
mostra onde há contato real, a pressão local e o vazio que sobra. Há dois modelos lado a lado:

- **Molas independentes (Winkler):** p = k·(z − c), com k ≈ E/espessura. É simples, mas não tem acoplamento
  lateral: cada ponto afunda sozinho.
- **Sólido elástico (meio-espaço):** a borracha é contínua e quase incompressível (ν = 0,5), então o que um pico
  afunda também desloca a borracha ao redor.
  - O deslocamento vem do núcleo de Boussinesq para carga periódica, diagonal no espaço de Fourier:
    û(q) = 2(1 − ν²)/(E·|q|)·p̂(q) (Johnson, 1985, cap. 3).
  - O problema de contato (p ≥ 0, folga ≥ 0, p·folga = 0, pressão média imposta) é resolvido pelo gradiente
    conjugado com restrição de Polonsky & Keer (1999), com FFT.

**Por que os dois.** O Winkler é intuitivo e rápido. O meio-espaço é o padrão em mecânica de contato rugoso e
corrige o principal defeito do Winkler, que superestima a área de contato. Mostrar os dois deixa o efeito visível.

**Pegada do pneu.** A área nominal é A = F/p, com a pressão de enchimento igual à pressão média na pegada e a
rigidez da carcaça desprezada. Os pneus de exemplo usam valores típicos: carro de 4 kN e 2,2 bar; caminhão de
30 kN e 8 bar.

**Parâmetros.** O E da borracha do pneu (padrão 10 MPa, ajustável) é uma ordem de grandeza da literatura para
borracha de banda de rodagem, não uma medição.

**Verificação.** Esfera de Hertz: raio de contato e pressão máxima dentro de 3 %. Problema completo resolvido de
outro jeito (SciPy): diferença de 2·10⁻⁴. Equilíbrio de força exato.

**Limites.**
- A borracha é elástica linear: sem viscoelasticidade, sem atrito tangencial, sem rodagem.
- A malha é de cerca de 0,4 mm, então a microtextura não entra.
- A célula é periódica.
- A área de contato real **não foi comparada com medição**, por exemplo com filme sensível à pressão.

**Área de contato × resolução.** A área de contato real **não converge** com a resolução: quanto mais fina a malha,
menor a área. A página refaz o contato com o recorte reduzido por média de blocos a malhas de 6,2 a 0,39 mm e mostra a
curva (PA 1: de quase 100 % para 8,7 %). Por isso a fração de contato da tabela cita a malha ("malha de 0,39 mm").

**(*) Camada de espessura finita.** Como opção, a borracha é uma camada de espessura h colada a uma base rígida, em
vez de um meio-espaço. No espaço de Fourier o núcleo ganha um fator S(qh):

    û(q) = 2(1 − ν²)/(E·|q|) · S(qh) · p̂(q)
    S(x) = [(3 − 4ν)·sinh(2x) − 2x] / [(3 − 4ν)·cosh(2x) + 2x² + 5 − 12ν + 8ν²]

A fórmula é sustentada pelos três limites conferidos em teste: h → ∞ recupera Boussinesq (S → 1); camada fina com
ν < ½ dá molas de Winkler com o módulo confinado (u = h·p/M); camada fina incompressível dá û = h³q²p̂/E, cada vez mais
rígida para ondas longas. Numericamente, uma camada fina compressível reproduz o Winkler (3 %) e uma muito espessa
reproduz o meio-espaço. Está rotulada na página como **ideia não validada nestes dados**; a espessura é suposta.

**Referência autoafim.** Numa superfície autoafim sintética, sem adesão e a baixa pressão, a área é proporcional à
pressão, com κ = (A/A0)·E*·h′/p entre 1,55 e 2,6. A teoria de Persson dá √(8/π) ≈ 1,60 e as soluções numéricas do
Contact-Mechanics Challenge (Müser et al., 2017) dão κ ≈ 2. A superfície de referência do desafio não estava
disponível offline, então o teste usa uma superfície sintética e a previsão analítica.

### 4.4 Água sob a borracha (aba Água: modo "sob a borracha")

**O que faz.** Pega o vazio que o contato da aba Borracha deixa e calcula como a água escoa nele, ao longo e através
da via.
- **Equação:** Reynolds de filme fino (fluido incompressível, sem inércia): ∇·(h³∇p) = 0.
- **Malha:** célula periódica com gradiente médio imposto; volumes finitos com condutância de face igual à média
  harmônica de h³.
- **Solver:** gradiente conjugado com pré-condicionador diagonal.
- **Resultado:** a transmissividade efetiva T e a folga equivalente h_eq = T^(1/3), isto é, a fresta uniforme que
  deixaria passar a mesma água. A ideia é próxima à dos "fatores de fluxo" de Patir & Cheng (1978).

**Por que assim.** É o modelo mínimo que liga a forma da textura à drenagem sob o pneu. Ele mostra, por exemplo, que
canais conectados drenam e bolsões fechados não.

**Verificação.** As soluções exatas listadas na seção 3.

**Ensaio virtual de outflow meter.** Com a mesma transmissividade, a página estima o tempo de um ensaio de outflow
meter (princípio da ASTM E2380): um cilindro com anel de borracha na base, cheio de água, e o tempo para o nível cair
entre duas marcas. Modelo: escoamento de Reynolds radial e quase estático sob o anel,

    Q = 2π·T·ρ·g·h / (12·μ·ln(r_o/r_i)),   tempo = 12·μ·A_c·ln(r_o/r_i) / (2π·T·ρ·g) · ln(h1/h2),

com T = √(T_x·T_y). A 0,22 MPa dá 7,2 s no PA 1 e 7,2 min no ISO 1. As dimensões do aparelho são **supostas** e
ajustáveis (a conferir na norma). O modelo só tem filme fino laminar: em textura aberta o escoamento real tem inércia
e turbulência, e o tempo real é maior. Verificação: placas paralelas contra a forma fechada (10⁻⁹) e contra a
integração numérica da equação de esvaziamento (10⁻⁶). **Não comparado com medições.**

**Limites.** Não há inércia, nem deformação da borracha pela pressão da água (a interação fluido-estrutura que leva
à aquaplanagem dinâmica), e a malha é de cerca de 0,4 × 0,5 mm.

### 4.5 Pêndulo SRT (aba Pêndulo)

**O que faz.** Simula a sapata do pêndulo deslizando 126 mm sobre o pavimento.
- **Geometria e carga:** largura de 76,2 mm, carga de 22,2 N e velocidade de cerca de 2,9 m/s, segundo a
  EN 13036-4.
- **Janela:** 8 faixas paralelas tiradas do recorte 3D (passo de 0,176 mm), sob a mesma sapata rígida: uma só cota
  equilibra a força somada das faixas. Como opção, um único perfil nativo (0,044 mm). Nos dois casos os 100 mm
  medidos são espelhados até 126 mm.
- **Borracha:** fileira de elementos viscoelásticos descritos por uma **série de Prony** (mola k0 = E0/espessura em
  paralelo com braços de Maxwell). Por padrão a série reproduz um **Zener fracionário calibrado na tabela de
  resiliência da norma** (abaixo). O Zener de um ramo (modelo da versão 1.6) e o Kelvin–Voigt ficam como opções de
  comparação.
- **Atrito de histerese:** μ_h = Σ p·z′ / Σ p.
- **Fração de contato:** a fração dos elementos em contato, como indicador de aderência.

**Parâmetros da borracha: faixa normativa (derivada).** E e tan δ deixaram de ser estimativas livres. Passam a ser
**faixas restringidas pela especificação da borracha da sapata a 20 °C**, definidas num só arquivo
(`src/parametros_sapata.js`). A especificação é a da EN 13036-4 (Tabela 1, borracha 55/57, igual à
borracha TRL): dureza 55 ± 5 IRHD e resiliência Lüpke em cinco temperaturas (tabela abaixo). A tabela foi conferida
em duas reproduções independentes (manual Impact AG190; DIT/SA TP345); conferir no texto vigente da norma.

| Temperatura (°C) | 0 | 10 | 20 | 30 | 40 |
|---|---|---|---|---|---|
| Resiliência Lüpke (%) | 43–49 | 58–65 | 66–73 | 71–77 | 74–79 |
| tan δ = −ln R / π (centro) | 0,247 | 0,155 | 0,116 | 0,096 | 0,085 |

| Grandeza | Derivação | Faixa | Padrão |
|---|---|---|---|
| E quase estático | relação de Gent (1958) entre dureza Shore A e módulo: E = 0,0981·(56 + 7,62336·S)/(0,137505·(254 − 2,54·S)) | 2,46 a 3,61 MPa (S = 50 a 60) | 2,97 MPa (S = 55) |
| tan δ em f_reb | resiliência de rebote R ≈ exp(−π·tan δ) | 0,100 a 0,132 (R = 73 a 66 %) | 0,116 |

O tan δ da faixa vale **na frequência do ensaio de resiliência** (f_reb, **suposta**: 30 Hz por padrão, ajustável), e
não nas frequências do deslizamento.

**Dependência com a frequência: Zener fracionário calibrado na tabela inteira.** Pela equivalência
tempo–temperatura, baixar a temperatura equivale a subir a frequência. Com a WLF universal (C1 = 17,44; C2 = 51,6 K,
referidas a Tg) cada temperatura da tabela vira uma frequência equivalente a 20 °C: com Tg = −55 °C e f_reb = 30 Hz,
0 °C corresponde a 650 Hz, 10 °C a 120 Hz, 30 °C a 9 Hz e 40 °C a 3 Hz. O modelo é

    E*(ω) = E0 + (E∞ − E0) · z / (1 + z),   z = (iωτ0)^α

com E0 de Gent e **E∞ = 4,3 GPa**, o plateau vítreo da curva DMA de uma sapata de pêndulo publicada por Xiao et al.
(2023, Int. J. Pavement Eng. 24(2), doi 10.1080/10298436.2022.2027415). α e τ0 são ajustados aos cinco pontos (erro
RMS em log; grade e refinos, determinístico). No padrão o ajuste dá α = 0,28 e erro RMS de 9 %. O slider de tan δ
põe as cinco temperaturas na mesma posição relativa das suas faixas.

A série de Prony equivalente tem τ fixos, 2 por década, de 10⁻⁹ a 10³ s (24 termos). Os pesos partem da distribuição
de Cole–Cole em forma fechada e são corrigidos por mínimos quadrados não negativos contra E′ e E″ exatos de 0,01 Hz a
10 MHz; o erro fica abaixo de 0,1 % em E′ e em tan δ de 0,1 Hz a 10 MHz.

A 2,9 m/s, um comprimento de onda de 1 mm excita 2,9 kHz. Ali o padrão dá **tan δ ≈ 0,27 e E′ ≈ 6,9 MPa**. A curva
de Xiao et al., reconstruída da figura, dá tan δ ≈ 0,32 e E′ ≈ 11 MPa (a borracha deles é mais dura: 6,7 MPa contra
2,97 MPa de Gent). Restam supostos **Tg** (padrão −55 °C, faixa −70 a −40 °C) e **f_reb** (30 Hz). Com eles o μ_h médio
dos 15 pavimentos vai de 0,062 a 0,087, contra 0,09 a 0,44 com o E∞/E0 de 3 a 100 do Zener de um ramo.

**Por que não o Zener de um ramo.** No flanco de baixa frequência ele cresce ∝ f, enquanto a tabela da norma mostra
tan δ ∝ f^0,15–0,25. Calibrado em 20 °C com E∞/E0 = 10, ele dá tan δ ≈ 1,4 a 0 °C (resiliência ≈ 1 %), onde a norma
pede 43 a 49 %, e tan δ ≈ 0,68 a 2,9 kHz. Nenhum valor de E∞/E0 corrige isso. Ele fica como opção de comparação
(`visco=zener`), com o efeito contraintuitivo já descrito na versão 1.6: tan δ maior em f_reb não dá mais atrito.

**Temperatura do ensaio.** Fixa em 20 °C. O SRT da tabela já vem corrigido pela norma (informação do autor dos
dados). A WLF serve só para ler a tabela da norma; o ensaio continua a 20 °C.

**Kelvin–Voigt de comparação.** Mesmo E; tan δ definido em f_reb (τ = tan δ/(2π·f_reb)). Ele extrapola tan δ
linearmente com a frequência e por isso exagera a perda (μ_h médio de 0,76). Serve só para comparação.

**Verificação (nível B).**
- Gent com Shore 50/55/60 dá 2,46/2,97/3,61 MPa; R ↔ tan δ ida e volta (73 % → 0,100; 66 % → 0,132).
- Tabela da norma e WLF contra NumPy; módulo do Zener fracionário contra NumPy; o ajuste reproduz os cinco pontos
  (RMS < 15 %) e é ótimo contra o SciPy (`least_squares`, três partidas); a série de Prony reproduz o modelo exato
  (< 1 % de 0,1 Hz a 10 MHz); tendências com a posição na faixa, Tg, f_reb, E∞ e E.
- Zener de um ramo (comparação): tan δ contra a fórmula analítica e contra o módulo complexo em NumPy; a calibração
  atinge o alvo em f_reb em 36 combinações; padrões dentro das faixas.
- Zener/Prony em contato total numa senoide contra a solução fechada μ_h = k″(ω)·h²·q·L·b/(2·F), com erro de 2ª ordem
  no passo (menor que 0,2 % no passo fino).
- Prony sem braços = contato elástico de Winkler; três faixas iguais = um perfil (10⁻⁹).
- Os testes anteriores (elástico e Kelvin–Voigt com parâmetros explícitos) continuam passando sem alteração.

**Comparação com o SRT medido (refeita com o Zener fracionário, 2026-12-07).** Nos 15 pavimentos com SRT (média do
trecho; desvio do SRT = 9,9), 3D com 8 faixas:

| Caso | μ_h médio (mín.–máx.) | μ_h: r / erro LOO | Fração de contato: r / erro LOO |
|---|---|---|---|
| Zener fracionário, centro da faixa | 0,075 (0,042–0,170) | −0,30 / 10,4 | 0,55 / 9,9 |
| Zener fracionário, quatro cantos da faixa | 0,066 a 0,085 | −0,28 a −0,32 / 10,2 a 10,6 | 0,53 a 0,57 / 9,7 a 10,0 |
| Zener fracionário, Tg −70 / −40 °C | 0,087 / 0,066 | −0,33 / 10,2 e −0,28 / 10,6 | 0,54 / 10,0 e 0,57 / 9,8 |
| Zener fracionário, f_reb = 100 Hz | 0,062 | −0,29 / 10,6 | 0,54 / 10,0 |
| Zener de um ramo, E∞/E0 = 10 (versão 1.6) | 0,286 (0,160–0,665) | −0,45 / 9,4 | 0,47 / 10,4 |

Versão 1.6, para referência: perfil nativo −0,20 / 11,1 (μ_h) e 0,39 / 11,5 (contato); E∞/E0 de 3 a 100: −0,36 a
−0,49 / 9,2 a 10,0 e 0,43 a 0,53 / 10,1 a 10,4; Kelvin–Voigt −0,43 / 9,6 e 0,26 / 10,9.

"Erro LOO" é o erro deixando um de fora: cada pavimento é previsto por uma reta ajustada sem ele. O μ_h absoluto
caiu cerca de 3,8 vezes e a ordem dos pavimentos mudou em parte (Spearman 0,55 entre os dois modelos). **A conclusão
não muda:** o erro fica igual ao desvio do próprio SRT. O modelo **não prevê o SRT**. A correlação da histerese segue
negativa, o que reforça que o SRT destes pavimentos não é governado pela histerese na escala resolvida.

**Limites.**
- O recorte 3D tem 100 × 32 mm e passo de 0,176 mm; a janela real é 126 × 76 mm. A superfície SL5 não contém a
  microtextura.
- Os elementos não têm acoplamento lateral.
- A dependência da borracha com a frequência vem da tabela da norma com WLF universal, Tg e f_reb supostos; falta
  um DMA da sapata usada nos ensaios.
- Não há adesão nem dinâmica do braço.
- O SRT é a média do trecho, mas o modelo roda sobre um ponto de medição.

### 4.6 Pêndulo molhado

**O que este modo é.** Ele mostra **onde** a água fica sob a sapata; **não prevê o SRT**. A baixa velocidade, a queda
do atrito molhado é atribuída na literatura ao selamento das poças pela borracha (Persson et al., 2005), não à
hidrodinâmica; esse efeito está no modelo de atrito por espectro (seção 4.10).

**O que faz.** O ensaio real é feito com a superfície molhada. O modelo é o de **três zonas de Moore** (Moore, 1975):
1. Cada ponto entra pela frente da sapata coberto por um filme de espessura h0.
2. A borracha espreme a água para os vales ao lado de cada mancha de contato.
3. Para uma mancha de largura b com pressão média p, a equação de Reynolds para placas paralelas (faixa longa;
   Hamrock et al., 2004) dá:

       −dh/dt = p·h³/(η·b²)   ⇒   h(t) = (1/h0² + 2·p·t/(η·b²))^(−1/2)

4. Quando h fica abaixo da altura da microtextura (h_crit), as asperezas furam o filme e o contato seca.
5. Resultado: a frente da sapata fica molhada (zona de filme espremido) e a parte de trás seca (zona de tração).

**Por que assim.** É o modelo clássico que explica por que a microtextura e a macrotextura importam no atrito
molhado: a microtextura fura o filme, e a macrotextura dá para onde a água escapar. Tem solução fechada e roda
instantaneamente.

**Parâmetros.**
- η = 1,0 mPa·s (água a 20 °C) é uma constante física.
- h0 (padrão 0,05 mm) e h_crit (padrão 2 µm) são **suposições** ajustáveis. A microtextura é menor que a resolução
  do perfil (0,044 mm), então h_crit não pode ser medido aqui.

**Verificação.** A solução fechada bate com a integração numérica da EDO (10⁻⁶); no tempo longo, h ∝ b; a frente fica
molhada; mais microtextura dá mais contato seco.

**Comparação com o SRT.** Só cerca de 5 % da aresta fica seca. Na escala do perfil, a pressão média nas manchas é
baixa (cerca de 0,1 MPa) e a água sai devagar; na realidade são as pontas da microtextura, com pressão local muito
maior, que furam o filme. Contra o SRT, o contato seco dá r = 0,28 a 0,55 conforme h_crit (0,5 a 2 µm), com erro
"deixando um de fora" de 9,9 a 10,1, igual ao desvio do SRT. **Também não prevê o SRT.** O que o modelo mostra bem é
**onde** a água fica: na frente da sapata e sobre manchas largas e lisas.

**Quanto a quantidade de água importa no pêndulo.** Pouco. No PA 1, a sapata toca 32,7 % do perfil a seco; molhada, a
parte seca cai para 2,5 % com filme de 0,005 mm e fica em 2,1 % de 0,05 a 0,3 mm. No tempo longo o filme deixa de
depender de h0: h → (η·b²/(2·p·t))^½. A queda acontece ao molhar; mais água quase não muda o resultado. Isso combina
com a norma, que pede a superfície molhada sem fixar a lâmina. A 2,9 m/s a sustentação hidrodinâmica da sapata não
foi modelada.

**Limites.** A água não muda a geometria do contato (não há sustentação hidrodinâmica). A pressão e a largura da
mancha são as do passo atual (aproximação quase estática). O tempo de cada ponto é contado desde a frente da sapata.

### 4.7 Aquaplanagem de pneu (aba Água: modo "aquaplanagem")

**O que faz.** Para um pneu de carro, calcula a velocidade de **início da aquaplanagem** em cada pavimento e desenha
a curva contra a lâmina d'água. A equação é a empírica de **Gallaway et al. (1979, FHWA-RD-79-30)**, usada no HEC-21 e
no PAVDRN (FHWA):

    V = SD^0,04 · P^0,3 · (TD + 1)^0,06 · A
    A = max{ 10,409 / WD^0,06 + 3,507 ;  (28,952 / WD^0,06 − 7,817) · TXD^0,14 }

com V em mph, SD = perda de rotação (%), P em psi, TD = sulco em 1/32 pol, WD = lâmina acima das asperezas em pol e
TXD = profundidade de textura em pol. Forma equivalente em SI: V(km/h) = 0,9143·SD^0,04·P(kPa)^0,3·(TD(mm) +
25,4/32)^0,06·A.

**O que o número significa.** Com SD = 10 %, é o **início de perda de rotação de 10 %**, o indicador de aquaplanagem
escolhido no relatório, e não a perda total de contato. O relatório observa que a 10 % a aquaplanagem dinâmica já está
quase plena e que as forças de controle se deterioram ao longo de cerca de 32 km/h.

**Incerteza e validade (do próprio relatório).**
- Cerca de 99 % das observações ficam a ±5 mph (8 km/h) do previsto, com r = 0,85. A página mostra essa banda no
  gráfico e na tabela ("99 ± 8").
- O ajuste usa 1 038 pontos de cerca de 1 300 ensaios, entre 45 e 77 mph (72 a 124 km/h), com pneus de carro de
  passeio. Fora dessa faixa de velocidade a página avisa que é extrapolação.
- Para lâmina abaixo de 2,4 mm (0,095 pol), a página avisa que Gallaway está sendo extrapolado e desenha junto o ramo
  de lâmina fina do PAVDRN, V = 26,04·WD^−0,259 (mph, pol). Estudos da FDOT apontam que esse ramo superestima a
  velocidade.
- A reta de NASA/Horne, V = 6,36·√p (km/h, kPa), aparece como referência. Ela vem de pneus de avião e não depende da
  água nem da textura.

**Textura.** Entra pelo MPD oficial, convertido pela relação da ISO 13473-1, **ETD = 0,2 + 0,8·MPD** (mm). Gallaway
mediu a textura com massa de silicone; a ETD estima a mancha de areia. A conversão é uma aproximação.

**Da chuva à lâmina.** Opcionalmente a lâmina sai da chuva pela equação do mesmo relatório (Eq. 16; também no HEC-21):

    WD = 3,38·10⁻³ · TXD^0,11 · L^0,43 · I^0,59 · (1/S)^0,42 − TXD      (pol, pés, pol/h, pé/pé)

com L = comprimento do caminho de drenagem e S = declividade transversal. Cada pavimento recebe a sua lâmina, porque
ela depende da textura. Valor negativo significa que a água fica dentro da textura; a página mostra "sem lâmina".

**Por que esta equação.** Entre os modelos com fórmula fechada, é a que inclui ao mesmo tempo a textura, a lâmina, o
sulco e a pressão do pneu. Modelos numéricos com interação fluido-estrutura são mais completos, mas pesados demais
para o navegador.

**Verificação (nível B).**
- A equação foi conferida no texto digitalizado do relatório original: expoentes e coeficientes batem. O termo 7,817
  está ilegível nessa cópia e vem do HEC-21 e da literatura secundária.
- O código bate com a equação nas unidades originais numa grade de 144 casos (10⁻⁹) e com a forma em SI.
- Números de conferência: SD^0,04·P^0,3·(TD+1)^0,06 = 3,09 para SD = 10, P = 24 psi, TD = 3/32 pol; constante SI = 0,9143.
- A equação da lâmina bate com a forma original numa grade de 81 casos; o ramo do PAVDRN bate com a forma métrica da
  literatura (96,3·t^−0,259).

**Limites.**
- Pneus de carro de passeio; não vale para caminhão nem moto.
- A textura entra só pela profundidade média, não pela forma.
- **Asfalto poroso (PA):** a água também drena por dentro da camada, o que o modelo ignora. A página avisa quando um
  PA está na tela.
- O desenho do pneu é **ilustrativo**: a parte molhada da pegada cresce como (V/Vp)².
- As velocidades **não foram comparadas com ensaios** nos pavimentos medidos (não é nível C).

### 4.8 Pneu na pista molhada (aba Borracha: "pista molhada")

**O que faz.** Junta o contato da aba Borracha com a aquaplanagem. Com pista seca, o contato é o da seção 4.3. Com
água:
1. **Carga na água.** A pressão hidrodinâmica da água que entra sob a pegada é da ordem de ½·ρ·V². A sustentação
   cresce com V² e iguala a carga na velocidade de aquaplanagem Vp. A fração da carga levada pela água é
   f = min(1, (V/Vp)²), com Vp de Gallaway (seção 4.7). É a mesma hipótese que está por trás da fórmula de Horne e do
   modelo de três zonas de Moore.
2. **Contato que sobra.** O contato real é recalculado com a pressão que sobra, p·(1 − f), no modelo escolhido (molas
   ou sólido elástico). Mais água ou mais velocidade baixam Vp ou sobem V, então o contato encolhe e zera em Vp.
3. **Seco × molhado.** Cada mancha de contato (região contígua da malha) espreme o filme como no pêndulo. O tempo
   para o filme cair de h0 até a microtextura é t_s = η·b²/(2·p)·(1/h_crit² − 1/h0²). A mancha atravessa a pegada em
   T = L/V e fica seca na fração 1 − t_s/T da passagem.

**Exemplo (PA 1, carro, 2,2 bar, sulco de 8 mm, 2 mm de água, sólido elástico).**

| Velocidade | Carga na água | Contato real | Contato seco |
|---|---|---|---|
| 0 km/h | 0 % | 8,7 % | 8,7 % |
| 40 km/h | 16 % | 7,0 % | 6,8 % |
| 80 km/h | 66 % | 2,7 % | 2,6 % |
| 95 km/h | 93 % | 0,4 % | 0,4 % |
| ≥ 99 km/h (Vp) | 100 % | 0 | 0 |

Na escala do pneu a pressão nas manchas é alta (cerca de 2,5 MPa), então quase todo o contato que sobra seca a
tempo; o efeito dominante da água é **tirar carga** do contato.

**Verificação.** O tempo para secar é o inverso exato do filme espremido. As manchas são iguais às componentes
conexas do SciPy. Os limites conferem: passagem instantânea não deixa nada seco, passagem infinita deixa todo o
contato seco, e a carga na água vale 1 em Vp. Na página, o contato cai com a velocidade e zera acima de Vp.

**Limites.**
- A divisão da carga por (V/Vp)² é uma aproximação de primeira ordem. Modelos numéricos mostram uma curva parecida,
  mas não idêntica.
- O recorte de 100 × 32 mm representa a pegada inteira; não há variação da frente para trás.
- Vp herda as ressalvas de Gallaway (seção 4.7).
- A curva contato × velocidade usa o modelo de molas, que é instantâneo; a tabela usa o modelo escolhido.
- O resultado **não foi comparado com medições**.

### 4.9 Espectro de potência C(q) e Hurst

**O que faz.** Calcula o espectro de potência radial da superfície, na convenção de Persson: a variância é
σ² = ∫ d²q C(q). Passos: falhas de leitura trocadas pela média, plano de mínimos quadrados removido, janela de Hann
2D, FFT 2D, C(q_x, q_y) = Δx·Δy/(4π²·N_x·N_y)·|ĥ|²/⟨w²⟩ e média radial em faixas logarítmicas de |q|. O expoente de
Hurst sai da inclinação de log C × log q (C ∝ q^(−2(H+1))), entre q = 1,5 e 12 mm⁻¹ (λ de 0,5 a 4 mm).

**Todas as 80 medições.** A ferramenta `tools/acrescentar_psd.py` calcula C(q), Hurst e Sq da superfície SL5 inteira
(32 × 247 mm, passo de 0,088 mm) dos cinco pontos de cada trecho e os grava no pacote público (32 faixas por ponto;
a página cresceu 0,06 MB). A aba Superfície mostra Sq e H dos cinco pontos, o que deixa ver a variação dentro do
trecho que o 3D de um ponto só não mostra.

**Alinhado com o TextureLab (nível A).**
- **Sq:** o calculado aqui sobre a superfície SL5 inteira reproduz o SL5_Sq oficial: PA 1 (MP2) 0,4543 contra
  0,4542 mm; ISO 1 (MP4) 0,2365 contra 0,2365 mm.
- **Hurst:** o simulador usa e mostra o **H_macro oficial** do TextureLab (PA 1: 0,685; ISO 1: 0,352), lido do resumo de
  cada medição. Um teste confere que o valor do pacote é o oficial nos 16 pavimentos.
- **Espectro:** o pacote traz também o espectro 1D oficial do TextureLab de cada um dos 80 pontos (Welch no sentido da
  via, linhas na resolução nativa, **sem filtro**, λ de 0,05 a 90 mm), em 45 faixas.

**Por que havia dois valores de Hurst.** A inclinação do espectro 2D da superfície SL5 (λ de 0,5 a 4 mm) dá outro
número (PA 1: 0,62; ISO 1: 0,44), porque o dado é filtrado, o espectro é 2D e a faixa de ajuste é mais curta. O
espectro de um pavimento não é uma reta em log–log, então faixas diferentes dão inclinações diferentes. Esse valor
continua no pacote como `hurst_sl5` e aparece na aba Filtros rotulado como "inclinação do recorte SL5", só para
comparação.

**Do espectro 1D ao 2D.** Os modelos precisam do espectro 2D. Para superfície isotrópica, C1D(q) = ∫ dq_y C2D, e com
lei de potência local C2D(q) = C1D(q)/(q·√π·Γ(H + ½)/Γ(H + 1)), com H tirado da inclinação local. A conversão é exata
para lei de potência (10⁻⁶) e erra menos de 3 % longe de um joelho do espectro (até 35 % em cima dele). Checagem
cruzada com dados reais: entre λ = 1,3 e 3 mm, onde os dois espectros valem, o 1D oficial convertido bate com o 2D da
superfície SL5 (PA 1 em λ = 2 mm: 1,02·10⁻³ contra 1,04·10⁻³ mm⁴), embora venham de caminhos de cálculo independentes.

**Verificação (nível B).**
- Parseval: Σ C·Δq_x·Δq_y = variância, a 10⁻¹⁰ sem janela.
- Igual à mesma conta com a FFT do NumPy (10⁻⁹).
- Senoide: toda a potência (A²/2) no número de onda dela.
- Ruído autoafim com H = 0,3, 0,6 e 0,9: Hurst recuperado dentro de 0,06.
- Anisotropia perto de 1 em ruído isotrópico e muito diferente de 1 em superfície com sulcos.
- Plano inclinado não entra no espectro; 1 % de falhas quase não muda Sq nem H.
- A implementação da exportação (NumPy) e a da página (JavaScript) dão o mesmo C(q) na mesma superfície (10⁻⁷).

**Limites.** A superfície SL5 já é filtrada pelo TextureLab: o espectro não contém a microtextura nem as ondas mais
longas que o filtro L. A janela de Hann conserva a variância só em média. Com 32 mm de largura, as ondas mais longas
têm poucas amostras.

### 4.10 Atrito de histerese pelo espectro (aba Atrito (PSD))

**Estado: não validado contra medição; não prevê o SRT.** Nível B no máximo.

**O que faz.** Calcula o atrito de histerese pela teoria de Persson (2001), em que cada comprimento de onda da
textura deforma a borracha na frequência ω = q·v:

    μ = ½ ∫ dq q³ C(q) P(q) ∫ dφ cos φ · Im[ E(q v cos φ) / ((1 − ν²) σ0) ]
    P(q) = erf(1/(2√G)),   G(q) = ⅛ ∫ dq′ q′³ C(q′) ∫ dφ |E(q′ v cos φ)/((1 − ν²) σ0)|²

Entram o espectro do ponto de medição (por padrão o 1D oficial do TextureLab convertido para 2D, de λ = 20 mm a 0,05 mm; como opção, o 2D da superfície SL5; seção 4.9), a borracha da sapata (faixa normativa e Zener fracionário, seção 4.5), a
velocidade e a pressão nominal σ0 (suposta: 22,2 N sobre 76,2 × 10 mm = 0,029 MPa). O gráfico de μ acumulado × q
mostra quais comprimentos de onda mandam.

**Extrapolação.** O espectro 1D oficial vai até λ = 0,05 mm (o do SL5, até 0,19 mm). Opcionalmente a página o estende
pela lei de potência do Hurst oficial, rotulada "extrapolado" e suposta; o μ cresce com ela. Abaixo de λ = 0,5 mm o
próprio TextureLab marca a faixa como provisória, porque depende da resolução óptica do sensor.

**Molhado: efeito de selamento (Persson et al., 2005).** As poças fechadas do modo "água retida" são preenchidas, o
espectro é recalculado na superfície preenchida do recorte e o μ é refeito. A página mostra μ seco, μ molhado e a
razão, que fica entre 0,37 e 0,85 nos 16 pavimentos. Ressalva: na estrada a borracha sela mais poças do que as que
ficam fechadas num recorte de 32 mm de largura.

**O que os números dizem.** Com os parâmetros padrão (Zener fracionário) e o espectro 1D oficial, μ fica entre 0,28 e
1,26 (com o Zener de um ramo da versão 1.6 eram 0,6 a 2,2). Os valores absolutos ainda são altos demais para um
pêndulo e crescem com a extrapolação do espectro. Contra o SRT dos 15 pavimentos: r = −0,34 e erro deixando um de
fora de 10,0, igual ao desvio do SRT (9,9); na versão 1.6, r = −0,37 e 10,0.

**Verificação (nível B).**
- Limite elástico (Im E = 0): μ = 0.
- Integral feita à mão (perda constante, espectro constante numa faixa, contato total): 10⁻⁴.
- Caso geral (Zener, espectro autoafim, contato parcial) contra a mesma fórmula integrada com SciPy: 0,2 %.
- Tendências: mais perda, mais μ; superfície mais lisa, menos μ; mais pressão, mais área; μ acumulado não decresce.
- Selamento em superfícies sintéticas: o espectro selado tem menos variância e o μ não aumenta.

**Limites.** Só histerese, sem adesão. Superfície tratada como isotrópica. O espectro SL5 não tem a microtextura. Sem
aquecimento da borracha. A dependência da borracha com a frequência é suposta e domina o valor absoluto.

### 4.11 Curva IFI (aba Pêndulo)

**O que faz.** Desenha o atrito contra a velocidade de deslizamento pelo modelo do Índice Internacional de Atrito
(experimento PIARC; prática ASTM E1960), a partir do MPD oficial e do SRT médio do trecho:

    Sp = 14,2 + 89,7·MPD        F60 = A + B·SRT·e^(−50/Sp)        F(S) = F60·e^((60 − S)/Sp)

**Rótulo na página:** relação empírica do experimento PIARC; as constantes dependem do método de macrotextura; não
validada nestes pavimentos.

**Constantes.** 14,2 e 89,7 são as da ASTM E1960 para o MPD. As constantes A e B do pêndulo são **supostas** e
ajustáveis: a literatura cita 0,056 e 0,008 (padrão aqui) e também 0,0436 e 0,0095; falta conferir no texto da norma
ou num relatório de calibração.

**O que mostra.** A macrotextura decide como o atrito cai com a velocidade. Exemplo: o ISO 1 tem SRT 80 e Sp de
46 km/h, o que dá F60 = 0,27; o PA 1 tem SRT 45 e Sp de 140 km/h, o que dá F60 = 0,31.

**Verificação (nível B).** Caso feito à mão (MPD = 1 mm, SRT = 60: Sp = 103,9; F60 = 0,3527) e as fórmulas reescritas
em Python. Só confere a implementação; a relação em si não foi comparada com medições destes pavimentos.

### 4.12 Incerteza por Monte Carlo

**O que faz.** Sorteia os parâmetros incertos de forma uniforme e independente nas suas faixas, avalia o modelo em
cada sorteio e mostra a mediana e a banda de 5 a 95 %. O número de sorteios é ajustável (padrão 60) e a semente é
fixa. Para comparação, o modelo também é avaliado nos cantos da faixa (todas as combinações de mínimo e máximo).

| Modelo | Parâmetros sorteados | Exemplo (PA 1) |
|---|---|---|
| Pêndulo | E e tan δ nas faixas normativas e Tg de −70 a −40 °C; no molhado, também h0 e h_crit em ±25 % | μ_h = 0,049 [0,036 – 0,062]; cantos 0,025 – 0,075 |
| Atrito por espectro | E e tan δ nas faixas normativas e Tg de −70 a −40 °C | μ = 1,29 [1,08 – 1,51]; cantos 0,95 – 1,64 |
| Aquaplanagem | pressão do pneu em ±15 % (suposto) | início a 99 [94 – 102] km/h |

**Rótulo da banda na página:** "variação permitida pela norma da sapata + suposições".

**O que a banda não inclui.** O erro do próprio modelo, f_reb e a forma do modelo da borracha. Com o Zener
fracionário a Tg suposta entra na banda; sem ela, a faixa normativa de E e tan δ move o μ_h do PA 1 de 0,040 a 0,055
(5 a 95 %). Com o Zener de um ramo da versão 1.6 a banda era 0,281 a 0,319, mas o E∞/E0 suposto, fora da banda, mudava
o μ_h várias vezes.

**Verificação.** A banda colapsa quando as entradas têm variância zero; com a mesma semente o resultado se repete;
os percentis são iguais aos do NumPy; o sorteio é uniforme e independente; para função monótona, os cantos contêm a
banda.

### 4.13 Séries de simulações (aba Séries)

**O que faz.** Varre um parâmetro e mostra o gráfico, a tabela e um CSV: contato real × pressão do pneu, contato real
× módulo E, início da aquaplanagem × lâmina d'água, início da aquaplanagem × pressão do pneu e contato seco do pêndulo
molhado × filme d'água. Os demais valores são os escolhidos nas abas de cada modelo, e a janela de escala também vale.
O gráfico e o CSV trazem os 16 pavimentos; a tabela, os que estão na tela. A série do pêndulo roda só nos pavimentos
mostrados, porque cada ponto é uma simulação inteira.

**Mais de um parâmetro incerto.** Em vez de varrer um por vez, a série "Monte Carlo" sorteia a pressão (±15 %) e o E
(±25 %) juntos e dá, por pavimento, a mediana, a banda de 5 a 95 % e o intervalo dos cantos.

**Limites.** As séries herdam os limites de cada modelo; nenhuma foi comparada com medições. O contato usa o modelo de
molas, que é instantâneo e dá mais área do que o sólido elástico. No app Android o botão de baixar pode não funcionar;
há um botão de copiar e o texto fica visível num quadro.

**Verificação.** Na página: o CSV tem os 16 pavimentos e 12 pontos; mais água antecipa a aquaplanagem em todos; mais
pressão dá mais contato; na série de Monte Carlo os cantos contêm a banda.

### 4.14 Gêmeo sintético (seletor "Comparar com")

**O que faz.** Gera, a partir do recorte do pavimento escolhido, uma superfície com o mesmo espectro de potência e a
mostra como segundo pavimento: todas as abas comparam a real com o gêmeo. É a mesma construção do estudo
`estudos/sinteticas` (branch `estudo/superficies-sinteticas`), feita aqui no recorte inteiro e na página.

**Como.** (1) Falhas trocadas pela média e plano de mínimos quadrados removido. (2) Componente periódica de Moisan
(2011): tira os saltos de borda, que no espectro virariam uma cruz. (3) |FFT| guardado. (4) **Gaussiana (S2):** fases
de um ruído branco com semente fixa; o espectro é exatamente o do recorte e a distribuição de alturas fica gaussiana
(Ssk ≈ 0, Sku ≈ 3). **IAAFT (S3, Schreiber & Schmitz 1996):** alterna "impor o espectro" e "impor as alturas" (por
postos) até os postos pararem de mudar ou 12 iterações; termina com exatamente as mesmas alturas do recorte e o
espectro a poucos por cento (o desvio rms do |FFT| é mostrado na página). A FFT é de tamanho qualquer (Bluestein sobre
radix 2), porque o recorte tem 568 × ~182 pontos. O cálculo roda num Web Worker (cerca de 1 s a gaussiana, 5 a 9 s a
IAAFT) e fica guardado enquanto a página está aberta.

**Parâmetros do gêmeo.** A tabela de parâmetros mostra o gêmeo ao lado de A, pela regra: (a) **só do espectro**
(Sq da SL5 e da SF, Hurst): os de A, porque o gêmeo tem o mesmo espectro; (b) **da distribuição de alturas** (Ssk,
Sku, Sk, Spk, Svk e, nos perfis de 100 mm, Rsk e g-factor): na IAAFT, os de A (mesmas alturas); na gaussiana,
calculados no próprio gêmeo pelas mesmas fórmulas do TextureLab (família Sk da ISO 13565-2, g-factor da DIN ISO 10844
Anexo B; conferidas contra o TextureLab em 10⁻¹³), com as alturas escaladas para o Sq oficial de A; (c) **MPD**: o
recorte sozinho (SL5, linhas de 100 mm) dá perto da metade do MPD oficial, então o MPD do gêmeo é o oficial de A vezes
a razão entre o MPD do gêmeo e o da componente periódica de A, ambos pela cadeia A (passa-baixa de 2,4 mm, um segmento
por linha). No SMA 1 a gaussiana dá g = 49 %, Rsk ≈ 0, Spk ≈ Svk e Sk ≈ 2,6·Sq, como se espera de uma distribuição
normal; a real tem g = 83 % e Svk duas vezes o Spk. O gêmeo não tem SRT, e os "perfis" da aba Filtros são linhas do
recorte (passo 0,176 mm, sem os comprimentos de onda abaixo de ~0,35 mm do perfil nativo).

**Por que o gêmeo parece irreal.** É de propósito: o espectro e a distribuição de alturas não guardam a forma das
pedras (topos planos, juntas, vales estreitos e fundos), que depende das fases. Fases aleatórias espalham a mesma
energia em relevo granulado. O gêmeo mostra o que esses dois descritores deixam de fora.

**O que mostra.** No SMA 1, com o pneu de carro na aba Borracha, o contato real é 19,7 % da pegada e o do gêmeo
gaussiano 16,4 %. No estudo com as 16 superfícies (recortes de 22,5 mm, banda B2, p/E* = 0,016) a real teve, em
mediana, ~55 % mais área de contato que a gaussiana e ~45 % mais que a IAAFT: a forma dos picos (não só o espectro)
manda no contato.

**Limites.** Um gêmeo por semente; a página não mostra a dispersão entre sementes (o estudo usou 39 de cada). O MPD
do gêmeo é uma estimativa por razão, não uma medição.

**Verificação.** `tests/test_sinteticas.py`: FFT de tamanho qualquer igual à do NumPy e ida e volta exata;
componente periódica com bordas que fecham e parte suave harmônica; S2 com o mesmo |FFT|, saída real, assimetria
perdida, semente reprodutível; S3 com as mesmas alturas, erro espectral pequeno e igual ao relatado, assimetria
mantida e correlação baixa com o original. Na página: abre com `&comparar=S2` sem erro e com o aviso.

## 5. Resumo do que é medido, verificado, suposto e ilustrativo

| Tipo | Itens |
|---|---|
| **Medido** | alturas da superfície, perfis, parâmetros oficiais do TextureLab, SRT (média do trecho), espectro C(q) dos 80 pontos de medição |
| **Reproduz o TextureLab** | passa-baixa ISO 13473-1, MSD, MPD (dentro da amostra de 5 perfis), Sq da superfície SL5 inteira (pelo espectro), Hurst (H_macro oficial) e espectro 1D oficial |
| **Faixa normativa (derivada)** | E quase estático da borracha da sapata (2,46 a 3,61 MPa, Gent a partir de Shore A 55 ± 5) e tan δ em f_reb (0,100 a 0,132, a partir da resiliência de 66 a 73 %). Fonte da especificação a conferir no texto vigente (EN 13036-4 / ASTM E303) |
| **Constantes e normas** | geometria e carga do pêndulo (EN 13036-4), viscosidade da água, ETD = 0,2 + 0,8·MPD (ISO 13473-1), filtros (ISO 16610), sulco legal de 1,6 mm |
| **Ideia não validada (*)** | camada de borracha de espessura finita no contato (derivação conferida nos limites) |
| **Suposto (ajustável na página)** | constantes A e B do pêndulo na curva IFI, dimensões do outflow meter virtual, espessura da camada de borracha, pressão nominal σ0 e extrapolação de C(q) no atrito por espectro, E da borracha do pneu, Tg e f_reb da borracha da sapata (para ler a tabela da norma; E∞/E0 só no Zener de um ramo de comparação), pressão e carga dos pneus de exemplo, filme d'água inicial h0, altura da microtextura h_crit, intensidade da chuva, comprimento de drenagem e declividade |
| **Sintético (gerado na página)** | gêmeo gaussiano e IAAFT do recorte (mesmo espectro); parâmetros pela regra da seção 4.14 (iguais aos de A, calculados no gêmeo ou, no MPD, por razão) |
| **Ilustrativo** | desenho do pneu na água (fração molhada), cores e exagero vertical do 3D, animações |
| **Comparado com campo** | pêndulo × SRT e atrito por espectro × SRT: **não preveem** (seções 4.5, 4.6 e 4.10) |
| **Não comparado com campo** | curva IFI (F60 e F(S)), tempo de outflow virtual, atrito por espectro (seco e selado), área de contato real, escoamento sob a borracha, velocidade de aquaplanagem, contato na pista molhada, tempo de chuva |

## 6. O que ainda NÃO foi validado

Nenhum modelo deste simulador chegou ao nível C (comparação favorável com medição de campo). A tabela deixa explícito
o teto de cada item: **nível B no máximo**, isto é, o código resolve corretamente a equação escolhida.

| Item | O que foi verificado (nível B) | O que falta para o nível C |
|---|---|---|
| Atrito por espectro (Persson) e selamento, seção 4.10 | fórmula contra integração independente; limites; tendências | medir o módulo complexo da borracha (DMA) e a microtextura; comparar com atrito medido. Hoje não prevê o SRT (r = −0,37) |
| (*) Camada finita no contato, seção 4.3 | os três limites da fórmula; Winkler e meio-espaço | medir a área de contato (filme sensível à pressão) com borracha de espessura conhecida |
| Referência autoafim do contato, seção 4.3 | A ∝ p com κ entre a teoria e as soluções numéricas | rodar a superfície de referência do Contact-Mechanics Challenge, não disponível offline |
| Outflow meter virtual, seção 4.4 | placas paralelas: forma fechada e integração numérica | conferir as dimensões na ASTM E2380 e comparar com tempos medidos; o modelo não tem inércia |
| Curva IFI, seção 4.11 | caso feito à mão; fórmulas | conferir as constantes A e B do pêndulo; comparar com atrito medido a 60 km/h |
| Pêndulo (Zener fracionário, faixas normativas), seção 4.5 | soluções fechadas; ajuste à tabela da norma; Prony contra o modelo exato | DMA da borracha da sapata; SRT no mesmo ponto da textura. Hoje não prevê o SRT |
| Pêndulo molhado, seção 4.6 | filme espremido contra integração numérica | mostra onde a água fica; não é um modelo de atrito molhado |
| Aquaplanagem, seção 4.7 | equação conferida no relatório original | ensaios de perda de rotação nestes pavimentos; o asfalto poroso drena por dentro |
| Pista molhada no pneu, seção 4.8 | filme espremido, manchas, limites | a divisão da carga por (V/Vp)² é uma aproximação de primeira ordem não medida |
| Faixas normativas da sapata | Gent, resiliência e tabela de 0 a 40 °C conferidos numericamente; tabela conferida em duas reproduções | **conferir a especificação no texto vigente (EN 13036-4 / ASTM E303)** |

Itens que seguem **supostos** e dominam os valores absolutos: a extrapolação do espectro além do medido, a altura da
microtextura, a pressão nominal σ0 e, em menor grau, a Tg e o f_reb usados para ler a tabela da borracha.

## 7. Como reproduzir

```
python tools/gerar.py dados/superficies_publicas.json -o build/index.html     # página
pytest tests                                                                   # 113 testes
TEXTURELAB_PIPELINE=<pasta pipeline do TextureLab> pytest tests/test_filtros.py  # comparação direta com o TextureLab
```

Cada modelo é uma função pura em `src/` (por exemplo, `contato.js`, `escoamento.js`, `pendulo.js` e
`aquaplanagem.js`, `agua_pneu.js`), com a equação escrita no cabeçalho do arquivo. Os resumos de cada validação estão em
`docs/MODELOS.md`.

## 8. Próximos passos

**Para chegar ao nível C (previsão de campo)**, faltam dados que o simulador ainda não tem:
- **Área de contato:** impressões com filme sensível à pressão sob um bloco de borracha, nas mesmas superfícies.
- **Pêndulo:** SRT seco e molhado no **mesmo ponto** medido pela textura (hoje é a média do trecho), e mais
  pavimentos.
- **Aquaplanagem:** ensaios de perda de rotação, ou dados de trailer, com lâmina controlada.
- **Gelo e degelo:** varreduras repetidas da mesma superfície ao longo dos ciclos. A literatura não modela essa
  degradação só a partir da textura. Os trabalhos mais próximos foram calibrados com ensaios de laboratório e são,
  na maioria, sobre concreto: o modelo acoplado de Sun et al. (2026) e o modelo estatístico VRoST (Haynack et al.,
  2026). Com três varreduras no tempo, daria para ajustar uma lei de evolução da rugosidade, como a exponencial de
  Chen et al. (2025).

**Melhorias sugeridas por um colega (em discussão):**
- usar a aba Filtros como etapa de pré-processamento, alimentando as simulações (**feito**: janela de escala global);
- um modo avançado com séries de simulações (**feito**: aba Séries, com CSV);
- entrada de arquivo próprio: ainda não feita.

## Referências

- Barnes, R., Lehman, C., Mulla, D. (2014). Priority-flood: An optimal depression-filling and watershed-labeling
  algorithm for digital elevation models. *Computers & Geosciences*, 62, 117–127.
- Chen, J. et al. (2025). Study on freeze-thaw damage of surface and pore structure of steam cured concrete.
  *Scientific Reports*, 15, 22594.
- EN 13036-4. Road and airfield surface characteristics – Test methods – Part 4: Method for measurement of
  slip/skid resistance of a surface: The pendulum test.
- Moisan, L. (2011). Periodic plus smooth image decomposition. *Journal of Mathematical Imaging and Vision*, 39, 161–179.
- Schreiber, T., Schmitz, A. (1996). Improved surrogate data for nonlinearity tests. *Physical Review Letters*, 77, 635–638.
- Gallaway, B. M. et al. (1979). *Pavement and geometric design criteria for minimizing hydroplaning.* Federal
  Highway Administration, FHWA-RD-79-30 (síntese das Fases I e II; relatórios completos FHWA-RD-75-11 e
  FHWA-RD-79-31).
- Wambold, J. C. et al. (1995). *International PIARC Experiment to Compare and Harmonize Texture and Skid Resistance
  Measurements.* PIARC. Prática correspondente: ASTM E1960.
- Young, G. K. et al. (1993). *Design of Bridge Deck Drainage*, HEC-21. Federal Highway Administration.
- Gent, A. N. (1958). On the relation between indentation hardness and Young's modulus. *Transactions of the
  Institution of the Rubber Industry*, 34, 46–57.
- Hamrock, B. J., Schmid, S. R., Jacobson, B. O. (2004). *Fundamentals of Fluid Film Lubrication*, 2ª ed. Marcel
  Dekker.
- Haynack, A., Kränkel, T., Gehlen, C., Timothy, J. J. (2026). A statistical depth-dependent topography model for
  virtual reconstruction of salt frost scaling in concrete. *Construction and Building Materials*, 541, 147815.
- ISO 13473-1. Characterization of pavement texture by use of surface profiles – Part 1: Determination of mean
  profile depth.
- ISO 16610-21 e ISO 16610-61. Geometrical product specifications (GPS) – Filtration: linear profile filters
  (Gaussian) e linear areal filters (Gaussian).
- ISO 25178-2. Geometrical product specifications (GPS) – Surface texture: Areal – Part 2: Terms, definitions and
  surface texture parameters.
- Johnson, K. L. (1985). *Contact Mechanics.* Cambridge University Press.
- Moore, D. F. (1975). *The Friction of Pneumatic Tyres.* Elsevier.
- Müser, M. H. et al. (2017). Meeting the Contact-Mechanics Challenge. *Tribology Letters*, 65, 118.
- Patir, N., Cheng, H. S. (1978). An average flow model for determining effects of three-dimensional roughness on
  partial hydrodynamic lubrication. *Journal of Lubrication Technology*, 100(1), 12–17.
- Persson, B. N. J. (2001). Theory of rubber friction and contact mechanics. *Journal of Chemical Physics*, 115,
  3840–3861.
- Persson, B. N. J., Tartaglino, U., Albohr, O., Tosatti, E. (2005). Rubber friction on wet and dry road surfaces:
  the sealing effect. *Physical Review B*, 71, 035428.
- Polonsky, I. A., Keer, L. M. (1999). A numerical method for solving rough contact problems based on the
  multi-level multi-summation and conjugate gradient techniques. *Wear*, 231, 206–219.
- Sun, M. et al. (2026). Wear degradation law of airport pavements under the coupled effects of freeze–thaw
  cycles, temperature gradients, and aircraft taxiing loads. *Materials*, 19, 1368.
