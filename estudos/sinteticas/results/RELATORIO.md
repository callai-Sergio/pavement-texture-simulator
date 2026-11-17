# Contato de pavimentos reais × superfícies sintéticas de mesmo espectro — relatório

17 Nov 2026 · branch `estudo/superficies-sinteticas` · rodada completa no commit `cd50189`, estatística e figuras
no `0097bbf`, robustez no `2dd3016` · registro prévio: `PLANO_DE_ANALISE.md` (Etapa 0, com as emendas das Paradas 1 e 2, todas feitas
antes de qualquer contato com dado real) · detalhes e comandos: `DIARIO.md`.

## 1. O que foi feito

Dezesseis superfícies de pavimento (sete tipos), cinco pontos de medição cada, quatro recortes de 256 × 256 pontos
(22,5 mm, passo 0,088 mm) por ponto: 320 recortes por versão do dado. Cada recorte, em duas versões do dado
(SL5 filtrada e bruta) e duas bandas (B1 como está; B2 com passa-baixa gaussiano λc = 0,7 mm), passou por: plano,
periodização de Moisan (S0) e geração de S1 (−S0), 39 S2 (fases aleatórias, espectro exato da S0) e 39 S3 (IAAFT 2D:
mesmo espectro e mesmas alturas). O contato elástico sem atrito (meio-espaço, ν = 0,5) foi resolvido em três cargas,
p/E* = 0,008, 0,016 e 0,032. São 640 tarefas e 307 200 contatos.

## 2. Desfecho principal

D = (A_S0 − média A_S2)/média A_S2, na SL5, em B2 e com p/E* = 0,016, mediana dos 20 recortes por superfície. O
teste é a Wilcoxon (postos sinalizados, bilateral) sobre os 16 valores de D − b, com b = −1,1542 %: o viés de borda
medido no controle e fixado antes de rodar (decisão B).

**Mediana de D = +54,9 %** (D − b: +56,0 %). **As 16 superfícies têm D > 0**, de +18,8 % (WB 1) a +92,6 % (ISO 1),
e todas têm o limite inferior do IC 95 % acima de zero. **W = 0, p = 3,05·10⁻⁵** (exato; é o menor valor-p possível
com n = 16). A superfície real tem, em mediana, ~55 % mais área de contato que superfícies gaussianas com o mesmo
espectro.

| superfície | D (%) | IC 95 % (bootstrap, pontos fixos) | D − b (%) |
|---|---|---|---|
| AC 1 | +62,0 | +56,7 a +71,2 | +63,2 |
| DSHV 1 | +55,8 | +53,7 a +60,6 | +56,9 |
| DSHV 2 | +48,5 | +46,7 a +52,2 | +49,7 |
| ISO 1 | +92,6 | +90,1 a +99,2 | +93,7 |
| ISO 2 | +35,8 | +32,7 a +40,0 | +36,9 |
| ISO 3 | +40,1 | +37,5 a +45,6 | +41,3 |
| ISO 4 | +25,7 | +15,7 a +28,4 | +26,9 |
| MALA 1 | +41,2 | +39,1 a +57,8 | +42,4 |
| PA 1 | +74,8 | +67,1 a +84,1 | +76,0 |
| SMA 1 | +58,2 | +51,6 a +63,5 | +59,3 |
| SMA 2 | +58,7 | +56,4 a +64,8 | +59,9 |
| SMA 3 | +54,0 | +42,5 a +64,5 | +55,2 |
| SMA 4 | +78,2 | +72,5 a +82,8 | +79,4 |
| SMA 5 | +82,8 | +74,0 a +89,7 | +84,0 |
| SMA 6 | +48,8 | +36,5 a +55,6 | +49,9 |
| WB 1 | +18,8 | +14,7 a +26,0 | +19,9 |

O intervalo por superfície vem de um bootstrap que reamostra os recortes **dentro** de cada ponto e mantém os 5
pontos fixos. Por isso ele **não inclui a variação entre pontos de medição** da mesma superfície.

O efeito é cerca de 50 vezes o viés de borda. A decisão B (testar contra b) não muda a conclusão, e o resultado é o
mesmo com b = 0.

## 3. Resultados descritivos (sem teste)

Mediana entre as 16 superfícies (`agregado_por_superficie.csv`; figuras 2 a 5):

| dado | banda | p/E* | D contra S2 | D contra S3 | S0 contra S1 | sup. com D > 0 |
|---|---|---|---|---|---|---|
| SL5 | B2 | 0,008 | +43,2 % | +35,2 % | +139 % | 16 |
| SL5 | B2 | 0,016 | **+54,9 %** | +44,8 % | +128 % | 16 |
| SL5 | B2 | 0,032 | +68,0 % | +42,6 % | +91 % | 16 |
| SL5 | B1 ⁱ | 0,008 | +83,2 % | +80,0 % | +157 % | 16 |
| SL5 | B1 ⁱ | 0,016 | +93,6 % | +88,7 % | +162 % | 16 |
| SL5 | B1 ⁱ | 0,032 | +114 % | +88,0 % | +130 % | 16 |
| bruta | B2 ˢ | 0,008 | +150 % | +43,7 % | +314 % | 16 |
| bruta | B2 ˢ | 0,016 | +116 % | +38,8 % | +260 % | 16 |
| bruta | B2 ˢ | 0,032 | +92,0 % | +27,9 % | +169 % | 16 |
| bruta | B1 ⁱ | 0,008 | +239 % | +67,7 % | +307 % | 16 |
| bruta | B1 ⁱ | 0,016 | +203 % | +69,8 % | +247 % | 16 |
| bruta | B1 ⁱ | 0,032 | +163 % | +62,0 % | +186 % | 16 |

ⁱ informativa, não conclusiva (rebatimento; seção 6). ˢ **sem controle de bordas válido** (seção 5).

**Assimetria das alturas ou arranjo espacial?** As S3 têm o mesmo espectro e **as mesmas alturas** da S0 (Ssk
mediano −1,25 nas duas), mas a S0 ainda tem ~45 % mais contato que elas (SL5 B2, 0,016), com as 16 superfícies
acima. As S3 têm, em mediana, só ~10 % mais contato que as S2 gaussianas (de −7 % a +34 % entre superfícies). Nesta
descrição, **a maior parte da diferença vem do arranjo espacial** (onde ficam picos, platôs e vales), não da
distribuição das alturas. Isso vale em B1 e em B2. Na bruta, D contra S3 cai bem mais que D contra S2 (de +116 % para
+39 % em R-B2): ali a distribuição das alturas pesa mais. Esta é uma leitura descritiva; o IAAFT não testa
isoladamente o arranjo.

**Como o contato da superfície real difere** (SL5 B2, 0,016, medianas):
- menos manchas e maiores: 62 manchas com 0,72 mm² de área média, contra 98 com 0,29 mm² nas S2;
- separação média menor (0,22 mm contra 0,30 mm) e pressão no percentil 95 menor (p95/E* 0,46 contra 0,65);
- κ = (A/A0)·E*·h′rms/p maior: 3,8 na S0 (de 2,8 a 4,9 entre superfícies) contra 2,5 nas S2. Os modelos gaussianos
  (Persson, κ ≈ 1,6; soluções numéricas, ≈ 2) subestimam o contato destes pavimentos, nesta faixa de cargas;
- o contato engaja uma faixa de altura maior: 23 % da superfície fica acima do ponto de contato mais baixo, contra
  14 % nas S2;
- Jaccard da região de contato com os 20 % mais altos: 0,43; com os 50 % mais altos: 0,18; com z > 0,5·Sq: 0,31.

**S0 contra S1 (superfície invertida):** a real tem de 1,9 a 4,1 vezes o contato da invertida (mediana entre superfícies), conforme o dado, a banda
e a carga. Isso é coerente com Ssk < 0 (platôs em cima, vales embaixo). Há exceções pontuais: em algumas combinações, 1 ou 2
superfícies (sobretudo nas cargas média e alta) têm menos contato que a invertida.

**D × Ssk oficial (exploratório; Spearman sobre 16 superfícies, IC por bootstrap):** em SL5 B2 e 0,016, ρ = −0,70
(IC −0,88 a −0,28): quanto mais negativo o Ssk, maior o D. A tendência aparece na maioria das combinações (ρ de −0,45
a −0,77). A exceção é a carga mais baixa na SL5, com ρ de −0,06 em B2 e +0,23 em B1, e IC largos. Contra S3, ρ fica
entre −0,54 e −0,74 em todas as combinações. Como S3 tem o mesmo Ssk de S0, isso sugere que superfícies mais
assimétricas também têm um arranjo espacial mais "favorável ao contato".

**D por tipo (SL5 B2, 0,016, mediana das superfícies do tipo; sem teste):** PA +75 %, AC +62 %, SMA +59 %,
DSHV +52 %, MALA +41 %, ISO +38 %, WB +19 %.

**SL5 contra bruta.** A direção é a mesma em todas as combinações, nas três cargas e nas 16 superfícies (D > 0
sempre). O tamanho é muito maior na bruta, que carrega forma e ondulação (λ > 5 mm). Mas a bruta B2 está sem
controle de bordas válido, e a bruta B1 é só informativa. **A conclusão qualitativa é a mesma com os dois dados; o
número do efeito só se sustenta na SL5.**

## 4. Artefato de borda: o que se mediu

- **Na superfície real, o contato evita a costura periodizada:** a 8 pontos da borda ficam 7,8 % do contato da S0,
  contra 12,1 % nas S2 (a faixa tem 12,1 % da área). Nas S0 falsas do controle o valor é o mesmo (8,0 %): o efeito é
  da periodização, não da superfície. No controle, ele desloca D em ~−1 % (b).
- **D não acompanha a fração de variância que Moisan retira** (Spearman entre recortes, SL5 B2 0,016: −0,10; em
  todas as combinações com S2, entre −0,21 e +0,01). Contra S3 na bruta há ρ ≈ +0,2 a +0,3: é um sinal fraco de que
  parte do D contra S3 na bruta acompanha a parte suave removida, e deve ser lido assim.
- A variância que vai para a parte suave **não é pequena**: mediana de 5,2 % na SL5 (máximo 26,5 %) e de 12,2 % na
  bruta (máximo 41,9 %).

## 5. Controle de falso positivo (Etapa 3)

Gaussiana periódica 512 × 512 com o espectro de um recorte real (um molde por tipo), recortada em 256 × 256 e
processada como os reais; 200 repetições por dado e banda. Proporção de "reais" falsas fora da faixa das 39 S2:

| | 0,008 | 0,016 | 0,032 |
|---|---|---|---|
| SL5 B1 | 4,5 % | 6,0 % | 3,5 % |
| SL5 B2 | 7,0 % | 5,0 % | 4,0 % |
| bruta B1 | 7,0 % | 6,5 % | 6,5 % |
| bruta B2 | **10,0 %** | **10,0 %** | 8,5 % |

O portão (2 % a 9 %, SL5) passa nas 6 combinações. A bruta B2 sai da faixa em duas cargas e fica marcada **sem
controle de bordas válido**. Sem periodização, a taxa vai de 16 % a 99 %. O controle mostrou ainda um viés pequeno
e sistemático de D (−1,15 % em SL5 B2, 0,016; desprezível em SL5 B1; de −0,4 % a −1,3 % na bruta), que motivou as
emendas da Parada 2. Tabelas completas: `controle_taxas.csv`, `controle_vies_D.csv`.

## 6b. Robustez (Etapa 7)

Em SMA 5 (Ssk oficial mais negativo) e MALA 1 (mais próximo de zero), mesmos 20 recortes, as duas bandas, com S1,
39 S2, 39 S3 e as três cargas (`robustez.csv`; commit `2dd3016`; 120 tarefas, nenhum contato sem convergir). Δ =
mediana, entre recortes, da diferença pareada de D (variante − rodada completa), em pontos percentuais.

| variante | dado | superfície | B2, 0,016: D base → variante (Δ) | faixa de Δ em B2 (3 cargas) | faixa de Δ em B1 |
|---|---|---|---|---|---|
| malha 128 × 128 (média de blocos, passo 0,176 mm) | SL5 | SMA 5 | +82,8 → +74,7 % (−7,9 pp) | −7,0 a −9,6 pp | −38 a −51 pp |
| | SL5 | MALA 1 | +41,2 → +36,9 % (−6,6 pp) | −4,0 a −8,1 pp | −19 a −22 pp |
| espelhamento 512 × 512 (sem Moisan) | SL5 | SMA 5 | +82,8 → +97,2 % (+12,5 pp) | +12,5 a +13,4 pp | +20 a +23 pp |
| | SL5 | MALA 1 | +41,2 → +51,1 % (+5,9 pp) | +3,6 a +8,6 pp | +3,5 a +10 pp |
| polinômio de 2ª ordem no lugar do plano | bruta | SMA 5 | +253 → +232 % (−14,9 pp) | −8,7 a −14,9 pp | −13 a −19 pp |
| | bruta | MALA 1 | +52,8 → +53,0 % (−1,2 pp) | 0 a −1,2 pp | −0,6 a +0,1 pp |

- **A conclusão não muda em nenhuma variante:** D continua grande e positivo nas duas superfícies, nas duas bandas e
  nas três cargas. D contra S3 e S0 contra S1 também mantêm sinal e ordem de grandeza.
- **Malha:** com o passo dobrado, D em B2 cai de 9 % a 14 % em termos relativos. Em B1 cai muito mais (de 16 % a 38 %
  relativos), porque B1 depende das ondas curtas que a malha grossa perde. O valor de D depende da resolução; o dado
  não permite ir para uma malha **mais fina** sem regradear os arquivos brutos, então o sentido da mudança para
  malhas finas não foi medido.
- **Bordas:** com espelhamento, D **aumenta** de 4 a 13 pp em B2. É coerente com o viés de Moisan, que puxa D para
  baixo (~−1 % no controle, e o déficit de contato na costura). Mas o espelhamento cria as próprias linhas de
  simetria, e sua borda não foi validada por controle. O número do desfecho com Moisan é, portanto, provavelmente
  conservador.
- **Forma da bruta:** o polinômio muda pouco (MALA 1, ≤ 1,2 pp) ou de 4 % a 6 % em termos relativos (SMA 5, cujo D
  na bruta passa de +200 %).

## 6. O que divergiu do plano, e por quê

1. Formas dos mapas variáveis (323–395 linhas na SL5), alinhamento bruta × SL5 em (57, 57) com 1 ponto nativo de
   diferença (0,011 mm), posição dos recortes centralizada (D1).
2. **F-B1 tratada como informativa** (D2): o filtro S do TextureLab é de 0,05 mm, abaixo do Nyquist da prévia;
   estimativa 1D: a inclinação rms em B1 erra de −8 % a +14 %.
3. Faixa do portão da Etapa 3 mantida em 2 % a 9 %, que cobre 98,5 %, não 95 % (D3).
4. **Testes de Moisan** (Etapa 2): os critérios do plano contradiziam a matemática do método e foram trocados antes
   de qualquer contato real. Ficaram: bordas iguais dão s = 0; conferência com o Teorema 1; razão de saltos de p
   ≤ 0,5·u, que passa nos 1280 recortes.
5. **Controle também com a bruta** (acréscimo D4) e regra "sem controle de bordas válido".
6. **Comparador e teste do desfecho principal** (Parada 2): S2b foi tentada e reprovada na validação (viés de
   −2,45 %); a decisão final foi S2 com teste contra b.
7. IAAFT sempre termina nas 200 iterações (a ordem nunca estabiliza). O erro do espectro chega no máximo a 3,9·10⁻⁴.
8. A rodada rodou na pasta compartilhada `simulador/`, não no worktree próprio planejado depois (a troca não foi
   feita); houve um incidente de branch na Etapa 0, corrigido (`DIARIO.md`).

## 7. Casos que falharam

- Nenhum recorte descartado (nenhum valor não finito).
- 3 de 307 200 contatos não convergiram em 3000 iterações: 3 S3 de um recorte (bruta, SMA 4, MP2, posição 9, B1,
  carga 0,008). A comparação contra S3 desse recorte nessa carga ficou fora da estatística.
- Portão 3b (validação da S2b): falhou; registrado na seção 6.

## 8. O que NÃO foi possível verificar

- **Malha mais fina:** o passo é 0,088 mm e nada abaixo de ~0,18 mm de comprimento de onda foi resolvido. Só se
  testou a malha mais **grossa** (Etapa 7: D em B2 cai de 9 % a 14 % em termos relativos). Uma malha mais fina
  exigiria regradear os arquivos brutos.
- **Rebatimento 2D:** só foi estimado em 1D, num perfil por medição.
- **Robustez só em 2 superfícies** (Etapa 7). O espelhamento não tem controle de falso positivo próprio.
- **O IC por superfície não inclui a variação entre pontos de medição.**
- **O patamar do espectro abaixo da menor frequência do recorte**, usado no controle, subestima a potência de onda
  longa em espectros muito vermelhos (sobretudo na bruta).
- **κ das S2 em SL5 B2** (2,59 no piloto) fica perto do limite superior do portão (2,6): a discretização das manchas
  pequenas pode inflar o A/A0 absoluto. O D é uma razão na mesma malha, o que atenua isso, mas não foi medido.
- **Física fora do modelo:** elasticidade linear, meio-espaço, sem atrito, sem adesão, sem viscoelasticidade, sem
  camada finita.
- As referências marcadas "A CONFERIR" no plano (Moisan 2011; Theiler et al. 1992; Schreiber & Schmitz 1996) não
  foram conferidas em fonte.
- Se esta comparação já foi publicada para pavimentos: a busca de literatura é do autor.
