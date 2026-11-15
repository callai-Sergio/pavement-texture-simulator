# Modelos do simulador e como cada um foi validado

Todos os modelos rodam no navegador (JavaScript puro, sem servidor). Os arquivos de modelo são funções puras que
também rodam no Node.js; os testes em `tests/` comparam cada um com uma referência independente.

| Aba | Modelo (arquivo) | Validação (teste) |
|---|---|---|
| Água | enchimento por nível; água ligada à borda × presa; bacias depois do escoamento (`agua.js`) | NumPy/SciPy: rótulos conectados, relaxação até o ponto fixo, tigela simples (`test_gerar.py`) |
| Água | **filme fino sob a borracha**: equação de Reynolds ∇·(h³∇p) = 0 na folga do contato, célula periódica, gradiente médio imposto (`escoamento.js`) | soluções exatas: placas paralelas (T = h³), faixas em série (média harmônica de h³) e em paralelo (média aritmética), linha de contato bloqueando, giro de 90°, escala h³ (`test_escoamento.py`) |
| Água | **início da aquaplanagem de pneu de carro** (10 % de perda de rotação): Gallaway et al. (1979, FHWA-RD-79-30) com banda de ±8 km/h; ramo de lâmina fina do PAVDRN; NASA/Horne; lâmina pela chuva (Eq. 16 do relatório); textura pelo MPD (ETD = 0,2 + 0,8·MPD) (`aquaplanagem.js`) | texto do relatório original; equações nas unidades originais (grades de 144 e 81 casos); forma em SI (0,9143) e fator 3,09; tendências (`test_aquaplanagem.py`) |
| Borracha | **pista molhada (água sob o pneu)**: a água leva a fração (V/Vp)² da carga (Vp de Gallaway); o contato é recalculado com a pressão que sobra; em cada mancha, filme espremido (Reynolds) decide se ela seca antes de sair da pegada (`agua_pneu.js`) | tempo para secar = inverso exato do filme espremido; manchas = componentes conexas do SciPy; limites (passagem instantânea → nada seco; infinita → todo seco; carga = 1 em Vp); na página o contato cai com a velocidade e zera acima de Vp (`test_agua_pneu.py`, `test_pagina.py`) |
| Borracha | molas de Winkler (`borracha.js`); meio-espaço elástico por FFT + gradiente conjugado com restrição (`contato.js`) | Brent (Winkler); FFT do NumPy, esfera de Hertz, programa quadrático do SciPy (`test_contato.py`) |
| Filtros | passa-baixa da ISO 13473-1 (D.1), MSD por segmento, gaussiano ISO 16610-21/-61 com borda renormalizada, espectro em terços de oitava (`filtros.js`) | coeficientes = SciPy; passa-baixa = fórmula da norma e = saída do TextureLab gravada no pacote (< 1,5 µm nas 16 superfícies); MSD = algoritmo do TextureLab; transmissão de 50 % em λc; nível de uma senoide conhecida (`test_filtros.py`) |
| Pêndulo | sapata como fileira de elementos Kelvin–Voigt deslizando sobre o perfil nativo; atrito de histerese μ_h = Σ p·z′ / F (`pendulo.js`) | caso elástico = solução exata de Winkler em cada passo; Kelvin–Voigt em contato total numa senoide tem solução fechada; tendências físicas; ajuste com "deixando um de fora" = NumPy (`test_pendulo.py`) |
| Pêndulo | **superfície molhada**: modelo de três zonas de Moore; o filme sobre cada mancha de contato é espremido pela equação de Reynolds (placas paralelas, faixa longa), h = (1/h0² + 2·p·t/(η·b²))^−½; seca quando fica abaixo da altura da microtextura (`pendulo.js`) | solução fechada = integração numérica da EDO (SciPy); h ∝ b no tempo longo; frente da sapata molhada; mais microtextura → mais contato seco (`test_pendulo.py`) |

## Pêndulo: o que o modelo diz sobre o SRT

Com os 15 pavimentos que têm SRT medido (média do trecho; E = 4 MPa, tan δ = 0,3 em λ = 1 mm, perfil de 0,044 mm):

| Grandeza do modelo comparada com o SRT | r | erro deixando um de fora | desvio do SRT |
|---|---|---|---|
| atrito de histerese μ_h | 0,17 | 11,1 | 9,9 |
| fração da aresta em contato (indicador de adesão) | 0,72 | 8,1 | 9,9 |

Mudar a resolução do perfil (0,011–0,044 mm: μ_h com r de 0,17 a 0,24) ou o E (2–8 MPa: fração de contato com r de
0,66 a 0,77) não muda o quadro: a histerese sozinha não acompanha o SRT; a fração de contato acompanha melhor, mas o
erro deixando um de fora, só um pouco menor que o desvio do próprio SRT, mostra que, com tão poucos pavimentos,
nenhuma das duas serve para prever. A página diz isso ao lado do gráfico.

Limites: perfil 2D de 100 mm (espelhado até 126 mm) em vez da faixa de 76 mm da sapata; molas sem acoplamento
lateral; tan δ de Kelvin–Voigt cresce com a frequência (a borracha real tem um pico); sem adesão, água, temperatura nem
a dinâmica do braço.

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
