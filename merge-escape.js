// A browser version of the Merge Escape board.
// The rules, levels and theme colours are copied from the Unity project
// (Puzzle.cs, Stages.cs and Themes.cs).
(() => {
  const root = document.getElementById('board-demo');
  if (!root) return;

  // Row by row: '.' empty, '#' wall, a digit n is the tile 2^n.
  const LEVELS = {
    2: '......1.1....2...........',
    8: '....#.#..#..#1...1#1...#1',
    12: '.2.#2.2...2.......###.#..',
    23: '5#.....##33##4.........##',
    35: '.2..1..#....1..##.....##3',
  };

  // bg ink rim cell lane block stripe gate text, then tiles 2, 4, 8 ... 128
  const THEMES = {
    'Fruit Pop': 'FFE1BC 401E24 F47349 71363A A04E42 AF7660 744036 FFD340 401E24 FFF4D7 FFD347 FF9159 A7DF76 FF90A1 FDC256 E9CF7D',
    'Midnight Pop': '28151F 180B12 C94C44 46252D 693039 8E5151 4D242B FFCB44 FFF2D9 FFF0CE FFCD46 FF895A A9D974 FF94A7 FFB94E E9CF7D',
    'Matcha': 'D8EBAA 193616 74A04D 395E29 4B7437 B5CF8C 506A33 FFF8D9 193616 FAE6A1 FFF4CE FFFCF1 C4F078 FFA08A F7C76C F7EDA8',
    'Pocket Arcade': '42071C 210511 FF794C 771335 921C37 D77F5C 42071C FFCC30 FFF5C4 FFE7A6 D8F740 FF8E56 B0E950 FFACC1 FFA32B FFF7C0',
    'Grape Soda': 'E7BAF3 200B25 CB65CE 622560 873880 D291D8 5D1B60 FFE733 200B25 FFF0BF FFE233 FF9FC8 B6EE72 FFA973 D4AAFF FFECAA',
  };
  const THEME_KEYS = ['bg', 'ink', 'rim', 'cell', 'lane', 'block', 'stripe', 'gate', 'text', 't1', 't2', 't3', 't4', 't5', 't6', 't7'];

  const STEP = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5 };
  const EXIT = 25; // past the last cell, so it can't be mistaken for a square on the board

  const grid = root.querySelector('.board-grid');
  const status = root.querySelector('.board-status');
  const goalLabel = root.querySelector('.board-goal');
  const movesLabel = root.querySelector('.board-moves');
  const undoButton = root.querySelector('[data-do="undo"]');
  const hintButton = root.querySelector('[data-do="hint"]');
  const levelButtons = [...root.querySelectorAll('[data-level]')];

  let level, board, goal, best, history, won;
  let tiles = []; // { cell, rank, el }

  const value = (rank) => 2 ** rank;
  const target = (b) => [...b].reduce((sum, c) => (c >= '1' ? sum + value(+c) : sum), 0);

  // Where a tile on `from` ends up. Tiles slide until something stops them.
  function slide(b, from, step) {
    let end = from;
    for (;;) {
      const next = end + step;
      const offBoard = next < 0 || next >= 25 || (step === 1 && end % 5 === 4) || (step === -1 && end % 5 === 0);
      if (offBoard) {
        if (end === 14 && step === 1 && value(+b[from]) === goal) return { end: EXIT, board: '' };
        break;
      }
      if (b[next] !== '.') {
        if (b[next] === b[from]) end = next;
        break;
      }
      end = next;
    }
    if (end === from) return null;
    const cells = [...b];
    cells[from] = '.';
    cells[end] = cells[end] === '.' ? b[from] : String(+b[from] + 1);
    return { end, board: cells.join('') };
  }

  // Breadth-first search: the shortest way out, or null if there isn't one.
  function solve(start) {
    const seen = new Set([start]);
    const queue = [{ b: start, prev: null, move: null }];
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i];
      for (let cell = 0; cell < 25; cell++) {
        if (!(node.b[cell] >= '1')) continue;
        for (const step of [1, -1, 5, -5]) {
          const result = slide(node.b, cell, step);
          if (!result) continue;
          const found = { b: result.board, prev: node, move: { cell, step } };
          if (result.end === EXIT) {
            let count = 1, first = found;
            while (first.prev.prev) { first = first.prev; count++; }
            return { count, move: first.move };
          }
          if (!seen.has(result.board)) { seen.add(result.board); queue.push(found); }
        }
      }
    }
    return null;
  }

  const place = (el, cell) => {
    el.style.setProperty('--col', cell === EXIT ? 5.4 : cell % 5);
    el.style.setProperty('--row', cell === EXIT ? 2 : Math.floor(cell / 5));
  };
  const label = (tile) => {
    tile.el.textContent = value(tile.rank);
    tile.el.style.setProperty('--face', `var(--t${tile.rank})`);
    tile.el.setAttribute('aria-label', `${value(tile.rank)}, row ${Math.floor(tile.cell / 5) + 1}, column ${tile.cell % 5 + 1}`);
  };

  function draw() {
    grid.replaceChildren();
    tiles = [];
    [...board].forEach((c, cell) => {
      const square = document.createElement('span');
      square.className = c === '#' ? 'cell wall' : 'cell';
      if (cell >= 10 && cell < 15) square.classList.add('lane');
      grid.append(square);
    });
    [...board].forEach((c, cell) => {
      if (!(c >= '1')) return;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tile';
      const tile = { cell, rank: +c, el };
      place(el, cell);
      label(tile);
      listen(tile);
      grid.append(el);
      tiles.push(tile);
    });
  }

  function report(text) {
    movesLabel.textContent = `${history.length} ${history.length === 1 ? 'move' : 'moves'}`;
    undoButton.disabled = !history.length || won;
    hintButton.disabled = won;
    status.textContent = text;
  }

  function move(tile, step) {
    if (won || !tiles.includes(tile)) return;
    tiles.forEach((t) => t.el.classList.remove('hinted'));
    const result = slide(board, tile.cell, step);
    if (!result) {
      report(tile.cell === 14 && step === 1 ? `Only ${goal} fits through the exit.` : "That tile can't move that way.");
      return;
    }
    history.push(board);
    board = result.board;
    place(tile.el, result.end);

    if (result.end === EXIT) {
      won = true;
      tile.el.classList.add('gone');
      tiles = [];
      const count = history.length;
      report(count === best ? `Out in ${count}. That's the fewest possible.` : `Out in ${count}. It can be done in ${best}.`);
      return;
    }

    const other = tiles.find((t) => t !== tile && t.cell === result.end);
    tile.cell = result.end;
    if (other) {
      tiles = tiles.filter((t) => t !== other);
      tile.rank++;
      setTimeout(() => other.el.remove(), 130);
    }
    label(tile);
    report(solve(board) ? '' : 'No way out from here. Undo a move or restart.');
  }

  function listen(tile) {
    const { el } = tile;
    let from = null;
    el.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointercancel', () => { from = null; });
    el.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from[0], dy = e.clientY - from[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      from = null;
      move(tile, Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 5 * Math.sign(dy));
    });
    el.addEventListener('pointerup', () => {
      if (from) report('Drag the tile, or use the arrow keys.');
      from = null;
    });
    el.addEventListener('keydown', (e) => {
      if (!STEP[e.key]) return;
      e.preventDefault();
      move(tile, STEP[e.key]);
    });
  }

  function start(n) {
    level = n;
    board = LEVELS[n];
    goal = target(board);
    best = solve(board).count;
    history = [];
    won = false;
    levelButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.level === String(n)));
    goalLabel.textContent = `Exit with ${goal}`;
    draw();
    report(`Can be done in ${best} moves.`);
  }

  function hint() {
    const next = solve(board);
    if (!next) return report('No way out from here. Undo a move or restart.');
    const tile = tiles.find((t) => t.cell === next.move.cell);
    tiles.forEach((t) => t.el.classList.toggle('hinted', t === tile));
    const way = { 1: 'right', [-1]: 'left', 5: 'down', [-5]: 'up' }[next.move.step];
    report(`Slide the ${value(tile.rank)} in row ${Math.floor(tile.cell / 5) + 1} ${way}.`);
  }

  root.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.level) start(+button.dataset.level);
    if (button.dataset.do === 'restart') start(level);
    if (button.dataset.do === 'hint') hint();
    if (button.dataset.do === 'undo' && history.length) {
      board = history.pop();
      draw();
      report('');
    }
    if (button.dataset.theme) {
      THEMES[button.dataset.theme].split(' ').forEach((hex, i) => root.style.setProperty(`--${THEME_KEYS[i]}`, `#${hex}`));
      root.querySelectorAll('[data-theme]').forEach((b) => b.setAttribute('aria-pressed', b === button));
    }
  });

  root.classList.add('ready');
  start(2);
})();

// Clay wallpaper picker
(() => {
  const screen = document.getElementById('clay-screen');
  if (!screen) return;
  const picker = document.getElementById('wallpaper-picker');
  let selection = 0;
  picker.addEventListener('click', async (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const id = ++selection;
    const current = screen.querySelector('.wallpaper');
    const next = current.cloneNode();
    next.loading = 'eager';
    next.src = `assets/walls/${button.dataset.wall}.webp`;
    try { await next.decode(); } catch { return; }
    if (selection !== id || current.src === next.src) return;
    current.replaceWith(next);
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      current.className = 'wallpaper outgoing';
      next.after(current);
      current.animate([{opacity:1},{opacity:0}], {duration:220,fill:'forwards'})
        .finished.then(() => current.remove());
    }
    screen.classList.toggle('dark-labels', button.dataset.labels === 'dark');
    picker.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === button));
  });
})();
