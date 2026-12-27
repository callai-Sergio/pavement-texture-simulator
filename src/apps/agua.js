// apps/agua.js – app Água no pavimento: três guias na ordem em que a água age (Chuva e poças, Sob o pneu, Aquaplanagem),
// sobre as abas Água e Borracha da página completa. O painel está em apps/agua.painel.html.
// Pneu, lâmina d'água e velocidade são escolhidos uma vez e valem para as guias Sob o pneu e Aquaplanagem.
// Endereço: os das abas Água e Borracha (aba_agua.js, aba_borracha.js); &aba=borracha abre em Sob o pneu.
"use strict";

Object.assign(TEXTOS, {
  titulo: { pt: "– água no pavimento", en: "– water on the pavement", de: "– Wasser auf der Fahrbahn" },
  aba_chuva: { pt: "Chuva e poças", en: "Rain and puddles", de: "Regen und Pfützen" },
  aba_pneu: { pt: "Sob o pneu", en: "Under the tyre", de: "Unter dem Reifen" },
  aba_aquaplanagem: { pt: "Aquaplanagem", en: "Hydroplaning", de: "Aquaplaning" },
  app_ver: { pt: "O que ver", en: "What to see", de: "Was zeigen" },
  app_vista_contato: { pt: "Contato na pista molhada", en: "Contact on the wet road", de: "Kontakt auf nasser Fahrbahn" },
  app_vista_escoamento: { pt: "Escoamento (borracha parada)", en: "Flow (rubber at rest)", de: "Strömung (ruhender Gummi)" },
  app_contato_explica: {
    pt: "Um pedaço da pegada do pneu passa sobre a água. Amarelo a vermelho é contato que já secou; azul-claro é contato que ainda tem filme; azul é água que pode escapar; roxo é água selada pela borracha.",
    en: "A piece of the tyre footprint rolls over the water. Yellow to red is contact that has dried; light blue is contact that still has a film; blue is water that can escape; purple is water sealed by the rubber.",
    de: "Ein Stück der Reifenaufstandsfläche rollt über das Wasser. Gelb bis Rot ist bereits trockener Kontakt, Hellblau Kontakt mit verbliebenem Film, Blau Wasser, das entweichen kann, und Violett vom Gummi eingeschlossenes Wasser.",
  },
  app_pneu: { pt: "Pneu e água na pista", en: "Tyre and water on the road", de: "Reifen und Wasser auf der Fahrbahn" },
  app_pneu_nota: {
    pt: "Os mesmos valores valem em “Sob o pneu” e em “Aquaplanagem”.",
    en: "The same values apply in “Under the tyre” and in “Hydroplaning”.",
    de: "Dieselben Werte gelten in „Unter dem Reifen“ und in „Aquaplaning“.",
  },
  app_resultado: { pt: "Resultado", en: "Result", de: "Ergebnis" },
  app_aviso: {
    pt: "Modelo ilustrativo: nada aqui foi comparado com medições nestes pavimentos.",
    en: "Illustrative model: nothing here has been compared with measurements on these pavements.",
    de: "Anschauungsmodell: Nichts davon wurde mit Messungen auf diesen Belägen verglichen.",
  },
  app_avancado: { pt: "Avançado: carga e borracha", en: "Advanced: load and rubber", de: "Erweitert: Last und Gummi" },
  app_sobre: { pt: "Sobre o modelo e os limites", en: "About the model and its limits", de: "Über das Modell und seine Grenzen" },
  // No app não há aba Borracha: estes dois textos deixam de citá-la.
  agua_explica_sob_borracha: {
    pt: "A borracha está parada e pressionada na textura. A água no vazio que sobra escoa como um filme fino (equação de Reynolds): canais largos e ligados levam quase toda a vazão, bolsões fechados ficam parados.",
    en: "The rubber is at rest, pressed into the texture. Water in the remaining void flows as a thin film (Reynolds equation): wide, connected channels carry almost all the flow, closed pockets stay still.",
    de: "Der Gummi ruht und ist in die Textur gedrückt. Wasser im verbleibenden Hohlraum fließt als dünner Film (Reynolds-Gleichung): breite, verbundene Kanäle tragen fast den ganzen Durchfluss, geschlossene Taschen stehen still.",
  },
  agua_sob_borracha_info: {
    pt: "Borracha: E = {e} MPa, {m} (em “Avançado”).", en: "Rubber: E = {e} MPa, {m} (under “Advanced”).", de: "Gummi: E = {e} MPa, {m} (unter „Erweitert“).",
  },
});

let modoDaChuva = "nivel", vistaDoPneu = "contato";                    // o que cada guia mostrava por último
const noPneu = () => estado.aba === "borracha" || estado.agua.modo === "sob_borracha";
const naChuva = () => !noPneu() && estado.agua.modo !== "aquaplanagem";

const APP = {
  id: "agua", monteCarlo: false, gemeos: false,
  guias: [
    { id: "chuva", aba: "agua", texto: "aba_chuva", ativa: naChuva, ativar: () => { estado.agua.modo = modoDaChuva; } },
    {
      id: "pneu", aba: () => (vistaDoPneu === "contato" ? "borracha" : "agua"), texto: "aba_pneu", ativa: noPneu,
      ativar: () => { estado.agua.modo = vistaDoPneu === "contato" ? modoDaChuva : "sob_borracha"; },
    },
    {
      id: "aquaplanagem", aba: "agua", texto: "aba_aquaplanagem", ativa: () => !noPneu() && !naChuva(),
      ativar: () => { estado.agua.modo = "aquaplanagem"; },
    },
  ],

  // Um só pneu: a borracha passa a ler e a mudar os valores da aquaplanagem, dentro da faixa dos controles.
  preparar() {
    const bo = estado.borracha, q = estado.aqua, limitar = (v, a, b) => Math.min(Math.max(v, a), b);
    const ligar = (nome, ler, mudar) => Object.defineProperty(bo, nome, { get: ler, set: mudar, enumerable: true });
    const doPneu = (campo, v) => { if (Math.abs(v - q[campo]) > 1e-9) { q[campo] = v; q.pneu = "livre"; } };
    ligar("pressao", () => q.pressao_bar / 10, (v) => doPneu("pressao_bar", limitar(v * 10, 1.2, 3.5)));
    ligar("sulco", () => q.sulco_mm, (v) => doPneu("sulco_mm", limitar(v, 0, 10)));
    ligar("lamina", () => q.lamina_mm, (v) => { q.lamina_mm = limitar(v, 0.5, 10); });
    ligar("v", () => q.v_kmh, (v) => { q.v_kmh = limitar(v, 20, 160); });
    q.lamina_mm = 2.5;                                                 // começa dentro da faixa dos ensaios de Gallaway
    bo.laminaDe = laminaAqua;                                          // também a lâmina calculada pela chuva
    bo.agua = true;                                                    // aqui o pneu está sempre na pista molhada
    delete PNEUS.caminhao;                                             // Gallaway não vale para caminhão
    Object.assign(el("agua-pressao"), { min: 0.12, max: 0.35 });
    ouvir("app-vista", "change", (ev) => {
      vistaDoPneu = ev.target.value;
      const guia = guiaAtual();
      pararAnimacoes(); guia.ativar(); mostrarAba(guia.aba());
    });
  },
  textos() {
    const escoamento = estado.aba === "agua" && estado.agua.modo === "sob_borracha";
    if (naChuva()) modoDaChuva = estado.agua.modo;
    if (noPneu()) vistaDoPneu = escoamento ? "escoamento" : "contato";
    textosDoPneuNaAgua();
    el("app-vista").value = vistaDoPneu;
    el("app-outflow-nota").hidden = !escoamento;
    el("app-pneu").hidden = el("app-velocidade").hidden = naChuva() || escoamento;
  },

  tutorial: [
    {
      id: "inicio", titulo: secaoDoTutorial("inicio").titulo,
      itens: [
        {
          pt: ["O app", "Mostra o que a água faz em pavimentos reais medidos com laser, em três passos: a chuva enche a textura, o pneu espreme a água e, com velocidade, a água levanta o pneu. Serve para entender e comparar, não para prever a segurança de uma pista."],
          en: ["The app", "Shows what water does on real pavements measured with a laser, in three steps: rain fills the texture, the tyre squeezes the water out and, with speed, the water lifts the tyre. It is meant for understanding and comparing, not for predicting the safety of a road."],
          de: ["Die App", "Zeigt, was Wasser auf realen, mit Laser gemessenen Fahrbahnen macht, in drei Schritten: Regen füllt die Textur, der Reifen presst das Wasser heraus, und mit der Geschwindigkeit hebt das Wasser den Reifen an. Sie dient zum Verstehen und Vergleichen, nicht zur Vorhersage der Sicherheit einer Straße."],
        },
        {
          pt: ["Como começar", "Escolha o pavimento no topo e siga as guias da esquerda para a direita. Gire o 3D com o mouse ou com o dedo."],
          en: ["Getting started", "Pick the pavement at the top and follow the tabs from left to right. Rotate the 3D view with the mouse or a finger."],
          de: ["Erste Schritte", "Oben den Belag wählen und den Reitern von links nach rechts folgen. Die 3D-Ansicht mit der Maus oder dem Finger drehen."],
        },
        ...secaoDoTutorial("inicio", ["(*) e “suposto”"]).itens,
      ],
    },
    {
      id: "chuva", titulo: { pt: "Guia Chuva e poças", en: "Rain and puddles tab", de: "Reiter Regen und Pfützen" },
      itens: [
        ...secaoDoTutorial("agua", ["Enchimento por nível"]).itens,
        {
          pt: ["Água retida", "O que sobra depois de a água escoar pelas bordas: as poças. O tempo de chuva diz em quanto tempo essa água se junta, sem contar o que escoa."],
          en: ["Retained water", "What is left after the water has run off the edges: the puddles. The rain time tells how long it takes to collect that water, not counting run-off."],
          de: ["Restwasser", "Was nach dem Abfließen über die Ränder bleibt: die Pfützen. Die Regendauer sagt, wie lange es dauert, bis sich dieses Wasser sammelt, ohne den Abfluss."],
        },
      ],
    },
    {
      id: "pneu", titulo: { pt: "Guia Sob o pneu", en: "Under the tyre tab", de: "Reiter Unter dem Reifen" },
      itens: [
        ...secaoDoTutorial("borracha", ["Pista molhada"]).itens,
        {
          pt: ["Passar pela pegada", "Acompanha a borracha da entrada até a saída da pegada: as manchas de contato secam aos poucos. Em roxo, a água que ficou selada."],
          en: ["Pass through the footprint", "Follows the rubber from the entry to the exit of the footprint: the contact patches dry little by little. In purple, the water that got sealed."],
          de: ["Durch die Aufstandsfläche laufen", "Folgt dem Gummi vom Einlauf bis zum Auslauf der Aufstandsfläche: Die Kontaktflächen trocknen nach und nach. Violett ist das eingeschlossene Wasser."],
        },
        {
          pt: ["Escoamento (borracha parada)", "Por onde a água escapa pela folga entre a borracha e o pavimento, e um ensaio virtual de outflow meter. O ensaio é estático: a velocidade do carro não entra."],
          en: ["Flow (rubber at rest)", "Where the water escapes through the gap between rubber and pavement, and a virtual outflow meter test. The test is static: the car speed plays no part."],
          de: ["Strömung (ruhender Gummi)", "Wo das Wasser durch den Spalt zwischen Gummi und Fahrbahn entweicht, und ein virtueller Ausflussmesser-Versuch. Der Versuch ist statisch: Die Fahrzeuggeschwindigkeit spielt keine Rolle."],
        },
      ],
    },
    {
      id: "aquaplanagem", titulo: { pt: "Guia Aquaplanagem", en: "Hydroplaning tab", de: "Reiter Aquaplaning" },
      itens: [
        {
          pt: ["O que mostra", "A velocidade em que um pneu de carro começa a aquaplanar, pela fórmula de Gallaway, a partir do MPD, da lâmina d'água e do pneu. O gráfico mostra como ela cai quando a lâmina aumenta."],
          en: ["What it shows", "The speed at which a car tyre starts to hydroplane, by the Gallaway formula, from the MPD, the water film and the tyre. The chart shows how it drops as the film gets deeper."],
          de: ["Was er zeigt", "Die Geschwindigkeit, bei der ein Pkw-Reifen aufzuschwimmen beginnt, nach der Formel von Gallaway aus MPD, Wasserfilm und Reifen. Das Diagramm zeigt, wie sie mit dickerem Film sinkt."],
        },
        {
          pt: ["Lâmina pela chuva", "Em “Lâmina d'água” escolha “Calcular pela chuva”: a lâmina sai da intensidade da chuva, da largura que a água percorre e da inclinação da pista. Vale também para a guia Sob o pneu."],
          en: ["Film from rainfall", "Under “Water film” choose “Compute from rainfall”: the film follows from the rain intensity, the drainage path and the cross slope. It also applies to the Under the tyre tab."],
          de: ["Film aus dem Regen", "Unter „Wasserfilm“ „Aus dem Regen berechnen“ wählen: Der Film ergibt sich aus Regenintensität, Abflussweg und Querneigung. Er gilt auch für den Reiter Unter dem Reifen."],
        },
      ],
    },
    {
      ...secaoDoTutorial("dados"),
      itens: [
        ...secaoDoTutorial("dados", ["Medição"]).itens,
        {
          pt: ["Recorte 3D", "O que se vê é um pedaço da superfície medida, com alturas em mm em torno da média. O tamanho e a malha estão em “Recorte mostrado”."],
          en: ["3D patch", "What you see is a piece of the measured surface, with heights in mm around the mean. Its size and grid are under “Patch shown”."],
          de: ["3D-Ausschnitt", "Zu sehen ist ein Ausschnitt der gemessenen Oberfläche, Höhen in mm relativ zum Mittelwert. Größe und Rasterweite stehen unter „Gezeigter Ausschnitt“."],
        },
        ...secaoDoTutorial("dados", ["Parâmetros oficiais"]).itens,
      ],
    },
    secaoDoTutorial("topo", ["Pavimento", "Comparar com", "PT · EN · DE"]),
    secaoDoTutorial("painel", ["Exagero vertical"]),
    secaoDoTutorial("glossario", ["MPD", "Curva de Abbott", "g-factor e Rsk", "Sq, Ssk, Sku", "Aquaplanagem"]),
  ],
  // Notas de alteração do app, da mais nova para a mais antiga; o CHANGELOG.md tem a mesma lista.
  notas: [
    {
      versao: "0.1", data: [2026, 12, 27],
      pt: [
        "Primeira versão do app só da água, separado do simulador completo. Modelos e pavimentos são os mesmos.",
        "Três guias (Chuva e poças, Sob o pneu, Aquaplanagem) no lugar da lista “Modo” e da caixa de pista molhada.",
        "Pneu, lâmina d'água e velocidade são escolhidos uma vez e valem para as duas guias do pneu. No simulador completo são valores separados.",
        "A lâmina calculada pela chuva vale também para o contato sob o pneu. A lâmina inicial é de 2,5 mm, dentro da faixa dos ensaios.",
        "Correção, também no simulador completo: o tempo do outflow meter usa sempre a borracha parada. Antes, a pista molhada da aba Borracha mudava esse tempo sem avisar.",
        "Tutorial próprio, só com o que o app tem, e links para os outros apps ao lado das guias.",
        "Continuam só no simulador completo: borracha seca em detalhe, pneu de caminhão, incerteza (Monte Carlo), gêmeo sintético e as abas Superfície, Filtros, Pêndulo, Atrito e Séries.",
      ],
      en: [
        "First version of the app for water only, split from the full simulator. Models and pavements are the same.",
        "Three tabs (Rain and puddles, Under the tyre, Hydroplaning) instead of the “Mode” list and the wet-road checkbox.",
        "Tyre, water film and speed are set once and apply to both tyre tabs. In the full simulator they are separate values.",
        "The film computed from rainfall also applies to the contact under the tyre. The initial film is 2.5 mm, within the range of the tests.",
        "Fix, also in the full simulator: the outflow meter time always uses the rubber at rest. Before, the wet road of the Rubber tab changed that time without notice.",
        "Its own tutorial, covering only what the app has, and links to the other apps next to the tabs.",
        "Still only in the full simulator: dry rubber in detail, truck tyre, uncertainty (Monte Carlo), synthetic twin and the Surface, Filters, Pendulum, Friction and Series tabs.",
      ],
      de: [
        "Erste Version der App nur für Wasser, vom vollständigen Simulator getrennt. Modelle und Beläge sind dieselben.",
        "Drei Reiter (Regen und Pfützen, Unter dem Reifen, Aquaplaning) statt der Liste „Modus“ und des Kästchens für die nasse Fahrbahn.",
        "Reifen, Wasserfilm und Geschwindigkeit werden einmal gewählt und gelten für beide Reifen-Reiter. Im vollständigen Simulator sind es getrennte Werte.",
        "Der aus dem Regen berechnete Film gilt auch für den Kontakt unter dem Reifen. Der Anfangswert ist 2,5 mm, innerhalb des Versuchsbereichs.",
        "Korrektur, auch im vollständigen Simulator: Die Zeit des Ausflussmessers gilt immer für den ruhenden Gummi. Vorher änderte die nasse Fahrbahn des Reiters Gummi diese Zeit ohne Hinweis.",
        "Eigene Anleitung, nur zu dem, was die App enthält, und Links zu den anderen Apps neben den Reitern.",
        "Weiterhin nur im vollständigen Simulator: trockener Gummi im Detail, Lkw-Reifen, Unsicherheit (Monte Carlo), synthetischer Zwilling und die Reiter Oberfläche, Filter, Pendel, Reibung und Serien.",
      ],
    },
  ],
};
