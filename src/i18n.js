// i18n.js – textos em PT / EN / DE (mesmos idiomas do visualizador).
"use strict";

const IDIOMAS = ["pt", "en", "de"];

const TEXTOS = {
  titulo: { pt: "– simulação visual", en: "– visual simulation", de: "– visuelle Simulation" },
  pavimento: { pt: "Pavimento", en: "Pavement", de: "Fahrbahnbelag" },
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
    pt: "Um bloco de borracha plano é pressionado contra o recorte. A borracha é tratada como molas independentes: a pressão local é proporcional a quanto o pavimento entra nela.",
    en: "A flat rubber block is pressed onto the patch. The rubber is treated as independent springs: the local pressure is proportional to how far the pavement digs into it.",
    de: "Ein ebener Gummiblock wird auf den Ausschnitt gedrückt. Der Gummi wird als unabhängige Federn behandelt: der örtliche Druck ist proportional zur Eindringtiefe der Fahrbahn.",
  },
  borracha_pressao: { pt: "Pressão média", en: "Mean pressure", de: "Mittlerer Druck" },
  borracha_k: { pt: "Rigidez k", en: "Stiffness k", de: "Steifigkeit k" },
  borracha_k_nota: {
    pt: "k é da ordem de módulo ÷ espessura da camada (ex.: 10 MPa ÷ 5 mm = 2 MPa/mm). É um valor típico, não calibrado.",
    en: "k is of the order of modulus ÷ layer thickness (e.g. 10 MPa ÷ 5 mm = 2 MPa/mm). It is a typical value, not calibrated.",
    de: "k liegt in der Größenordnung Modul ÷ Schichtdicke (z. B. 10 MPa ÷ 5 mm = 2 MPa/mm). Typischer Wert, nicht kalibriert.",
  },
  borracha_vista: { pt: "Mostrar", en: "Show", de: "Anzeigen" },
  borracha_vista_pavimento: { pt: "Pavimento com as áreas de contato", en: "Pavement with the contact patches", de: "Fahrbahn mit den Kontaktflächen" },
  borracha_vista_borracha: { pt: "Face inferior da borracha", en: "Underside of the rubber", de: "Unterseite des Gummis" },
  borracha_carregar: { pt: "▶ Carregar de 0 a 1 MPa", en: "▶ Load from 0 to 1 MPa", de: "▶ Von 0 auf 1 MPa belasten" },
  borracha_r_area: { pt: "Área de contato", en: "Contact area", de: "Kontaktfläche" },
  borracha_r_pen_media: { pt: "Penetração média", en: "Mean penetration", de: "Mittlere Eindringtiefe" },
  borracha_r_pen_max: { pt: "Penetração máxima", en: "Maximum penetration", de: "Maximale Eindringtiefe" },
  borracha_r_p_contato: { pt: "Pressão média no contato", en: "Mean pressure in contact", de: "Mittlerer Druck im Kontakt" },
  borracha_r_p_max: { pt: "Pressão máxima", en: "Maximum pressure", de: "Maximaler Druck" },
  borracha_r_vazio: { pt: "Vazio sob a borracha", en: "Void under the rubber", de: "Hohlraum unter dem Gummi" },
  borracha_abbott: { pt: "Face da borracha na curva de Abbott", en: "Rubber face on the Abbott curve", de: "Gummifläche auf der Abbott-Kurve" },
  borracha_abbott_nota: {
    pt: "A área laranja é a penetração média (pressão ÷ k); onde a linha corta a curva lê-se a área de contato.",
    en: "The orange area is the mean penetration (pressure ÷ k); where the line crosses the curve you read the contact area.",
    de: "Die orange Fläche ist die mittlere Eindringtiefe (Druck ÷ k); am Schnittpunkt von Linie und Kurve liest man die Kontaktfläche ab.",
  },
  borracha_limite: {
    pt: "Modelo ilustrativo: sem acoplamento lateral (a borracha ao lado de um ponto carregado não cede), sem atrito e sem viscoelasticidade. O recorte é a superfície SL5 em passo de 0,176 mm, sem a microtextura, então a área de contato real é menor. Serve para comparar pavimentos, não para valores absolutos.",
    en: "Illustrative model: no lateral coupling (the rubber next to a loaded point does not give way), no friction and no viscoelasticity. The patch is the SL5 surface at 0.176 mm spacing, without microtexture, so the real contact area is smaller. Use it to compare pavements, not for absolute values.",
    de: "Anschauungsmodell: keine seitliche Kopplung (der Gummi neben einem belasteten Punkt gibt nicht nach), keine Reibung und keine Viskoelastizität. Der Ausschnitt ist die SL5-Oberfläche im 0,176-mm-Raster ohne Mikrotextur, die reale Kontaktfläche ist daher kleiner. Zum Vergleich von Belägen, nicht für Absolutwerte.",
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
