#!/bin/sh
# Builds the playground into one self-contained page: docs/index.html
# Needs Emscripten (emcc) and Python 3.
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# fairymax.c is compiled unchanged; data/fmax.ini is built into the program.
emcc -std=gnu89 -O2 -fwrapv -w -DFAIRYDIR='"."' -Dmain=fairymax_main -c fairymax.c -o "$tmp/fairymax.o"
emcc -O2 "$tmp/fairymax.o" playground/wasm_main.c -o "$tmp/engine.js" \
  -sSINGLE_FILE=1 -sMODULARIZE=1 -sEXPORT_NAME=createFairyMax \
  -sENVIRONMENT=worker,node -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=67108864 \
  -sEXPORTED_FUNCTIONS=_run_engine \
  --embed-file data/fmax.ini@fmax.ini

mkdir -p docs
python3 -I - "$tmp/engine.js" <<'PY'
import sys, html, pathlib
src = pathlib.Path('playground')
read = lambda p: pathlib.Path(p).read_text(encoding='utf-8')
page = read(src / 'page.html')
parts = {
    '/*STYLE*/': read(src / 'style.css'),
    '/*ENGINE*/': read(sys.argv[1]) + '\n' + read(src / 'worker.js'),
    '/*RULES*/': read(src / 'rules.js'),
    '/*UI*/': read(src / 'ui.js'),
    '/*LICENSES*/': html.escape(read(src / 'licenses.txt'), quote=False),
}
for mark, text in parts.items():
    assert '</script' not in text, mark
    page = page.replace(mark, text, 1)
pathlib.Path('docs/index.html').write_text(page, encoding='utf-8')
PY
ls -l docs/index.html
