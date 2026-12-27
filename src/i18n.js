// i18n.js – textos em PT / EN / DE (mesmos idiomas do visualizador).
"use strict";

const IDIOMAS = ["pt", "en", "de"];

const TEXTOS = {
  borracha_camada_tipo: { pt: "Corpo de borracha", en: "Rubber body", de: "Gummikörper" },
  borracha_camada_meio: { pt: "Meio-espaço (borracha muito espessa)", en: "Half-space (very thick rubber)", de: "Halbraum (sehr dicker Gummi)" },
  borracha_camada_finita: { pt: "(*) Camada finita colada a base rígida", en: "(*) Finite layer bonded to a rigid base", de: "(*) Endliche Schicht auf starrer Unterlage" },
  borracha_camada: { pt: "(*) Espessura da camada (suposto)", en: "(*) Layer thickness (assumed)", de: "(*) Schichtdicke (angenommen)" },
  borracha_r_malha: { pt: "(malha de {d} mm)", en: "({d} mm grid)", de: "({d}-mm-Raster)" },
  borracha_res_titulo: { pt: "Área de contato × resolução", en: "Contact area × resolution", de: "Kontaktfläche × Auflösung" },
  borracha_res_eixo: { pt: "tamanho da malha (mm)", en: "grid size (mm)", de: "Rastergröße (mm)" },
  borracha_res_nota: {
    pt: "O contato refeito com o recorte reduzido a malhas mais grossas. A área de contato real não converge com a resolução: quanto mais fina a malha, menor a área. Por isso toda fração de contato aqui vale para a malha citada. (*) Camada finita: núcleo de camada colada no espaço de Fourier; derivação conferida nos limites (meio-espaço, Winkler, camada incompressível), ideia não validada nestes dados.",
    en: "The contact recomputed with the patch reduced to coarser grids. The real contact area does not converge with resolution: the finer the grid, the smaller the area. So every contact fraction here holds for the quoted grid. (*) Finite layer: bonded-layer kernel in Fourier space; derivation checked in its limits (half-space, Winkler, incompressible layer), idea not validated on these data.",
    de: "Der Kontakt neu berechnet mit dem auf gröbere Raster reduzierten Ausschnitt. Die echte Kontaktfläche konvergiert nicht mit der Auflösung: je feiner das Raster, desto kleiner die Fläche. Daher gilt jeder Kontaktanteil hier für das genannte Raster. (*) Endliche Schicht: Kern der gebundenen Schicht im Fourier-Raum; Herleitung in den Grenzfällen geprüft (Halbraum, Winkler, inkompressible Schicht), an diesen Daten nicht validiert.",
  },
  borracha_agua: { pt: "Pista molhada (água sob o pneu)", en: "Wet road (water under the tyre)", de: "Nasse Fahrbahn (Wasser unter dem Reifen)" },
  borracha_agua_nota: {
    pt: "A água que entra sob a pegada carrega parte da carga, que cresce como (V/Vp)² e chega a 100 % na velocidade de aquaplanagem Vp (Gallaway, pelo MPD, pressão e sulco). O contato real é recalculado com a pressão que sobra, então encolhe com mais água ou mais velocidade. Em cada mancha de contato a borracha espreme o filme (Reynolds, como no pêndulo): se ele fica mais fino que a microtextura (2 µm) antes de a mancha sair da pegada, o contato fica seco, com aderência; se não, fica molhado.",
    en: "Water entering under the footprint carries part of the load, growing as (V/Vp)² and reaching 100 % at the hydroplaning speed Vp (Gallaway, from MPD, pressure and tread). The real contact is recomputed with the remaining pressure, so it shrinks with more water or more speed. In each contact patch the rubber squeezes the film (Reynolds, as in the pendulum): if it gets thinner than the microtexture (2 µm) before the patch leaves the footprint, the contact is dry, with adhesion; otherwise it stays wet.",
    de: "Wasser unter der Aufstandsfläche trägt einen Teil der Last, der wie (V/Vp)² wächst und bei der Aquaplaning-Geschwindigkeit Vp 100 % erreicht (Gallaway, aus MPD, Druck und Profiltiefe). Der echte Kontakt wird mit dem verbleibenden Druck neu berechnet und schrumpft daher mit mehr Wasser oder mehr Geschwindigkeit. In jeder Kontaktfläche presst der Gummi den Film heraus (Reynolds, wie beim Pendel): wird er dünner als die Mikrotextur (2 µm), bevor die Fläche die Aufstandsfläche verlässt, ist der Kontakt trocken, mit Haftung; sonst bleibt er nass.",
  },
  borracha_agua_fora: {
    pt: "Pressão acima da faixa de pneus de carro: a fórmula de aquaplanagem não foi ajustada para pneus de caminhão.",
    en: "Pressure above the passenger-car range: the hydroplaning formula was not fitted for truck tyres.",
    de: "Druck oberhalb des Pkw-Bereichs: die Aquaplaning-Formel wurde nicht für Lkw-Reifen angepasst.",
  },
  borracha_agua_carga: { pt: "água carrega {f} % da carga", en: "water carries {f} % of the load", de: "Wasser trägt {f} % der Last" },
  borracha_agua_titulo: { pt: "Contato × velocidade na pista molhada", en: "Contact × speed on the wet road", de: "Kontakt × Geschwindigkeit auf nasser Fahrbahn" },
  borracha_agua_grafico_nota: {
    pt: "Linha cheia: contato real; tracejada: a parte seca (com aderência). O ponto no zero é a velocidade de aquaplanagem. Curva com o modelo de molas (instantâneo); a tabela usa o modelo escolhido.",
    en: "Solid line: real contact; dashed: the dry part (with adhesion). The dot at zero is the hydroplaning speed. Curve with the spring model (instant); the table uses the chosen model.",
    de: "Volle Linie: echter Kontakt; gestrichelt: der trockene Teil (mit Haftung). Der Punkt bei null ist die Aquaplaning-Geschwindigkeit. Kurve mit dem Federmodell (sofort); die Tabelle nutzt das gewählte Modell.",
  },
  borracha_agua_eixo_x: { pt: "velocidade (km/h)", en: "speed (km/h)", de: "Geschwindigkeit (km/h)" },
  borracha_agua_real: { pt: "contato real", en: "real contact", de: "echter Kontakt" },
  borracha_agua_seco: { pt: "contato seco", en: "dry contact", de: "trockener Kontakt" },
  borracha_agua_molhado: { pt: "contato molhado", en: "wet contact", de: "nasser Kontakt" },
  borracha_agua_vazio: { pt: "água nos vazios", en: "water in the voids", de: "Wasser in den Hohlräumen" },
  borracha_r_agua_carga: { pt: "Carga levada pela água", en: "Load carried by the water", de: "Vom Wasser getragene Last" },
  borracha_r_area_seca: { pt: "Contato seco (com aderência)", en: "Dry contact (with adhesion)", de: "Trockener Kontakt (mit Haftung)" },
  borracha_r_seca_pos: { pt: "Contato seco a {p} % da pegada", en: "Dry contact at {p} % of the footprint", de: "Trockener Kontakt bei {p} % der Aufstandsfläche" },
  borracha_r_selada: { pt: "Vazio selado pela borracha", en: "Void sealed by the rubber", de: "Vom Gummi abgedichteter Hohlraum" },
  borracha_agua_selada: { pt: "água selada", en: "sealed water", de: "eingeschlossenes Wasser" },
  borracha_pos_pegada: { pt: "Posição na pegada (entrada → saída)", en: "Position in the footprint (entry → exit)", de: "Lage in der Aufstandsfläche (Einlauf → Auslauf)" },
  borracha_passar: { pt: "▶ Passar pela pegada", en: "▶ Pass through the footprint", de: "▶ Durch die Aufstandsfläche laufen" },
  borracha_pos_nota: {
    pt: "Zonas de Moore: na entrada todo o contato ainda tem filme d'água; cada mancha seca quando a borracha termina de espremer o filme (t_s), e as largas demoram mais. A linha \"Contato seco (com aderência)\" é a média da passagem. Em roxo, a água selada (Persson): vazios cercados de contato que não chegam à borda do recorte, onde a água fica presa sob a borracha. O recorte se repete na pegada, então a borda conta como saída (estimativa por baixo).",
    en: "Moore's zones: at the entry all contact still carries a water film; each patch dries when the rubber has finished squeezing the film (t_s), and wide patches take longer. The row \"Dry contact (with adhesion)\" is the average over the passage. In purple, sealed water (Persson): voids surrounded by contact that do not reach the edge of the patch, where water stays trapped under the rubber. The patch repeats across the footprint, so the edge counts as an outlet (a lower estimate).",
    de: "Moore-Zonen: am Einlauf trägt der ganze Kontakt noch einen Wasserfilm; jede Kontaktfläche wird trocken, wenn der Gummi den Film ausgepresst hat (t_s), breite Flächen brauchen länger. Die Zeile \"Trockener Kontakt (mit Haftung)\" ist der Mittelwert über den Durchlauf. Violett: eingeschlossenes Wasser (Persson): von Kontakt umgebene Hohlräume, die den Rand des Ausschnitts nicht erreichen und in denen das Wasser unter dem Gummi gefangen bleibt. Der Ausschnitt wiederholt sich in der Aufstandsfläche, daher zählt der Rand als Abfluss (untere Abschätzung).",
  },
  agua_outflow_titulo: { pt: "Ensaio virtual de outflow meter", en: "Virtual outflow meter test", de: "Virtueller Ausflussmesser-Versuch" },
  agua_outflow_anel: { pt: "Largura do anel de borracha (suposto)", en: "Rubber ring width (assumed)", de: "Breite des Gummirings (angenommen)" },
  agua_outflow_carga: { pt: "Nível da água: marca de cima → de baixo (suposto)", en: "Water level: upper → lower mark (assumed)", de: "Wasserstand: obere → untere Marke (angenommen)" },
  agua_r_outflow: { pt: "Tempo de escoamento virtual", en: "Virtual outflow time", de: "Virtuelle Ausflusszeit" },
  agua_outflow_nota: {
    pt: "Um cilindro com anel de borracha na base é cheio de água; o tempo é o do nível cair entre as duas marcas, com a água saindo pela textura sob o anel (princípio da ASTM E2380). Modelo: Reynolds radial com a transmissividade do vazio sob a borracha parada (sem efeito da velocidade), na pressão escolhida acima: t = 12μ·A·ln(r_o/r_i)/(2π·T·ρ·g)·ln(h1/h2). Só filme fino laminar: em textura aberta o escoamento real tem inércia e o tempo real é maior. Dimensões do aparelho supostas (raio interno de 25 mm), a conferir na norma. Não comparado com medições.",
    en: "A cylinder with a rubber ring at its base is filled with water; the time is for the level to fall between the two marks, the water leaving through the texture under the ring (principle of ASTM E2380). Model: radial Reynolds flow with the transmissivity of the void under the rubber at rest (no speed effect), at the pressure chosen above: t = 12μ·A·ln(r_o/r_i)/(2π·T·ρ·g)·ln(h1/h2). Laminar thin film only: in open texture the real flow has inertia and the real time is longer. Device dimensions assumed (25 mm inner radius), to be checked in the standard. Not compared with measurements.",
    de: "Ein Zylinder mit Gummiring am Boden wird mit Wasser gefüllt; die Zeit ist die für das Absinken des Pegels zwischen zwei Marken, das Wasser entweicht durch die Textur unter dem Ring (Prinzip der ASTM E2380). Modell: radiale Reynolds-Strömung mit der Transmissivität des Hohlraums unter dem ruhenden Gummi (ohne Geschwindigkeitseinfluss) beim oben gewählten Druck: t = 12μ·A·ln(r_o/r_i)/(2π·T·ρ·g)·ln(h1/h2). Nur laminarer Dünnfilm: in offener Textur hat die reale Strömung Trägheit, die reale Zeit ist länger. Geräteabmessungen angenommen (25 mm Innenradius), in der Norm zu prüfen. Nicht mit Messungen verglichen.",
  },
  agua_modo_aquaplanagem: { pt: "Aquaplanagem (pneu)", en: "Hydroplaning (tyre)", de: "Aquaplaning (Reifen)" },
  agua_explica_aquaplanagem: {
    pt: "Um pneu de carro roda sobre uma lâmina d'água acima da textura. Quanto mais rápido, mais a água entra sob a pegada, até a roda começar a perder rotação: é o início da aquaplanagem (10 % de perda de rotação). A textura do pavimento (pelo MPD), o sulco e a pressão do pneu aumentam essa velocidade; a lâmina d'água a diminui.",
    en: "A car tyre rolls over a water film above the texture. The faster it goes, the more water gets under the footprint, until the wheel starts to spin down: the hydroplaning onset (10 % spin-down). Pavement texture (from MPD), tread depth and tyre pressure raise that speed; the water film lowers it.",
    de: "Ein Pkw-Reifen rollt über einen Wasserfilm oberhalb der Textur. Je schneller, desto mehr Wasser gelangt unter die Aufstandsfläche, bis das Rad Drehzahl verliert: der Aquaplaning-Beginn (10 % Drehzahlverlust). Textur der Fahrbahn (aus der MPD), Profiltiefe und Reifendruck erhöhen diese Geschwindigkeit; der Wasserfilm senkt sie.",
  },
  aqua_pneu: { pt: "Pneu", en: "Tyre", de: "Reifen" },
  aqua_pneu_novo: { pt: "Carro, pneu novo (8 mm, 2,2 bar)", en: "Car, new tyre (8 mm, 2.2 bar)", de: "Pkw, neuer Reifen (8 mm, 2,2 bar)" },
  aqua_pneu_meio: { pt: "Carro, meio gasto (4 mm, 2,2 bar)", en: "Car, half worn (4 mm, 2.2 bar)", de: "Pkw, halb abgefahren (4 mm, 2,2 bar)" },
  aqua_pneu_limite: { pt: "Carro, no limite legal (1,6 mm, 2,2 bar)", en: "Car, at the legal limit (1.6 mm, 2.2 bar)", de: "Pkw, an der gesetzlichen Grenze (1,6 mm, 2,2 bar)" },
  aqua_pneu_murcho: { pt: "Carro, pressão baixa (4 mm, 1,6 bar)", en: "Car, low pressure (4 mm, 1.6 bar)", de: "Pkw, niedriger Druck (4 mm, 1,6 bar)" },
  aqua_pneu_livre: { pt: "Outro (ajustar abaixo)", en: "Other (set below)", de: "Andere (unten einstellen)" },
  aqua_pressao: { pt: "Pressão do pneu", en: "Tyre pressure", de: "Reifendruck" },
  aqua_sulco: { pt: "Profundidade do sulco", en: "Tread depth", de: "Profiltiefe" },
  aqua_lamina: { pt: "Lâmina d'água acima da textura", en: "Water film above the texture", de: "Wasserfilm über der Textur" },
  aqua_velocidade: { pt: "Velocidade do carro", en: "Car speed", de: "Fahrzeuggeschwindigkeit" },
  aqua_pneu_titulo: { pt: "Pneu sobre a lâmina d'água", en: "Tyre on the water film", de: "Reifen auf dem Wasserfilm" },
  aqua_curva_titulo: { pt: "Início da aquaplanagem × lâmina", en: "Hydroplaning onset × water film", de: "Aquaplaning-Beginn × Wasserfilm" },
  aqua_r_textura: { pt: "Profundidade de textura (ETD)", en: "Texture depth (ETD)", de: "Texturtiefe (ETD)" },
  aqua_r_vp: { pt: "Início da aquaplanagem (10 % de perda de rotação)", en: "Hydroplaning onset (10 % spin-down)", de: "Aquaplaning-Beginn (10 % Drehzahlverlust)" },
  aqua_r_situacao: { pt: "Na velocidade escolhida", en: "At the chosen speed", de: "Bei der gewählten Geschwindigkeit" },
  aqua_adere: { pt: "abaixo do início", en: "below onset", de: "unter dem Beginn" },
  aqua_aquaplana: { pt: "acima do início", en: "above onset", de: "über dem Beginn" },
  aqua_texto_v: { pt: "{v} km/h", en: "{v} km/h", de: "{v} km/h" },
  aqua_texto_vp: { pt: "início da aquaplanagem a {v} ± 8 km/h", en: "hydroplaning onset at {v} ± 8 km/h", de: "Aquaplaning-Beginn bei {v} ± 8 km/h" },
  aqua_texto_pegada: { pt: "pegada sobre a água ≈ {p} % (ilustração)", en: "footprint on water ≈ {p} % (illustration)", de: "Aufstandsfläche auf Wasser ≈ {p} % (Illustration)" },
  aqua_eixo_x: { pt: "lâmina d'água acima da textura (mm)", en: "water film above the texture (mm)", de: "Wasserfilm über der Textur (mm)" },
  aqua_eixo_y: { pt: "km/h", en: "km/h", de: "km/h" },
  aqua_na_banda: { pt: "dentro da banda ±8", en: "within the ±8 band", de: "im ±8-Band" },
  aqua_sem_lamina: { pt: "água dentro da textura, sem lâmina acima", en: "water inside the texture, no film above", de: "Wasser in der Textur, kein Film darüber" },
  aqua_sem_lamina_curto: { pt: "sem lâmina", en: "no film", de: "kein Film" },
  aqua_fonte: { pt: "Lâmina d'água", en: "Water film", de: "Wasserfilm" },
  aqua_fonte_manual: { pt: "Escolher a lâmina", en: "Set the film depth", de: "Filmdicke wählen" },
  aqua_fonte_chuva: { pt: "Calcular pela chuva", en: "Compute from rainfall", de: "Aus dem Regen berechnen" },
  aqua_drenagem: { pt: "Comprimento de drenagem", en: "Drainage path length", de: "Länge des Abflusswegs" },
  aqua_declividade: { pt: "Declividade transversal", en: "Cross slope", de: "Querneigung" },
  aqua_chuva_nota: {
    pt: "Lâmina pela equação de Gallaway et al. (1979): WD = 0,00338·TXD^0,11·L^0,43·I^0,59·(1/S)^0,42 − TXD (pol, pés, pol/h). Cada pavimento tem a sua lâmina, porque ela depende da textura; valor negativo = a água fica dentro da textura.",
    en: "Film depth from the equation of Gallaway et al. (1979): WD = 0.00338·TXD^0.11·L^0.43·I^0.59·(1/S)^0.42 − TXD (in, ft, in/h). Each pavement gets its own film because it depends on texture; a negative value means the water stays inside the texture.",
    de: "Filmdicke nach Gallaway et al. (1979): WD = 0,00338·TXD^0,11·L^0,43·I^0,59·(1/S)^0,42 − TXD (Zoll, Fuß, Zoll/h). Jeder Belag hat seinen eigenen Film, da er von der Textur abhängt; negativer Wert = das Wasser bleibt in der Textur.",
  },
  aqua_r_lamina_chuva: { pt: "Lâmina acima da textura (pela chuva)", en: "Film above the texture (from rainfall)", de: "Film über der Textur (aus dem Regen)" },
  aqua_leg_pavdrn: { pt: "PAVDRN, lâmina fina", en: "PAVDRN, thin film", de: "PAVDRN, dünner Film" },
  aqua_leg_horne: { pt: "NASA/Horne", en: "NASA/Horne", de: "NASA/Horne" },
  aqua_aviso_lamina: {
    pt: "Lâmina abaixo de 2,4 mm: a equação de Gallaway está sendo extrapolada (zona cinza); o PAVDRN usa outro ramo ali (tracejado), que estudos apontam superestimar a velocidade.",
    en: "Film below 2.4 mm: the Gallaway equation is being extrapolated (grey zone); PAVDRN uses another branch there (dashed), which studies found to over-predict the speed.",
    de: "Film unter 2,4 mm: die Gallaway-Gleichung wird extrapoliert (graue Zone); PAVDRN nutzt dort einen anderen Ast (gestrichelt), der laut Studien die Geschwindigkeit überschätzt.",
  },
  aqua_aviso_velocidade: {
    pt: "Velocidade fora da faixa dos ensaios (72–124 km/h): extrapolação.",
    en: "Speed outside the tested range (72–124 km/h): extrapolation.",
    de: "Geschwindigkeit außerhalb des Versuchsbereichs (72–124 km/h): Extrapolation.",
  },
  aqua_aviso_pa: {
    pt: "Asfalto poroso (PA): a água também drena por dentro da camada, o que o modelo ignora; a lâmina real tende a ser menor.",
    en: "Porous asphalt (PA): water also drains inside the layer, which the model ignores; the real film tends to be thinner.",
    de: "Offenporiger Asphalt (PA): das Wasser fließt auch innerhalb der Schicht ab, was das Modell ignoriert; der reale Film ist tendenziell dünner.",
  },
  aqua_limite: {
    pt: "Gallaway et al. (1979, FHWA-RD-79-30): V = SD^0,04·P^0,3·(TD+1)^0,06·A, A = max{10,409/WD^0,06 + 3,507; (28,952/WD^0,06 − 7,817)·TXD^0,14} (mph, psi, 1/32 pol, pol). O resultado é o início da aquaplanagem pelo critério do relatório (10 % de perda de rotação da roda), não a perda total de contato. Banda de ±8 km/h: cerca de 99 % dos pontos do ajuste (r = 0,85). Ensaios com pneus de carro de passeio entre 72 e 124 km/h: não vale para caminhão nem moto. A textura entra só pela profundidade média (ETD = 0,2 + 0,8·MPD, ISO 13473-1; Gallaway mediu com massa de silicone), não pela forma. NASA/Horne (V = 6,36·√p) é de pneus de avião e não depende da água nem da textura. O desenho do pneu é ilustrativo. Nada disto foi comparado com ensaios nestes pavimentos.",
    en: "Gallaway et al. (1979, FHWA-RD-79-30): V = SD^0.04·P^0.3·(TD+1)^0.06·A, A = max{10.409/WD^0.06 + 3.507; (28.952/WD^0.06 − 7.817)·TXD^0.14} (mph, psi, 1/32 in, in). The result is the hydroplaning onset by the report's criterion (10 % wheel spin-down), not total loss of contact. ±8 km/h band: about 99 % of the fitted points (r = 0.85). Tests with passenger-car tyres between 72 and 124 km/h: not valid for trucks or motorcycles. Texture enters only as mean depth (ETD = 0.2 + 0.8·MPD, ISO 13473-1; Gallaway used the silicone putty method), not by its shape. NASA/Horne (V = 6.36·√p) is for aircraft tyres and depends on neither water nor texture. The tyre drawing is illustrative. None of this was compared with tests on these pavements.",
    de: "Gallaway et al. (1979, FHWA-RD-79-30): V = SD^0,04·P^0,3·(TD+1)^0,06·A, A = max{10,409/WD^0,06 + 3,507; (28,952/WD^0,06 − 7,817)·TXD^0,14} (mph, psi, 1/32 Zoll, Zoll). Das Ergebnis ist der Aquaplaning-Beginn nach dem Kriterium des Berichts (10 % Drehzahlverlust), nicht der vollständige Kontaktverlust. ±8-km/h-Band: etwa 99 % der Punkte der Anpassung (r = 0,85). Versuche mit Pkw-Reifen zwischen 72 und 124 km/h: nicht gültig für Lkw oder Motorräder. Die Textur geht nur als mittlere Tiefe ein (ETD = 0,2 + 0,8·MPD, ISO 13473-1; Gallaway nutzte die Silikonkitt-Methode), nicht über ihre Form. NASA/Horne (V = 6,36·√p) gilt für Flugzeugreifen und hängt weder von Wasser noch Textur ab. Die Reifenzeichnung ist eine Illustration. Nichts davon wurde mit Versuchen auf diesen Belägen verglichen.",
  },
  agua_modo_sob_borracha: { pt: "Água sob a borracha (escoamento)", en: "Water under the rubber (flow)", de: "Wasser unter dem Gummi (Strömung)" },
  agua_explica_sob_borracha: {
    pt: "A borracha da aba Borracha está pressionada na textura. A água no vazio que sobra escoa como um filme fino (equação de Reynolds): canais largos e ligados levam quase toda a vazão, bolsões fechados ficam parados.",
    en: "The rubber from the Rubber tab is pressed into the texture. Water in the remaining void flows as a thin film (Reynolds equation): wide, connected channels carry almost all the flow, closed pockets stay still.",
    de: "Der Gummi aus dem Reiter Gummi ist in die Textur gedrückt. Wasser im verbleibenden Hohlraum fließt als dünner Film (Reynolds-Gleichung): breite, verbundene Kanäle tragen fast den ganzen Durchfluss, geschlossene Taschen stehen still.",
  },
  agua_direcao: { pt: "Direção do escoamento (no 3D)", en: "Flow direction (in 3D)", de: "Strömungsrichtung (im 3D)" },
  agua_direcao_x: { pt: "Ao longo da via", en: "Along the road", de: "Längs zur Fahrbahn" },
  agua_direcao_y: { pt: "Através da via", en: "Across the road", de: "Quer zur Fahrbahn" },
  agua_sob_borracha_info: { pt: "Borracha: E = {e} MPa, {m} (aba Borracha).", en: "Rubber: E = {e} MPa, {m} (Rubber tab).", de: "Gummi: E = {e} MPa, {m} (Reiter Gummi)." },
  agua_flui: { pt: "escoa (mais escuro, mais vazão)", en: "flows (darker, more flow)", de: "fließt (dunkler, mehr Durchfluss)" },
  agua_parada: { pt: "quase parada (fresta fina ou bolsão)", en: "almost still (thin slit or pocket)", de: "fast stehend (dünner Spalt oder Tasche)" },
  agua_contato: { pt: "contato", en: "contact", de: "Kontakt" },
  agua_r_heq_x: { pt: "Folga equivalente, ao longo", en: "Equivalent gap, along", de: "Äquivalenter Spalt, längs" },
  agua_r_heq_y: { pt: "Folga equivalente, através", en: "Equivalent gap, across", de: "Äquivalenter Spalt, quer" },
  agua_r_anis: { pt: "Razão ao longo ÷ através", en: "Ratio along ÷ across", de: "Verhältnis längs ÷ quer" },
  agua_r_vazio_sob: { pt: "Vazio sob a borracha", en: "Void under the rubber", de: "Hohlraum unter dem Gummi" },
  agua_r_parada: { pt: "Parte do vazio quase parada", en: "Share of void almost still", de: "Fast stehender Anteil des Hohlraums" },
  agua_r_contato: { pt: "Contato real", en: "Real contact", de: "Realer Kontakt" },
  agua_limite_sob: {
    pt: "Folga equivalente: a fresta uniforme que deixaria passar a mesma água com o mesmo gradiente de pressão (placas paralelas: vazão ∝ h³). Validado contra soluções exatas (placas, faixas em série e em paralelo). Malha de ≈ 0,4 × 0,5 mm e célula periódica; sem inércia, sem borracha se deformando pela água, sem microtextura abaixo da malha.",
    en: "Equivalent gap: the uniform slit that would pass the same water under the same pressure gradient (parallel plates: flow ∝ h³). Validated against exact solutions (plates, strips in series and in parallel). ≈ 0.4 × 0.5 mm grid and periodic cell; no inertia, no rubber deforming under the water, no microtexture below the grid.",
    de: "Äquivalenter Spalt: der gleichmäßige Spalt, der bei gleichem Druckgefälle gleich viel Wasser durchließe (Parallelplatten: Durchfluss ∝ h³). Geprüft an exakten Lösungen (Platten, Streifen in Reihe und parallel). Raster ≈ 0,4 × 0,5 mm, periodische Zelle; ohne Trägheit, ohne Verformung des Gummis durch das Wasser, ohne Mikrotextur unter dem Raster.",
  },
  titulo: { pt: "– simulação visual", en: "– visual simulation", de: "– visuelle Simulation" },
  pavimento: { pt: "Pavimento", en: "Pavement", de: "Fahrbahnbelag" },
  comparar: { pt: "Comparar com", en: "Compare with", de: "Vergleichen mit" },
  sint_grupo: { pt: "Mesmo espectro do pavimento escolhido", en: "Same spectrum as the chosen pavement", de: "Gleiches Spektrum wie der gewählte Belag" },
  sint_opcao_S2: { pt: "Gêmeo sintético: gaussiano", en: "Synthetic twin: Gaussian", de: "Synthetischer Zwilling: gaußsch" },
  sint_opcao_S3: { pt: "Gêmeo sintético: IAAFT (mesmas alturas)", en: "Synthetic twin: IAAFT (same heights)", de: "Synthetischer Zwilling: IAAFT (gleiche Höhen)" },
  sint_curto_S2: { pt: "sint. gaussiana", en: "synth. Gaussian", de: "synth. Gauß" },
  sint_curto_S3: { pt: "sint. IAAFT", en: "synth. IAAFT", de: "synth. IAAFT" },
  sint_gerando_S2: { pt: "Gerando o gêmeo sintético gaussiano de {a}…", en: "Generating the Gaussian synthetic twin of {a}…", de: "Erzeuge den gaußschen synthetischen Zwilling von {a} …" },
  sint_gerando_S3: { pt: "Gerando o gêmeo sintético IAAFT de {a} (alguns segundos)…", en: "Generating the IAAFT synthetic twin of {a} (a few seconds)…",
    de: "Erzeuge den IAAFT-Zwilling von {a} (einige Sekunden) …" },
  sint_nota_S2: {
    pt: "{b} foi gerada aqui a partir do recorte de {a}: o mesmo espectro de potência (da componente periódica de Moisan) com fases aleatórias. É gaussiana: a assimetria (Ssk ≈ 0) e a forma dos picos e vales se perdem. Parâmetros: Sq, SF Sq e Hurst são os de {a} (mesmo espectro); Ssk, Sku, Sk, Spk, Svk, Rsk e g-factor são calculados nela, como no TextureLab, com o Sq oficial de {a} (gaussiana: Ssk ≈ 0, Sku ≈ 3, g ≈ 50 %); o MPD é o oficial de {a} vezes a razão entre os MPD dos dois recortes; os perfis da aba Filtros são linhas do recorte (passo 0,176 mm). No estudo com as 16 superfícies (p/E* = 0,016), a real teve em mediana ~55 % mais área de contato que a gaussiana de mesmo espectro.",
    en: "{b} was generated here from the patch of {a}: the same power spectrum (of the Moisan periodic component) with random phases. It is Gaussian: the skewness (Ssk ≈ 0) and the shape of the peaks and valleys are lost. Parameters: Sq, SF Sq and Hurst are those of {a} (same spectrum); Ssk, Sku, Sk, Spk, Svk, Rsk and g-factor are computed on it, as TextureLab does, at the official Sq of {a} (Gaussian: Ssk ≈ 0, Sku ≈ 3, g ≈ 50 %); MPD is the official one of {a} times the ratio of the two patches' MPD; the profiles in the Filters tab are rows of the patch (0.176 mm spacing). In the study of all 16 surfaces (p/E* = 0.016), the real surface had a median of ~55 % more contact area than the Gaussian one with the same spectrum.",
    de: "{b} wurde hier aus dem Ausschnitt von {a} erzeugt: dasselbe Leistungsspektrum (der periodischen Komponente nach Moisan) mit zufälligen Phasen. Sie ist gaußsch: die Schiefe (Ssk ≈ 0) und die Form der Spitzen und Täler gehen verloren. Parameter: Sq, SF Sq und Hurst sind die von {a} (gleiches Spektrum); Ssk, Sku, Sk, Spk, Svk, Rsk und g-Faktor werden an ihr berechnet, wie im TextureLab, mit dem offiziellen Sq von {a} (gaußsch: Ssk ≈ 0, Sku ≈ 3, g ≈ 50 %); der MPD ist der offizielle von {a} mal dem Verhältnis der MPD beider Ausschnitte; die Profile im Reiter Filter sind Zeilen des Ausschnitts (Abstand 0,176 mm). In der Studie mit allen 16 Oberflächen (p/E* = 0,016) hatte die reale Oberfläche im Median ~55 % mehr Kontaktfläche als die gaußsche mit gleichem Spektrum.",
  },
  sint_nota_S3: {
    pt: "{b} foi gerada aqui a partir do recorte de {a} por IAAFT ({it} iterações, {s} s): exatamente as mesmas alturas e quase o mesmo espectro ({erro} % de desvio no |FFT|); mudam a forma e a posição dos picos. Parâmetros: os de altura e de espectro são os de {a} (mesmas alturas, mesmo espectro); só o MPD muda: o oficial de {a} vezes a razão entre os MPD dos dois recortes; os perfis da aba Filtros são linhas do recorte (passo 0,176 mm). No estudo com as 16 superfícies (p/E* = 0,016), a real teve em mediana ~45 % mais área de contato que a IAAFT.",
    en: "{b} was generated here from the patch of {a} by IAAFT ({it} iterations, {s} s): exactly the same heights and almost the same spectrum ({erro} % deviation in |FFT|); the shape and position of the peaks change. Parameters: the height and spectrum ones are those of {a} (same heights, same spectrum); only MPD changes: the official one of {a} times the ratio of the two patches' MPD; the profiles in the Filters tab are rows of the patch (0.176 mm spacing). In the study of all 16 surfaces (p/E* = 0.016), the real surface had a median of ~45 % more contact area than the IAAFT one.",
    de: "{b} wurde hier aus dem Ausschnitt von {a} per IAAFT erzeugt ({it} Iterationen, {s} s): genau dieselben Höhen und fast dasselbe Spektrum ({erro} % Abweichung in |FFT|); Form und Lage der Spitzen ändern sich. Parameter: die Höhen- und Spektrumparameter sind die von {a} (gleiche Höhen, gleiches Spektrum); nur der MPD ändert sich: der offizielle von {a} mal dem Verhältnis der MPD beider Ausschnitte; die Profile im Reiter Filter sind Zeilen des Ausschnitts (Abstand 0,176 mm). In der Studie mit allen 16 Oberflächen (p/E* = 0,016) hatte die reale Oberfläche im Median ~45 % mehr Kontaktfläche als die IAAFT-Oberfläche.",
  },
  trocar: {
    pt: "Trocar os dois pavimentos (os gráficos mostram o primeiro)", en: "Swap the two pavements (the plots show the first one)",
    de: "Die beiden Beläge tauschen (die Diagramme zeigen den ersten)",
  },
  agua_intensidade: { pt: "Intensidade da chuva", en: "Rain intensity", de: "Regenintensität" },
  agua_r_tempo: { pt: "Tempo de chuva até esta lâmina", en: "Rain time to reach this depth", de: "Regendauer bis zu dieser Wassertiefe" },
  agua_r_tempo_retida: { pt: "Tempo de chuva até saturar (encher as bacias)", en: "Rain time to saturation (basins full)", de: "Regendauer bis zur Sättigung (Mulden voll)" },
  agua_r_tempo_cheia: {
    pt: "Tempo de chuva até encher a textura (água no topo dos picos)", en: "Rain time to fill the texture (water at the peak tops)",
    de: "Regendauer bis die Textur voll ist (Wasser auf Höhe der Spitzen)",
  },
  agua_tempo_nota: {
    pt: "Tempo = lâmina média ÷ intensidade da chuva, supondo que toda a chuva fica no pavimento (sem escoar, infiltrar nem evaporar): é o tempo mínimo. Textura cheia: nível no quantil 99,5 % das alturas. Referência: 2 mm/h chuva fraca, 10 forte, 50 temporal.",
    en: "Time = mean water depth ÷ rain intensity, assuming all the rain stays on the pavement (no run-off, infiltration or evaporation): it is the minimum time. Texture full: level at the 99.5 % height quantile. For reference: 2 mm/h light rain, 10 heavy, 50 downpour.",
    de: "Zeit = mittlere Wassertiefe ÷ Regenintensität, unter der Annahme, dass der gesamte Regen auf der Fahrbahn bleibt (kein Abfluss, keine Versickerung, keine Verdunstung): die Mindestzeit. Textur voll: Pegel am 99,5-%-Quantil der Höhen. Zum Vergleich: 2 mm/h leichter Regen, 10 stark, 50 Wolkenbruch.",
  },
  aba_superficie: { pt: "Superfície", en: "Surface", de: "Oberfläche" },
  aba_agua: { pt: "Água", en: "Water", de: "Wasser" },
  aba_borracha: { pt: "Borracha", en: "Rubber", de: "Gummi" },
  aba_filtros: { pt: "Filtros", en: "Filters", de: "Filter" },
  aba_pendulo: { pt: "Pêndulo", en: "Pendulum", de: "Pendel" },
  em_breve: { pt: "Próxima etapa", en: "Next stage", de: "Nächste Stufe" },
  visualizacao: { pt: "Visualização", en: "View", de: "Ansicht" },
  exagero: { pt: "Exagero vertical", en: "Vertical exaggeration", de: "Überhöhung" },
  cor: { pt: "Cor", en: "Colour", de: "Farbe" },
  cor_altura: { pt: "Por altura", en: "By height", de: "Nach Höhe" },
  cor_cinza: { pt: "Cinza", en: "Grey", de: "Grau" },
  reiniciar_vista: { pt: "Reiniciar vista", en: "Reset view", de: "Ansicht zurücksetzen" },
  altura_mm: { pt: "altura (mm)", en: "height (mm)", de: "Höhe (mm)" },
  dica_toque: {
    pt: "Um dedo: girar · Dois dedos: mover e zoom · Toque duplo: vista inicial",
    en: "One finger: rotate · Two fingers: pan and zoom · Double tap: reset view",
    de: "Ein Finger: drehen · Zwei Finger: verschieben und zoomen · Doppeltippen: Ausgangsansicht",
  },
  dica_mouse: {
    pt: "Arrastar: girar · Shift + arrastar: mover · Roda: zoom",
    en: "Drag: rotate · Shift + drag: pan · Wheel: zoom",
    de: "Ziehen: drehen · Umschalt + Ziehen: verschieben · Mausrad: Zoom",
  },
  sem_webgl: {
    pt: "Este navegador não tem WebGL 2 ativo, então a vista 3D não pode ser mostrada.",
    en: "This browser has no WebGL 2 enabled, so the 3D view cannot be shown.",
    de: "In diesem Browser ist WebGL 2 nicht aktiv; die 3D-Ansicht kann nicht angezeigt werden.",
  },
  recorte: { pt: "Recorte mostrado", en: "Patch shown", de: "Gezeigter Ausschnitt" },
  recorte_info: {
    pt: "{cx} × {cy} mm da superfície {cadeia}, passo {passo} mm ({nx} × {ny} pontos). Alturas em relação à média.",
    en: "{cx} × {cy} mm of the {cadeia} surface, spacing {passo} mm ({nx} × {ny} points). Heights relative to the mean.",
    de: "{cx} × {cy} mm der {cadeia}-Oberfläche, Raster {passo} mm ({nx} × {ny} Punkte). Höhen relativ zum Mittelwert.",
  },
  parametros: { pt: "Parâmetros oficiais", en: "Official parameters", de: "Offizielle Kennwerte" },
  mc_titulo: { pt: "Incerteza (Monte Carlo)", en: "Uncertainty (Monte Carlo)", de: "Unsicherheit (Monte Carlo)" },
  mc_n: { pt: "Número de sorteios", en: "Number of draws", de: "Anzahl der Ziehungen" },
  mc_desligado: { pt: "desligado", en: "off", de: "aus" },
  mc_nota: {
    pt: "Banda = variação permitida pela norma da sapata + suposições. E e tan δ da sapata são sorteados de forma uniforme nas faixas normativas; os parâmetros supostos (filme d'água, microtextura, pressão do pneu), em ±25 % ou ±15 % do valor escolhido. As tabelas mostram a mediana e [5 % – 95 %], e o intervalo dos cantos da faixa. Semente fixa. A banda não inclui o erro do próprio modelo nem a dependência suposta da borracha com a frequência.",
    en: "Band = variation allowed by the slider standard + assumptions. Slider E and tan δ are drawn uniformly within the normative ranges; the assumed parameters (water film, microtexture, tyre pressure) within ±25 % or ±15 % of the chosen value. Tables show the median and [5 % – 95 %], and the interval of the range corners. Fixed seed. The band does not include the error of the model itself nor the assumed frequency dependence of the rubber.",
    de: "Band = von der Gleiternorm erlaubte Streuung + Annahmen. E und tan δ des Gleiters werden gleichverteilt in den normativen Bereichen gezogen; die angenommenen Parameter (Wasserfilm, Mikrotextur, Reifendruck) in ±25 % bzw. ±15 % des gewählten Werts. Die Tabellen zeigen den Median und [5 % – 95 %] sowie das Intervall der Bereichsecken. Fester Startwert. Das Band enthält weder den Fehler des Modells selbst noch die angenommene Frequenzabhängigkeit des Gummis.",
  },
  mc_r_banda: { pt: "mediana [5 % – 95 %]", en: "median [5 % – 95 %]", de: "Median [5 % – 95 %]" },
  mc_r_cantos: { pt: "cantos da faixa", en: "range corners", de: "Bereichsecken" },
  mc_r_vp: { pt: "Início com a pressão em ±15 % (suposto)", en: "Onset with pressure within ±15 % (assumed)", de: "Beginn mit Druck in ±15 % (angenommen)" },
  mps_titulo: { pt: "Os pontos de medição do trecho", en: "Measurement points of the section", de: "Messpunkte des Abschnitts" },
  mps_nota: {
    pt: "Sq (mm) da superfície SL5 inteira de cada ponto e expoente de Hurst oficial do TextureLab (H_macro: espectro 1D no sentido da via, sem filtro, λ de 0,5 a 20 mm). ◄ é o ponto mostrado em 3D. Mostra a variação dentro do trecho.",
    en: "Sq (mm) of the whole SL5 surface of each point and the official TextureLab Hurst exponent (H_macro: 1D spectrum along the road, unfiltered, λ from 0.5 to 20 mm). ◄ is the point shown in 3D. Shows the variation within the section.",
    de: "Sq (mm) der gesamten SL5-Oberfläche jedes Punkts und der offizielle Hurst-Exponent von TextureLab (H_macro: 1D-Spektrum in Fahrtrichtung, ungefiltert, λ von 0,5 bis 20 mm). ◄ ist der in 3D gezeigte Punkt. Zeigt die Streuung innerhalb des Abschnitts.",
  },
  parametros_nota: {
    pt: "Calculados pelo pipeline na medição inteira e em resolução total, não no recorte.",
    en: "Computed by the pipeline on the whole scan at full resolution, not on the patch.",
    de: "Von der Pipeline an der gesamten Messung in voller Auflösung berechnet, nicht am Ausschnitt.",
  },
  medicao_info: {
    pt: "Ponto de medição {mp}",
    en: "Measurement point {mp}",
    de: "Messpunkt {mp}",
  },
  rodape: {
    pt: "Projeto {projeto} · núcleo {versao} · {n} superfícies · um ponto de medição por superfície (MPD mais próximo da mediana)",
    en: "Project {projeto} · core {versao} · {n} surfaces · one measurement point per surface (MPD closest to the median)",
    de: "Projekt {projeto} · Kern {versao} · {n} Oberflächen · ein Messpunkt je Oberfläche (MPD am nächsten am Median)",
  },
  outros_apps: { pt: "Outros apps:", en: "Other apps:", de: "Andere Apps:" },
  outros_pendulo: { pt: "Pêndulo SRT", en: "SRT pendulum", de: "SRT-Pendel" },
  outros_agua: { pt: "Água no pavimento", en: "Water on the pavement", de: "Wasser auf der Fahrbahn" },
  outros_completo: { pt: "Simulador completo", en: "Full simulator", de: "Vollständiger Simulator" },
  agua_modo: { pt: "Modo", en: "Mode", de: "Modus" },
  agua_modo_nivel: { pt: "Enchimento por nível", en: "Filling by level", de: "Füllen nach Pegel" },
  agua_modo_retida: { pt: "Água retida após escoar", en: "Water retained after run-off", de: "Restwasser nach Abfluss" },
  agua_explica_nivel: {
    pt: "A água tem a mesma cota em todo o recorte. Poças que alcançam a borda podem escoar; as outras ficam presas.",
    en: "The water has the same level over the whole patch. Pools that reach the edge can run off; the others are trapped.",
    de: "Das Wasser hat im ganzen Ausschnitt denselben Pegel. Pfützen mit Verbindung zum Rand können abfließen; die übrigen sind eingeschlossen.",
  },
  agua_explica_retida: {
    pt: "O que sobra depois de a água escoar pelas bordas: cada bacia fechada fica cheia até o seu ponto de transbordo.",
    en: "What is left after the water has run off over the edges: each closed basin stays full up to its spill point.",
    de: "Was bleibt, nachdem das Wasser über die Ränder abgeflossen ist: jede geschlossene Mulde bleibt bis zu ihrem Überlaufpunkt gefüllt.",
  },
  agua_nivel: { pt: "Nível da água", en: "Water level", de: "Wasserpegel" },
  agua_chuva: { pt: "▶ Encher (chuva)", en: "▶ Fill (rain)", de: "▶ Füllen (Regen)" },
  agua_pausar: { pt: "❚❚ Pausar", en: "❚❚ Pause", de: "❚❚ Pause" },
  agua_ligada: { pt: "liga à borda", en: "reaches the edge", de: "bis zum Rand" },
  agua_presa: { pt: "presa em bacia", en: "trapped in a basin", de: "in Mulde eingeschlossen" },
  agua_seca: { pt: "seco", en: "dry", de: "trocken" },
  agua_perfil: { pt: "Mostrar perfil (corte)", en: "Show profile (section)", de: "Profil zeigen (Schnitt)" },
  agua_perfil_titulo: { pt: "Perfil: água sobre o pavimento", en: "Profile: water on the pavement", de: "Profil: Wasser auf der Fahrbahn" },
  agua_perfil_nivel: { pt: "nível {v} mm", en: "level {v} mm", de: "Pegel {v} mm" },
  agua_perfil_molhado: { pt: "molhado nesta linha: {p} %", en: "wet on this line: {p} %", de: "nass auf dieser Linie: {p} %" },
  agua_perfil_nota: {
    pt: "O corte segue a linha laranja no 3D (sentido x). A cor vem da análise em 2D do recorte inteiro: uma bacia pode aparecer azul no corte porque escoa até a borda por fora desta linha.",
    en: "The section follows the orange line in the 3D view (x direction). The colour comes from the 2D analysis of the whole patch: a basin may look blue in the section because it drains to the edge outside this line.",
    de: "Der Schnitt folgt der orangefarbenen Linie in der 3D-Ansicht (x-Richtung). Die Farbe stammt aus der 2D-Analyse des ganzen Ausschnitts: eine Mulde kann im Schnitt blau erscheinen, weil sie außerhalb dieser Linie zum Rand abfließt.",
  },
  agua_r_lamina: { pt: "Lâmina média", en: "Mean water depth", de: "Mittlere Wassertiefe" },
  agua_r_molhada: { pt: "Área molhada", en: "Wet area", de: "Benetzte Fläche" },
  agua_r_seca: { pt: "Área seca", en: "Dry area", de: "Trockene Fläche" },
  agua_r_presa: { pt: "Água presa em bacias", en: "Water trapped in basins", de: "In Mulden eingeschlossen" },
  agua_r_presa_vol: { pt: "Parte do volume presa", en: "Share of volume trapped", de: "Eingeschlossener Volumenanteil" },
  agua_r_prof: { pt: "Profundidade máxima", en: "Maximum depth", de: "Maximale Tiefe" },
  agua_abbott: { pt: "Nível na curva de Abbott", en: "Level on the Abbott curve", de: "Pegel auf der Abbott-Kurve" },
  agua_abbott_nota: {
    pt: "Curva do recorte. A área azul é a lâmina média; onde o nível corta a curva lê-se a área seca.",
    en: "Curve of the patch. The blue area is the mean water depth; where the level crosses the curve you read the dry area.",
    de: "Kurve des Ausschnitts. Die blaue Fläche ist die mittlere Wassertiefe; am Schnittpunkt von Pegel und Kurve liest man die trockene Fläche ab.",
  },
  agua_eixo_x: { pt: "fração de material (%)", en: "material ratio (%)", de: "Materialanteil (%)" },
  agua_limite: {
    pt: "Modelo ilustrativo: estático, sem velocidade de escoamento, sem drenagem pelos poros e sem inclinação da pista. O recorte é estreito (cerca de 30 mm), então quase toda poça grande alcança a borda.",
    en: "Illustrative model: static, no flow velocity, no drainage through pores and no road slope. The patch is narrow (about 30 mm), so almost every large pool reaches the edge.",
    de: "Anschauungsmodell: statisch, ohne Fließgeschwindigkeit, ohne Entwässerung durch Poren und ohne Fahrbahnneigung. Der Ausschnitt ist schmal (etwa 30 mm), daher erreicht fast jede große Pfütze den Rand.",
  },
  pressao_mpa: { pt: "pressão (MPa)", en: "pressure (MPa)", de: "Druck (MPa)" },
  borracha_explica: {
    pt: "Um bloco de borracha lisa é pressionado contra o recorte, como um pedaço da pegada do pneu. A pressão média sobre a pegada é a pressão de enchimento. A borracha é um sólido elástico: o que um pico afunda desloca também a borracha ao redor.",
    en: "A flat block of rubber is pressed onto the patch, like a piece of the tyre footprint. The mean pressure over the footprint is the inflation pressure. The rubber is an elastic solid: what a peak pushes in also moves the rubber around it.",
    de: "Ein ebener Gummiblock wird auf den Ausschnitt gedrückt, wie ein Stück der Reifenaufstandsfläche. Der mittlere Druck über der Aufstandsfläche ist der Fülldruck. Der Gummi ist ein elastischer Festkörper: was eine Spitze eindrückt, verschiebt auch den Gummi in der Umgebung.",
  },
  borracha_preset: { pt: "Veículo", en: "Vehicle", de: "Fahrzeug" },
  borracha_preset_carro: { pt: "Carro de passeio (4 kN, 2,2 bar)", en: "Passenger car (4 kN, 2.2 bar)", de: "Pkw (4 kN, 2,2 bar)" },
  borracha_preset_caminhao: { pt: "Caminhão, por roda (30 kN, 8 bar)", en: "Truck, per wheel (30 kN, 8 bar)", de: "Lkw, je Rad (30 kN, 8 bar)" },
  borracha_preset_livre: { pt: "Livre", en: "Custom", de: "Frei" },
  borracha_pressao: { pt: "Pressão do pneu", en: "Tyre pressure", de: "Reifendruck" },
  borracha_kn: { pt: "Carga por roda", en: "Load per wheel", de: "Last je Rad" },
  borracha_e: { pt: "Módulo E da borracha", en: "Rubber modulus E", de: "Gummimodul E" },
  borracha_e_nota: {
    pt: "Borracha de pneu: cerca de 5–10 MPa (mais rígida em alta frequência); a do pêndulo SRT, 3–5 MPa. Poisson 0,5.",
    en: "Tyre rubber: about 5–10 MPa (stiffer at high frequency); SRT pendulum rubber 3–5 MPa. Poisson 0.5.",
    de: "Reifengummi: etwa 5–10 MPa (steifer bei hoher Frequenz); SRT-Pendelgummi 3–5 MPa. Querkontraktion 0,5.",
  },
  borracha_modelo: { pt: "Modelo de contato", en: "Contact model", de: "Kontaktmodell" },
  borracha_modelo_solido: { pt: "Sólido elástico (realista)", en: "Elastic solid (realistic)", de: "Elastischer Festkörper (realistisch)" },
  borracha_modelo_winkler: { pt: "Molas independentes (simples)", en: "Independent springs (simple)", de: "Unabhängige Federn (einfach)" },
  borracha_calculando: { pt: "calculando… {n} iterações", en: "computing… {n} iterations", de: "rechne… {n} Iterationen" },
  borracha_convergiu: { pt: "resolvido em {n} iterações", en: "solved in {n} iterations", de: "gelöst in {n} Iterationen" },
  borracha_pneu_titulo: { pt: "Pneu e pegada", en: "Tyre and footprint", de: "Reifen und Aufstandsfläche" },
  borracha_corte_titulo: { pt: "Corte: borracha sobre o pavimento", en: "Section: rubber on the pavement", de: "Schnitt: Gummi auf der Fahrbahn" },
  borracha_corte_pos: { pt: "posição do corte", en: "section position", de: "Schnittlage" },
  borracha_vista: { pt: "Mostrar", en: "Show", de: "Anzeigen" },
  borracha_vista_pavimento: { pt: "Pavimento com as áreas de contato", en: "Pavement with the contact patches", de: "Fahrbahn mit den Kontaktflächen" },
  borracha_vista_borracha: { pt: "Face inferior da borracha", en: "Underside of the rubber", de: "Unterseite des Gummis" },
  borracha_carregar: { pt: "▶ Aumentar a pressão de 0 a 1 MPa", en: "▶ Raise the pressure from 0 to 1 MPa", de: "▶ Druck von 0 auf 1 MPa erhöhen" },
  borracha_r_pegada: { pt: "Pegada nominal (F ÷ p)", en: "Nominal footprint (F ÷ p)", de: "Nominelle Aufstandsfläche (F ÷ p)" },
  borracha_r_area: { pt: "Contato real, fração da pegada", en: "Real contact, share of footprint", de: "Realer Kontakt, Anteil der Fläche" },
  borracha_r_area_cm2: { pt: "Contato real, área", en: "Real contact, area", de: "Realer Kontakt, Fläche" },
  borracha_r_winkler: { pt: "Molas independentes dariam", en: "Independent springs would give", de: "Unabhängige Federn ergäben" },
  borracha_r_pen_max: { pt: "Penetração máxima", en: "Maximum penetration", de: "Maximale Eindringtiefe" },
  borracha_r_p_contato: { pt: "Pressão média no contato", en: "Mean pressure in contact", de: "Mittlerer Druck im Kontakt" },
  borracha_r_p_max: { pt: "Pressão máxima", en: "Maximum pressure", de: "Maximaler Druck" },
  borracha_r_vazio: { pt: "Vazio sob a borracha", en: "Void under the rubber", de: "Hohlraum unter dem Gummi" },
  borracha_abbott: { pt: "Face da borracha na curva de Abbott", en: "Rubber face on the Abbott curve", de: "Gummifläche auf der Abbott-Kurve" },
  borracha_abbott_nota: {
    pt: "A linha é a cota da face da borracha (corpo rígido). Onde cruza a curva lê-se a área de contato do modelo de molas; no sólido elástico a área é menor, porque a face se deforma.",
    en: "The line is the height of the rubber face (rigid-body position). Where it crosses the curve you read the contact area of the spring model; with the elastic solid the area is smaller, because the face deforms.",
    de: "Die Linie ist die Höhe der Gummifläche (Starrkörperlage). Am Schnittpunkt mit der Kurve liest man die Kontaktfläche des Federmodells ab; beim elastischen Festkörper ist sie kleiner, weil sich die Fläche verformt.",
  },
  borracha_pneu_f: { pt: "F = {f} kN", en: "F = {f} kN", de: "F = {f} kN" },
  borracha_pneu_l: { pt: "L = {l} mm", en: "L = {l} mm", de: "L = {l} mm" },
  borracha_pneu_a: { pt: "pegada {a} cm² ({w} × {l} mm)", en: "footprint {a} cm² ({w} × {l} mm)", de: "Fläche {a} cm² ({w} × {l} mm)" },
  borracha_pneu_real: { pt: "toca de fato: {r} % ≈ {ar} cm²", en: "actually touching: {r} % ≈ {ar} cm²", de: "tatsächlich Kontakt: {r} % ≈ {ar} cm²" },
  borracha_pneu_corta: { pt: "pegada maior que o quadro", en: "footprint larger than the frame", de: "Fläche größer als der Ausschnitt" },
  borracha_corte_escala: { pt: "escala vertical ×{v}", en: "vertical scale ×{v}", de: "Höhenmaßstab ×{v}" },
  borracha_corte_borracha: { pt: "borracha, E = {e} MPa", en: "rubber, E = {e} MPa", de: "Gummi, E = {e} MPa" },
  borracha_corte_pavimento: { pt: "pavimento", en: "pavement", de: "Fahrbahn" },
  borracha_limite: {
    pt: "Modelo didático: o recorte (≈ 100 × 32 mm, malha de 0,4–0,5 mm) é uma amostra da pegada sob a pressão do pneu e se repete nas bordas. Sem atrito, viscoelasticidade nem borracha do desenho do pneu. A microtextura menor que a malha não entra: o contato real seria ainda menor. Serve para comparar pressão, rigidez e pavimentos, não para prever a aderência.",
    en: "Teaching model: the patch (≈ 100 × 32 mm, 0.4–0.5 mm grid) is a sample of the footprint under the tyre pressure and repeats at its edges. No friction, viscoelasticity or tread pattern. Microtexture finer than the grid is not included: the real contact would be smaller still. It is meant to compare pressure, stiffness and pavements, not to predict grip.",
    de: "Lehrmodell: Der Ausschnitt (≈ 100 × 32 mm, Raster 0,4–0,5 mm) ist eine Probe der Aufstandsfläche unter dem Reifendruck und wiederholt sich an den Rändern. Ohne Reibung, Viskoelastizität und Profil. Mikrotextur feiner als das Raster fehlt: der reale Kontakt wäre noch kleiner. Zum Vergleich von Druck, Steifigkeit und Fahrbahnen, nicht zur Vorhersage der Griffigkeit.",
  },
  p_MPD: { pt: "MPD", en: "MPD", de: "MPD" },
  p_g_factor_media: { pt: "g-factor (perfil)", en: "g-factor (profile)", de: "g-Faktor (Profil)" },
  p_perfil_Rsk_media: { pt: "Rsk (perfil)", en: "Rsk (profile)", de: "Rsk (Profil)" },
  p_H_macro: { pt: "Hurst macro", en: "Hurst macro", de: "Hurst Makro" },
};

// Unidade de cada parâmetro oficial (o rótulo vem de TEXTOS["p_" + chave] ou da própria chave).
const UNIDADES = {
  MPD: "mm", g_factor_media: "%", perfil_Rsk_media: "", SL5_Sq: "mm", SL5_Ssk: "", SL5_Sku: "",
  SL5_Sk: "mm", SL5_Spk: "mm", SL5_Svk: "mm", SF_Sq: "mm", H_macro: "",
};

let idiomaAtual = "pt";

function t(chave, valores) {
  const item = TEXTOS[chave];
  let s = item ? (item[idiomaAtual] || item.pt) : chave;
  if (valores) for (const k in valores) s = s.split("{" + k + "}").join(valores[k]);
  return s;
}

function num(v, casas) {
  if (v === null || v === undefined || !isFinite(v)) return "–";
  return v.toLocaleString(idiomaAtual, { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

// Pressão de pneu em MPa com o equivalente em psi (1 MPa = 145,038 psi), ex.: "0,25 MPa (36 psi)".
function pressaoPneu(MPa) {
  return num(MPa, 2) + " MPa (" + num(MPa * 145.0377, 0) + " psi)";
}

function idiomaInicial() {
  let l = new URLSearchParams(location.search).get("lang");
  if (!l) { try { l = localStorage.getItem("texturelab-sim-lang"); } catch (e) { /* sem armazenamento */ } }
  if (!l) l = (navigator.language || "pt").slice(0, 2).toLowerCase();
  return IDIOMAS.includes(l) ? l : "en";
}

function definirIdioma(l) {
  idiomaAtual = IDIOMAS.includes(l) ? l : "en";
  document.documentElement.lang = idiomaAtual;
  try { localStorage.setItem("texturelab-sim-lang", idiomaAtual); } catch (e) { /* sem armazenamento */ }
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
}
