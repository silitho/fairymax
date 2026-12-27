/* Runs Fairy-Max in a Web Worker. Each request starts a fresh engine, replays
   the game through its WinBoard commands and lets it search one move. */
function runEngine(req, onLine) {
  const input = [
    'new', 'variant ' + req.variant, 'random', 'force',
    ...req.moves,
    req.depth ? 'sd ' + req.depth : 'sd 28',
    'st ' + req.seconds, 'post', 'go', ''
  ].join('\n');
  let pos = 0;
  return createFairyMax({
    stdin: () => pos < input.length ? input.charCodeAt(pos++) : null,
    print: onLine,
    printErr: () => {}
  }).then(engine => {
    try { engine._run_engine(); }
    catch (e) { if (e.name !== 'ExitStatus') throw e; }
  });
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = ev => {
    let move = null;
    runEngine(ev.data, line => {
      const m = /^move (\S+)/.exec(line);
      if (m) { move = m[1]; return; }
      const info = /^\s*(\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
      if (info) self.postMessage({ info: {
        depth: +info[1], score: +info[2], time: +info[3] / 100, nodes: +info[4], pv: info[5].trim()
      }});
      else if (/^Illegal move|^Error/.test(line)) self.postMessage({ error: line });
    }).then(() => self.postMessage({ move }))
      .catch(e => self.postMessage({ error: String(e), move: null }));
  };
}
if (typeof module !== 'undefined' && typeof process !== 'undefined') module.exports.runEngine = runEngine;
