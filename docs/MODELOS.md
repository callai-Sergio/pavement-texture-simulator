# Modelos do simulador e como cada um foi validado

Todos os modelos rodam no navegador (JavaScript puro, sem servidor). Os arquivos de modelo são funções puras que
também rodam no Node.js; os testes em `tests/` comparam cada um com uma referência independente.

| Aba | Modelo (arquivo) | Validação (teste) |
|---|---|---|
| Água | enchimento por nível; água ligada à borda × presa; bacias depois do escoamento (`agua.js`) | NumPy/SciPy: rótulos conectados, relaxação até o ponto fixo, tigela simples (`test_gerar.py`) |
| Água | **filme fino sob a borracha**: equação de Reynolds ∇·(h³∇p) = 0 na folga do contato, célula periódica, gradiente médio imposto (`escoamento.js`) | soluções exatas: placas paralelas (T = h³), faixas em série (média harmônica de h³) e em paralelo (média aritmética), linha de contato bloqueando, giro de 90°, escala h³ (`test_escoamento.py`) |
| Borracha | molas de Winkler (`borracha.js`); meio-espaço elástico por FFT + gradiente conjugado com restrição (`contato.js`) | Brent (Winkler); FFT do NumPy, esfera de Hertz, programa quadrático do SciPy (`test_contato.py`) |
| Filtros | passa-baixa da ISO 13473-1 (D.1), MSD por segmento, gaussiano ISO 16610-21/-61 com borda renormalizada, espectro em terços de oitava (`filtros.js`) | coeficientes = SciPy; passa-baixa = fórmula da norma e = saída do TextureLab gravada no pacote (< 1,5 µm nas 16 superfícies); MSD = algoritmo do TextureLab; transmissão de 50 % em λc; nível de uma senoide conhecida (`test_filtros.py`) |
| Pêndulo | sapata como fileira de elementos Kelvin–Voigt deslizando sobre o perfil nativo; atrito de histerese μ_h = Σ p·z′ / F (`pendulo.js`) | caso elástico = solução exata de Winkler em cada passo; Kelvin–Voigt em contato total numa senoide tem solução fechada; tendências físicas; ajuste com "deixando um de fora" = NumPy (`test_pendulo.py`) |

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

## Água sob a borracha

A folga h vem do contato da aba Borracha (sólido elástico ou molas, mesma pressão e mesmo E). Resultado: a
transmissividade efetiva T (mm³) ao longo e através da via e a folga equivalente h_eq = T^(1/3), isto é, a fresta
uniforme que deixaria passar a mesma água sob o mesmo gradiente de pressão. O plano inicial previa este cálculo no
servidor; na malha do contato (64 × 256) ele leva menos de 0,1 s no navegador, então ficou na página.

Limites: malha de ≈ 0,4 × 0,5 mm (microtextura menor não entra), célula periódica, sem inércia, sem a borracha se
deformar com a pressão da água.
