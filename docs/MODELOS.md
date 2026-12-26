# Modelos do simulador e como cada um foi validado

Todos os modelos rodam no navegador (JavaScript puro, sem servidor). Os arquivos de modelo são funções puras que
também rodam no Node.js; os testes em `tests/` comparam cada um com uma referência independente.

| Aba | Modelo (arquivo) | Validação (teste) |
|---|---|---|
| Água | enchimento por nível; água ligada à borda × presa; bacias depois do escoamento (`agua.js`) | NumPy/SciPy: rótulos conectados, relaxação até o ponto fixo, tigela simples (`test_gerar.py`) |
| Água | **filme fino sob a borracha**: equação de Reynolds ∇·(h³∇p) = 0 na folga do contato, célula periódica, gradiente médio imposto (`escoamento.js`) | soluções exatas: placas paralelas (T = h³), faixas em série (média harmônica de h³) e em paralelo (média aritmética), linha de contato bloqueando, giro de 90°, escala h³ (`test_escoamento.py`) |
| Água | **início da aquaplanagem de pneu de carro** (10 % de perda de rotação): Gallaway et al. (1979, FHWA-RD-79-30) com banda de ±8 km/h; ramo de lâmina fina do PAVDRN; NASA/Horne; lâmina pela chuva (Eq. 16 do relatório); textura pelo MPD (ETD = 0,2 + 0,8·MPD) (`aquaplanagem.js`) | texto do relatório original; equações nas unidades originais (grades de 144 e 81 casos); forma em SI (0,9143) e fator 3,09; tendências (`test_aquaplanagem.py`) |
| Superfície | **espectro de potência C(q)** (convenção de Persson) e anisotropia; no pacote, para os 80 pontos de medição: Sq, **Hurst oficial do TextureLab (H_macro)**, espectro 1D oficial sem filtro e espectro 2D da SL5; conversão 1D → 2D por lei de potência local (`psd.js`, `tools/acrescentar_psd.py`) | Parseval (10⁻¹⁰); FFT do NumPy; senoide; ruído autoafim com Hurst conhecido; NumPy × JavaScript na mesma superfície; Sq = SL5_Sq oficial (`test_psd.py`) |
| Borracha | **pista molhada (água sob o pneu)**: a água leva a fração (V/Vp)² da carga (Vp de Gallaway); o contato é recalculado com a pressão que sobra; em cada mancha, filme espremido (Reynolds) decide se ela seca antes de sair da pegada (`agua_pneu.js`) | tempo para secar = inverso exato do filme espremido; manchas = componentes conexas do SciPy; limites (passagem instantânea → nada seco; infinita → todo seco; carga = 1 em Vp); na página o contato cai com a velocidade e zera acima de Vp (`test_agua_pneu.py`, `test_pagina.py`) |
| Água | **outflow meter virtual**: esvaziamento de um cilindro por escoamento de Reynolds radial sob um anel de borracha, com a transmissividade do vazio (`escoamento.js`) | placas paralelas: forma fechada (10⁻⁹) e integração numérica (`test_escoamento.py`) |
| Borracha | **área de contato × resolução** (contato refeito em malhas de 6,2 a 0,39 mm); **(*) camada finita** colada a base rígida, fator S(qh) no espaço de Fourier (`contato.js`) | limites de S(qh): Boussinesq, Winkler com módulo confinado, camada incompressível; camada fina = Winkler (3 %); referência autoafim: A ∝ p, κ entre 1,55 e 2,6 (`test_contato.py`) |
| Comparar com | **gêmeo sintético** do recorte: componente periódica de Moisan, mesmo \|FFT\| com fases aleatórias (gaussiana, S2) ou IAAFT (mesmo espectro e mesmas alturas, S3); FFT de tamanho qualquer por Bluestein; roda num Web Worker (`sinteticas.js`) | numpy.fft (10⁻⁸); Moisan: bordas fecham e parte suave harmônica; S2 com \|FFT\| exato e semente reprodutível; S3 com alturas exatas e erro espectral < 10 % (`test_sinteticas.py`, `test_pagina.py`) |
| Borracha | molas de Winkler (`borracha.js`); meio-espaço elástico por FFT + gradiente conjugado com restrição (`contato.js`) | Brent (Winkler); FFT do NumPy, esfera de Hertz, programa quadrático do SciPy (`test_contato.py`) |
| Filtros | **janela de escala global** [λ mín, λ máx] (S e L gaussianos) que alimenta contato, água, pêndulo e atrito por espectro; a cadeia A serve só ao MPD; espectro de potência em log–log, anisotropia, inclinação residual e falhas (`filtros.js`, `nucleo.js`) | identidade em (0, 0); ganho de 50 % nos cortes; senoides dentro e fora da janela; transmissão² no espectro; na página o contato muda e o MPD não (`test_filtros.py`, `test_pagina.py`) |
| Filtros | passa-baixa da ISO 13473-1 (D.1), MSD por segmento, gaussiano ISO 16610-21/-61 com borda renormalizada, espectro em terços de oitava (`filtros.js`) | coeficientes = SciPy; passa-baixa = fórmula da norma e = saída do TextureLab gravada no pacote (< 1,5 µm nas 16 superfícies); MSD = algoritmo do TextureLab; transmissão de 50 % em λc; nível de uma senoide conhecida (`test_filtros.py`) |
| Pêndulo | (comparação; o padrão é o Zener fracionário, linha abaixo) sapata como fileira de elementos Kelvin–Voigt deslizando sobre o perfil nativo; atrito de histerese μ_h = Σ p·z′ / F (`pendulo.js`) | caso elástico = solução exata de Winkler em cada passo; Kelvin–Voigt em contato total numa senoide tem solução fechada; tendências físicas; ajuste com "deixando um de fora" = NumPy (`test_pendulo.py`) |
| Séries | **séries de simulações**: varredura de pressão, E, lâmina e filme d'água nos 16 pavimentos, com gráfico, tabela e CSV; série de Monte Carlo para dois parâmetros incertos (`aba_series.js`) | na página: CSV com 16 pavimentos × 12 pontos, tendências, cantos contêm a banda (`test_pagina.py`) |
| Incerteza | **Monte Carlo** com semente fixa: E e tan δ da sapata uniformes nas faixas normativas, parâmetros supostos em ±25 % ou ±15 %; mediana, banda de 5 a 95 % e cantos da faixa no pêndulo, no atrito por espectro e na aquaplanagem (`incerteza.js`) | variância zero colapsa a banda; percentis do NumPy; sorteio uniforme e independente (`test_incerteza.py`) |
| Atrito (PSD) | **atrito de histerese de Persson (2001)** a partir de C(q) e da borracha da sapata (Zener fracionário); μ acumulado × q; **selamento** no molhado (poças do priority-flood preenchidas, C(q) recalculado). Não validado; não prevê o SRT (`atrito_psd.js`) | limite elástico; integral feita à mão; fórmula integrada com SciPy (0,2 %); tendências; selamento em superfícies sintéticas (`test_atrito_psd.py`) |
| Pêndulo | **curva IFI** (PIARC / ASTM E1960): Sp = 14,2 + 89,7·MPD, F60 e F(S) a partir do MPD oficial e do SRT; constantes A e B do pêndulo supostas; não validada nestes pavimentos (`ifi.js`) | caso feito à mão e fórmulas em Python (`test_ifi.py`) |
| Pêndulo | **borracha da sapata**: faixas normativas (derivadas) de E (Gent, Shore A 55 ± 5: 2,46–3,61 MPa) e tan δ a 20 °C (resiliência 66–73 %: 0,100–0,132); **Zener fracionário** (E∞ = 4,3 GPa, Xiao et al. 2023) ajustado à tabela de resiliência de 0 a 40 °C da EN 13036-4 por WLF universal (Tg e f_reb supostos), entregue como série de Prony de 24 termos; Zener de um ramo como comparação; 8 faixas paralelas do 3D sob a mesma sapata (`parametros_sapata.js`, `pendulo.js`) | Gent, R ↔ tan δ, tabela e WLF contra NumPy, módulo fracionário contra NumPy, ajuste ótimo contra SciPy, Prony contra o exato (< 1 %); Zener de um ramo analítico; Prony em contato total contra solução fechada; sem braços = Winkler; faixas iguais = um perfil (`test_parametros_sapata.py`, `test_pendulo.py`) |
| Pêndulo | **superfície molhada**: modelo de três zonas de Moore; o filme sobre cada mancha de contato é espremido pela equação de Reynolds (placas paralelas, faixa longa), h = (1/h0² + 2·p·t/(η·b²))^−½; seca quando fica abaixo da altura da microtextura (`pendulo.js`) | solução fechada = integração numérica da EDO (SciPy); h ∝ b no tempo longo; frente da sapata molhada; mais microtextura → mais contato seco (`test_pendulo.py`) |

## Pêndulo: o que o modelo diz sobre o SRT

Com os 15 pavimentos que têm SRT (média do trecho, desvio 9,9), borracha na faixa normativa e Zener fracionário:
a histerese dá r ≈ −0,30 e a fração de contato r ≈ 0,55; o erro deixando um de fora (9,7 a 10,6) fica igual ao desvio
do SRT em todos os cantos da faixa e com Tg de −70 a −40 °C. O modelo não prevê o SRT. O μ_h médio é 0,075 (0,062 a
0,087 com as suposições restantes), cerca de 3,8 vezes menor que com o Zener de um ramo da versão 1.6. Detalhes na seção 4.5 do
white paper.

## Pêndulo molhado: o que muda

O ensaio real é feito com a superfície molhada. Com o filme de 0,05 mm na entrada e microtextura de 2 µm, só cerca
de 5 % da aresta fica em contato seco: na escala do perfil (0,044 mm) a pressão média nas manchas é baixa (≈ 0,1 MPa)
e a água sai devagar. Na realidade a água é furada pelas pontas da microtextura, onde a pressão local é muito maior
e que o perfil não resolve; por isso a altura da microtextura é um parâmetro, e o número absoluto depende dela.
Comparado com o SRT dos 15 pavimentos, o contato seco dá r ≈ 0,3–0,55 conforme essa altura (1–2 µm) e o erro
deixando um de fora fica igual ao desvio do SRT (≈ 10): também não serve para prever. O que o modelo mostra bem é
onde a água fica: na frente da sapata e sobre manchas largas e lisas.

## Aquaplanagem

O número é o início da aquaplanagem pelo critério de Gallaway (10 % de perda de rotação), com banda de ±8 km/h
(≈ 99 % dos pontos do ajuste, r = 0,85; ensaios de 72 a 124 km/h com pneus de carro). Abaixo de 2,4 mm de lâmina é
extrapolação. A textura entra só pela profundidade média; o asfalto poroso drena por dentro, o que o modelo ignora.
O desenho do pneu é ilustrativo.

## Água sob a borracha

A folga h vem do contato da aba Borracha (sólido elástico ou molas, mesma pressão e mesmo E). Resultado: a
transmissividade efetiva T (mm³) ao longo e através da via e a folga equivalente h_eq = T^(1/3), isto é, a fresta
uniforme que deixaria passar a mesma água sob o mesmo gradiente de pressão. O plano inicial previa este cálculo no
servidor; na malha do contato (64 × 256) ele leva menos de 0,1 s no navegador, então ficou na página.

Limites: malha de ≈ 0,4 × 0,5 mm (microtextura menor não entra), célula periódica, sem inércia, sem a borracha se
deformar com a pressão da água.
