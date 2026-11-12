// i18n_pendulo.js – textos da aba Pêndulo (PT / EN / DE).
"use strict";

Object.assign(TEXTOS, {
  pendulo_sapata_titulo: { pt: "Sapata sobre o perfil", en: "Slider on the profile", de: "Gleiter auf dem Profil" },
  pendulo_percurso_titulo: { pt: "Ao longo do percurso", en: "Along the sliding path", de: "Entlang der Gleitstrecke" },
  pendulo_dispersao_titulo: { pt: "SRT medido × modelo (todos)", en: "Measured SRT × model (all)", de: "Gemessener SRT × Modell (alle)" },
  pendulo_explica: {
    pt: "A aresta da sapata (76 mm de largura, 22 N, cerca de 10 mm em contato) desliza 126 mm sobre o perfil nativo de 100 mm (repetido em espelho). A borracha é uma fileira de molas com amortecedor: com amortecimento (tan δ) ela empurra mais os flancos que sobem do que os que descem, e daí vem o atrito de histerese μ_h.",
    en: "The slider edge (76 mm wide, 22 N, about 10 mm in contact) slides 126 mm over the 100 mm native profile (mirrored). The rubber is a row of springs with dampers: with damping (tan δ) it pushes harder on rising flanks than on falling ones, which gives the hysteresis friction μ_h.",
    de: "Die Gleiterkante (76 mm breit, 22 N, etwa 10 mm im Kontakt) gleitet 126 mm über das 100-mm-Profil (gespiegelt). Der Gummi ist eine Reihe von Federn mit Dämpfern: Mit Dämpfung (tan δ) drückt er stärker auf ansteigende als auf abfallende Flanken – daraus entsteht die Hysteresereibung μ_h.",
  },
  pendulo_e: { pt: "Módulo E da sapata", en: "Slider modulus E", de: "Gleitermodul E" },
  pendulo_tan: { pt: "tan δ (em λ = 1 mm)", en: "tan δ (at λ = 1 mm)", de: "tan δ (bei λ = 1 mm)" },
  pendulo_tan_nota: {
    pt: "tan δ = 0: borracha elástica, só deformação (μ_h ≈ 0). Borracha do pêndulo: E ≈ 3–5 MPa, tan δ ≈ 0,2–0,4.",
    en: "tan δ = 0: elastic rubber, deformation only (μ_h ≈ 0). Pendulum rubber: E ≈ 3–5 MPa, tan δ ≈ 0.2–0.4.",
    de: "tan δ = 0: elastischer Gummi, nur Verformung (μ_h ≈ 0). Pendelgummi: E ≈ 3–5 MPa, tan δ ≈ 0,2–0,4.",
  },
  pendulo_pos: { pt: "Posição da sapata", en: "Slider position", de: "Gleiterposition" },
  pendulo_soltar: { pt: "▶ Soltar o pêndulo", en: "▶ Release the pendulum", de: "▶ Pendel loslassen" },
  pendulo_x: { pt: "Comparar o SRT com", en: "Compare SRT with", de: "SRT vergleichen mit" },
  pendulo_x_frac: { pt: "fração de contato da sapata (%)", en: "slider contact fraction (%)", de: "Kontaktanteil des Gleiters (%)" },
  pendulo_x_mu: { pt: "atrito de histerese μ_h", en: "hysteresis friction μ_h", de: "Hysteresereibung μ_h" },
  pendulo_y_srt: { pt: "SRT medido (mesmo ponto de medição)", en: "Measured SRT (same measurement point)", de: "Gemessener SRT (gleicher Messpunkt)" },
  pendulo_calculando: { pt: "calculando os pavimentos… {n}/{total}", en: "computing the pavements… {n}/{total}", de: "berechne die Beläge… {n}/{total}" },
  pendulo_ajuste: {
    pt: "r = {r} · erro deixando um de fora {e} (desvio do SRT {dp}) · n = {n}",
    en: "r = {r} · leave-one-out error {e} (SRT spread {dp}) · n = {n}",
    de: "r = {r} · Fehler ohne den Punkt {e} (Streuung SRT {dp}) · n = {n}",
  },
  pendulo_borracha: { pt: "sapata, E = {e} MPa", en: "slider, E = {e} MPa", de: "Gleiter, E = {e} MPa" },
  pendulo_traco_mu: { pt: "μ_h (esquerda)", en: "μ_h (left)", de: "μ_h (links)" },
  pendulo_traco_frac: { pt: "fração da aresta em contato (direita)", en: "share of the edge in contact (right)", de: "Anteil der Kante im Kontakt (rechts)" },
  pendulo_traco_x: { pt: "percurso (mm)", en: "path (mm)", de: "Weg (mm)" },
  pendulo_relativa: { pt: "máx.", en: "max", de: "max." },
  pendulo_sem_srt: { pt: "sem medição", en: "not measured", de: "nicht gemessen" },
  pendulo_r_srt_mp: { pt: "SRT medido neste ponto", en: "SRT measured at this point", de: "SRT an diesem Punkt" },
  pendulo_r_srt_media: { pt: "SRT médio do trecho (5 pontos)", en: "Mean SRT of the section (5 points)", de: "Mittlerer SRT des Abschnitts (5 Punkte)" },
  pendulo_r_frac: { pt: "Aresta em contato (média)", en: "Edge in contact (mean)", de: "Kante im Kontakt (Mittel)" },
  pendulo_r_energia: { pt: "Energia de deformação (média)", en: "Deformation energy (mean)", de: "Verformungsenergie (Mittel)" },
  pendulo_r_mu: { pt: "Atrito de histerese μ_h", en: "Hysteresis friction μ_h", de: "Hysteresereibung μ_h" },
  pendulo_r_previsto: { pt: "SRT pelo ajuste (sem este pavimento)", en: "SRT from the fit (without this pavement)", de: "SRT aus der Anpassung (ohne diesen Belag)" },
  pendulo_resultado: {
    pt: "Resultado com os 15 pavimentos medidos: a histerese sozinha quase não acompanha o SRT (r ≈ 0,1–0,2); a fração de contato, que representa a adesão, acompanha melhor (r ≈ 0,6), mas o erro deixando um de fora ainda é perto do desvio do próprio SRT. Com tão poucos pavimentos, nenhuma das duas serve para prever o SRT.",
    en: "Result with the 15 measured pavements: hysteresis alone hardly follows SRT (r ≈ 0.1–0.2); the contact fraction, which stands for adhesion, follows it better (r ≈ 0.6), but the leave-one-out error is still close to the spread of SRT itself. With so few pavements neither can predict SRT.",
    de: "Ergebnis mit den 15 gemessenen Belägen: Die Hysterese allein folgt dem SRT kaum (r ≈ 0,1–0,2); der Kontaktanteil, der für die Adhäsion steht, folgt besser (r ≈ 0,6), aber der Fehler ohne den jeweiligen Punkt liegt noch nahe an der Streuung des SRT selbst. Mit so wenigen Belägen taugt keines von beiden zur Vorhersage.",
  },
  pendulo_limite: {
    pt: "Modelo 2D: um perfil de 100 mm (passo 0,044 mm) em vez da faixa de 76 mm da sapata; molas independentes (sem acoplamento lateral); tan δ de Kelvin–Voigt cresce com a frequência; sem adesão, água, temperatura nem a dinâmica do braço. O 3D mostra só onde a sapata toca o recorte. O SRT é o do ponto de medição da textura (ISO 4 não tem pêndulo).",
    en: "2D model: one 100 mm profile (0.044 mm step) instead of the 76 mm slider width; independent springs (no lateral coupling); Kelvin–Voigt tan δ grows with frequency; no adhesion, water, temperature or arm dynamics. The 3D view only shows where the slider touches the patch. SRT is that of the texture measurement point (ISO 4 has no pendulum).",
    de: "2D-Modell: ein 100-mm-Profil (Schritt 0,044 mm) statt der 76 mm Gleiterbreite; unabhängige Federn (ohne Querkopplung); tan δ nach Kelvin–Voigt wächst mit der Frequenz; ohne Adhäsion, Wasser, Temperatur und Armdynamik. Das 3D zeigt nur, wo der Gleiter den Ausschnitt berührt. Der SRT ist der des Textur-Messpunkts (ISO 4 ohne Pendel).",
  },
});
