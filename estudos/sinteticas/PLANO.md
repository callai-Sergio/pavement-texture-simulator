# Plano de execução: contato de pavimentos reais × superfícies sintéticas de mesmo espectro

17 Nov 2026 · Sérgio Copetti Callai · plano para ser executado por um modelo (Opus) no servidor

Este documento é a instrução completa. Leia-o inteiro antes de começar. Ele foi escrito depois de inspecionar o
repositório e os dados; os fatos da seção 2 foram conferidos, e o que **não** foi conferido está marcado "A CONFERIR".

## 0. Regras que valem do começo ao fim

1. **Branch próprio.** Trabalhe só na branch `estudo/superficies-sinteticas` (já criada a partir da `main`) e só dentro
   de `estudos/sinteticas/`. Não altere nada em `src/`, `tools/`, `tests/`, `android/`, `docs/` nem no repositório do
   TextureLab. Não faça merge em nenhuma outra branch. Faça commits locais por etapa; **só faça push quando o autor
   pedir**.
2. **Dados privados ficam fora do repositório.** Nunca copie para o repositório mapas de altura, a chave de
   anonimização, nomes de pasta dos resultados, nomes de rodovia, datas ou nomes de arquivo. Nas saídas use só os
   nomes públicos (`SMA 1`, `PA 1`, …) e o rótulo do ponto (`MP1` … `MP5`). Não imprima nomes privados no terminal nem
   em logs que vão para o repositório.
3. **Nada de número inventado.** Se um dado, função ou referência que este plano supõe não existir, pare e avise.
   Não troque de método por conta própria.
4. **Portões.** Cada etapa termina com um critério. Se o critério falhar, pare, escreva o que aconteceu em
   `estudos/sinteticas/DIARIO.md` e peça decisão ao autor. Há três paradas obrigatórias para aprovação do autor:
   fim da etapa 0 (plano de análise), fim da etapa 3 (controle) e fim da etapa 4 (piloto e tempo previsto).
5. **Tudo o que for rodado é relatado.** Não escolha carga, banda, versão do dado ou grandeza depois de ver os
   resultados. Resultado negativo e caso que falhou têm o mesmo destaque que o positivo. Não descreva como verificado
   o que não foi executado.
6. **Reprodutível.** Sementes fixas e registradas; versão do código (hash do commit) em todo arquivo de saída;
   comandos exatos no diário.
7. **Trabalhos longos** rodam em segundo plano (`nohup` ou `tmux`), com log em arquivo e retomada automática. Não
   espere parado: verifique o log em intervalos.

## 1. A pergunta

A área de contato de um pavimento real difere da de superfícies com o mesmo espectro de potência? Se sim, a diferença
vem da assimetria das alturas ou do arranjo espacial (onde ficam picos e vales)?

**Desfecho principal (declarado antes de rodar):** a diferença relativa da fração de área de contato entre a
superfície real e as sintéticas de fases aleatórias,

    D = (A_S0 − média(A_S2)) / média(A_S2),

na **carga do meio** (p/E* = 0,016), na **banda com passa-baixa** (B2), no **dado SL5**, agregada por superfície
(mediana dos recortes). Teste: postos sinalizados de Wilcoxon sobre os 16 valores de D por superfície, bilateral,
α = 0,05. Tudo o mais é reportado por inteiro, como descritivo, sem correção e sem linguagem de "significativo".

## 2. O que existe (conferido em 16–17 Nov 2026)

**Servidor.** 96 núcleos, 125 GB de memória, cerca de 147 GB livres em `/data`.

**Repositório do simulador:** `/data/callai/workspace/tyron/simulador` (branch `main` = versão 1.5).
- Solver de contato de referência: `src/contato.js`, função `criarContato({ z, nx, ny, dx, dy, E_MPa, nu, espessura_mm })`.
  - Meio-espaço elástico, núcleo de Boussinesq periódico no espaço de Fourier: `û(q) = 2(1 − ν²)/(E·|q|)·p̂(q)`; o modo
    q = 0 fica de fora (a média do deslocamento é livre).
  - Gradiente conjugado com restrição de Polonsky & Keer (1999): pressão ≥ 0, folga ≥ 0, pressão média imposta.
  - Uso: `s.definir(pressao_MPa, E_MPa)`, `s.iterar(max, tol)` (tol padrão 5·10⁻⁴ na variação relativa de p),
    `s.campos()` → `{ u, c, resumo: { fracao_contato, pressao_max_MPa, vazio_mm, … } }`.
  - `z` em mm, matriz `ny × nx` em ordem de linha; **os lados têm de ser potências de 2**.
  - ν padrão = 0,5. Contato = células com p > 0.
- Como os testes existentes chamam o JavaScript: `tests/test_contato.py` (roda `node -e` com o módulo e JSON na
  entrada). Use o mesmo padrão para comparar com o solver de referência.

**Dados (privados, fora do repositório):** `/data/callai/workspace/tyron/dados/Resultados_v3.5/`
- `projeto.json`: `config.preview_step` (= 8) e `arquivos`, uma lista de 80 medições com `trecho`, `revestimento`,
  `mp`, `pasta`, `status` (todas `ok`). São 16 superfícies (trecho + revestimento) × 5 pontos de medição.
- Em cada `pasta`:
  - `visualizacao.npz` → `SL5_previa`: superfície **filtrada SL5** pelo TextureLab, 365 × 2803 pontos, `float16`, mm.
    Forma = (largura, sentido da via). Passo = `resumo.json["dx_mm"]` × `preview_step` = 0,088 mm. Sem NaN na amostra
    conferida. É a mesma superfície de onde saem os parâmetros oficiais SL5 (Sq, Ssk, …).
  - `previa.npz` → `z`: superfície **bruta, sem filtro**, 479 × 2917 pontos, `float16`, mm; e `passo_mm` = 0,088.
    Inclui forma e ondulação (desvio ≈ 0,9 mm na amostra conferida).
  - `resumo.json`: parâmetros oficiais (`MPD`, `SL5_Sq`, `SL5_Ssk`, `SL5_Sku`, `H_macro`, `dx_mm`, …).
- As duas prévias foram feitas **tomando 1 ponto a cada 8, sem média** (subamostragem). Na bruta isso causa
  rebatimento da microtextura abaixo de 0,18 mm; na SL5 menos, porque o filtro S veio antes.
- A CONFERIR na etapa 0: a SL5 parece ser o interior da bruta com margem de 57 pontos de cada lado
  ((479 − 365)/2 = (2917 − 2803)/2 = 57). Confirme o alinhamento por correlação cruzada entre a bruta com passa-alta
  e a SL5; registre o deslocamento encontrado.

**Chave de anonimização (privada):** `/data/callai/workspace/tyron/dados/chave_anonimizacao_PRIVADA.csv`, colunas
`nome_publico, trecho, revestimento, mp, arquivo, data`, 16 linhas. Liga (trecho, revestimento) → nome público. Use-a
só em memória, para rotular as saídas.

**Python.** O ambiente do TextureLab (`../texturelab/pipeline/.venv`) tem NumPy 2.5 e SciPy 1.18, mas não tem pytest
nem matplotlib. Crie um ambiente próprio do estudo: `python3 -m venv estudos/sinteticas/.venv` e instale `numpy`,
`scipy`, `pandas`, `matplotlib`, `pytest`. Ponha `.venv/` no `.gitignore` do estudo. Node.js 22 está instalado.

## 3. Desenho do estudo

### 3.1 Versões do dado e bandas

| Código | Dado de partida | Banda |
|---|---|---|
| F-B1 | SL5 (filtrada pelo TextureLab) | como está: λ de cerca de 0,18 a 5 mm |
| F-B2 | SL5 | com passa-baixa gaussiano de corte λc = 0,7 mm |
| R-B1 | bruta (sem filtro) | como está, só com a forma removida |
| R-B2 | bruta | com passa-baixa gaussiano de corte λc = 0,7 mm |

- O passa-baixa é o gaussiano da ISO 16610-61 (peso `exp(−π(x/(α·λc))²)`, α = 0,4697, isto é, desvio-padrão
  σ = 0,1874·λc). Aplique-o **no mapa inteiro, antes de recortar** (`scipy.ndimage.gaussian_filter`, `mode="nearest"`),
  para o recorte não ter efeito de borda do filtro. Com λc = 0,7 mm cada onda tem 8 pontos ou mais.
- **Ressalva a escrever no relatório:** em R-B1 há rebatimento da microtextura; R-B1 é informativa, não conclusiva.

### 3.2 Recortes

- Quadrados de 256 × 256 pontos (22,5 mm de lado), sem sobreposição.
- Na SL5 (365 × 2803): uma faixa central de 256 linhas e 10 posições ao longo da via; use as posições 0, 3, 6 e 9
  (**4 recortes por ponto de medição**, não vizinhos). Na bruta, os mesmos lugares físicos (índices da SL5 + o
  deslocamento confirmado na etapa 0).
- Total: 16 superfícies × 5 pontos × 4 recortes = **320 recortes por versão do dado, 640 no total**.
- Recorte com qualquer valor não finito: descarte e liste no relatório (não interpole).

### 3.3 Pré-processamento de cada recorte (igual para todas as famílias)

1. Remover o plano de mínimos quadrados.
2. **Só para a bruta, medir a forma residual:** compare o Sq depois do plano com o Sq depois de um polinômio de 2ª
   ordem. Registre a razão por recorte. O padrão do estudo é **plano**; o polinômio entra como análise de
   sensibilidade na etapa 7. Se a mediana da razão passar de 1,2, pare e avise antes da etapa 5.
3. **Periodizar** pela decomposição "periódica + suave" (Moisan, 2011, *J. Math. Imaging and Vision* 39, 161–179;
   referência A CONFERIR). Para o recorte u de M × N pontos:
   - monte a imagem de borda v, nula no interior; nas colunas das bordas some `u(oposta) − u(borda)`:
     `v[:, 0] += u[:, −1] − u[:, 0]`, `v[:, −1] += u[:, 0] − u[:, −1]`, e o mesmo para as linhas;
   - componente suave no espaço de Fourier: `ŝ(k, l) = v̂(k, l) / (2·cos(2πk/N) + 2·cos(2πl/M) − 4)`, com `ŝ(0, 0) = 0`;
   - componente periódica `p = u − s`.
   A componente periódica, com a média removida, é a **superfície real do estudo (S0)**. Guarde também a fração da
   variância que foi para a componente suave; ela deve ser pequena (relate a distribuição).

### 3.4 Famílias de superfícies (para cada recorte e banda)

| Família | Geração | Quantas |
|---|---|---|
| S0 Real | a componente periódica do recorte (3.3) | 1 |
| S1 Invertida | −S0 | 1 |
| S2 Fases aleatórias | amplitudes de Fourier de S0; fases = as fases da FFT 2D de um ruído branco gaussiano real (dá a simetria hermitiana de graça); modo zero nulo; saída real | 39 |
| S3 Alturas preservadas (IAAFT 2D) | parte de um embaralhamento das alturas de S0; repete: (a) impõe as amplitudes de S0 mantendo as fases atuais, (b) repõe as alturas de S0 pela ordem dos postos. Termina num passo (b), quando a ordem para de mudar ou em 200 iterações. Registre o erro do espectro `Σ(A − A0)²/ΣA0²` | 39 |
| S4 Assimetria imposta | **não rodar agora**; fica para depois do resultado principal, se o autor pedir | — |

- Referências de método A CONFERIR antes de citar: Theiler et al. (1992) para dados substitutos; Schreiber & Schmitz
  (1996) para o IAAFT.
- 39 sintéticas: com elas, a real ficar fora da faixa equivale a um teste bilateral a 5 % (p mínimo = 2/40).

### 3.5 Controle de falso positivo (etapa 3, antes de qualquer resultado real)

O controle tem de passar pelo **mesmo** processamento de um recorte real, inclusive a periodização:

1. Gere uma superfície gaussiana **periódica de 512 × 512** com o espectro radial médio de uma S0 real (um recorte de
   cada tipo de superfície serve de molde).
2. **Recorte dela 256 × 256** (o pedaço não é periódico, como um recorte real).
3. Aplique 3.3 (plano, periodização) e trate o resultado como "real".
4. Gere 39 S2 e 39 S3 a partir dele, calcule o contato nas três cargas e veja se a "real" falsa cai fora da faixa.
5. Repita 200 vezes por banda (B1 e B2), com moldes de todos os 7 tipos.

**Portão:** a proporção de casos fora da faixa das S2 tem de ficar entre 2 % e 9 % (intervalo de 95 % de uma
binomial com n = 200 e taxa de 5 %), em cada banda e carga. Fora disso, o tratamento de bordas está errado: pare e
avise. Como diagnóstico (não como portão), repita o controle **sem** a periodização e relate a taxa; ela mostra o
tamanho do viés que a periodização evita.

### 3.6 Contato

- Meio-espaço elástico incompressível (ν = 0,5), sem atrito e sem adesão, superfície rígida, célula periódica: o
  mesmo problema do `contato.js`.
- Em forma adimensional: resolva com E = 1 (E* = E/(1 − ν²) = 4/3) e pressões `p = (p/E*)·E*`.
- **Cargas: p/E* = 0,008, 0,016 e 0,032.** Com E = 10 MPa (o do pneu no simulador) correspondem a cerca de 0,11,
  0,21 e 0,43 MPa.
- Tolerância 1·10⁻⁵ na variação relativa de p, no máximo 3000 iterações, iguais para todas. Registre iterações e se
  convergiu. Caso não convergido fica fora da estatística e é listado.
- Reaproveite a solução da carga anterior como ponto de partida da seguinte (da menor para a maior).

### 3.7 Grandezas

Por superfície (todas as famílias): Sq, assimetria Ssk, curtose Sku, inclinação rms (derivada espectral), espectro
radial médio (32 faixas logarítmicas).

Por superfície e carga:
- fração de área de contato A/A0;
- separação média entre os planos (média da folga);
- número de manchas de contato e área média por mancha (vizinhança de 4, **com as bordas periódicas ligadas**);
- pressão média e percentil 95 da pressão na área de contato, divididas por E*;
- fração de altura engajada: o quantil de altura do ponto de contato mais baixo e a fração da superfície acima dele;
- κ = (A/A0)·E*·h′rms / p.

Só para S0, em cada carga: índice de Jaccard entre a região de contato e três cortes fixos (os 20 % mais altos, os
50 % mais altos, e acima de 0,5·Sq sobre o plano médio).

### 3.8 Estatística

- Por recorte, banda e carga, contra as 39 S2 e contra as 39 S3: posto r de S0 entre as 40, valor-p empírico
  bilateral `p = 2·min(r, 41 − r)/40`, diferença relativa D e escore z.
- S0 contra S1: diferença relativa de A/A0.
- **Por superfície:** agregue os 20 recortes (mediana de D e intervalo por bootstrap sobre os recortes, estratificado
  por ponto de medição). Recortes da mesma superfície não são independentes: todo teste **entre** superfícies usa um
  valor por superfície.
- Entre superfícies: o desfecho principal (seção 1); D em função de Ssk (Spearman, intervalo por bootstrap sobre as 16
  superfícies), apresentado como **exploratório**; D por tipo de superfície, sem teste.
- Sem linguagem de significância fora do desfecho principal.

## 4. Estrutura de arquivos

```
estudos/sinteticas/
  PLANO.md                este documento
  PLANO_DE_ANALISE.md     etapa 0: o que será reportado, gravado em commit antes de rodar
  DIARIO.md               o que foi feito, comandos, tempos, desvios do plano, decisões pedidas
  .gitignore              .venv/, results/brutos/, logs/, __pycache__/
  codigo/
    dados.py              leitura dos mapas, nomes públicos, recortes
    preparo.py            plano, polinômio, passa-baixa, periodização de Moisan
    familias.py           S1, S2, S3 (e S4 depois)
    contato.py            solver em NumPy (mesmo algoritmo do contato.js)
    grandezas.py          Sq, Ssk, Sku, inclinação, espectro, manchas, altura engajada, Jaccard
    rodar.py              piloto e rodada completa em paralelo, com retomada
    estatistica.py        postos, D, agregação, bootstrap, desfecho principal
    figuras.py            figuras 1 a 5
  testes/                 pytest, um arquivo por módulo
  results/
    brutos/               um arquivo por recorte (não vai para o git)
    agregado_por_superficie.csv
    parametros.json       parâmetros, sementes, commit, tempos
    figuras/              PDF e PNG
    RELATORIO.md
```

## 5. Etapas

### Etapa 0 — Inspeção e plano de análise

1. Confirme cada fato da seção 2 que estiver ao seu alcance (formas, passo, 80 medições, colunas da chave) e o
   alinhamento entre a bruta e a SL5. Anote divergências.
2. Crie o ambiente Python e o `.gitignore`.
3. Escreva `PLANO_DE_ANALISE.md`: desfecho principal, lista fechada de grandezas, cargas, bandas, versões do dado,
   número de recortes, portões, o que será figura e o que será tabela.
4. Commit: `PLANO.md`, `PLANO_DE_ANALISE.md`, `.gitignore`, `DIARIO.md`.

**Parada 1:** mostre ao autor as divergências e o plano de análise. Só siga com a aprovação dele. Esse commit é o
registro prévio do estudo.

### Etapa 1 — Solver em Python

Escreva `contato.py` com o mesmo algoritmo do `contato.js` (leia o arquivo; não reinvente). Use `scipy.fft` com
`workers=1`.

Testes (portão: todos passam):
- igual ao `contato.js` na mesma superfície aleatória de 64 × 64, em três pressões, com a mesma tolerância: diferença
  máxima de pressão abaixo de 10⁻³ da pressão máxima e fração de contato igual dentro de 2/n;
- esfera de Hertz: raio de contato e pressão máxima dentro de 3 %;
- equilíbrio: pressão média = imposta a 10⁻⁹; pressão ≥ 0; folga ≥ −10⁻⁶·Sq fora do contato;
- superfície autoafim sintética de 256 × 256 com as ondas bem resolvidas (λ de 8 a 64 malhas): A/A0 proporcional a p
  na carga baixa, com κ entre 1,55 e 2,6 (Persson: 1,60; soluções numéricas do Contact-Mechanics Challenge: ≈ 2);
- reaproveitar a solução anterior dá o mesmo resultado que partir do zero.

Meça o tempo de um contato de 256 × 256 por carga e anote.

### Etapa 2 — Preparo e famílias

Testes (portão: todos passam):
- plano: superfície inclinada vira a original; Sq não muda;
- passa-baixa: ganho de 50 % em λ = λc numa senoide; 
- Moisan: entrada já periódica → componente suave nula (10⁻¹⁰); a soma das duas componentes devolve a entrada; o
  salto entre bordas opostas da componente periódica tem a mesma distribuição dos saltos entre vizinhos do interior
  (razão dos desvios entre 0,7 e 1,4), e na entrada original é muito maior;
- S1: espectro idêntico ao de S0 (10⁻¹²) e Ssk com sinal trocado;
- S2: saída real (parte imaginária abaixo de 10⁻¹⁰), amplitudes idênticas às de S0 (10⁻¹⁰ relativo), média nula;
  Ssk médio de 200 realizações compatível com zero; duas sementes dão superfícies diferentes; a mesma semente, a mesma
  superfície;
- S3: alturas ordenadas idênticas às de S0 (exato); erro do espectro abaixo de 1 % em superfície gaussiana e relatado
  (sem limite fixo) em superfície assimétrica; termina em até 200 iterações.

Rode em um recorte real de cada banda e gere a figura 1 (S0, S1, S2, S3 lado a lado, histogramas e espectros).

### Etapa 3 — Controle de falso positivo

Execute 3.5. Escreva a tabela de taxas por banda e carga, com intervalo de confiança, para S2 e S3, com e sem
periodização.

**Parada 2:** mostre a tabela ao autor. Se o portão falhou, não siga.

### Etapa 4 — Piloto

Rode o estudo inteiro em **uma** superfície (5 pontos × 4 recortes, nas quatro combinações de dado e banda), em
paralelo. Relate: tempo por recorte e total previsto para a rodada completa em 64 processos; taxa de convergência; κ
das S2 em B2; erro de espectro das S3; fração de variância retirada pela periodização; razão de forma da bruta.

Portões: mais de 99 % dos contatos convergem; κ das S2 em B2 entre 1,55 e 2,6.

**Parada 3:** mostre os números e o tempo previsto. Se passar de 8 horas, proponha uma redução (menos recortes ou só
uma versão do dado primeiro); não reduza por conta própria.

### Etapa 5 — Rodada completa

- Uma tarefa por (dado, recorte); dentro dela, as duas bandas, as 80 superfícies e as três cargas.
- `multiprocessing` com 64 processos; `OMP_NUM_THREADS=1`, `OPENBLAS_NUM_THREADS=1`, `MKL_NUM_THREADS=1`.
- Cada tarefa grava um arquivo em `results/brutos/` ao terminar; ao reiniciar, tarefas com arquivo são puladas.
- Sementes: `numpy.random.SeedSequence(semente_mestra, spawn_key=(dado, superficie, mp, recorte, banda, familia, k))`.
  Registre a semente mestra em `parametros.json`.
- Rode em segundo plano com log. Ao fim, confira que há 640 arquivos (menos os recortes descartados) e liste as
  falhas.
- Não guarde os mapas das sintéticas, só as grandezas.

### Etapa 6 — Estatística, figuras e relatório

- `agregado_por_superficie.csv`: uma linha por (dado, banda, carga, superfície), com nome público, tipo, MPD e Ssk
  oficiais, mediana e intervalo de D contra S2 e contra S3, diferença contra S1, proporção de recortes fora da faixa,
  e as demais grandezas.
- Figuras (PDF e PNG): (1) exemplo das famílias; (2) A/A0 × carga para S0 e as faixas de S2 e S3, um painel por tipo;
  (3) D × Ssk para as 16 superfícies, com intervalos; (4) S0 contra S1; (5) fração de altura engajada por carga e
  tipo, com as linhas dos cortes fixos.
- `RELATORIO.md`, curto: o que foi feito; o que divergiu deste plano e por quê; o desfecho principal com o número e o
  valor-p; os resultados descritivos nas quatro combinações de dado e banda; se o resultado é o mesmo com SL5 e com o
  dado bruto; o controle; os casos que falharam; e uma seção "o que NÃO foi possível verificar".
- Teste de anonimato sobre tudo o que está em `results/` e vai para o git: nenhum `trecho`, `arquivo`, `pasta` ou
  `data` da chave e do `projeto.json` aparece em arquivo nenhum.

### Etapa 7 — Robustez (depois da etapa 6)

1. **Malha:** em 2 superfícies (a de Ssk mais negativo e a mais próxima de zero), repita com a malha reduzida a
   128 × 128 por média de blocos (passo de 0,176 mm) e relate quanto muda D. O dado não permite malha mais fina sem
   regradear os arquivos brutos; diga isso no relatório.
2. **Bordas:** nas mesmas 2 superfícies, troque a periodização de Moisan pelo espelhamento do recorte (512 × 512) e
   compare D.
3. **Forma da bruta:** polinômio de 2ª ordem no lugar do plano, nas mesmas 2 superfícies.
4. **S4** e o regradeamento dos arquivos brutos com média de blocos: só se o autor pedir.

## 6. O que entregar ao autor em cada parada

Uma mensagem curta em português com: o que foi feito, os números do portão, o que falhou ou ficou sem verificar, e a
pergunta de decisão, se houver. Nada de nomes privados.

## 7. O que este plano supõe e ainda não foi medido

- O tempo por recorte (estimativa de cabeça: 15 a 20 minutos num processo; a etapa 4 mede).
- Que a periodização de Moisan retira pouca variância destes recortes (a etapa 4 mede).
- Que o IAAFT 2D converge bem em superfícies com Ssk de até cerca de −2 (a etapa 2 mede).
- O alinhamento exato entre a prévia bruta e a SL5 (a etapa 0 confere).
- As referências bibliográficas marcadas "A CONFERIR".
- Se esta comparação já foi publicada para pavimentos: a busca de literatura é do autor e não faz parte deste plano.
