# Pavement texture simulator

A single, self-contained web page (no server, no internet, no install) that lets you play with real
measured pavement surfaces in 3D. Open `build/index.html` in a browser.

Two smaller apps are built from the same code, models and data, each about one question:

| App | Page | Contents |
|---|---|---|
| SRT pendulum | [build/pendulo/](https://callai-sergio.github.io/pavement-texture-simulator/build/pendulo/) | the British pendulum slider on the pavement, dry and wet |
| Water on the pavement | [build/agua/](https://callai-sergio.github.io/pavement-texture-simulator/build/agua/) | rain and puddles, water under the tyre, hydroplaning |
| Full simulator (1.7) | [build/](https://callai-sergio.github.io/pavement-texture-simulator/build/) | all tabs below |

The built pages are kept in the repository, so they can be downloaded directly; a test checks that they match what the
sources generate. After changing `src/`, rebuild them with `tools/gerar.py --todos` and commit them together with the change.

The page is put together from a frame (`src/moldura.html`), one HTML fragment per tab (`src/abas/`) and the scripts each
tab needs, so the smaller apps are built from the same code (recipes in `APPS`, `tools/gerar.py`; their panel, tutorial and
change notes are in `src/apps/`).

Tabs of the full simulator:

| Tab | What it shows |
|---|---|
| Surface | the measured surface in 3D, coloured by height |
| Water | water level filling the surface; water that stays after run-off; Abbott curve; **water under the rubber**: thin-film flow (Reynolds equation) in the void left by the tyre contact, with the equivalent gap along and across the road |
| Rubber | rubber pressed on the surface like a piece of a tyre footprint: elastic-solid contact (FFT, validated against Hertz) next to a simple spring model; tyre drawing with footprint A = load / pressure |
| Filters | how a raw profile becomes MPD (ISO 13473-1 chain A, step by step), what the S and L filters leave of the texture, one-third-octave spectrum, power spectrum with the 1D spectra of all five measurement points; in a comparison every chart shows both surfaces |
| Pendulum | the SRT pendulum slider sliding over a real profile (viscoelastic rubber elements, hysteresis friction), measured SRT (section mean), and measured SRT vs model for all pavements with a leave-one-out fit |
| Friction (PSD) | hysteresis friction from the power spectrum C(q) (Persson theory) with the slider rubber as a fractional Zener fitted to the EN 13036-4 resilience table, and the sealing effect when wet; not validated, does not predict SRT |
| Series | parameter sweeps over all pavements with chart, table and CSV; Monte Carlo series for several uncertain parameters |

Any two pavements can be shown side by side (`&comparar=<index>`), with a synced camera and one table column each.
A pavement can also be compared with its **synthetic twin** (`&comparar=S2` Gaussian, `&comparar=S3` IAAFT): a surface
generated in the page with the same power spectrum as the patch (and, for IAAFT, the same heights), to see what the
shape of the peaks does beyond the spectrum.
On a phone the page stacks into one column; the 3D view takes one finger to rotate, two to pan and pinch-zoom, double tap to reset.
How each model works and how it was validated: [docs/MODELOS.md](docs/MODELOS.md).

The surfaces are 16 laser-scanned pavements (SMA, PA, MALA, WB, AC, DSHV and four ISO 10844 test tracks).
Roads, places, dates and file names are anonymised; only the surface type is kept (e.g. `SMA 3`).
Models are simple real-time models on real data, each checked against an exact or independent reference; they are
meant for comparing pavements and understanding mechanisms, not for predicting grip (the Pendulum tab shows why).
Languages: PT, EN, DE (`?lang=en`).

## Build

```bash
python tools/gerar.py --todos            # dados/superficies_publicas.json -> build/index.html, build/pendulo/, build/agua/
```

Needs only Python 3 for the build. Tests: `pytest` with NumPy and SciPy; Node.js runs the JavaScript models and
Chrome opens the page (those tests are skipped if missing).

```bash
python tools/acrescentar_srt.py dados/superficies_publicas.json --chave <private key CSV> --srt <SRT table CSV>
```

adds the pendulum SRT to the public package; `tools/acrescentar_psd.py` adds the power spectrum C(q), Hurst and Sq of all
measurement points from the (private) TextureLab results folder. `acrescentar_srt.py` adds the SRT (section mean only, rounded; the private files must stay outside the repository).

## Data

`dados/superficies_publicas.json` is the public data package (format `texturelab-superficies` v1, anonymised).
It is produced from a TextureLab results export by `tools/anonimizar.py`; the table that links the public
names to the real measurements is kept privately and is not part of this repository.

## Android app (APK)

`android/` holds a tiny WebView app that shows the same page from its assets (no permissions, no internet):

```
ANDROID_HOME=<SDK with build-tools;35.0.0 and platforms;android-34> \
ANDROID_KEYSTORE=<signing keystore, outside the repository> ANDROID_KEYSTORE_PASS_FILE=<file with its password> \
android/build_apk.sh [completo|pendulo|agua]    # -> build/texturelab-<app>.apk (Android 7.0 or newer)
```

Keep the signing key private and backed up: without it an installed app can no longer be updated.

## Look

The page follows the "Sérgio Callai" design system (colours, Oswald/Montserrat type, compact signature in the header),
in light and dark, desktop and phone. Fonts and signature are embedded by `tools/gerar.py`; see
[src/marca/README.md](src/marca/README.md). The signature and visual identity are not covered by the licence below.

## License and citation

© 2026 Sérgio Copetti Callai. [CC BY-NC 4.0](LICENSE): you may share and adapt the work with attribution, for
non-commercial purposes only. Commercial use needs the author's permission.

Please cite as: Sérgio Copetti Callai, *Pavement texture simulator*, 2026, https://callai-sergio.github.io/pavement-texture-simulator/build/.
