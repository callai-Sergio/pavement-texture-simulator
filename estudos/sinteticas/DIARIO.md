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

2026-11-17: o autor aprovou D1 a D10 sem alteração ("Aprovo D1–D10"). `PLANO_DE_ANALISE.md` marcado como aprovado
em novo commit, ainda sem nenhum cálculo de contato. Segue a Etapa 1.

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
