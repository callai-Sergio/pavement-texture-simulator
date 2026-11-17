# Plano de análise (registro prévio)

Estudo: contato de pavimentos reais × superfícies sintéticas de mesmo espectro. Documento da Etapa 0 de `PLANO.md`,
gravado em commit **antes de qualquer cálculo de contato**. Vale o que está em `PLANO.md`; aqui está a lista fechada
do que será calculado e reportado, mais as escolhas que o plano deixou abertas (seção 9), marcadas **PROPOSTA** até
o autor aprovar na Parada 1. **Aprovadas em 17 Nov 2026 (Parada 1), antes de qualquer cálculo de contato, pela sessão do Claude que iniciou o estudo, com delegação do autor; acréscimos em D4, D6 e D10 (marcados "Acréscimo da Parada 1").**

Versão de partida do código: `main` em `53fdcfc` (simulador 1.5). Dados: `Resultados_v3.5` (privado, fora do git).

## 1. Desfecho principal (único teste confirmatório)

> **Emendas da Parada 2 (17 Nov 2026, aprovadas pelo autor, antes de qualquer contato com dado real).**
> 1ª: o controle mostrou viés de borda de D contra S2 (−1,15 % na combinação principal), suficiente para o teste
> rejeitar sob a hipótese nula; adotou-se S2b como comparador. 2ª: a S2b falhou na validação (portão 3b: viés de
> −2,45 %; com inclinação igualada, −0,70 %). **Decisão final (opção B):** o comparador volta a ser **S2** (espectro
> exato da S0) e o teste passa a ser contra o viés medido no controle, fixado aqui. S2b fica só como diagnóstico do
> controle e não entra no piloto nem na rodada completa. Ver `DIARIO.md`, Etapa 3.

    D = (A_S0 − média(A_S2)) / média(A_S2)
    b = −0,011542   (mediana de D no controle com periodização, F-B2, p/E* = 0,016, 200 repetições, commit f572b43)

- A = fração de área de contato A/A0; S0 = recorte real periodizado; S2 = 39 sintéticas de fases aleatórias.
- Carga p/E* = 0,016; banda B2 (passa-baixa λc = 0,7 mm); dado SL5 (F-B2).
- Um valor por superfície: mediana de D sobre os 20 recortes (5 pontos × 4 recortes).
- Teste: postos sinalizados de Wilcoxon sobre os 16 valores de (mediana de D − b), bilateral, H0: mediana = 0,
  α = 0,05
  (`scipy.stats.wilcoxon`, `alternative="two-sided"`, método exato para n = 16 sem empates nem zeros; se houver,
  o método que o SciPy usar é relatado).
- Relata-se: os 16 valores de D e de D − b, a mediana, o intervalo por bootstrap, a estatística W e o valor-p.
  Diferenças |D − b| abaixo de ~1 % são descritas como indistinguíveis de artefato de borda (a dispersão do viés
  entre os tipos de molde no controle vai de −0,85 % a −1,72 %).
- Descritivo: em cada combinação de dado, banda e carga, D é relatado bruto e menos o viés do controle da mesma
  combinação (`results/controle_vies_D.csv`). Contra S3 o viés do controle também é relatado (+1,4 % em F-B2, 0,016).

Tudo o mais é descritivo: sem correção para comparações múltiplas e sem a palavra "significativo".

## 2. Versões do dado, bandas e cargas (fechadas)

| Código | Dado | Banda | Papel |
|---|---|---|---|
| F-B2 | SL5 | passa-baixa gaussiano ISO 16610-61, λc = 0,7 mm, no mapa inteiro antes de recortar | **principal** |
| F-B1 | SL5 | como está (λ ≈ 0,18–5 mm) | descritivo (ver ressalva, seção 8) |
| R-B2 | bruta | λc = 0,7 mm, idem | descritivo |
| R-B1 | bruta | como está, só plano removido | descritivo, **informativo, não conclusivo** (rebatimento) |

Cargas p/E* = 0,008; 0,016; 0,032 (E = 1, ν = 0,5, E* = 4/3). Nenhuma outra carga, banda ou versão do dado entra.

## 3. Recortes

- 256 × 256 pontos (22,528 mm), passo 0,088 mm, sem sobreposição.
- SL5: faixa central de 256 linhas; 10 posições ao longo da via; usadas as posições 0, 3, 6, 9 (seção 9, D1).
- Bruta: mesmos lugares físicos = índices da SL5 + (57, 57) (confirmado nas 80 medições; ver `DIARIO.md`).
- 16 superfícies × 5 pontos × 4 recortes = 320 por versão do dado, 640 no total. Recorte com valor não finito é
  descartado e listado (nenhum valor não finito nos 160 mapas inspecionados).

## 4. Pré-processamento (igual para todas as famílias)

1. Plano de mínimos quadrados removido.
2. Só na bruta: razão Sq(plano)/Sq(polinômio de 2ª ordem) por recorte, relatada. Se a mediana passar de 1,2: parar
   e avisar antes da Etapa 5. Padrão do estudo = plano; polinômio só na Etapa 7.
3. Periodização de Moisan (periódica + suave), como em `PLANO.md` 3.3. S0 = componente periódica com média zero.
   Relata-se a distribuição da fração de variância que foi para a componente suave.

## 5. Famílias

S0 (1), S1 = −S0 (1), S2 fases aleatórias (39; comparador do desfecho principal), S3 IAAFT 2D (39, até 200 iterações, termina em passo de postos, erro de espectro
`Σ(A − A0)²/ΣA0²` relatado). S4 não é rodada. Contra S3 há viés de borda de +1,4 % no controle (F-B2, carga do
meio); como S3 é descritivo, o viés é relatado junto, sem correção.

## 6. Contato

Meio-espaço elástico periódico, sem atrito e sem adesão, mesmo algoritmo de `src/contato.js` (Polonsky & Keer),
reimplementado em NumPy. Tolerância 1·10⁻⁵ na variação relativa de p, no máximo 3000 iterações, iguais para todas;
cargas em ordem crescente, reaproveitando a solução anterior. Iterações e convergência registradas; caso não
convergido sai da estatística e é listado.

## 7. Lista fechada de grandezas

Por superfície (todas as famílias): Sq; Ssk; Sku; inclinação rms (derivada espectral); espectro radial médio em 32
faixas logarítmicas.

Por superfície e carga (todas as famílias):
1. A/A0;
2. separação média (média da folga);
3. número de manchas e área média por mancha (vizinhança de 4, bordas periódicas ligadas);
4. pressão média e percentil 95 da pressão no contato, divididas por E*;
5. quantil de altura do ponto de contato mais baixo e fração da superfície acima dele;
6. κ = (A/A0)·E*·h′rms/p;
7. iterações e convergência.

Só S0, por carga: Jaccard entre a região de contato e (a) os 20 % mais altos, (b) os 50 % mais altos,
(c) z > 0,5·Sq sobre o plano médio.

Por recorte, banda e carga, contra S2 e contra S3: posto r de S0 entre 40, valor-p empírico `2·min(r, 41 − r)/40`,
D, escore z = (A_S0 − média)/desvio-padrão (ddof = 1). S0 × S1: diferença relativa de A/A0.

Por superfície: mediana de D sobre os 20 recortes, intervalo de 95 % por bootstrap estratificado por ponto de
medição; proporção de recortes fora da faixa (S0 abaixo do mínimo ou acima do máximo das 39).

Entre superfícies (um valor por superfície): desfecho principal (seção 1); D × Ssk oficial (Spearman com intervalo
por bootstrap sobre as 16 superfícies, **exploratório**); D por tipo de superfície, sem teste. Tudo isso nas quatro
combinações de dado e banda e nas três cargas, como descritivo.

## 8. Ressalvas já conhecidas (entram no relatório)

- R-B1: rebatimento da microtextura (prévia por subamostragem 1:8); informativa, não conclusiva.
- **F-B1 também tem rebatimento** (o filtro S do TextureLab é de 0,05 mm, abaixo do Nyquist da prévia, 0,176 mm).
  Estimativa 1D no perfil nativo (`codigo/inspecao_rebatimento.py`): a inclinação rms da prévia difere da de uma
  prévia sem rebatimento de −7,6 % a +14 % em B1 (mediana +4,1 %; na bruta, +4,5 %), e de −1,7 % a +1,3 % em B2.
  Ver seção 9, D2.
- O passa-baixa B2 tem 7,95 pontos por λc (0,7/0,088), não "8 ou mais".
- A SL5 e a bruta diferem de 1 passo nativo (0,011 mm = 1/8 de ponto da prévia) no alinhamento (seção 9, D1).

## 9. Escolhas que o plano deixa abertas — APROVADAS (Parada 1, 17 Nov 2026)

**D1. Posição dos recortes.** Linhas: início em `(ny − 256)//2` da SL5 (ny varia de 323 a 395). Colunas: as 10
posições ocupam 2560 de 2803 colunas (uma medição tem 2815); propõe-se centralizar: início `(nx − 2560)//2 + 256·k`,
k = 0, 3, 6, 9. Bruta: os mesmos índices + 57 em linhas e colunas.

**D2. Status de F-B1.** Propõe-se escrever para F-B1 a mesma ressalva de R-B1 (informativa, não conclusiva), pelo
rebatimento medido. O desfecho principal (F-B2) não muda.

**D3. Faixa do portão da Etapa 3.** O intervalo central de 95 % da binomial(n = 200; 0,05) é 4 a 16 casos
(2 % a 8 %), não 2 % a 9 %. Com 2–9 % (4 a 18 casos) a chance de um teste isolado correto cair fora é 1,5 %; com
2–8 %, 3,3 %. Há 6 testes (2 bandas × 3 cargas), correlacionados entre cargas. **Proposta:** manter 2–9 % como
escrito no plano e relatar as contagens exatas.

**D4. Controle (Etapa 3): versão do dado.** O plano diz "por banda (B1 e B2)". **Proposta:** moldes só da SL5
(F-B1 e F-B2); a bruta usa o mesmo processamento.
*Acréscimo da Parada 1:* rodar o controle **também com moldes da bruta** (R-B1 e R-B2), nas mesmas condições de D5 e
D6. O portão (2–9 %) vale só para F-B1 e F-B2. As taxas da bruta são relatadas à parte; se alguma ficar fora de
2–9 %, os resultados R daquela banda são marcados no relatório como "sem controle de bordas válido". Motivo: a bruta
tem muito mais potência de onda longa; o tratamento de bordas funcionar na SL5 não garante que funcione na bruta.

**D5. Controle: moldes.** Um recorte por tipo (7 tipos: AC, DSHV, ISO, MALA, PA, SMA, WB), fixado antes de qualquer
contato: a superfície de menor número público do tipo (AC 1, DSHV 1, ISO 1, MALA 1, PA 1, SMA 1, WB 1), ponto MP1,
posição k = 0, na mesma banda. As 200 repetições por banda: 29 para os 4 primeiros tipos em ordem alfabética e 28
para os 3 últimos.

**D6. Controle: geração da superfície 512 × 512.** Espectro radial da S0 do molde em anéis de largura 1/(256·0,088
mm), interpolado em log-log na grade 512 × 512 (mesmo passo); abaixo da menor frequência do recorte (λ > 22,5 mm),
patamar no valor do primeiro anel; modo zero nulo. Coeficientes = FFT de ruído branco gaussiano × raiz do espectro
(campo gaussiano verdadeiro, amplitudes não fixas). *Acréscimo da Parada 1:* o relatório diz que o patamar abaixo da
menor frequência do recorte subestima a potência de onda longa em espectros muito vermelhos. Recorte 256 × 256 no canto (0, 0) (o campo é periódico e
estacionário; a posição não importa). Não se aplica de novo o passa-baixa (o espectro do molde já é da banda).
"Sem periodização" (diagnóstico): recorte + plano, sem Moisan, e S2/S3 geradas a partir dele.

**D7. Superfície do piloto (Etapa 4).** **Proposta:** a de Ssk oficial (média de `SL5_Ssk` dos 5 pontos) mais
negativo, por ser o pior caso para o IAAFT e a convergência: **SMA 5** (−2,39). Alternativa: a de Ssk mais próximo
da mediana das 16 (−1,57; SMA 4 e ISO 1 empatam a 0,07).
A rodada completa refaz tudo do zero (o piloto não é reaproveitado).

**D8. Portão de κ do piloto.** **Proposta:** na carga baixa (p/E* = 0,008), mediana de κ sobre todas as S2 do
piloto, em F-B2 e em R-B2 separadamente; as duas em [1,55; 2,6]. As outras cargas são relatadas.

**D9. Testes do solver (Etapa 1), escolhas técnicas.** Comparação com `contato.js`: campo gaussiano 64 × 64 de
espectro em lei de potência, p/E* = 0,008; 0,016; 0,032, tolerância 1·10⁻⁵ nos dois. Hertz: os parâmetros de
`tests/test_contato.py` (n = 128, passo 0,5 mm, R = 50 mm, E = 10 MPa, p = 0,05 MPa). Autoafim: H = 0,8, espectro
∝ q^−2(1+H) entre λ = 8 e 64 malhas e zero fora, três cargas com p/(E*·h′rms) = 0,005; 0,01; 0,02; portão: κ em
[1,55; 2,6] nas três (relatada a variação entre elas como medida de linearidade).

**D10. Estatística, detalhes.** Bootstrap com 10 000 reamostragens, intervalo percentil de 95 %; estratificado =
reamostrar com reposição os 4 recortes dentro de cada um dos 5 pontos. Spearman: 10 000 reamostragens das 16
superfícies. Semente mestra 20261117. `spawn_key` com inteiros: dado (0 SL5, 1 bruta), superfície (índice na ordem
dos nomes públicos), ponto (1–5), posição (0, 3, 6, 9), banda (1, 2), família (2, 3), k (0–38).
*Emenda da Parada 2:* S2b (só no controle, diagnóstico) usa família = 4 no `spawn_key`.
*Acréscimos da Parada 1:* (1) o bootstrap estratificado mantém fixos os 5 pontos, então o intervalo por superfície
não inclui a variação entre pontos de medição; isso é escrito junto do intervalo no relatório. (2) As sementes do
controle (Etapa 3) e do piloto (Etapa 4) usam `spawn_key` com primeiro elemento próprio — 100 = controle,
101 = piloto — registrado em `parametros.json`, para não coincidirem com as da rodada completa (primeiro elemento
= dado, 0 ou 1).

## 10. Portões

| Etapa | Critério |
|---|---|
| 1 | todos os testes do solver passam (comparação com `contato.js`, Hertz 3 %, equilíbrio, κ autoafim, reaproveitamento) |
| 2 | todos os testes de preparo e famílias passam |
| 3 | taxa de S0 falsa fora da faixa das S2 em [2 %; 9 %] em cada banda e carga (D3) — **Parada 2** (passou; viés de D levou à emenda S2b) |
| 3b | validação da S2b no mesmo controle (mesmas S0 falsas): taxa fora da faixa das S2b em [2 %; 9 %] em F-B1 e F-B2, cada carga; **e** o teste principal simulado sob a hipótese nula com os D do controle (F-B2, carga 0,016) rejeita em ≤ 10 % — critério fixado antes de rodar (**falhou**; levou à decisão B) |
| 4 | > 99 % dos contatos convergem; κ das S2 em B2 em [1,55; 2,6] (D8); tempo previsto ≤ 8 h ou proposta de redução — **Parada 3** |
| 4→5 | mediana da razão de forma da bruta ≤ 1,2 |
| 5 | 640 arquivos (menos descartados), falhas listadas |
| 6 | teste de anonimato em tudo que vai para o git (os 80 `arquivo`/`pasta`/`data` do `projeto.json` mais a chave) |

## 11. Figuras e tabelas

Figuras (PDF e PNG): (1) exemplo das famílias S0/S1/S2/S3 com histogramas e espectros, um recorte por banda;
(2) A/A0 × carga para S0 com as faixas de S2 e S3, um painel por tipo; (3) D × Ssk, 16 superfícies, com intervalos;
(4) S0 × S1; (5) fração de altura engajada por carga e tipo, com as linhas dos cortes fixos.

Tabelas: controle (taxas por banda e carga, S2 e S3, com e sem periodização, com intervalo); piloto (tempo,
convergência, κ, erro de espectro S3, variância da componente suave, razão de forma); desfecho principal (16 valores,
W, p); `agregado_por_superficie.csv` (uma linha por dado × banda × carga × superfície, colunas de `PLANO.md` Etapa 6);
casos que falharam ou não convergiram.
