(() => {
  /* Own piece drawings (45x45). Archbishop = bishop with knight's head,
     chancellor = rook with knight's head. */
  const base = '<path d="M10 39h25v-4H10z"/>';
  const horse = 'M14 35c0-9 8-10 9-16l-6 4-5 1-2-4 8-9 2-5 3 4c8 1 12 9 11 25z';
  const eye = '<circle class="detail" cx="21" cy="14" r="1.3"/>';
  const SHAPES = {
    p: '<circle cx="22.5" cy="13" r="6"/><path d="M17 19h11l-2 4c4 3 6 8 6 12H13c0-4 2-9 6-12z"/>' + base,
    r: '<path d="M12 9h5v4h3V9h5v4h3V9h5v9l-4 3v9l3 5H13l3-5v-9l-4-3z"/>' + base,
    n: '<path d="' + horse + '"/>' + eye + base,
    b: '<circle cx="22.5" cy="8" r="3"/><path d="M22.5 11c7 4 11 10 7 17l2 7H13.500l2-7c-4-7 0-13 7-17z"/><path class="detail" d="M22.500 17v9M18.500 21h8" />' + base,
    q: '<path d="M11 35 8 15l8 9 1-14 5.500 13L28 10l1 14 8-9-3 20z"/><circle cx="8" cy="13" r="2.500"/><circle cx="17" cy="8" r="2.500"/><circle cx="28" cy="8" r="2.500"/><circle cx="37" cy="13" r="2.500"/>' + base,
    k: '<path d="M21 4h3v3h3v3h-3v5h-3v-5h-3V7h3z"/><path d="M13 35 9 22c0-8 10-9 13.500-3C26 13 36 14 36 22l-4 13z"/>' + base,
    a: '<g transform="translate(-3 2) scale(.95)"><path d="' + horse + '"/>' + eye + '</g><path d="M34 6c5 4 6 9 3 13h-6c-3-4-2-9 3-13z"/><circle cx="34" cy="4" r="2"/><path d="M31 19h6l1 16h-7z"/>' + base,
    c: '<g transform="translate(-3 2) scale(.95)"><path d="' + horse + '"/>' + eye + '</g><path d="M27 6h3v3h3V6h3v3h3V6h2v9l-3 2v14l2 4H29l2-4V17l-4-2z"/>' + base
  };
  const svg = p => {
    const white = p === p.toUpperCase();
    return `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="${white ? '#fff' : '#222'}" stroke="${white ? '#222' : '#000'}" stroke-width="1.400" stroke-linejoin="round" style="--detail:${white ? '#222' : '#eee'}">${SHAPES[p.toLowerCase()].replace(/class="detail"/g, `style="stroke:${white ? '#222' : '#eee'}"`)}</g></svg>`;
  };
  const NAMES = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König', a: 'Erzbischof', c: 'Kanzler' };

  const $ = id => document.getElementById(id);
  const workerUrl = URL.createObjectURL(new Blob([$('engine-src').textContent], { type: 'text/javascript' }));

  let history, selected, flipped, worker = null, info = '', notice = '';
  const state = () => history[history.length - 1].state;
  const result = () => Rules.outcome(state(), history.map(h => h.key));
  const human = turn => $('color').value === 'both' || $('color').value === turn;

  function stopEngine() {
    if (worker) worker.terminate();
    worker = null;
  }

  function newGame() {
    stopEngine();
    const s = Rules.start($('variant').value);
    history = [{ state: s, key: Rules.key(s) }];
    selected = null; info = ''; notice = '';
    flipped = $('color').value === 'b';
    $('promo').hidden = true;
    $('hint').textContent = s.variant === 'capablanca'
      ? 'Erzbischof (A) zieht wie Läufer oder Springer, Kanzler (C) wie Turm oder Springer. Rochade: König drei Felder Richtung Turm ziehen.'
      : '';
    render();
    maybeThink();
  }

  function doMove(m) {
    const s = state(), san = Rules.san(s, m), coord = Rules.coord(s, m), next = Rules.play(s, m);
    history.push({ state: next, key: Rules.key(next), move: m, san, coord });
    selected = null; notice = '';
    render();
    maybeThink();
  }

  function maybeThink(force) {
    if (worker || result() || (!force && human(state().turn))) return;
    const s = state(), level = $('level').value;
    info = '';
    const me = worker = new Worker(workerUrl);
    me.onmessage = ev => {
      if (me !== worker) return;
      const d = ev.data;
      if (d.info) {
        const score = (s.turn === 'w' ? 1 : -1) * d.info.score;
        const value = Math.abs(score) > 7000 ? (score > 0 ? 'Weiß setzt matt' : 'Schwarz setzt matt')
          : (score >= 0 ? '+' : '') + (score / 100).toFixed(2);
        info = `Tiefe ${d.info.depth} · ${value} · ${d.info.nodes.toLocaleString('de-DE')} Knoten · ${d.info.pv}`;
        render();
      } else if (d.error) {
        notice = 'Engine-Fehler: ' + d.error;
        render();
      }
      if ('move' in d) {
        stopEngine();
        const m = Rules.legalMoves(state()).find(x => Rules.coord(state(), x) === d.move);
        if (m) doMove(m);
        else { notice = notice || 'Die Engine hat keinen Zug geliefert.'; render(); }
      }
    };
    me.onerror = e => { stopEngine(); notice = 'Engine-Fehler: ' + e.message; render(); };
    const fixed = level[0] !== 't';
    me.postMessage({
      variant: s.variant,
      moves: history.slice(1).map(h => h.coord),
      depth: fixed ? +level : 0,
      seconds: fixed ? 60 : +level.slice(1)
    });
    render();
  }

  function click(sq) {
    if (worker || result() || !$('promo').hidden) return;
    const s = state(), legal = Rules.legalMoves(s);
    const choices = selected === null ? [] : legal.filter(m => m.from === selected && m.to === sq);
    if (choices.length === 1) return doMove(choices[0]);
    if (choices.length) return askPromotion(choices);
    selected = sq !== selected && legal.some(m => m.from === sq) ? sq : null;
    render();
  }

  function askPromotion(choices) {
    const box = $('promo');
    box.textContent = '';
    for (const m of choices) {
      const b = document.createElement('button');
      b.title = NAMES[m.promo];
      b.innerHTML = svg(state().turn === 'w' ? m.promo.toUpperCase() : m.promo);
      b.onclick = () => { box.hidden = true; doMove(m); };
      box.append(b);
    }
    box.hidden = false;
  }

  function render() {
    const s = state(), board = $('board'), last = history[history.length - 1].move;
    const targets = selected === null ? [] : Rules.legalMoves(s).filter(m => m.from === selected).map(m => m.to);
    const checked = Rules.inCheck(s) ? Rules.kingSquare(s, s.turn) : -1;
    board.style.gridTemplateColumns = `repeat(${s.w}, 1fr)`;
    board.textContent = '';
    for (let row = 0; row < s.h; row++)
      for (let col = 0; col < s.w; col++) {
        const f = flipped ? s.w - 1 - col : col, r = flipped ? row : s.h - 1 - row;
        const sq = r * s.w + f, p = s.board[sq], el = document.createElement('button');
        el.className = 'sq' + ((f + r) % 2 ? '' : ' dark')
          + (last && (last.from === sq || last.to === sq) ? ' last' : '')
          + (selected === sq ? ' sel' : '') + (checked === sq ? ' check' : '')
          + (targets.includes(sq) ? ' target' + (p ? ' occupied' : '') : '');
        el.dataset.sq = Rules.squareName(s, sq);
        el.setAttribute('aria-label', el.dataset.sq + (p ? ` ${Rules.colorOf(p) === 'w' ? 'weiß' : 'schwarz'} ${NAMES[p.toLowerCase()]}` : ''));
        if (p) el.innerHTML = svg(p);
        if (row === s.h - 1) el.insertAdjacentHTML('beforeend', `<span class="coord file">${'abcdefghij'[f]}</span>`);
        if (col === 0) el.insertAdjacentHTML('beforeend', `<span class="coord rank">${r + 1}</span>`);
        el.onclick = () => click(sq);
        board.append(el);
      }

    const end = result(), side = s.turn === 'w' ? 'Weiß' : 'Schwarz';
    $('status').textContent = notice || (end
      ? (end.winner ? `${end.winner === 'w' ? 'Weiß' : 'Schwarz'} gewinnt: ${end.text}` : `Remis: ${end.text}`)
      : worker ? `${side} am Zug, Fairy-Max denkt …`
      : `${side} am Zug${Rules.inCheck(s) ? ' (Schach)' : ''}`);
    $('engine').textContent = info;

    const list = $('moves');
    list.textContent = '';
    for (let i = 1; i < history.length; i += 2) {
      const li = document.createElement('li');
      li.textContent = history[i].san + (history[i + 1] ? ' ' + history[i + 1].san : '');
      list.append(li);
    }
    list.scrollTop = list.scrollHeight;
    $('undo').disabled = history.length < 2;
    $('now').disabled = !!worker || !!end;
  }

  $('new').onclick = newGame;
  $('variant').onchange = newGame;
  $('color').onchange = () => { stopEngine(); flipped = $('color').value === 'b'; selected = null; render(); maybeThink(); };
  $('flip').onclick = () => { flipped = !flipped; render(); };
  $('now').onclick = () => { selected = null; maybeThink(true); };
  $('undo').onclick = () => {
    stopEngine();
    $('promo').hidden = true;
    notice = ''; info = ''; selected = null;
    // go back to the last position where the player is to move
    do history.pop(); while (history.length > 1 && !human(state().turn) && $('color').value !== 'none');
    if ($('color').value === 'none') $('color').value = 'both';
    render();
    maybeThink();
  };
  newGame();
})();
