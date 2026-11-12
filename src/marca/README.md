# Brand files (design system "Sérgio Callai")

- `assinatura-compacta-fundo-claro.svg`, `assinatura-compacta-fundo-escuro.svg`: the compact signature, for light and
  dark backgrounds. **Not covered by the CC BY-NC licence of this repository**: the signature and the visual identity
  belong to Sérgio Callai and may not be reused or altered.
- `Montserrat-latin.woff2` (text) and `Oswald-latin.woff2` (titles, standing in for Bison until its files are
  available): variable fonts, Latin subset, from Google Fonts, under the SIL Open Font License 1.1.

`tools/gerar.py` embeds all four in the page, so it still opens without internet.
Colours, type and radii in `src/estilo.css` follow the design system tokens (laranja, petroleo, ardosia, bege-claro,
bege-escuro, branco).
