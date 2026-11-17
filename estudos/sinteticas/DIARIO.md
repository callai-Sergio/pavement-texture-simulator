# Diário do estudo

Registro do que foi feito, comandos, tempos, desvios do plano e decisões pedidas. Só nomes públicos.

---

## 2026-11-17 — Etapa 0: inspeção e plano de análise

Branch `estudo/superficies-sinteticas`, partindo de `main` em `53fdcfc`. Executado por Claude (Opus 5.5).

### Comandos

```bash
cd /data/callai/workspace/tyron/simulador/estudos/sinteticas
python3 -m venv .venv
.venv/bin/pip install numpy scipy pandas matplotlib pytest
.venv/bin/pip freeze > requirements.txt
mkdir -p logs
.venv/bin/python -I codigo/inspecao_etapa0.py      > logs/inspecao_etapa0.log       # ~3 min
.venv/bin/python -I codigo/inspecao_rebatimento.py > logs/inspecao_rebatimento.log  # ~20 s
```

Ambiente: Python 3.12.3; numpy 2.5.5, scipy 1.18.1, pandas 3.1.1, matplotlib 3.11.2, pytest 9.2.0 (lista completa
em `requirements.txt`). Node.js v22.22.2.

### Fatos da seção 2 de `PLANO.md` conferidos

| Fato do plano | Conferido | Situação |
|---|---|---|
| 96 núcleos, 125 GB | 96; 125 GB | ok |
| ~147 GB livres em `/data` | 143 GB livres (disco 97 % cheio) | ok, menos folga |
| `projeto.json`: `preview_step` = 8, 80 medições, todas `ok` | sim | ok |
| 16 superfícies × 5 pontos | 16 × 5 (MP1–MP5 em todas) | ok |
| chave: colunas `nome_publico, trecho, revestimento, mp, arquivo, data`, 16 linhas | sim; todas as 16 superfícies do projeto estão na chave | ok (nota a) |
| 7 tipos | AC, DSHV, ISO, MALA, PA, SMA, WB | ok |
| `SL5_previa` 365 × 2803, float16 | float16 em todas; **linhas de 323 a 395**; colunas 2803 (79) e 2815 (1) | **diverge** (b) |
| `previa.npz` `z` 479 × 2917, float16, `passo_mm` = 0,088 | float16 e 0,088 em todas; **linhas de 437 a 509**; colunas 2917 (79) e 2929 (1) | **diverge** (b) |
| passo = `dx_mm` × 8 = 0,088 mm | `dx_mm` = 0,011 nas 80 | ok |
| sem NaN | nenhum valor não finito nos 160 mapas | ok |
| SL5 é a fonte dos parâmetros oficiais | dp(`SL5_previa`)/`SL5_Sq` entre 0,9995 e 1,0007; Ssk difere ≤ 0,013; Sku ≤ 0,24 | ok |
| desvio da bruta ≈ 0,9 mm | 0,30 a 1,27 mm (mediana 0,62) | ok (era uma amostra) |
| SL5 = interior da bruta com margem de 57 | ver abaixo | ok, com ressalva (c) |
| `contato.js`: API, núcleo, P&K, tol 5·10⁻⁴, ν = 0,5, potências de 2 | lido o arquivo; confere | ok |
| venv do TextureLab: NumPy 2.5, SciPy 1.18, sem pytest/matplotlib | 2.5.3, 1.18.1; sem pytest nem matplotlib | ok |
| prévias por subamostragem 1:8, sem média | confirmado no código do TextureLab (`Z[::s, ::s]` e `SL[m:-m:st, m:-m:st]`) | ok, com ressalva (d) |

**Alinhamento bruta × SL5.** Correlação cruzada normalizada entre a bruta com passa-alta gaussiano (λc = 5 mm) e a
SL5, em todos os deslocamentos inteiros possíveis. Pico em **(57, 57) nas 80 medições**, correlação 0,992 a 0,998
(mediana 0,997). A margem do fim é 57 em 54 medições e 56 em 26 (nas linhas): a bruta tem 113 ou 114 linhas a mais.
Isso não afeta os recortes (só o início importa).

Notas:

- (a) A chave tem uma linha por superfície, com `mp`, `arquivo` e `data` de **uma** das cinco medições. O teste de
  anonimato da Etapa 6 precisa usar os 80 `arquivo`/`pasta`/`data` do `projeto.json`, não só os 16 da chave.
- (b) As formas variam entre medições (largura útil diferente). A menor SL5 tem 323 linhas ≥ 256 e todas têm ≥ 2803
  colunas ≥ 2560: a faixa central e as 10 posições cabem em todas. O plano não diz onde ficam as 10 posições
  (sobram 243 colunas): decisão D1 no plano de análise.
- (c) No TextureLab a margem da SL5 é `m = ceil(5/0,011) = 455` pontos nativos e a prévia toma `[455::8]`; a bruta
  toma `[0::8]`. O ponto 57 da bruta é o nativo 456. Logo a SL5 fica **1 ponto nativo (0,011 mm, 1/8 de ponto da
  prévia) antes** do ponto correspondente da bruta, nas duas direções. "Mesmos lugares físicos" vale a 0,011 mm.
- (d) O plano diz que na SL5 há menos rebatimento "porque o filtro S veio antes". O filtro S do TextureLab é de
  0,05 mm (`S_nis_mm`), abaixo do Nyquist da prévia (0,176 mm): a faixa de 0,05 a 0,176 mm passa e rebate.
  Estimativa 1D no perfil nativo gravado em `visualizacao.npz` (`nativo_perfil`, 100 mm a 0,011 mm), simulando a
  prévia e comparando com uma prévia sem rebatimento (passa-baixa ideal antes de subamostrar):

  | | variância do erro / variância do sinal SL5 (%) | inclinação rms prévia/referência − 1 (%) |
  |---|---|---|
  | SL5, B1 | 0,13 – 0,44 – 2,0 (mín – mediana – máx) | −7,6 – +4,1 – +14,1 |
  | SL5, B2 | 0,01 – 0,05 – 0,22 | −1,7 – +0,04 – +1,3 |
  | bruta, B1 | 0,17 – 0,61 – 4,2 | −7,5 – +4,5 – +13,2 |
  | bruta, B2 | 0,02 – 0,08 – 0,41 | −1,0 – +0,07 – +2,0 |

  Na SL5 o rebatimento em B1 é quase o mesmo da bruta. Em B2 é desprezível nas duas. Estimativa 1D, num perfil por
  medição; o rebatimento 2D **não** foi medido. Decisão D2.
- (e) λc = 0,7 mm dá 7,95 pontos por onda (0,7/0,088), não "8 ou mais". Sem consequência prática; registrado.
- (f) Portão da Etapa 3: o intervalo central de 95 % da binomial(200; 0,05) é 4–16 casos (2 %–8 %); 2 %–9 % é
  4–18 casos (cobertura 98,5 %). Decisão D3.

### Referências marcadas "A CONFERIR"

Não conferidas em fonte nesta etapa (a busca de literatura é do autor). Dados bibliográficos de memória, a conferir:
Moisan, L. (2011) Periodic plus smooth image decomposition, *J. Math. Imaging Vis.* 39(2), 161–179; Theiler, J. et al.
(1992) Testing for nonlinearity in time series: the method of surrogate data, *Physica D* 58, 77–94; Schreiber, T. &
Schmitz, A. (1996) Improved surrogate data for nonlinearity tests, *Phys. Rev. Lett.* 77, 635–638.

### Arquivos criados

`PLANO.md` (do autor, sem alteração), `PLANO_DE_ANALISE.md`, `DIARIO.md`, `.gitignore`, `requirements.txt`,
`codigo/inspecao_etapa0.py`, `codigo/inspecao_rebatimento.py`. Os três últimos não estão na lista da seção 4 do
plano; entram para cumprir a regra 6 (reprodutível). Logs em `logs/` (fora do git).

### Decisões pedidas ao autor (Parada 1)

D1 a D10 da seção 9 de `PLANO_DE_ANALISE.md`. Nenhum cálculo de contato foi feito.

### Parada 1 — aprovação

2026-11-17: D1 a D10 aprovadas pela sessão do Claude que iniciou o estudo, com delegação do autor (não pelo autor
diretamente; o texto do commit 1481fc8 diz "pelo autor" e não foi reescrito). `PLANO_DE_ANALISE.md` marcado como
aprovado em novo commit, ainda sem nenhum cálculo de contato. Segue a Etapa 1.

Acréscimos recebidos depois (registrados na seção 9 do plano de análise em commit próprio, antes da Etapa 3):
D4 — controle também com moldes da bruta, portão só na SL5, taxas da bruta relatadas à parte; D6 — ressalva do
patamar de onda longa; D10 — ressalva do bootstrap com pontos fixos e `spawn_key` próprio (100 controle, 101 piloto);
nota (a) aprovada (anonimato com os 80 registros do `projeto.json` mais a chave). Na Parada 2, as taxas da bruta vão
separadas das da SL5.

---

## 2026-11-17 — Etapa 1: solver em Python

`codigo/contato.py`: classe `Contato` com o mesmo algoritmo de `src/contato.js` (núcleo de Boussinesq periódico,
P&K com conjunto ativo, direção conjugada só mantida se o conjunto não mudou, mesmo critério de parada); muda só a
FFT (`scipy.fft.rfft2/irfft2`, `workers=1`). `resolver_cargas` resolve as cargas em ordem crescente reaproveitando a
solução anterior. `codigo/grandezas.py`: por ora só `inclinacao_rms` (derivada espectral).

```bash
.venv/bin/python -m pytest -q -s testes/test_contato.py
```

Resultado: **8 de 8 testes passam** (portão da Etapa 1 cumprido).

| Teste | Critério | Resultado |
|---|---|---|
| igual ao `contato.js` (64 × 64, 3 cargas em sequência, tol 1e-5) | Δp_max < 1e-3·p_max; A/A0 dentro de 2/n | passa; também o mesmo número de iterações |
| Hertz (parâmetros de `tests/test_contato.py`, tol 1e-5) | raio e p_max a 3 % | passa |
| equilíbrio (128 × 128, 3 cargas) | p médio a 1e-9; p ≥ 0; folga ≥ −1e-6·Sq fora do contato | passa |
| κ autoafim (256 × 256, H = 0,8, λ 8–64 malhas) | κ em [1,55; 2,6] nas 3 cargas | passa: κ = 2,57; 2,38; 2,30 (máx/mín 1,12) |
| reaproveitar = partir do zero (128 × 128) | mesmo critério do `contato.js` | passa |

Nota: κ na carga mais baixa (p/(E*·h′rms) = 0,005) ficou em 2,57, perto do limite superior 2,6. Na carga mais baixa
a área tem ~1 % da célula (≈ 650 pontos) e manchas de poucas células; discretização tende a aumentar κ. Passa o
portão; registrado.

Tempo de um contato 256 × 256 (campo de teste, λ 8–64 malhas, tol 1e-5, um processo, cargas em sequência):
0,19 s (44 iterações), 0,14 s (44), 0,25 s (63) para p/E* = 0,008; 0,016; 0,032. Superfícies reais devem levar mais
iterações; a Etapa 4 mede.

---

## 2026-11-17 — Etapa 2 (parcial): preparo e famílias — **PORTÃO FALHOU, aguardando decisão do autor**

Código: `codigo/preparo.py` (plano, polinômio 2, passa-baixa ISO 16610-61, Moisan, `preparar`, `razao_forma`),
`codigo/familias.py` (S1, S2, S3 IAAFT 2D), `codigo/grandezas.py` (momentos, h′rms, espectro radial em 32 faixas,
manchas com bordas periódicas ligadas, Jaccard, grandezas do contato), `codigo/dados.py` (medições com nomes públicos,
recortes conforme D1, B2 no mapa inteiro antes de recortar).

```bash
.venv/bin/python -m pytest -q -s testes/test_preparo.py testes/test_familias.py testes/test_grandezas.py
```

Resultado: **15 passam, 2 falham** (os dois de Moisan).

Passam: plano (inclinada volta à original a 1e-10, Sq igual); polinômio 2; passa-baixa (ganho em λc = 0,49996);
Moisan soma = entrada; S1 (espectro a 1e-12, Ssk trocado); S2 (parte imaginária < 1e-10, amplitudes a 1e-10, média
nula, sementes); Ssk médio de 200 S2 a partir de uma entrada com Ssk = −3,9: −0,004 ± 0,007; S3 gaussiana (alturas
idênticas, erro do espectro 2,5·10⁻⁶); S3 assimétrica (Ssk −3,4: erro do espectro 2,2·10⁻⁴); grandezas.

Nota S3: o IAAFT **não chegou à ordem estável em nenhum caso**; sempre terminou nas 200 iterações (o erro do espectro
já é pequeno). O custo do S3 é então sempre o de 200 iterações.

### Falha 1: "entrada já periódica → componente suave nula (1e-10)"

Com um campo periódico (filtro gaussiano com `mode="wrap"`), a componente suave deu até 0,013 (≈ 20 % do desvio do
campo; variância 0,16 % da do campo). **A implementação está certa**: conferida contra a solução independente do
Teorema 1 de Moisan (mínimos quadrados de F(p, s) = Σ_borda (p(x) − p(y))² + Σ_interior (s(x) − s(y))², numa grade
6 × 8): diferença 3·10⁻¹⁵. E, com bordas opostas iguais (v = 0), s = 0 exatamente.

O motivo é matemático: a imagem de borda v depende de u(última linha) − u(primeira linha), que numa imagem periódica
é uma diferença de vizinhos comum, não zero. A componente suave só é nula quando as bordas opostas são **iguais**.
Moisan minimiza os saltos de borda de p, e não os iguala aos do interior. Por isso, numa entrada periódica, a razão
dos saltos de p cai para 0,08–0,29.

### Falha 2: "salto entre bordas opostas de p com a mesma distribuição do interior (razão 0,7–1,4)"

Recorte 256 × 256 de um campo gaussiano 1024 × 1024: razão 0,63 (na entrada original, 9,8). Varrendo a suavidade do
campo (σ do filtro de 0,5 a 10 pontos), a razão de p fica entre 0,55 e 0,73. Nos recortes reais (16 superfícies,
MP1, 4 recortes = 64 por banda):

| | razão de p (mín – mediana – máx) | razão de u (mediana) | var(suave)/var(recorte) (mediana – máx) |
|---|---|---|---|
| F-B1 | 0,27 – 0,62 – 1,10 | 4,5 | 5,7 % – 18,6 % |
| F-B2 | 0,37 – 0,69 – 1,28 | 7,9 | 6,3 % – 18,8 % |

Ou seja: Moisan tira o degrau das bordas (a razão cai de 4,5–7,9 para ~0,6–0,7), mas deixa a costura **mais lisa**
que o interior. Isso é da construção do método (ele minimiza os saltos de borda), não um erro.

Observação: a fração da variância que vai para a componente suave nos recortes reais (mediana ~6 %, máximo ~19 %)
é maior do que "pequena", como o plano supunha (seção 7). A Etapa 4 mediria isso; o número já está aqui.

### Decisão pedida ao autor

1. Substituir o teste 1 pela propriedade matemática certa (bordas opostas iguais → s = 0 a 1e-10) e manter a
   conferência contra a solução independente do Teorema 1 como teste. **Recomendação: sim.**
2. Teste 2. Opções:
   (a) manter Moisan e trocar o critério por "a razão de p é muito menor que a de u", com o controle da Etapa 3
       como portão de verdade do tratamento de bordas (ele mede o efeito sobre A/A0, que é o que importa);
       **recomendação**;
   (b) trocar o tratamento de bordas (por exemplo o espelhamento 512 × 512 da Etapa 7, ou uma janela), o que é
       mudança de método;
   (c) só alargar a faixa (por exemplo 0,25–1,4).

A figura 1 e o fechamento da Etapa 2 ficam parados até a resposta. Nenhum contato de dado real foi calculado.


---

## 2026-11-17 — Incidente de branch e mudança para worktree

**Incidente.** O commit da Etapa 0 (`de2ca07`) não caiu em `estudo/superficies-sinteticas`: outra sessão que usa a
mesma pasta trocou o checkout para `chore/pagina-no-git` às 11:18 e o commit foi parar lá; às 11:19 o checkout voltou
para a branch do estudo e os arquivos sumiram da árvore. A sessão que iniciou o estudo fez `git cherry-pick de2ca07`
na branch do estudo, que ficou em `30a3cc8`, com o mesmo conteúdo. `chore/pagina-no-git` não foi tocada por esta
sessão (o autor decide sobre o `de2ca07` de lá). Os commits seguintes (`1481fc8`, `d4431ce`, `5275cb7`) estão em
`estudo/superficies-sinteticas` sobre `30a3cc8` (conferido com `git log --graph`). Regra nova: `git branch
--show-current` imediatamente antes de cada commit; só se for `estudo/superficies-sinteticas`.

**Mudança para worktree (pedida, ainda não feita).** Pedido: trocar o checkout de `simulador/` para `main` e criar
o worktree `/data/callai/workspace/tyron/simulador-sinteticas` na branch do estudo. O comando
`git switch main` + `git worktree add …` foi **negado pelo controle de permissões** desta sessão (classificado como
ação destrutiva na pasta compartilhada) e não rodou; nada mudou (conferido: mesma branch, mesmo commit, um só
worktree do repositório). Aguardando o autor fazer a troca ou liberar o comando.

---

## 2026-11-17 — Etapa 2: decisão sobre Moisan e fechamento

**Decisão** (sessão do Claude que iniciou o estudo, com delegação do autor), aplicada **antes de qualquer contato
com dado real**. É um **desvio do plano**:

1. Teste "entrada periódica → componente suave nula" substituído por "bordas opostas iguais (v = 0) → s = 0 a
   1e-10". A conferência contra a solução independente do Teorema 1 vira teste permanente
   (`test_moisan_igual_a_solucao_independente_do_teorema_1`). Motivo: o teste do plano contradiz a matemática do
   método (ver a entrada anterior).
2. Critério dos saltos de borda: em vez de "razão de p entre 0,7 e 1,4", vale **razão de p ≤ 0,5 · razão de u em
   todos os recortes**, com a distribuição relatada. Moisan fica. Motivo: Moisan minimiza os saltos de borda, então
   a costura fica mais lisa que o interior por construção. O portão de verdade do tratamento de bordas é o controle
   da Etapa 3, que passa pelo mesmo processamento.
3. IAAFT parar sempre nas 200 iterações: aceito. O erro do espectro é relatado.
4. Acréscimos descritivos, não portões: (a) no piloto e na rodada completa, a fração do contato de S0 que cai a até
   8 pontos de qualquer borda do recorte, comparada com a mesma fração nas S2 (a faixa ocupa
   1 − (240/256)² ≈ 12,1 % do recorte); (b) no relatório, Spearman de D contra var(suave)/var(recorte), entre
   recortes, como exploratório. Se D acompanhar a fração removida, é artefato de borda e tem de ser dito.

**Correção da seção 7 do plano:** a variância que vai para a componente suave **não é pequena** (tabela abaixo:
mediana de 5 % a 6 % na SL5 e de ~12 % na bruta; máximo de 24–26 % na SL5 e de 40–42 % na bruta).

```bash
.venv/bin/python -m pytest -q testes/                       # 26 passam
.venv/bin/python -I codigo/etapa2_bordas.py                 # todos os 1280 recortes, ~1 min, 32 processos
.venv/bin/python -I codigo/figuras.py                       # figura 1
```

**Testes: 26 de 26 passam** (portão da Etapa 2 com os critérios alterados).

**Todos os recortes reais** (`results/etapa2_bordas.csv`; 1280 = 2 dados × 2 bandas × 320; nenhum descartado por
valor não finito):

| | razão de p (mín – mediana – máx) | razão de u (mín – mediana – máx) | p/u máx | casos p > 0,5·u | var(suave)/var(recorte), % (mín – mediana – p90 – máx) |
|---|---|---|---|---|---|
| F-B1 | 0,27 – 0,62 – 1,11 | 1,82 – 4,46 – 9,20 | 0,238 | 0 | 0,8 – 5,0 – 10,2 – 24,1 |
| F-B2 | 0,37 – 0,67 – 1,28 | 3,30 – 7,81 – 16,4 | 0,125 | 0 | 0,9 – 5,6 – 11,2 – 26,5 |
| R-B1 | 0,27 – 0,62 – 1,14 | 3,04 – 8,30 – 18,8 | 0,178 | 0 | 1,6 – 12,0 – 23,8 – 39,7 |
| R-B2 | 0,36 – 0,69 – 1,20 | 5,38 – 14,5 – 31,8 | 0,106 | 0 | 1,7 – 12,5 – 24,6 – 41,9 |

O critério alterado passa em todos os recortes. Na bruta, a parte suave leva o dobro da variância da SL5, coerente
com a potência de onda longa maior (motivo do acréscimo em D4).

**Razão de forma da bruta** (Sq depois do plano / Sq depois do polinômio 2, por recorte): B1 1,000 – 1,025 – 1,222;
B2 1,000 – 1,027 – 1,230 (mín – mediana – máx). A mediana fica abaixo de 1,2: o portão antes da Etapa 5 passa. O
valor já está medido aqui; a Etapa 4 vai relatá-lo de novo no piloto.

**Figura 1** (`results/figuras/figura1_familias.{pdf,png}`): SMA 5, MP1, posição 0, SL5, nas duas bandas. É a
superfície do piloto (D7), escolhida só por ser ilustrativa e sem nenhum contato calculado. Sementes:
`SeedSequence(20261117, spawn_key=(102, banda))`; o primeiro elemento 102 é próprio das figuras (100 = controle,
101 = piloto). S3 nesse recorte: erro do espectro 8,6·10⁻⁸ em B1 (Ssk −2,45) e 6,3·10⁻⁷ em B2 (Ssk −2,22), 200
iterações. Variância na parte suave: 3,8 % em B1 e 4,4 % em B2. Na figura, o S3 reproduz o histograma e o espectro,
mas os vales viram covas isoladas: o arranjo espacial dos agregados não se preserva, e é isso que o S3 deve testar.

---

## 2026-11-17 — Etapa 3: controle de falso positivo

Código: `codigo/controle.py` (geração, preparo, famílias, contato, uma tarefa = dado × banda × repetição ×
periodização, um JSON por tarefa em `results/brutos/controle/`, retomada automática) e `codigo/analise_controle.py`
(taxas, Clopper-Pearson, tabela). Teste: `testes/test_controle.py` (repartição 29/29/29/29/28/28/28 dos tipos;
espectro do campo gerado = espectro do molde, razão mediana 0,98; variância do recorte 256 = 0,98 da do molde).
Arquivos fora da lista da seção 4 do plano: `controle.py`, `analise_controle.py`, `etapa2_bordas.py`.

Desenho, conforme D3–D6 e acréscimos: 4 combinações de dado e banda (F-B1, F-B2, R-B1, R-B2) × 200 repetições ×
{com, sem} periodização = 1600 tarefas; em cada uma, 1 S0 falsa + 39 S2 + 39 S3, 3 cargas. O mesmo campo 512 × 512 e
o mesmo recorte servem às versões com e sem periodização (pareadas). Sementes: campo
`SeedSequence(20261117, spawn_key=(100, dado, banda, rep, 9))`; sintéticas `(100, dado, banda, rep, periodizado,
família, k)`, com dado 0 = F e 1 = R, banda 1 ou 2 e família 2 ou 3. Moldes e parâmetros em `results/parametros.json`.
Uma repetição numa carga entra na conta só se S0 e as 39 da família convergiram; as que não entram são listadas.

```bash
.venv/bin/python -I codigo/controle.py --n-proc 2 --so 2                         # teste: ~60 s por tarefa
nohup .venv/bin/python -I codigo/controle.py --n-proc 64 > logs/controle.log 2>&1 &  # início 11:33, commit f572b43
.venv/bin/python -I codigo/analise_controle.py
```

### Resultado do controle (rodada terminada às 12:47; 4418 s com 64 processos)

    arquivos 1600 | commits ['f572b43'] | tempo por tarefa: mediana 170 s, máx 312 s | repetição×carga excluídas por não convergência: 0
    erro de espectro das S3: mediana 3.98e-09, máx 7.94e-07
    var suave no controle F-B1: mediana 5.8 %, máx 17.3 %
    var suave no controle F-B2: mediana 6.9 %, máx 26.9 %
    var suave no controle R-B1: mediana 10.7 %, máx 47.5 %
    var suave no controle R-B2: mediana 10.9 %, máx 36.9 %

Tempo por tarefa: mediana 170 s com 64 processos num servidor dividido com outras cargas; no teste com 2 processos
foram ~60 s. Nenhuma repetição excluída por não convergência. Tabela completa: `results/controle_taxas.csv`.

### SL5

| banda | periodização | família | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | portão |
|---|---|---|---|---|---|---|---|---|---|
| B1 | com | S2 | 0.008 | 9/200 | 1 | 8 | 4.5 % | 2.1–8.4 % | passa |
| B1 | com | S2 | 0.016 | 12/200 | 6 | 6 | 6.0 % | 3.1–10.2 % | passa |
| B1 | com | S2 | 0.032 | 7/200 | 3 | 4 | 3.5 % | 1.4–7.1 % | passa |
| B2 | com | S2 | 0.008 | 14/200 | 11 | 3 | 7.0 % | 3.9–11.5 % | passa |
| B2 | com | S2 | 0.016 | 10/200 | 7 | 3 | 5.0 % | 2.4–9.0 % | passa |
| B2 | com | S2 | 0.032 | 8/200 | 6 | 2 | 4.0 % | 1.7–7.7 % | passa |
| B1 | com | S3 | 0.008 | 12/200 | 5 | 7 | 6.0 % | 3.1–10.2 % |  |
| B1 | com | S3 | 0.016 | 14/200 | 6 | 8 | 7.0 % | 3.9–11.5 % |  |
| B1 | com | S3 | 0.032 | 9/200 | 5 | 4 | 4.5 % | 2.1–8.4 % |  |
| B2 | com | S3 | 0.008 | 13/200 | 3 | 10 | 6.5 % | 3.5–10.9 % |  |
| B2 | com | S3 | 0.016 | 11/200 | 3 | 8 | 5.5 % | 2.8–9.6 % |  |
| B2 | com | S3 | 0.032 | 7/200 | 2 | 5 | 3.5 % | 1.4–7.1 % |  |
| B1 | sem | S2 | 0.008 | 33/200 | 0 | 33 | 16.5 % | 11.6–22.4 % |  |
| B1 | sem | S2 | 0.016 | 54/200 | 0 | 54 | 27.0 % | 21.0–33.7 % |  |
| B1 | sem | S2 | 0.032 | 81/200 | 0 | 81 | 40.5 % | 33.6–47.7 % |  |
| B2 | sem | S2 | 0.008 | 128/200 | 2 | 126 | 64.0 % | 56.9–70.6 % |  |
| B2 | sem | S2 | 0.016 | 161/200 | 0 | 161 | 80.5 % | 74.3–85.8 % |  |
| B2 | sem | S2 | 0.032 | 188/200 | 0 | 188 | 94.0 % | 89.8–96.9 % |  |
| B1 | sem | S3 | 0.008 | 19/200 | 4 | 15 | 9.5 % | 5.8–14.4 % |  |
| B1 | sem | S3 | 0.016 | 15/200 | 3 | 12 | 7.5 % | 4.3–12.1 % |  |
| B1 | sem | S3 | 0.032 | 13/200 | 1 | 12 | 6.5 % | 3.5–10.9 % |  |
| B2 | sem | S3 | 0.008 | 81/200 | 0 | 81 | 40.5 % | 33.6–47.7 % |  |
| B2 | sem | S3 | 0.016 | 112/200 | 0 | 112 | 56.0 % | 48.8–63.0 % |  |
| B2 | sem | S3 | 0.032 | 151/200 | 0 | 151 | 75.5 % | 68.9–81.3 % |  |

### bruta

| banda | periodização | família | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | portão |
|---|---|---|---|---|---|---|---|---|---|
| B1 | com | S2 | 0.008 | 14/200 | 10 | 4 | 7.0 % | 3.9–11.5 % |  |
| B1 | com | S2 | 0.016 | 13/200 | 9 | 4 | 6.5 % | 3.5–10.9 % |  |
| B1 | com | S2 | 0.032 | 13/200 | 8 | 5 | 6.5 % | 3.5–10.9 % |  |
| B2 | com | S2 | 0.008 | 20/200 | 12 | 8 | 10.0 % | 6.2–15.0 % |  |
| B2 | com | S2 | 0.016 | 20/200 | 14 | 6 | 10.0 % | 6.2–15.0 % |  |
| B2 | com | S2 | 0.032 | 17/200 | 11 | 6 | 8.5 % | 5.0–13.3 % |  |
| B1 | com | S3 | 0.008 | 11/200 | 4 | 7 | 5.5 % | 2.8–9.6 % |  |
| B1 | com | S3 | 0.016 | 11/200 | 8 | 3 | 5.5 % | 2.8–9.6 % |  |
| B1 | com | S3 | 0.032 | 16/200 | 7 | 9 | 8.0 % | 4.6–12.7 % |  |
| B2 | com | S3 | 0.008 | 16/200 | 5 | 11 | 8.0 % | 4.6–12.7 % |  |
| B2 | com | S3 | 0.016 | 20/200 | 9 | 11 | 10.0 % | 6.2–15.0 % |  |
| B2 | com | S3 | 0.032 | 18/200 | 9 | 9 | 9.0 % | 5.4–13.9 % |  |
| B1 | sem | S2 | 0.008 | 88/200 | 1 | 87 | 44.0 % | 37.0–51.2 % |  |
| B1 | sem | S2 | 0.016 | 118/200 | 1 | 117 | 59.0 % | 51.8–65.9 % |  |
| B1 | sem | S2 | 0.032 | 142/200 | 0 | 142 | 71.0 % | 64.2–77.2 % |  |
| B2 | sem | S2 | 0.008 | 176/200 | 0 | 176 | 88.0 % | 82.7–92.2 % |  |
| B2 | sem | S2 | 0.016 | 191/200 | 0 | 191 | 95.5 % | 91.6–97.9 % |  |
| B2 | sem | S2 | 0.032 | 198/200 | 0 | 198 | 99.0 % | 96.4–99.9 % |  |
| B1 | sem | S3 | 0.008 | 18/200 | 5 | 13 | 9.0 % | 5.4–13.9 % |  |
| B1 | sem | S3 | 0.016 | 24/200 | 4 | 20 | 12.0 % | 7.8–17.3 % |  |
| B1 | sem | S3 | 0.032 | 29/200 | 3 | 26 | 14.5 % | 9.9–20.2 % |  |
| B2 | sem | S3 | 0.008 | 99/200 | 0 | 99 | 49.5 % | 42.4–56.6 % |  |
| B2 | sem | S3 | 0.016 | 134/200 | 0 | 134 | 67.0 % | 60.0–73.5 % |  |
| B2 | sem | S3 | 0.032 | 160/200 | 0 | 160 | 80.0 % | 73.8–85.3 % |  |


**Portão (D3: F-B1 e F-B2, com periodização, S2, de 4 a 18 em 200): PASSA nas 6 combinações** (de 7 a 14 em 200, ou
seja, de 3,5 % a 7,0 %).

**Bruta (acréscimo em D4):** R-B1 com periodização fica entre 6,5 % e 7,0 %, dentro de 2–9 %. **R-B2 fica fora:**
10,0 %, 10,0 % e 8,5 % (20, 20 e 17 em 200; o limite é 18). Pela regra combinada, os resultados de **R-B2** vão
marcados no relatório como "sem controle de bordas válido".

**Sem periodização** (diagnóstico): de 16 % a 99 % fora da faixa das S2, quase todos acima (S0 com mais contato). A
periodização é necessária.

### Achado: viés sistemático de D no controle (diagnóstico; não era portão)

O portão é por postos (S0 fora da faixa das 39) e quase não percebe um deslocamento pequeno e sistemático.
Calculando o próprio D nas 200 repetições com periodização, aparece um viés em B2 e na bruta:


| dado-banda | p/E* | D mediana | D média ± ep | dp de D | z médio | Wilcoxon p (200) | cv das S2 | Spearman D × suave |
|---|---|---|---|---|---|---|---|---|
| F-B1 | 0.008 | +0.12 % | +0.07 ± 0.24 % | 3.34 % | +0.01 | 0.9 | 3.21 % | +0.14 (p 0.05) |
| F-B1 | 0.016 | -0.27 % | -0.15 ± 0.17 % | 2.37 % | -0.06 | 0.25 | 2.29 % | +0.10 (p 0.16) |
| F-B1 | 0.032 | -0.18 % | -0.06 ± 0.12 % | 1.71 % | -0.04 | 0.47 | 1.60 % | +0.11 (p 0.13) |
| F-B2 | 0.008 | -1.12 % | -1.65 ± 0.36 % | 5.10 % | -0.34 | 2.7e-05 | 4.74 % | +0.10 (p 0.15) |
| F-B2 | 0.016 | -1.15 % | -1.17 ± 0.26 % | 3.62 % | -0.32 | 5.7e-06 | 3.46 % | +0.05 (p 0.48) |
| F-B2 | 0.032 | -0.88 % | -0.73 ± 0.18 % | 2.51 % | -0.29 | 5.6e-05 | 2.44 % | +0.03 (p 0.70) |
| R-B1 | 0.008 | -1.16 % | -1.27 ± 0.38 % | 5.34 % | -0.25 | 0.0021 | 4.54 % | -0.15 (p 0.04) |
| R-B1 | 0.016 | -0.59 % | -0.64 ± 0.27 % | 3.76 % | -0.18 | 0.033 | 3.18 % | -0.03 (p 0.63) |
| R-B1 | 0.032 | -0.36 % | -0.33 ± 0.19 % | 2.63 % | -0.15 | 0.08 | 2.21 % | +0.07 (p 0.31) |
| R-B2 | 0.008 | -1.29 % | -1.50 ± 0.62 % | 8.82 % | -0.23 | 0.011 | 7.20 % | +0.10 (p 0.17) |
| R-B2 | 0.016 | -0.84 % | -1.01 ± 0.46 % | 6.44 % | -0.22 | 0.024 | 5.10 % | +0.09 (p 0.20) |
| R-B2 | 0.032 | -0.88 % | -0.78 ± 0.31 % | 4.32 % | -0.21 | 0.0076 | 3.55 % | +0.08 (p 0.28) |

| dado-banda | p/E* | D vs S3 mediana | Wilcoxon p | D vs S2 sem periodização, mediana |
|---|---|---|---|---|
| F-B1 | 0.008 | +0.68 % | 0.23 | +2.98 % |
| F-B1 | 0.016 | +0.58 % | 0.21 | +2.88 % |
| F-B1 | 0.032 | +0.78 % | 0.11 | +2.75 % |
| F-B2 | 0.008 | +2.78 % | 1.6e-05 | +11.05 % |
| F-B2 | 0.016 | +1.43 % | 7.7e-05 | +11.29 % |
| F-B2 | 0.032 | +0.59 % | 0.0006 | +11.62 % |
| R-B1 | 0.008 | +0.13 % | 0.19 | +7.93 % |
| R-B1 | 0.016 | +1.99 % | 0.034 | +7.59 % |
| R-B1 | 0.032 | +1.56 % | 0.022 | +8.41 % |
| R-B2 | 0.008 | +0.45 % | 0.11 | +29.28 % |
| R-B2 | 0.016 | +1.72 % | 0.064 | +29.01 % |
| R-B2 | 0.032 | +1.00 % | 0.12 | +28.79 % |

- Em **F-B2 na carga do meio, a combinação do desfecho principal**, a S0 falsa tem em mediana **−1,15 %** de área a
  menos que as S2, com z médio de −0,32 e Wilcoxon sobre as 200 repetições p = 6·10⁻⁶. Contra S3 o viés é de
  **+1,4 %**. Em F-B1 o viés contra S2 é desprezível (de −0,3 % a +0,1 %).
- D não acompanha a fração de variância removida pela parte suave: Spearman entre −0,15 e +0,14.
- Sem periodização, o viés contra S2 vai a +11 % (F-B2) e +29 % (R-B2): Moisan reduz o viés cerca de 10 vezes, mas
  sobra ~1 %.
- **Consequência para o desfecho principal:** simulei o teste principal sob a hipótese nula, sorteando os D do
  controle F-B2 (carga 0,016) como 20 recortes de cada uma de 16 superfícies (mediana por superfície, depois
  Wilcoxon). Ele rejeita a 5 % em **99,7 %** de 5000 estudos simulados (`logs/controle_alfa_desfecho.log`). Os
  recortes do controle são independentes; os reais, da mesma superfície, são correlacionados, então o número exato
  seria outro, mas a conclusão vale. Como está desenhado, o teste principal **detecta o viés de borda**, não só uma
  diferença real. Um "p < 0,05" só vale se o efeito real for bem maior que ~1 %, e o teste não separa as duas coisas.

Decisão pedida ao autor na Parada 2 (ver a mensagem da Parada 2).

### Parada 2 — decisão

2026-11-17: o autor escolheu a opção **(A)** ("Adotar S2b (A)"). O comparador do desfecho principal passa a ser
S2b: 39 campos gaussianos 512 × 512 com o espectro radial da S0, recortados 256 × 256 e periodizados exatamente como
o recorte real. A parte de borda é a mesma dos dois lados, então o viés deve se cancelar. D contra S2 continua como
descritivo. É uma emenda ao registro prévio, feita **antes de qualquer contato com dado real**
(`PLANO_DE_ANALISE.md`, seções 1, 5, 7, 9 e 10).

Antes do piloto, a S2b é validada no mesmo controle, com as mesmas 200 S0 falsas de cada dado e banda (mesmas
sementes de campo). O critério foi fixado antes de rodar (portão 3b): taxa fora da faixa das S2b em [2 %; 9 %] em F-B1
e F-B2, cada carga; e o teste principal simulado sob a hipótese nula, com os D do controle em F-B2 e carga 0,016,
rejeita em ≤ 10 %. As taxas e o viés da bruta são relatados. O critério de ≤ 10 % é escolha desta sessão (o plano
não cobre esse caso); fica registrado para o autor rever na Parada 3.

---

## 2026-11-17 — Portão 3b (validação da S2b): **FALHOU**

```bash
.venv/bin/python -I codigo/controle.py --s2b --n-proc 64     # 800 tarefas, 686 s, commit 03d88bc
.venv/bin/python -I codigo/analise_controle.py --s2b
```

Conferência: a S0 falsa reproduz exatamente a da rodada anterior (mesmas áreas). Nenhuma exclusão por não convergência.

| dado-banda | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | D mediana | D média ± ep | z médio | Wilcoxon p | teste principal simulado: rejeição | portão |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-B1 | 0.008 | 8/200 | 5 | 3 | 4.0 % | 1.7–7.7 % | -0.97 % | -0.64 ± 0.24 % | -0.20 | 0.0012 | 96.7 % | passa |
| F-B1 | 0.016 | 9/200 | 8 | 1 | 4.5 % | 2.1–8.4 % | -1.18 % | -0.96 ± 0.17 % | -0.40 | 2e-08 | 100.0 % | passa |
| F-B1 | 0.032 | 8/200 | 7 | 1 | 4.0 % | 1.7–7.7 % | -1.20 % | -1.01 ± 0.12 % | -0.56 | 3.7e-14 | 100.0 % | passa |
| F-B2 | 0.008 | 15/200 | 14 | 1 | 7.5 % | 4.3–12.1 % | -2.42 % | -2.77 ± 0.36 % | -0.57 | 4e-12 | 100.0 % | passa |
| F-B2 | 0.016 | 19/200 | 17 | 2 | 9.5 % | 5.8–14.4 % | -2.45 % | -2.55 ± 0.26 % | -0.69 | 2e-17 | 100.0 % | FALHA |
| F-B2 | 0.032 | 16/200 | 16 | 0 | 8.0 % | 4.6–12.7 % | -2.44 % | -2.31 ± 0.18 % | -0.83 | 1.8e-22 | 100.0 % | passa |
| R-B1 | 0.008 | 19/200 | 17 | 2 | 9.5 % | 5.8–14.4 % | -2.47 % | -2.69 ± 0.38 % | -0.59 | 8.6e-11 | 100.0 % |  |
| R-B1 | 0.016 | 14/200 | 14 | 0 | 7.0 % | 3.9–11.5 % | -1.99 % | -2.19 ± 0.27 % | -0.65 | 9.5e-14 | 100.0 % |  |
| R-B1 | 0.032 | 18/200 | 18 | 0 | 9.0 % | 5.4–13.9 % | -1.93 % | -2.08 ± 0.18 % | -0.86 | 1.4e-20 | 100.0 % |  |
| R-B2 | 0.008 | 19/200 | 15 | 4 | 9.5 % | 5.8–14.4 % | -3.52 % | -3.76 ± 0.61 % | -0.54 | 2.7e-09 | 100.0 % |  |
| R-B2 | 0.016 | 22/200 | 21 | 1 | 11.0 % | 7.0–16.2 % | -3.23 % | -3.53 ± 0.45 % | -0.65 | 4.6e-13 | 100.0 % |  |
| R-B2 | 0.032 | 25/200 | 24 | 1 | 12.5 % | 8.3–17.9 % | -3.26 % | -3.59 ± 0.31 % | -0.86 | 2.6e-21 | 100.0 % |  |

**O viés piorou com a S2b:** −2,45 % em F-B2 na carga do meio (era −1,15 % contra S2); F-B2 0,016 fica com 19 em
200 (fora de 4–18) e o teste principal simulado rejeita em 100 %. Em F-B1 aparece um viés de ~−1,2 % que não
existia contra S2.

**Diagnóstico** (`logs/diag_s2b.log`; 20 repetições × 10 S2b, sem contato): a inclinação rms da S2b sai
**menor** que a da S0: razão 0,992 em F-B1 e 0,981 em F-B2. Já no campo 512 gerador (antes do recorte e do segundo
Moisan) a razão é 0,996 e 0,989. Como A ∝ 1/h′rms, uma inclinação ~2 % menor dá ~2 % a mais de contato na S2b e,
portanto, D ≈ −2 %. A perda vem de reconstruir o espectro a partir da média em anéis interpolada em log-log (num
espectro que cai rápido, como o de B2) e de aplicar Moisan uma segunda vez. Somando ao viés de "estrutura" de ~−1 %
visto contra S2 (que tem exatamente o espectro da S0), chega-se perto do observado.

**Diagnóstico em andamento** (não é decisão): a mesma validação com cada S2b escalada para ter o h′rms da S0
(`--norm`, pasta `results/brutos/controle_s2b_norm/`), para mostrar ao autor se isso remove o viés.

### Diagnóstico: S2b com h′rms igualado ao da S0 (`--norm`; 800 tarefas, 676 s)

| dado-banda | p/E* | fora / n | abaixo | acima | taxa | IC 95 % | D mediana | D média ± ep | z médio | Wilcoxon p | teste principal simulado: rejeição | portão |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-B1 | 0.008 | 13/200 | 4 | 9 | 6.5 % | 3.5–10.9 % | -0.19 % | +0.12 ± 0.24 % | +0.02 | 0.95 | 10.6 % | passa |
| F-B1 | 0.016 | 9/200 | 5 | 4 | 4.5 % | 2.1–8.4 % | -0.45 % | -0.21 ± 0.17 % | -0.11 | 0.096 | 57.4 % | passa |
| F-B1 | 0.032 | 8/200 | 5 | 3 | 4.0 % | 1.7–7.7 % | -0.48 % | -0.28 ± 0.12 % | -0.18 | 0.0079 | 91.6 % | passa |
| F-B2 | 0.008 | 12/200 | 10 | 2 | 6.0 % | 3.1–10.2 % | -0.34 % | -0.95 ± 0.37 % | -0.21 | 0.018 | 34.3 % | passa |
| F-B2 | 0.016 | 12/200 | 6 | 6 | 6.0 % | 3.1–10.2 % | -0.70 % | -0.75 ± 0.26 % | -0.22 | 0.0026 | 91.1 % | FALHA |
| F-B2 | 0.032 | 10/200 | 7 | 3 | 5.0 % | 2.4–9.0 % | -0.75 % | -0.54 ± 0.18 % | -0.23 | 0.0019 | 96.6 % | passa |
| R-B1 | 0.008 | 16/200 | 13 | 3 | 8.0 % | 4.6–12.7 % | -1.53 % | -1.62 ± 0.39 % | -0.35 | 7.2e-05 | 98.1 % |  |
| R-B1 | 0.016 | 11/200 | 10 | 1 | 5.5 % | 2.8–9.6 % | -0.92 % | -1.11 ± 0.27 % | -0.34 | 0.00014 | 92.1 % |  |
| R-B1 | 0.032 | 8/200 | 8 | 0 | 4.0 % | 1.7–7.7 % | -0.90 % | -1.02 ± 0.18 % | -0.47 | 1.6e-07 | 100.0 % |  |
| R-B2 | 0.008 | 19/200 | 11 | 8 | 9.5 % | 5.8–14.4 % | -0.41 % | -0.82 ± 0.62 % | -0.14 | 0.15 | 14.9 % |  |
| R-B2 | 0.016 | 22/200 | 16 | 6 | 11.0 % | 7.0–16.2 % | -0.36 % | -0.60 ± 0.46 % | -0.13 | 0.19 | 9.0 % |  |
| R-B2 | 0.032 | 13/200 | 10 | 3 | 6.5 % | 3.5–10.9 % | -0.41 % | -0.72 ± 0.31 % | -0.21 | 0.015 | 37.8 % |  |

Igualar a inclinação reduz o viés em F-B2 0,016 de −2,45 % para −0,70 %, mas o teste principal simulado ainda
rejeita em 91 %. Sobra um viés de ~0,5–1 % que qualquer comparador com borda parecida deixa. O desenho do teste
principal (Wilcoxon sobre 16 medianas de 20 recortes) percebe vieses dessa ordem.

**Viés contra S2 por tipo de molde** (F-B2, carga 0,016; `logs/vies_por_tipo.log`): médias de −0,85 % a −1,72 %,
todas dentro de ~1 erro-padrão umas das outras. O viés contra S2 é praticamente o mesmo para os 7 espectros. Em
F-B1 fica entre −0,56 % e +0,19 %.

**Decisão pedida ao autor** (antes do piloto; nenhum contato com dado real). Opções:
- (B) comparador do desfecho principal de volta para S2 (espectro exato), e Wilcoxon sobre os 16 valores de
  (mediana de D − b), com b = −1,15 % (viés do controle em F-B2, 0,016) fixado agora. Diferenças |D − b| abaixo de
  ~1 % são descritas como indistinguíveis de artefato de borda. **Recomendação.**
- (C) manter D contra S2 e testar contra um efeito mínimo relevante fixado agora (por exemplo, |mediana de D| > 3 %).
- (A′) S2b com h′rms igualado: ainda tem viés de −0,7 % e precisaria de (B) ou (C) por cima. Não recomendo.
S2b (com e sem normalização) fica no código como diagnóstico. R-B2 continua "sem controle de bordas válido".

### Parada 2 — decisão final

2026-11-17: o autor escolheu a opção **(B)** ("(B) S2 com viés b"). O comparador do desfecho principal volta a ser
S2. O teste é Wilcoxon sobre os 16 valores de (mediana de D − b), com **b = −0,011542**: a mediana de D no controle
com periodização, em F-B2 e p/E* = 0,016, com 200 repetições e commit f572b43. O valor foi fixado em
`PLANO_DE_ANALISE.md` antes de qualquer contato com dado real. S2b sai do piloto e da rodada completa (fica só
como diagnóstico do controle; o código continua em `familias.py`). Segue a Etapa 4.

---

## 2026-11-17 — Etapa 4: piloto (SMA 5, D7)

```bash
nohup .venv/bin/python -I codigo/rodar.py --piloto --n-proc 40 > logs/piloto.log 2>&1   # commit 73bb315, 348 s
.venv/bin/python -I codigo/analise_piloto.py
.venv/bin/python -I codigo/controle_borda.py          # diagnóstico: faixa de borda nas S0 falsas do controle
```

40 tarefas = 2 dados × 5 pontos × 4 recortes; em cada, 2 bandas × (S0, S1, 39 S2, 39 S3) × 3 cargas = 19 200
contatos. Sementes `SeedSequence(20261117, spawn_key=(101, dado, sup, mp, pos, banda, família, k))`. O piloto
**não** calcula D nem postos (`analise_piloto.py` não olha o desfecho, de propósito). Servidor com carga média
de 32 a 42 de outros usuários durante a rodada.

```
tarefas 40 | commits ['73bb315']
tempo por tarefa (s): mín 263, mediana 308, média 309, máx 348
previsão da rodada completa (640 tarefas, 64 processos): 0.9 h (média × tarefas / processos); pior caso com o máximo: 1.0 h
contatos: 19200 | convergiram 19200 (100.000 %) | não convergiram 0
  iterações S0: 33 – 81 – 197
  iterações S1: 23 – 42 – 96
  iterações S2: 17 – 41 – 124
  iterações S3: 17 – 52 – 166
F-B1: κ das S2 (mín – mediana – máx) por carga: 0.008: 2.748 – 3.176 – 4.128; 0.016: 2.768 – 3.072 – 4.014; 0.032: 2.695 – 2.957 – 3.778
   erro do espectro S3: 4.829e-09 – 2.745e-08 – 2.602e-05
   var(suave)/var(recorte): 0.008122 – 0.04574 – 0.1383
   razão de saltos p/u: 0.1041 – 0.1439 – 0.189
   fração do contato a ≤ 8 pontos da borda, p/E* 0.008: S0 0.01933 – 0.08241 – 0.1384 | média das S2 0.1072 – 0.1204 – 0.1335 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.016: S0 0.0403 – 0.08252 – 0.1704 | média das S2 0.1073 – 0.1207 – 0.1302 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.032: S0 0.0467 – 0.09435 – 0.1552 | média das S2 0.1098 – 0.121 – 0.1279 (área da faixa = 12,1 %)
F-B2: κ das S2 (mín – mediana – máx) por carga: 0.008: 2.152 – 2.588 – 3.124; 0.016: 2.116 – 2.506 – 2.931; 0.032: 2.135 – 2.407 – 2.745
   portão κ (D8, carga 0,008, mediana das S2): 2.588 → passa
   erro do espectro S3: 5.6e-08 – 9.633e-07 – 0.000105
   var(suave)/var(recorte): 0.008606 – 0.05121 – 0.1272
   razão de saltos p/u: 0.07104 – 0.08873 – 0.1123
   fração do contato a ≤ 8 pontos da borda, p/E* 0.008: S0 0.01761 – 0.07124 – 0.1372 | média das S2 0.1069 – 0.1232 – 0.1363 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.016: S0 0.04055 – 0.07613 – 0.167 | média das S2 0.1062 – 0.1202 – 0.1317 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.032: S0 0.03643 – 0.09504 – 0.1444 | média das S2 0.1075 – 0.1208 – 0.1309 (área da faixa = 12,1 %)
R-B1: κ das S2 (mín – mediana – máx) por carga: 0.008: 2.202 – 2.878 – 4.09; 0.016: 2.253 – 2.794 – 3.88; 0.032: 2.334 – 2.719 – 3.7
   erro do espectro S3: 2.425e-09 – 1.137e-08 – 1.648e-05
   var(suave)/var(recorte): 0.03854 – 0.1394 – 0.2312
   razão de saltos p/u: 0.04272 – 0.0672 – 0.09104
   razão de forma (plano/polinômio 2): 1.004 – 1.037 – 1.168
   fração do contato a ≤ 8 pontos da borda, p/E* 0.008: S0 0.002402 – 0.0356 – 0.1113 | média das S2 0.06293 – 0.1325 – 0.1726 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.016: S0 0.02796 – 0.05121 – 0.1244 | média das S2 0.08016 – 0.1287 – 0.1687 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.032: S0 0.04745 – 0.07154 – 0.1288 | média das S2 0.09454 – 0.1249 – 0.1581 (área da faixa = 12,1 %)
R-B2: κ das S2 (mín – mediana – máx) por carga: 0.008: 1.742 – 2.446 – 3.159; 0.016: 1.839 – 2.376 – 2.904; 0.032: 1.949 – 2.291 – 2.704
   portão κ (D8, carga 0,008, mediana das S2): 2.446 → passa
   erro do espectro S3: 1.871e-08 – 1.571e-07 – 1.768e-05
   var(suave)/var(recorte): 0.04162 – 0.1432 – 0.2415
   razão de saltos p/u: 0.02879 – 0.0435 – 0.05606
   razão de forma (plano/polinômio 2): 1.004 – 1.039 – 1.174
   fração do contato a ≤ 8 pontos da borda, p/E* 0.008: S0 0.002372 – 0.03794 – 0.1301 | média das S2 0.07822 – 0.1302 – 0.1543 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.016: S0 0.02602 – 0.05198 – 0.1308 | média das S2 0.08879 – 0.1271 – 0.1486 (área da faixa = 12,1 %)
   fração do contato a ≤ 8 pontos da borda, p/E* 0.032: S0 0.04766 – 0.07475 – 0.1298 | média das S2 0.09763 – 0.1247 – 0.1416 (área da faixa = 12,1 %)
```

**Portões da Etapa 4**
- Convergência > 99 %: **passa** (19 200 de 19 200, 100 %; iterações de S0 entre 33 e 197).
- κ das S2 em B2 (D8, carga 0,008, mediana): F-B2 **2,588**, R-B2 **2,446**, ambos em [1,55; 2,6]: **passa**
  (F-B2 fica perto do limite superior, como no teste autoafim da Etapa 1). Em B1 os κ ficam acima de 2,6 (mediana
  2,9–3,2): B1 tem ondas de até 2 pontos por comprimento, e manchas de uma célula inflam κ. B1 não é portão.
- Tempo previsto para a rodada completa: **0,9 h** (média de 309 s por tarefa × 640 / 64 processos; pior caso
  1,0 h). Bem abaixo de 8 h; nenhuma redução necessária. Com o servidor mais cheio pode dobrar.
- Razão de forma da bruta: mediana 1,04 (máx 1,17) ≤ 1,2: **passa**.
- Erro do espectro das S3: máximo 1,05·10⁻⁴ (F-B2); mediana entre 10⁻⁸ e 10⁻⁶.

**Faixa de borda (acréscimo descritivo).** A S0 real tem bem menos contato perto da costura que as S2 (em F-B2,
0,016: mediana 7,6 % contra 12,0 %; a faixa tem 12,1 % da área). Para saber se isso é da costura ou da superfície,
medi o mesmo nas S0 falsas do controle (gaussianas, mesmo processamento; `results/controle_borda.csv`):

    F-B1 p/E* 0.008: S0 falsa 0.0000 – 0.0684 – 0.1780 | S2 0.1209
    F-B1 p/E* 0.016: S0 falsa 0.0069 – 0.0844 – 0.1598 | S2 0.1194
    F-B1 p/E* 0.032: S0 falsa 0.0187 – 0.0961 – 0.1492 | S2 0.1198
    F-B2 p/E* 0.008: S0 falsa 0.0000 – 0.0648 – 0.1764 | S2 0.1199
    F-B2 p/E* 0.016: S0 falsa 0.0081 – 0.0802 – 0.1528 | S2 0.1200
    F-B2 p/E* 0.032: S0 falsa 0.0234 – 0.0979 – 0.1532 | S2 0.1202
    R-B1 p/E* 0.008: S0 falsa 0.0000 – 0.0425 – 0.2552 | S2 0.1167
    R-B1 p/E* 0.016: S0 falsa 0.0010 – 0.0639 – 0.2371 | S2 0.1205
    R-B1 p/E* 0.032: S0 falsa 0.0041 – 0.0825 – 0.2080 | S2 0.1198
    R-B2 p/E* 0.008: S0 falsa 0.0000 – 0.0358 – 0.3041 | S2 0.1212
    R-B2 p/E* 0.016: S0 falsa 0.0000 – 0.0542 – 0.2428 | S2 0.1227
    R-B2 p/E* 0.032: S0 falsa 0.0000 – 0.0777 – 0.1995 | S2 0.1228

Os valores batem com os do piloto (F-B2 0,016: 8,0 % no controle × 7,6 % no piloto; R-B2: 5,4 % × 5,2 %; F-B1:
8,4 % × 8,3 %). O déficit de contato na costura é **da periodização, na mesma medida para a superfície real e para
a gaussiana**. Isso sustenta usar o viés b do controle para corrigir o desfecho (decisão B). O contato perdido na
costura se redistribui para o interior, e a área total muda só ~1 %, como o controle mostrou.

### Parada 3 — aprovação

2026-11-17: o autor aprovou a Etapa 5 ("Aprovo a Etapa 5"). A troca para o worktree próprio não tinha sido feita;
com a aprovação do autor, a rodada completa roda nesta pasta (`simulador/`, branch `estudo/superficies-sinteticas`),
e a sessão que iniciou o estudo foi avisada.

---

## 2026-11-17 — Etapa 5: rodada completa

```bash
nohup .venv/bin/python -I codigo/rodar.py --completa --n-proc 64 > logs/completa.log 2>&1   # commit cd50189
```

Das 13:50 às 15:06 (4544 s, 64 processos, servidor com carga de outros usuários). **640 de 640 arquivos**, nenhum
recorte descartado, nenhum erro no log. 3 de 307 200 contatos não convergiram (3 S3 de bruta, SMA 4, MP2,
posição 9, B1, carga 0,008), e essa comparação contra S3 ficou fora da estatística. Os mapas das sintéticas não
foram guardados. Metadados em `results/parametros.json`.

## 2026-11-17 — Etapa 6: estatística, figuras e relatório

```bash
.venv/bin/python -I codigo/estatistica.py          # recortes.csv, agregado_por_superficie.csv, desfecho_principal.json, exploratorio.csv
.venv/bin/python -I codigo/figuras.py --etapa6     # figuras 2–5 (+ frac_05Sq.csv)
.venv/bin/python -m pytest -q testes/              # 31 passam, inclusive o teste de anonimato
```

Antes de rodar na rodada completa, o código da estatística foi testado no piloto com a saída descartada, para não
olhar o desfecho do piloto. O bootstrap usa `spawn_key` com primeiro elemento 103 (registrado em
`parametros.json`). Verificações extras (`logs/verificacoes_etapa6.log`): `frac_invalidos` = 0 em todas as
medições, o que descarta platôs artificiais por preenchimento de buracos.

**Desfecho principal:** mediana de D = +54,9 % (D − b = +56,0 %), 16 de 16 superfícies positivas, W = 0,
p = 3,05·10⁻⁵ (exato). Resultados descritivos, controle, divergências e limites estão em `results/RELATORIO.md`.

A Etapa 7 (robustez) ainda não foi rodada: o plano deixa abertas a versão do dado, as famílias e o comparador no
espelhamento; perguntado ao autor.

---

## 2026-11-17 — Etapa 7: robustez

Escopo aprovado pelo autor ("Aprovo o escopo"): SMA 5 e MALA 1; SL5 nas duas bandas para malha 128 e espelhamento
512; bruta nas duas bandas para o polinômio de 2ª ordem; S0, S1, 39 S2, 39 S3; três cargas; mesmos 20 recortes.
Sementes `(104, variante, sup, mp, pos, banda, família, k)`.

```bash
nohup .venv/bin/python -I codigo/robustez.py --n-proc 64 > logs/robustez.log 2>&1   # commit 2dd3016, 15:21–15:57
.venv/bin/python -I codigo/analise_robustez.py                                     # results/robustez.csv
```

120 de 120 tarefas; nenhum contato sem convergir; erro do espectro das S3 no máximo 5,3·10⁻⁴. As tarefas com
espelhamento levaram até 2224 s. O `analise_robustez.py` foi commitado pela sessão que iniciou o estudo
(`e5e8ec7`), que também fez push da branch a pedido do autor.

| variante | dado | superfície | banda | p/E* | D base | D variante | Δ pareado (mediana) | D_S3 base → variante | S0/S1 base → variante |
|---|---|---|---|---|---|---|---|---|---|
| espelho512 | F | MALA 1 | B1 | 0.008 | +97.4 % | +111.7 % | +10.0 pp | +42.3 → +47.8 % | +81 → +78 % |
| espelho512 | F | MALA 1 | B1 | 0.016 | +83.5 % | +92.4 % | +6.7 pp | +49.0 → +50.1 % | +59 → +57 % |
| espelho512 | F | MALA 1 | B1 | 0.032 | +70.6 % | +74.1 % | +3.5 pp | +56.1 → +57.1 % | +38 → +35 % |
| espelho512 | F | MALA 1 | B2 | 0.008 | +61.6 % | +72.0 % | +8.6 pp | +33.7 → +36.2 % | +63 → +63 % |
| espelho512 | F | MALA 1 | B2 | 0.016 | +41.2 % | +51.1 % | +5.9 pp | +35.4 → +37.9 % | +41 → +37 % |
| espelho512 | F | MALA 1 | B2 | 0.032 | +39.7 % | +47.6 % | +3.6 pp | +42.9 → +49.2 % | +25 → +20 % |
| espelho512 | F | SMA 5 | B1 | 0.008 | +80.5 % | +101.0 % | +19.9 pp | +85.7 → +109.9 % | +206 → +226 % |
| espelho512 | F | SMA 5 | B1 | 0.016 | +131.3 % | +158.7 % | +22.8 pp | +131.5 → +152.4 % | +217 → +231 % |
| espelho512 | F | SMA 5 | B1 | 0.032 | +177.8 % | +195.0 % | +20.4 pp | +149.6 → +175.9 % | +239 → +251 % |
| espelho512 | F | SMA 5 | B2 | 0.008 | +45.0 % | +61.9 % | +12.8 pp | +49.9 → +61.1 % | +211 → +227 % |
| espelho512 | F | SMA 5 | B2 | 0.016 | +82.8 % | +97.2 % | +12.5 pp | +58.7 → +72.8 % | +251 → +270 % |
| espelho512 | F | SMA 5 | B2 | 0.032 | +118.1 % | +129.2 % | +13.4 pp | +73.3 → +90.6 % | +260 → +274 % |
| malha128 | F | MALA 1 | B1 | 0.008 | +97.4 % | +81.5 % | -19.6 pp | +42.3 → +37.6 % | +81 → +80 % |
| malha128 | F | MALA 1 | B1 | 0.016 | +83.5 % | +61.4 % | -21.9 pp | +49.0 → +39.8 % | +59 → +58 % |
| malha128 | F | MALA 1 | B1 | 0.032 | +70.6 % | +54.0 % | -18.9 pp | +56.1 → +48.0 % | +38 → +34 % |
| malha128 | F | MALA 1 | B2 | 0.008 | +61.6 % | +53.2 % | -8.1 pp | +33.7 → +29.1 % | +63 → +57 % |
| malha128 | F | MALA 1 | B2 | 0.016 | +41.2 % | +36.9 % | -6.6 pp | +35.4 → +33.0 % | +41 → +37 % |
| malha128 | F | MALA 1 | B2 | 0.032 | +39.7 % | +35.8 % | -4.0 pp | +42.9 → +39.5 % | +25 → +22 % |
| malha128 | F | SMA 5 | B1 | 0.008 | +80.5 % | +49.5 % | -38.4 pp | +85.7 → +55.9 % | +206 → +211 % |
| malha128 | F | SMA 5 | B1 | 0.016 | +131.3 % | +92.2 % | -42.0 pp | +131.5 → +88.8 % | +217 → +248 % |
| malha128 | F | SMA 5 | B1 | 0.032 | +177.8 % | +133.2 % | -50.9 pp | +149.6 → +99.8 % | +239 → +272 % |
| malha128 | F | SMA 5 | B2 | 0.008 | +45.0 % | +39.9 % | -7.0 pp | +49.9 → +47.7 % | +211 → +203 % |
| malha128 | F | SMA 5 | B2 | 0.016 | +82.8 % | +74.7 % | -7.9 pp | +58.7 → +54.0 % | +251 → +241 % |
| malha128 | F | SMA 5 | B2 | 0.032 | +118.1 % | +106.7 % | -9.6 pp | +73.3 → +66.8 % | +260 → +246 % |
| polinomio | R | MALA 1 | B1 | 0.008 | +134.0 % | +130.8 % | -0.6 pp | +69.5 → +59.3 % | +47 → +50 % |
| polinomio | R | MALA 1 | B1 | 0.016 | +105.0 % | +104.3 % | -0.1 pp | +57.2 → +54.3 % | +27 → +27 % |
| polinomio | R | MALA 1 | B1 | 0.032 | +70.4 % | +73.3 % | +0.1 pp | +50.3 → +50.2 % | +11 → +11 % |
| polinomio | R | MALA 1 | B2 | 0.008 | +81.3 % | +81.8 % | -1.2 pp | +39.5 → +36.4 % | +38 → +38 % |
| polinomio | R | MALA 1 | B2 | 0.016 | +52.8 % | +53.0 % | -1.2 pp | +32.7 → +34.3 % | +13 → +14 % |
| polinomio | R | MALA 1 | B2 | 0.032 | +28.4 % | +27.8 % | +0.0 pp | +24.5 → +24.6 % | -6 → -4 % |
| polinomio | R | SMA 5 | B1 | 0.008 | +431.9 % | +396.6 % | -14.0 pp | +85.1 → +88.1 % | +474 → +422 % |
| polinomio | R | SMA 5 | B1 | 0.016 | +374.1 % | +361.6 % | -18.5 pp | +87.8 → +96.0 % | +421 → +402 % |
| polinomio | R | SMA 5 | B1 | 0.032 | +339.1 % | +309.8 % | -13.1 pp | +94.3 → +102.8 % | +364 → +362 % |
| polinomio | R | SMA 5 | B2 | 0.008 | +283.6 % | +268.1 % | -13.3 pp | +56.3 → +58.7 % | +526 → +494 % |
| polinomio | R | SMA 5 | B2 | 0.016 | +252.8 % | +232.0 % | -14.9 pp | +58.1 → +60.1 % | +455 → +417 % |
| polinomio | R | SMA 5 | B2 | 0.032 | +218.2 % | +198.8 % | -8.7 pp | +57.9 → +66.7 % | +421 → +381 % |

Resumo no `RELATORIO.md`, seção 6b: a conclusão não muda em nenhuma variante. A malha grossa reduz D em B2 de 9 %
a 14 % (relativo). O espelhamento aumenta D de 4 a 13 pp em B2. O polinômio muda pouco.
