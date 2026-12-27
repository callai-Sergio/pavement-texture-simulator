// apps/pendulo.js – app Pêndulo SRT: duas guias (Seco e Molhado) sobre a aba do pêndulo, textos próprios, tutorial e notas
// de alteração. O painel está em apps/pendulo.painel.html; os modelos e a aba são os mesmos da página completa.
// Endereço: os da aba Pêndulo (aba_pendulo.js); &agua_p=1 abre na guia Molhado.
"use strict";

Object.assign(TEXTOS, {
  titulo: { pt: "– pêndulo SRT", en: "– SRT pendulum", de: "– SRT-Pendel" },
  aba_seco: { pt: "Seco", en: "Dry", de: "Trocken" },
  aba_molhado: { pt: "Molhado", en: "Wet", de: "Nass" },
  app_seco_explica: {
    pt: "Solte o pêndulo e veja onde a sapata de borracha toca este pavimento. As cores mostram a pressão nos pontos de contato.",
    en: "Release the pendulum and see where the rubber slider touches this pavement. The colours show the pressure at the contact points.",
    de: "Lassen Sie das Pendel los und sehen Sie, wo der Gummigleiter diesen Belag berührt. Die Farben zeigen den Druck an den Kontaktstellen.",
  },
  app_molhado_explica: {
    pt: "Como no ensaio real, há um filme d'água. No 3D, azul-claro é contato que ainda tem filme; amarelo a vermelho é contato que já secou; azul é água nos vales.",
    en: "As in the real test, there is a water film. In 3D, light blue is contact that still has a film; yellow to red is contact that has dried; blue is water in the valleys.",
    de: "Wie im realen Versuch gibt es einen Wasserfilm. In 3D ist Hellblau Kontakt mit verbliebenem Film, Gelb bis Rot bereits trockener Kontakt und Blau Wasser in den Tälern.",
  },
  app_resultado: { pt: "Resultado", en: "Result", de: "Ergebnis" },
  app_avancado: { pt: "Avançado: borracha e perfil", en: "Advanced: rubber and profile", de: "Erweitert: Gummi und Profil" },
  app_sobre: { pt: "Sobre o modelo e os limites", en: "About the model and its limits", de: "Über das Modell und seine Grenzen" },
});

const APP = {
  id: "pendulo", monteCarlo: false, gemeos: false,
  guias: [
    { id: "seco", aba: "pendulo", texto: "aba_seco", ativa: () => !estado.pendulo.agua, ativar: () => definirAgua(false) },
    { id: "molhado", aba: "pendulo", texto: "aba_molhado", ativa: () => estado.pendulo.agua, ativar: () => definirAgua(true) },
  ],
  tutorial: [
    {
      id: "inicio", titulo: secaoDoTutorial("inicio").titulo,
      itens: [
        {
          pt: ["O app", "Mostra o ensaio do pêndulo britânico (SRT) sobre pavimentos reais medidos com laser: onde a sapata toca, quanto da aresta fica em contato e onde a água permanece. Serve para entender mecanismos, não para prever o SRT."],
          en: ["The app", "Shows the British pendulum test (SRT) on real pavements measured with a laser: where the slider touches, how much of its edge is in contact and where the water stays. It is meant for understanding mechanisms, not for predicting SRT."],
          de: ["Die App", "Zeigt den Versuch mit dem britischen Pendel (SRT) auf realen, mit Laser gemessenen Fahrbahnen: wo der Gleiter aufliegt, wie viel seiner Kante Kontakt hat und wo Wasser bleibt. Sie dient zum Verstehen von Mechanismen, nicht zur Vorhersage des SRT."],
        },
        {
          pt: ["Como começar", "Escolha o pavimento no topo, a guia Seco ou Molhado, e toque em “Soltar o pêndulo”. Gire o 3D com o mouse ou com o dedo."],
          en: ["Getting started", "Pick the pavement at the top, the Dry or Wet tab, and press “Release the pendulum”. Rotate the 3D view with the mouse or a finger."],
          de: ["Erste Schritte", "Oben den Belag wählen, dann den Reiter Trocken oder Nass, und auf „Pendel loslassen“ drücken. Die 3D-Ansicht mit der Maus oder dem Finger drehen."],
        },
        ...secaoDoTutorial("inicio", ["(*) e “suposto”"]).itens,
      ],
    },
    {
      id: "seco", titulo: { pt: "Guia Seco", en: "Dry tab", de: "Reiter Trocken" },
      itens: [
        ...secaoDoTutorial("pendulo", ["O que mostra"]).itens,
        {
          pt: ["Gráficos", "A sapata sobre o perfil; a fração da aresta em contato e o atrito de histerese ao longo do percurso; e o SRT medido × modelo em todos os pavimentos."],
          en: ["Charts", "The slider on the profile; the share of the edge in contact and the hysteresis friction along the path; and measured SRT × model for all pavements."],
          de: ["Diagramme", "Der Gleiter auf dem Profil; der Kontaktanteil der Kante und die Hysteresereibung entlang des Weges; und gemessener SRT × Modell für alle Beläge."],
        },
        ...secaoDoTutorial("pendulo", ["Leitura honesta"]).itens,
      ],
    },
    {
      id: "molhado", titulo: { pt: "Guia Molhado", en: "Wet tab", de: "Reiter Nass" },
      itens: [
        {
          pt: ["O que muda", "A borracha precisa espremer o filme d'água para tocar o pavimento. Onde o filme fica mais fino que a microtextura, o contato seca. O gráfico “Filme espremido” mostra isso para cada mancha de contato."],
          en: ["What changes", "The rubber has to squeeze the water film out to touch the pavement. Where the film gets thinner than the microtexture, the contact dries. The “Squeeze film” chart shows this for each contact patch."],
          de: ["Was sich ändert", "Der Gummi muss den Wasserfilm verdrängen, um den Belag zu berühren. Wo der Film dünner als die Mikrotextur wird, trocknet der Kontakt. Das Diagramm „Quetschfilm“ zeigt das für jede Kontaktfläche."],
        },
        {
          pt: ["Dois controles", "A espessura do filme na entrada e a altura da microtextura. Os dois são supostos: o perfil medido não resolve a microtextura, e o resultado depende muito dela."],
          en: ["Two controls", "The film thickness at entry and the microtexture height. Both are assumed: the measured profile does not resolve the microtexture, and the result depends strongly on it."],
          de: ["Zwei Regler", "Die Filmdicke am Eintritt und die Höhe der Mikrotextur. Beide sind angenommen: das gemessene Profil löst die Mikrotextur nicht auf, und das Ergebnis hängt stark von ihr ab."],
        },
      ],
    },
    {
      id: "avancado", titulo: { pt: "Avançado", en: "Advanced", de: "Erweitert" },
      itens: [
        {
          pt: ["Borracha e perfil", "Módulo E, tan δ, modelo viscoelástico, Tg e a janela da sapata. Os valores iniciais seguem a norma e valem para a maioria dos usos."],
          en: ["Rubber and profile", "Modulus E, tan δ, viscoelastic model, Tg and the slider window. The initial values follow the standard and suit most uses."],
          de: ["Gummi und Profil", "Modul E, tan δ, viskoelastisches Modell, Tg und das Gleiterfenster. Die Anfangswerte folgen der Norm und passen für die meisten Zwecke."],
        },
      ],
    },
    secaoDoTutorial("dados", ["Medição", "Recorte 3D", "Parâmetros oficiais", "SRT medido"]),
    secaoDoTutorial("topo", ["Pavimento", "Comparar com", "PT · EN · DE"]),
    secaoDoTutorial("painel", ["Exagero vertical"]),
    secaoDoTutorial("glossario", ["MPD", "g-factor e Rsk", "Sq, Ssk, Sku", "SRT", "Histerese"]),
  ],
  // Notas de alteração do app, da mais nova para a mais antiga; o CHANGELOG.md tem a mesma lista.
  notas: [
    {
      versao: "0.1", data: [2026, 12, 27],
      pt: [
        "Primeira versão do app só do pêndulo SRT, separado do simulador completo. Modelos, pavimentos e números são os mesmos.",
        "Guias Seco e Molhado no lugar da caixa “Superfície molhada”.",
        "No celular, a posição da sapata e “Soltar o pêndulo” ficam logo abaixo do 3D.",
        "Ajustes da borracha e do perfil recolhidos em “Avançado”, com os mesmos valores iniciais.",
        "Tutorial próprio, só com o que o app tem, e links para os outros apps ao lado das guias.",
        "Continuam só no simulador completo: curva IFI, incerteza (Monte Carlo), gêmeo sintético e as abas Superfície, Água, Borracha, Filtros, Atrito e Séries.",
      ],
      en: [
        "First version of the app for the SRT pendulum only, split from the full simulator. Models, pavements and numbers are the same.",
        "Dry and Wet tabs instead of the “Wet surface” checkbox.",
        "On a phone, the slider position and “Release the pendulum” sit right below the 3D view.",
        "Rubber and profile settings folded under “Advanced”, with the same initial values.",
        "Its own tutorial, covering only what the app has, and links to the other apps next to the tabs.",
        "Still only in the full simulator: IFI curve, uncertainty (Monte Carlo), synthetic twin and the Surface, Water, Rubber, Filters, Friction and Series tabs.",
      ],
      de: [
        "Erste Version der App nur für das SRT-Pendel, vom vollständigen Simulator getrennt. Modelle, Beläge und Zahlen sind dieselben.",
        "Reiter Trocken und Nass statt des Kästchens „Nasse Oberfläche“.",
        "Auf dem Handy stehen die Gleiterposition und „Pendel loslassen“ direkt unter der 3D-Ansicht.",
        "Einstellungen zu Gummi und Profil unter „Erweitert“ eingeklappt, mit denselben Anfangswerten.",
        "Eigene Anleitung, nur zu dem, was die App enthält, und Links zu den anderen Apps neben den Reitern.",
        "Weiterhin nur im vollständigen Simulator: IFI-Kurve, Unsicherheit (Monte Carlo), synthetischer Zwilling und die Reiter Oberfläche, Wasser, Gummi, Filter, Reibung und Serien.",
      ],
    },
  ],
};
