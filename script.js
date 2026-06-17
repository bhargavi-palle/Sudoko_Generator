(() => {
  const boardEl = document.getElementById('board');
  const difficultyEl = document.getElementById('difficulty');
  const newPuzzleBtn = document.getElementById('newPuzzleBtn');
  const checkBtn = document.getElementById('checkBtn');
  const clearBtn = document.getElementById('clearBtn');
  const statusText = document.getElementById('statusText');

  const N = 9;
  const SUB = 3;

  let solved = null;      // 9x9 numbers
  let puzzle = null;      // 9x9 numbers (0 for empty)
  let given = null;       // 9x9 boolean
  let cells = [];         // flat 81 cell elements

  const randInt = (min, maxInclusive) => {
    return Math.floor(Math.random() * (maxInclusive - min + 1)) + min;
  };

  function cloneGrid(g) {
    return g.map(row => row.slice());
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function isValid(grid, r, c, val) {
    for (let k = 0; k < N; k++) {
      if (grid[r][k] === val) return false;
      if (grid[k][c] === val) return false;
    }
    const br = Math.floor(r / SUB) * SUB;
    const bc = Math.floor(c / SUB) * SUB;
    for (let rr = br; rr < br + SUB; rr++) {
      for (let cc = bc; cc < bc + SUB; cc++) {
        if (grid[rr][cc] === val) return false;
      }
    }
    return true;
  }

  function findEmpty(grid) {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (grid[r][c] === 0) return [r, c];
      }
    }
    return null;
  }

  function generateSolvedGrid() {
    const grid = Array.from({ length: N }, () => Array(N).fill(0));

    // Backtracking with randomized candidate order.
    function backtrack() {
      const empty = findEmpty(grid);
      if (!empty) return true;
      const [r, c] = empty;

      const candidates = shuffle([1,2,3,4,5,6,7,8,9]);
      for (const val of candidates) {
        if (isValid(grid, r, c, val)) {
          grid[r][c] = val;
          if (backtrack()) return true;
          grid[r][c] = 0;
        }
      }
      return false;
    }

    backtrack();
    return grid;
  }

  function countFilledCells(grid) {
    let count = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] !== 0) count++;
    return count;
  }

  function solveAndCount(grid, limit = 2) {
    // Counts number of solutions up to `limit` using backtracking.
    // This keeps puzzle generation efficient and avoids creating ambiguous puzzles.
    const g = cloneGrid(grid);
    let solutions = 0;

    function findEmptyLocal() {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (g[r][c] === 0) return [r, c];
        }
      }
      return null;
    }

    function candidatesFor(r, c) {
      const res = [];
      for (let val = 1; val <= 9; val++) {
        if (isValid(g, r, c, val)) res.push(val);
      }
      return res;
    }

    function backtrack() {
      if (solutions >= limit) return;
      const empty = findEmptyLocal();
      if (!empty) {
        solutions++;
        return;
      }
      const [r, c] = empty;
      const cand = candidatesFor(r, c);
      // Heuristic: try smaller option sets first
      for (const val of cand) {
        g[r][c] = val;
        backtrack();
        g[r][c] = 0;
        if (solutions >= limit) return;
      }
    }

    backtrack();
    return solutions;
  }

  function generatePuzzleFromSolved(solvedGrid, holesTarget) {
    const puzzleGrid = cloneGrid(solvedGrid);

    // Create a shuffled list of positions.
    const positions = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) positions.push([r, c]);
    shuffle(positions);

    let holes = 0;
    for (const [r, c] of positions) {
      if (holes >= holesTarget) break;

      const backup = puzzleGrid[r][c];
      puzzleGrid[r][c] = 0;

      // Ensure uniqueness (up to 2 solutions).
      const solutions = solveAndCount(puzzleGrid, 2);
      if (solutions !== 1) {
        puzzleGrid[r][c] = backup; // revert
      } else {
        holes++;
      }
    }

    return puzzleGrid;
  }

  const DIFFICULTY = {
    easy: { holes: 36 },
    medium: { holes: 46 },
    hard: { holes: 54 },
    expert: { holes: 60 },
  };

  function buildBoard() {
    boardEl.innerHTML = '';
    cells = [];

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cellWrap = document.createElement('div');
        const input = document.createElement('input');
        input.inputMode = 'numeric';
        input.autocomplete = 'off';
        input.maxLength = 1;
        input.setAttribute('aria-label', `Row ${r + 1} Column ${c + 1}`);

        cellWrap.className = 'cell';
        cellWrap.dataset.r = r;
        cellWrap.dataset.c = c;

        input.addEventListener('input', () => {
          if (!given[r][c]) {
            const v = input.value.trim();
            if (v === '') {
              puzzle[r][c] = 0;
              cellWrap.classList.remove('wrong');
              return;
            }
            const num = Number(v);
            if (Number.isFinite(num) && num >= 1 && num <= 9) {
              puzzle[r][c] = num;
              cellWrap.classList.remove('wrong');
            } else {
              puzzle[r][c] = 0;
              input.value = '';
              cellWrap.classList.remove('wrong');
            }
          }
        });

        input.addEventListener('keydown', (e) => {
          if (given[r][c]) return;
          if (e.key === 'Backspace' || e.key === 'Delete') {
            // Clear
            puzzle[r][c] = 0;
            cellWrap.classList.remove('wrong');
            return;
          }
          if (/^[1-9]$/.test(e.key)) {
            // Let input event handle it, but force single char.
            input.value = e.key;
            puzzle[r][c] = Number(e.key);
            cellWrap.classList.remove('wrong');
            e.preventDefault();
          }
          if (e.key === '0' || e.key.length === 1) {
            // block invalid
            e.preventDefault();
          }
        });

        cellWrap.appendChild(input);
        boardEl.appendChild(cellWrap);
        cells.push(cellWrap);
      }
    }
  }

  function renderPuzzle() {
    if (!solved || !puzzle || !given) return;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const idx = r * N + c;
        const cellWrap = cells[idx];
        const input = cellWrap.querySelector('input');

        cellWrap.classList.remove('given', 'user', 'wrong');
        input.value = '';

        const v = puzzle[r][c];
        if (given[r][c]) {
          cellWrap.classList.add('given');
          input.value = String(v);
          input.disabled = true;
          input.style.color = 'var(--text)';
        } else {
          cellWrap.classList.add('user');
          input.disabled = false;
          input.value = v ? String(v) : '';
        }
      }
    }

    statusText.textContent = 'New puzzle generated. Good luck!';
  }

  function getUserValue(r, c) {
    return puzzle[r][c];
  }

  function clearUserInputs() {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!given[r][c]) {
          puzzle[r][c] = 0;
          const cellWrap = cells[r * N + c];
          cellWrap.classList.remove('wrong');
          cellWrap.querySelector('input').value = '';
        }
      }
    }
    statusText.textContent = 'Cleared your inputs.';
  }

  function checkSolution() {
    let allCorrect = true;

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cellWrap = cells[r * N + c];
        if (given[r][c]) continue;

        const v = getUserValue(r, c);
        if (v === 0) {
          allCorrect = false;
          continue;
        }

        if (v !== solved[r][c]) {
          allCorrect = false;
          cellWrap.classList.add('wrong');
        } else {
          cellWrap.classList.remove('wrong');
        }
      }
    }

    if (allCorrect) {
      statusText.textContent = 'Solved! All entries are correct.';
    } else {
      statusText.textContent = 'Some entries are incorrect or incomplete.';
    }
  }

  async function generateNewPuzzle() {
    newPuzzleBtn.disabled = true;
    checkBtn.disabled = true;
    clearBtn.disabled = true;
    statusText.textContent = 'Generating puzzle...';

    // Generate solved grid synchronously (fast enough for most browsers).
    solved = generateSolvedGrid();

    const diff = difficultyEl.value;
    const holesTarget = DIFFICULTY[diff].holes;

    // Puzzle generation: remove cells while ensuring uniqueness.
    // Do it in small async slices to keep UI responsive.
    const start = performance.now();
    puzzle = cloneGrid(solved);
    const puzzleGrid = generatePuzzleFromSolved(solved, holesTarget);
    puzzle = puzzleGrid;

    given = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => puzzle[r][c] !== 0));

    renderPuzzle();

    const elapsed = Math.round(performance.now() - start);
    statusText.textContent = `Puzzle ready (${diff}). Generated in ~${elapsed}ms.`;

    newPuzzleBtn.disabled = false;
    checkBtn.disabled = false;
    clearBtn.disabled = false;
  }

  // Init
  buildBoard();
  newPuzzleBtn.addEventListener('click', () => generateNewPuzzle());
  checkBtn.addEventListener('click', () => checkSolution());
  clearBtn.addEventListener('click', () => clearUserInputs());

  // First load
  generateNewPuzzle();
})();

