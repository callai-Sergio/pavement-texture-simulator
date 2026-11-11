# Pavement texture simulator

A single, self-contained web page (no server, no internet, no install) that lets you play with real
measured pavement surfaces in 3D. Open `build/index.html` in a browser.

Tabs (work in progress):

| Tab | Status | What it shows |
|---|---|---|
| Water | done | water level filling a 3D surface; water that stays after run-off; Abbott curve |
| Rubber | done | rubber pressed on the surface like a piece of a tyre footprint: elastic-solid contact (FFT, validated against Hertz) next to a simple spring model; tyre drawing with footprint A = load ÷ pressure, real contact area, pressure map and a section through the rubber |
| Filters | planned | how a raw profile becomes MPD / Rsk / spectrum, with adjustable cut-offs |
| Pendulum | planned | SRT pendulum slider sliding over a real profile |

The surfaces are 16 laser-scanned pavements (SMA, PA, MALA, WB, AC, DSHV and four ISO 10844 test tracks).
Roads, places, dates and file names are anonymised; only the surface type is kept (e.g. `SMA 3`).
Models are illustrative (simple real-time models on real data), not quantitative predictions.
Languages: PT, EN, DE (`?lang=en`).

## Build

```bash
python tools/gerar.py                    # dados/superficies_publicas.json -> build/index.html
```

Needs only Python 3 and NumPy for the tests (`pytest`; Node.js and Chrome are used by some tests if present).

## Data

`dados/superficies_publicas.json` is the public data package (format `texturelab-superficies` v1, anonymised).
It is produced from a TextureLab results export by `tools/anonimizar.py`; the table that links the public
names to the real measurements is kept privately and is not part of this repository.

## License and citation

[CC BY-NC 4.0](LICENSE): you may share and adapt the work with attribution, for non-commercial purposes only.
Commercial use needs the author's permission.

Please cite as: `[AUTHOR NAME], Pavement texture simulator, [YEAR], [URL]` — *(to be completed)*.
