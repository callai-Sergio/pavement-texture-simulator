// i18n_tutorial.js – texto do tutorial (botão "?" no cabeçalho), em PT / EN / DE.
// Cada seção tem título e itens [termo, explicação]; 'aba' liga a seção à aba (o tutorial abre nela).
// Marcas trocadas na hora: {n} = número de pavimentos da página, {iaaft} = trecho sobre o gêmeo IAAFT (só se existir).
"use strict";

Object.assign(TEXTOS, {
  tutorial_botao: { pt: "Tutorial", en: "Tutorial", de: "Anleitung" },
  tutorial_titulo: { pt: "Como usar o simulador", en: "How to use the simulator", de: "So funktioniert der Simulator" },
  notas_botao: { pt: "Versão {v} · O que mudou", en: "Version {v} · What changed", de: "Version {v} · Was sich geändert hat" },
  notas_titulo: { pt: "O que mudou", en: "What changed", de: "Was sich geändert hat" },
  notas_versao: { pt: "Versão {v} · {data}", en: "Version {v} · {data}", de: "Version {v} · {data}" },
  notas_completo: { pt: "Abrir o simulador completo", en: "Open the full simulator", de: "Vollständigen Simulator öffnen" },
  tutorial_fechar: { pt: "Fechar", en: "Close", de: "Schließen" },
  tutorial_indice: { pt: "Ir para", en: "Go to", de: "Springen zu" },
  tutorial_iaaft: {
    pt: " ou com as mesmas alturas (IAAFT, S3)",
    en: " or with the same heights (IAAFT, S3)",
    de: " oder mit denselben Höhen (IAAFT, S3)",
  },
  tutorial_mais: {
    pt: "Como cada modelo funciona e como foi validado:",
    en: "How each model works and how it was validated:",
    de: "Wie jedes Modell funktioniert und wie es validiert wurde:",
  },
});

const TUTORIAL = [
  {
    id: "inicio",
    titulo: { pt: "O que é", en: "What it is", de: "Was es ist" },
    itens: [
      {
        pt: ["O simulador", "Pavimentos reais, medidos com laser, mostrados em 3D, com modelos simples de água, borracha e atrito rodando sobre eles. Serve para comparar pavimentos e entender mecanismos, não para prever a aderência."],
        en: ["The simulator", "Real pavements, measured with a laser, shown in 3D, with simple water, rubber and friction models running on them. It is meant for comparing pavements and understanding mechanisms, not for predicting grip."],
        de: ["Der Simulator", "Reale, mit Laser gemessene Fahrbahnen in 3D, auf denen einfache Modelle für Wasser, Gummi und Reibung laufen. Er dient zum Vergleichen von Belägen und zum Verstehen von Mechanismen, nicht zur Vorhersage der Griffigkeit."],
      },
      {
        pt: ["Como começar", "Escolha o pavimento no topo, gire o 3D com o mouse (ou com o dedo) e passe pelas abas. Os controles de cada aba ficam no painel ao lado do 3D (embaixo, no celular); os resultados aparecem em tabelas e gráficos."],
        en: ["Getting started", "Pick the pavement at the top, rotate the 3D view with the mouse (or a finger) and go through the tabs. Each tab's controls are in the panel next to the 3D view (below it on a phone); results appear in tables and charts."],
        de: ["Erste Schritte", "Oben den Belag wählen, die 3D-Ansicht mit der Maus (oder dem Finger) drehen und die Reiter durchgehen. Die Regler jedes Reiters stehen im Feld neben der 3D-Ansicht (auf dem Handy darunter); Ergebnisse erscheinen in Tabellen und Diagrammen."],
      },
      {
        pt: ["(*) e “suposto”", "Marcam valores que não foram medidos, só escolhidos. Eles mudam o resultado, então vale experimentar alguns."],
        en: ["(*) and “assumed”", "Mark values that were not measured, only chosen. They change the result, so it is worth trying a few."],
        de: ["(*) und „angenommen“", "Kennzeichnen Werte, die nicht gemessen, sondern nur gewählt wurden. Sie verändern das Ergebnis; es lohnt sich, einige auszuprobieren."],
      },
    ],
  },
  {
    id: "dados",
    titulo: { pt: "De onde vêm os dados", en: "Where the data come from", de: "Woher die Daten kommen" },
    itens: [
      {
        pt: ["Medição", "Cada um dos {n} pavimentos foi escaneado a laser em 3D em vários pontos de medição (MP) de um trecho. A página usa um ponto por pavimento: o de MPD mais próximo da mediana do trecho."],
        en: ["Measurement", "Each of the {n} pavements was laser-scanned in 3D at several measurement points (MP) along a section. The page uses one point per pavement: the one whose MPD is closest to the section median."],
        de: ["Messung", "Jeder der {n} Beläge wurde an mehreren Messpunkten (MP) eines Abschnitts mit Laser in 3D gescannt. Die Seite nutzt einen Punkt je Belag: den, dessen MPD dem Median des Abschnitts am nächsten liegt."],
      },
      {
        pt: ["Recorte 3D", "O que se vê é um recorte da superfície medida, com as alturas em mm em relação à média. O tamanho e o passo da malha estão em “Recorte mostrado”. O pêndulo usa também um perfil 2D com resolução mais fina."],
        en: ["3D patch", "What you see is a patch of the measured surface, with heights in mm relative to the mean. Its size and grid spacing are under “Patch shown”. The pendulum also uses a 2D profile at finer resolution."],
        de: ["3D-Ausschnitt", "Zu sehen ist ein Ausschnitt der gemessenen Oberfläche, Höhen in mm relativ zum Mittelwert. Größe und Rasterweite stehen unter „Gezeigter Ausschnitt“. Das Pendel nutzt zusätzlich ein feiner aufgelöstes 2D-Profil."],
      },
      {
        pt: ["Parâmetros oficiais", "MPD, g-factor, Rsk, Sq, Hurst e outros vêm do pipeline TextureLab, calculados na medição inteira em resolução total, não no recorte. Por isso não mudam quando você mexe nos filtros ou nos modelos."],
        en: ["Official parameters", "MPD, g-factor, Rsk, Sq, Hurst and others come from the TextureLab pipeline, computed on the whole scan at full resolution, not on the patch. So they do not change when you move the filters or the models."],
        de: ["Offizielle Kennwerte", "MPD, g-Faktor, Rsk, Sq, Hurst und weitere stammen aus der TextureLab-Pipeline, berechnet an der gesamten Messung in voller Auflösung, nicht am Ausschnitt. Sie ändern sich daher nicht mit Filtern oder Modellen."],
      },
      {
        pt: ["SRT medido", "Resultado do pêndulo britânico medido no trecho (média dos pontos e, quando há, mínimo–máximo). Serve só para comparar com o modelo; não entra como dado dos modelos."],
        en: ["Measured SRT", "Result of the British pendulum measured on the section (mean of the points and, where available, minimum–maximum). It is only used for comparison with the model; it is not an input of the models."],
        de: ["Gemessener SRT", "Ergebnis des britischen Pendels auf dem Abschnitt (Mittel der Punkte und, wo vorhanden, Minimum–Maximum). Dient nur zum Vergleich mit dem Modell; es ist keine Eingabe der Modelle."],
      },
      {
        pt: ["O que é calculado aqui", "Todo o resto (contato, água, pêndulo, atrito, espectros, séries) é calculado no seu navegador, a partir do recorte e dos valores escolhidos nos controles. Nada é enviado para fora."],
        en: ["What is computed here", "Everything else (contact, water, pendulum, friction, spectra, series) is computed in your browser, from the patch and the values chosen in the controls. Nothing is sent anywhere."],
        de: ["Was hier berechnet wird", "Alles andere (Kontakt, Wasser, Pendel, Reibung, Spektren, Serien) wird in Ihrem Browser berechnet, aus dem Ausschnitt und den eingestellten Werten. Nichts wird nach außen gesendet."],
      },
    ],
  },
  {
    id: "topo",
    titulo: { pt: "No topo da página", en: "At the top of the page", de: "Oben auf der Seite" },
    itens: [
      {
        pt: ["Pavimento", "Escolhe a superfície mostrada."],
        en: ["Pavement", "Chooses the surface shown."],
        de: ["Belag", "Wählt die gezeigte Oberfläche."],
      },
      {
        pt: ["Comparar com", "Põe um segundo pavimento lado a lado: A em azul, B em vinho, com a câmera sincronizada e uma coluna para cada um nas tabelas. O botão ⇄ troca os dois."],
        en: ["Compare with", "Puts a second pavement side by side: A in blue, B in wine red, with a synced camera and one column each in the tables. The ⇄ button swaps them."],
        de: ["Vergleichen mit", "Stellt einen zweiten Belag daneben: A in Blau, B in Weinrot, mit gekoppelter Kamera und je einer Spalte in den Tabellen. Die Taste ⇄ tauscht beide."],
      },
      {
        pt: ["Gêmeo sintético", "Uma superfície gerada na página com o mesmo espectro de potência do recorte, com fases aleatórias (gaussiana, S2){iaaft}. Mostra o que a forma dos picos faz além do espectro."],
        en: ["Synthetic twin", "A surface generated in the page with the same power spectrum as the patch, with random phases (Gaussian, S2){iaaft}. It shows what the shape of the peaks does beyond the spectrum."],
        de: ["Synthetischer Zwilling", "Eine in der Seite erzeugte Oberfläche mit demselben Leistungsspektrum wie der Ausschnitt, mit zufälligen Phasen (gaußsch, S2){iaaft}. Zeigt, was die Form der Spitzen über das Spektrum hinaus bewirkt."],
      },
      {
        pt: ["PT · EN · DE", "Idioma da página."],
        en: ["PT · EN · DE", "Page language."],
        de: ["PT · EN · DE", "Sprache der Seite."],
      },
    ],
  },
  {
    id: "superficie", aba: "superficie",
    titulo: { pt: "Aba Superfície", en: "Surface tab", de: "Reiter Oberfläche" },
    itens: [
      {
        pt: ["O que mostra", "O recorte em 3D, colorido pela altura (ou em cinza). A tabela “Os pontos de medição do trecho” traz Sq e Hurst de cada ponto, para ver quanto o trecho varia."],
        en: ["What it shows", "The patch in 3D, coloured by height (or in grey). The table “Measurement points of the section” gives Sq and Hurst of each point, to see how much the section varies."],
        de: ["Was er zeigt", "Den Ausschnitt in 3D, nach Höhe eingefärbt (oder grau). Die Tabelle „Messpunkte des Abschnitts“ zeigt Sq und Hurst jedes Punkts, um die Streuung im Abschnitt zu sehen."],
      },
    ],
  },
  {
    id: "agua", aba: "agua",
    titulo: { pt: "Aba Água", en: "Water tab", de: "Reiter Wasser" },
    itens: [
      {
        pt: ["Enchimento por nível", "Enche o recorte até uma cota. Azul: água ligada à borda, que pode escoar; roxo: água presa. O nível aparece na curva de Abbott. “Mostrar perfil” faz um corte 2D na linha laranja do 3D."],
        en: ["Filling by level", "Fills the patch up to a level. Blue: water connected to the edge, which can run off; purple: trapped water. The level is shown on the Abbott curve. “Show profile” draws a 2D section along the orange line of the 3D view."],
        de: ["Füllen nach Pegel", "Füllt den Ausschnitt bis zu einer Höhe. Blau: mit dem Rand verbundenes Wasser, das abfließen kann; violett: eingeschlossenes Wasser. Der Pegel erscheint auf der Abbott-Kurve. „Profil zeigen“ zeichnet einen 2D-Schnitt entlang der orangen Linie der 3D-Ansicht."],
      },
      {
        pt: ["Outros modos", "Água que sobra depois de escoar (as poças); água sob a borracha (o fluxo num filme fino na folga do contato, pela equação de Reynolds); e aquaplanagem de pneu de carro (velocidade de início pela fórmula de Gallaway, a partir do MPD, da lâmina d'água e do pneu)."],
        en: ["Other modes", "Water left after run-off (the pools); water under the rubber (thin-film flow in the gap of the contact, by the Reynolds equation); and passenger-car hydroplaning (onset speed by the Gallaway formula, from the MPD, the water film and the tyre)."],
        de: ["Weitere Modi", "Restwasser nach dem Abfließen (die Pfützen); Wasser unter dem Gummi (Dünnfilmströmung im Spalt des Kontakts, nach der Reynolds-Gleichung); und Aquaplaning eines Pkw-Reifens (Beginngeschwindigkeit nach Gallaway, aus MPD, Wasserfilm und Reifen)."],
      },
    ],
  },
  {
    id: "borracha", aba: "borracha",
    titulo: { pt: "Aba Borracha", en: "Rubber tab", de: "Reiter Gummi" },
    itens: [
      {
        pt: ["O que mostra", "Um pedaço de borracha, como parte da pegada do pneu, apertado contra a superfície: onde ela toca e com que pressão. Dois modelos: sólido elástico (mais realista) e molas independentes (simples, instantâneo)."],
        en: ["What it shows", "A piece of rubber, like part of the tyre footprint, pressed on the surface: where it touches and with what pressure. Two models: elastic solid (more realistic) and independent springs (simple, instant)."],
        de: ["Was er zeigt", "Ein Stück Gummi, wie ein Teil der Reifenaufstandsfläche, auf die Oberfläche gedrückt: wo es berührt und mit welchem Druck. Zwei Modelle: elastischer Festkörper (realistischer) und unabhängige Federn (einfach, sofort)."],
      },
      {
        pt: ["Pista molhada", "A água sob a pegada carrega parte da carga, e o contato encolhe com a velocidade. Em cada mancha de contato a borracha espreme a água: se o filme fica fino o bastante antes de sair da pegada, o contato fica seco (com aderência)."],
        en: ["Wet road", "Water under the footprint carries part of the load, and the contact shrinks with speed. In each contact patch the rubber squeezes the water out: if the film gets thin enough before it leaves the footprint, the contact is dry (with adhesion)."],
        de: ["Nasse Fahrbahn", "Wasser unter der Aufstandsfläche trägt einen Teil der Last, und der Kontakt schrumpft mit der Geschwindigkeit. In jeder Kontaktfläche presst der Gummi das Wasser heraus: wird der Film dünn genug, bevor er die Aufstandsfläche verlässt, ist der Kontakt trocken (mit Haftung)."],
      },
    ],
  },
  {
    id: "filtros", aba: "filtros",
    titulo: { pt: "Aba Filtros", en: "Filters tab", de: "Reiter Filter" },
    itens: [
      {
        pt: ["O que mostra", "Como um perfil vira MPD, passo a passo (ISO 13473-1); o que os filtros S e L deixam da textura; o espectro em terços de oitava e o espectro de potência."],
        en: ["What it shows", "How a profile becomes MPD, step by step (ISO 13473-1); what the S and L filters leave of the texture; the one-third-octave spectrum and the power spectrum."],
        de: ["Was er zeigt", "Wie aus einem Profil Schritt für Schritt die MPD wird (ISO 13473-1); was die S- und L-Filter von der Textur übrig lassen; das Terzspektrum und das Leistungsspektrum."],
      },
      {
        pt: ["Janela de escala global", "λ mínimo e λ máximo escolhem quais comprimentos de onda entram em todos os modelos (contato, água, pêndulo, atrito). O MPD oficial não muda com ela."],
        en: ["Global scale window", "λ minimum and λ maximum choose which wavelengths enter all models (contact, water, pendulum, friction). The official MPD does not change with it."],
        de: ["Globales Skalenfenster", "λ Minimum und λ Maximum wählen, welche Wellenlängen in alle Modelle eingehen (Kontakt, Wasser, Pendel, Reibung). Die offizielle MPD ändert sich dadurch nicht."],
      },
    ],
  },
  {
    id: "pendulo", aba: "pendulo",
    titulo: { pt: "Aba Pêndulo", en: "Pendulum tab", de: "Reiter Pendel" },
    itens: [
      {
        pt: ["O que mostra", "A sapata de borracha do pêndulo britânico deslizando sobre um perfil real. A borracha é viscoelástica (Zener fracionário, calibrado na tabela de resiliência da norma) e o atrito calculado é o de histerese."],
        en: ["What it shows", "The rubber slider of the British pendulum sliding over a real profile. The rubber is viscoelastic (fractional Zener, calibrated on the resilience table of the standard) and the computed friction is hysteresis friction."],
        de: ["Was er zeigt", "Der Gummigleiter des britischen Pendels gleitet über ein reales Profil. Der Gummi ist viskoelastisch (fraktionales Zener-Modell, an der Rückpralltabelle der Norm kalibriert); berechnet wird die Hysteresereibung."],
      },
      {
        pt: ["Gráficos", "SRT medido × modelo em todos os pavimentos; o caso molhado (filme d'água espremido, modelo de Moore); e a curva IFI (atrito × velocidade a partir do MPD e do SRT)."],
        en: ["Charts", "Measured SRT × model for all pavements; the wet case (squeezed water film, Moore's model); and the IFI curve (friction × speed from MPD and SRT)."],
        de: ["Diagramme", "Gemessener SRT × Modell für alle Beläge; der nasse Fall (ausgepresster Wasserfilm, Modell nach Moore); und die IFI-Kurve (Reibung × Geschwindigkeit aus MPD und SRT)."],
      },
      {
        pt: ["Leitura honesta", "O modelo não prevê o SRT: o erro dele é do tamanho da própria variação do SRT entre pavimentos. Ele mostra mecanismos, por exemplo onde a água fica sob a sapata."],
        en: ["Honest reading", "The model does not predict SRT: its error is as large as the SRT spread between pavements. It shows mechanisms, for example where the water stays under the slider."],
        de: ["Ehrlich gelesen", "Das Modell sagt den SRT nicht vorher: sein Fehler ist so groß wie die Streuung des SRT zwischen den Belägen. Es zeigt Mechanismen, zum Beispiel wo das Wasser unter dem Gleiter bleibt."],
      },
    ],
  },
  {
    id: "atrito", aba: "atrito",
    titulo: { pt: "Aba Atrito (PSD)", en: "Friction (PSD) tab", de: "Reiter Reibung (PSD)" },
    itens: [
      {
        pt: ["O que mostra", "Atrito de histerese pela teoria de Persson, a partir do espectro de potência C(q) da superfície e da borracha da sapata, e quais comprimentos de onda contribuem. No molhado, o efeito da água presa nos vales (selamento). Não validado."],
        en: ["What it shows", "Hysteresis friction by Persson's theory, from the surface power spectrum C(q) and the slider rubber, and which wavelengths contribute. When wet, the effect of water trapped in the valleys (sealing). Not validated."],
        de: ["Was er zeigt", "Hysteresereibung nach Persson aus dem Leistungsspektrum C(q) der Oberfläche und dem Gleitergummi, und welche Wellenlängen beitragen. Bei Nässe die Wirkung des in den Tälern eingeschlossenen Wassers (Abdichtung). Nicht validiert."],
      },
    ],
  },
  {
    id: "series", aba: "series",
    titulo: { pt: "Aba Séries", en: "Series tab", de: "Reiter Serien" },
    itens: [
      {
        pt: ["O que mostra", "Modo avançado: varre um parâmetro (pressão, módulo E da borracha, lâmina d'água…) em todos os pavimentos e dá gráfico, tabela e CSV para baixar. Usa os valores escolhidos nas outras abas."],
        en: ["What it shows", "Advanced mode: sweeps one parameter (pressure, rubber modulus E, water film…) over all pavements and gives a chart, a table and a CSV to download. It uses the values chosen in the other tabs."],
        de: ["Was er zeigt", "Fortgeschrittener Modus: variiert einen Parameter (Druck, Gummimodul E, Wasserfilm…) über alle Beläge und liefert Diagramm, Tabelle und CSV zum Herunterladen. Nutzt die in den anderen Reitern gewählten Werte."],
      },
    ],
  },
  {
    id: "painel",
    titulo: { pt: "No painel ao lado", en: "In the side panel", de: "Im Seitenfeld" },
    itens: [
      {
        pt: ["Exagero vertical", "Aumenta as alturas só no desenho 3D; não muda nenhum cálculo."],
        en: ["Vertical exaggeration", "Enlarges the heights in the 3D drawing only; it changes no calculation."],
        de: ["Überhöhung", "Vergrößert die Höhen nur in der 3D-Darstellung; keine Berechnung ändert sich."],
      },
      {
        pt: ["Incerteza (Monte Carlo)", "Em Água (aquaplanagem), Pêndulo, Atrito e Séries: sorteia a borracha dentro da faixa da norma e os valores supostos em ±15–25 %, e mostra a mediana com a banda de 5 a 95 %. “Desligado” = um cálculo só."],
        en: ["Uncertainty (Monte Carlo)", "In Water (hydroplaning), Pendulum, Friction and Series: draws the rubber within the standard's range and the assumed values within ±15–25 %, and shows the median with the 5–95 % band. “Off” = a single calculation."],
        de: ["Unsicherheit (Monte Carlo)", "In Wasser (Aquaplaning), Pendel, Reibung und Serien: zieht den Gummi im Normbereich und die angenommenen Werte in ±15–25 % und zeigt den Median mit dem Band von 5 bis 95 %. „Aus“ = eine einzige Berechnung."],
      },
    ],
  },
  {
    id: "glossario",
    titulo: { pt: "Glossário", en: "Glossary", de: "Glossar" },
    itens: [
      {
        pt: ["MPD", "Profundidade média do perfil (mm, ISO 13473-1): em cada trecho de 100 mm, a altura do pico mais alto de cada metade acima do nível médio. Mede a macrotextura."],
        en: ["MPD", "Mean profile depth (mm, ISO 13473-1): in each 100 mm segment, the height of the highest peak of each half above the mean level. Measures macrotexture."],
        de: ["MPD", "Mittlere Profiltiefe (mm, ISO 13473-1): in jedem 100-mm-Segment die Höhe der höchsten Spitze jeder Hälfte über dem mittleren Niveau. Misst die Makrotextur."],
      },
      {
        pt: ["Curva de Abbott", "Para cada altura, a fração da área com material acima dela. Mostra quanto espaço há para a água e quanto apoio há para a borracha."],
        en: ["Abbott curve", "For each height, the fraction of the area with material above it. Shows how much room there is for water and how much support for the rubber."],
        de: ["Abbott-Kurve", "Für jede Höhe der Flächenanteil mit Material darüber. Zeigt, wie viel Raum für Wasser und wie viel Auflage für den Gummi vorhanden ist."],
      },
      {
        pt: ["g-factor e Rsk", "Dizem se a textura é “positiva” (picos para cima) ou “negativa” (platôs com vales). Rsk é a assimetria do perfil (negativa = vales); g-factor (ISO 10844) é a % da curva de Abbott no meio entre pico e vale (alto = negativa)."],
        en: ["g-factor and Rsk", "Tell whether the texture is “positive” (peaks pointing up) or “negative” (plateaus with valleys). Rsk is the profile skewness (negative = valleys); g-factor (ISO 10844) is the % of the Abbott curve halfway between peak and valley (high = negative)."],
        de: ["g-Faktor und Rsk", "Zeigen, ob die Textur „positiv“ (Spitzen nach oben) oder „negativ“ (Plateaus mit Tälern) ist. Rsk ist die Schiefe des Profils (negativ = Täler); der g-Faktor (ISO 10844) ist der %-Wert der Abbott-Kurve auf halber Höhe zwischen Spitze und Tal (hoch = negativ)."],
      },
      {
        pt: ["Sq, Ssk, Sku", "Sq: desvio padrão das alturas (rugosidade). Ssk: assimetria das alturas. Sku: curtose (picos ou vales agudos). Prefixo SL5 = superfície filtrada do TextureLab."],
        en: ["Sq, Ssk, Sku", "Sq: standard deviation of the heights (roughness). Ssk: skewness of the heights. Sku: kurtosis (sharp peaks or valleys). Prefix SL5 = TextureLab filtered surface."],
        de: ["Sq, Ssk, Sku", "Sq: Standardabweichung der Höhen (Rauheit). Ssk: Schiefe der Höhen. Sku: Kurtosis (spitze Gipfel oder Täler). Präfix SL5 = gefilterte TextureLab-Oberfläche."],
      },
      {
        pt: ["Espectro de potência C(q), PSD", "Quanto de rugosidade há em cada comprimento de onda λ = 2π/q. O expoente de Hurst (H) vem da inclinação dele e diz como a rugosidade muda com a escala."],
        en: ["Power spectrum C(q), PSD", "How much roughness there is at each wavelength λ = 2π/q. The Hurst exponent (H) comes from its slope and tells how roughness changes with scale."],
        de: ["Leistungsspektrum C(q), PSD", "Wie viel Rauheit bei jeder Wellenlänge λ = 2π/q vorhanden ist. Der Hurst-Exponent (H) folgt aus seiner Steigung und beschreibt, wie sich die Rauheit mit der Skala ändert."],
      },
      {
        pt: ["Filtros S e L", "S tira os comprimentos de onda menores que λ mínimo (detalhe fino, ruído); L tira os maiores que λ máximo (ondulação, inclinação)."],
        en: ["S and L filters", "S removes wavelengths shorter than λ minimum (fine detail, noise); L removes those longer than λ maximum (waviness, tilt)."],
        de: ["S- und L-Filter", "S entfernt Wellenlängen unter λ Minimum (feine Details, Rauschen); L entfernt die über λ Maximum (Welligkeit, Neigung)."],
      },
      {
        pt: ["SRT", "Skid Resistance Tester: valor do pêndulo britânico (EN 13036-4), atrito em baixa velocidade sobre a superfície molhada. Depende muito da microtextura."],
        en: ["SRT", "Skid Resistance Tester: British pendulum value (EN 13036-4), low-speed friction on the wet surface. Depends strongly on microtexture."],
        de: ["SRT", "Skid Resistance Tester: Wert des britischen Pendels (EN 13036-4), Reibung bei niedriger Geschwindigkeit auf nasser Oberfläche. Hängt stark von der Mikrotextur ab."],
      },
      {
        pt: ["IFI", "International Friction Index (PIARC, ASTM E1960): junta uma medida de atrito com a macrotextura (MPD) para estimar o atrito a outras velocidades (F60 e a constante Sp)."],
        en: ["IFI", "International Friction Index (PIARC, ASTM E1960): combines a friction measurement with macrotexture (MPD) to estimate friction at other speeds (F60 and the constant Sp)."],
        de: ["IFI", "International Friction Index (PIARC, ASTM E1960): verbindet eine Reibungsmessung mit der Makrotextur (MPD), um die Reibung bei anderen Geschwindigkeiten abzuschätzen (F60 und die Konstante Sp)."],
      },
      {
        pt: ["Histerese", "Parte do atrito que vem da borracha se deformando sobre os picos e devolvendo menos energia do que recebeu."],
        en: ["Hysteresis", "The part of friction that comes from the rubber deforming over the peaks and returning less energy than it received."],
        de: ["Hysterese", "Der Anteil der Reibung, der entsteht, weil sich der Gummi über den Spitzen verformt und weniger Energie zurückgibt, als er aufgenommen hat."],
      },
      {
        pt: ["Aquaplanagem", "Quando a água começa a levantar o pneu da pista. Aqui, o início pelo critério de Gallaway (10 % de perda de rotação da roda)."],
        en: ["Hydroplaning", "When water starts lifting the tyre off the road. Here, the onset by Gallaway's criterion (10 % loss of wheel spin)."],
        de: ["Aquaplaning", "Wenn Wasser beginnt, den Reifen von der Fahrbahn abzuheben. Hier der Beginn nach dem Kriterium von Gallaway (10 % Verlust an Raddrehung)."],
      },
    ],
  },
];

// Seção do tutorial para reaproveitar num app: inteira, ou só os itens com estes termos (em PT).
function secaoDoTutorial(id, termos) {
  const s = TUTORIAL.find((x) => x.id === id);
  return termos ? { ...s, itens: termos.map((k) => s.itens.find((i) => i.pt[0] === k)) } : s;
}
