# Fairy-Max Playground

Play chess and Capablanca chess against Fairy-Max in the browser. The result of
the build is `docs/index.html`, a single self-contained page: open it from disk
or serve it from any static host (for example GitHub Pages, folder `/docs`).
The page itself is in German.

## Build

Needs Emscripten (`emcc`, tested with 3.1.6) and Python 3.

    sh playground/build.sh
    node playground/test.js      # rules (perft) and random games against the engine

## Parts

| File | Contents |
|---|---|
| `wasm_main.c` | entry point; `fairymax.c` itself is compiled unchanged |
| `worker.js` | runs the engine in a Web Worker, one search per move |
| `rules.js` | move generation and game end for the board |
| `ui.js`, `page.html`, `style.css` | board and controls; the piece drawings are in `ui.js` |
| `licenses.txt` | notices for the runtime code inside the WebAssembly build |

## Strength levels

The two lowest levels limit the search depth (`sd`). The other two use `st 15`
and `st 60`; Fairy-Max normally stops deepening after about 1/15 of that value,
so typical replies take about 2 s and 8 s.
