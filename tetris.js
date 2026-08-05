(function () {
  "use strict";

  // --- Constants ---
  const COLS = 10;
  const ROWS = 20;
  const BLOCK_SIZE = 30;
  const COLORS = [
    null,
    "#00f0f0", // I - cyan
    "#0000f0", // J - blue
    "#f0a000", // L - orange
    "#f0f000", // O - yellow
    "#00f000", // S - green
    "#a000f0", // T - purple
    "#f00000", // Z - red
  ];

  // Tetromino shapes (each rotation state)
  const SHAPES = [
    null,
    // I
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    // J
    [
      [2, 0, 0],
      [2, 2, 2],
      [0, 0, 0],
    ],
    // L
    [
      [0, 0, 3],
      [3, 3, 3],
      [0, 0, 0],
    ],
    // O
    [
      [4, 4],
      [4, 4],
    ],
    // S
    [
      [0, 5, 5],
      [5, 5, 0],
      [0, 0, 0],
    ],
    // T
    [
      [0, 6, 0],
      [6, 6, 6],
      [0, 0, 0],
    ],
    // Z
    [
      [7, 7, 0],
      [0, 7, 7],
      [0, 0, 0],
    ],
  ];

  const LINE_POINTS = [0, 100, 300, 500, 800];
  const LEVEL_SPEEDS = [
    800, 720, 630, 550, 470, 380, 300, 220, 150, 100, 80, 60, 50, 40, 30,
  ];

  // --- Canvas setup ---
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const nextCanvas = document.getElementById("next-piece");
  const nextCtx = nextCanvas.getContext("2d");

  // --- DOM refs ---
  const scoreEl = document.getElementById("score");
  const levelEl = document.getElementById("level");
  const linesEl = document.getElementById("lines");
  const overlay = document.getElementById("overlay");
  const overlayText = document.getElementById("overlay-text");
  const btnStart = document.getElementById("btn-start");

  // --- Game state ---
  let board = createBoard();
  let current = null;
  let nextPiece = null;
  let score = 0;
  let level = 1;
  let lines = 0;
  let gameOver = false;
  let paused = false;
  let dropTimer = null;
  let running = false;

  // --- Board helpers ---
  function createBoard() {
    const b = [];
    for (let r = 0; r < ROWS; r++) {
      b.push(new Array(COLS).fill(0));
    }
    return b;
  }

  // --- Piece ---
  function randomType() {
    return Math.floor(Math.random() * 7) + 1;
  }

  function createPiece(type) {
    const shape = SHAPES[type].map((row) => [...row]);
    return {
      type,
      shape,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0,
    };
  }

  function rotate(shape) {
    const N = shape.length;
    const rotated = [];
    for (let r = 0; r < N; r++) {
      rotated.push([]);
      for (let c = 0; c < N; c++) {
        rotated[r][c] = shape[N - 1 - c][r];
      }
    }
    return rotated;
  }

  function isValid(shape, offX, offY) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = offX + c;
        const ny = offY + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && board[ny][nx]) return false;
      }
    }
    return true;
  }

  function placePiece() {
    for (let r = 0; r < current.shape.length; r++) {
      for (let c = 0; c < current.shape[r].length; c++) {
        if (!current.shape[r][c]) continue;
        const ny = current.y + r;
        const nx = current.x + c;
        if (ny < 0) {
          endGame();
          return;
        }
        board[ny][nx] = current.type;
      }
    }
    clearLines();
    spawnPiece();
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((cell) => cell !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array(COLS).fill(0));
        cleared++;
        r++; // recheck this row
      }
    }
    if (cleared > 0) {
      lines += cleared;
      score += LINE_POINTS[cleared] * level;
      level = Math.floor(lines / 10) + 1;
      updateUI();
      resetTimer();
    }
  }

  function spawnPiece() {
    current = nextPiece || createPiece(randomType());
    nextPiece = createPiece(randomType());
    drawNextPiece();

    if (!isValid(current.shape, current.x, current.y)) {
      endGame();
    }
  }

  // --- Drawing ---
  // Draws one Tetris cell as a cute cat face, tinted by piece color.
  function drawCatFace(context, px, py, size, color) {
    const cx = px + size / 2;
    const cy = py + size * 0.56;
    const r = size * 0.34;

    context.save();

    // Cell background
    context.fillStyle = "rgba(255,255,255,0.05)";
    context.fillRect(px, py, size, size);

    // Ears
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(cx - r * 0.9, cy - r * 0.6);
    context.lineTo(cx - r * 1.3, cy - r * 1.6);
    context.lineTo(cx - r * 0.2, cy - r * 1.05);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + r * 0.9, cy - r * 0.6);
    context.lineTo(cx + r * 1.3, cy - r * 1.6);
    context.lineTo(cx + r * 0.2, cy - r * 1.05);
    context.closePath();
    context.fill();

    // Inner ears
    context.fillStyle = "#ffb3c6";
    context.beginPath();
    context.moveTo(cx - r * 0.8, cy - r * 0.7);
    context.lineTo(cx - r * 1.02, cy - r * 1.3);
    context.lineTo(cx - r * 0.48, cy - r * 1.0);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + r * 0.8, cy - r * 0.7);
    context.lineTo(cx + r * 1.02, cy - r * 1.3);
    context.lineTo(cx + r * 0.48, cy - r * 1.0);
    context.closePath();
    context.fill();

    // Head
    context.fillStyle = color;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();

    // Muzzle patch
    context.fillStyle = "rgba(255,255,255,0.9)";
    context.beginPath();
    context.ellipse(cx, cy + r * 0.4, r * 0.55, r * 0.4, 0, 0, Math.PI * 2);
    context.fill();

    // Closed happy eyes
    context.strokeStyle = "rgba(0,0,0,0.75)";
    context.lineWidth = Math.max(1, size * 0.05);
    context.lineCap = "round";
    context.beginPath();
    context.arc(cx - r * 0.42, cy - r * 0.05, r * 0.24, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
    context.beginPath();
    context.arc(cx + r * 0.42, cy - r * 0.05, r * 0.24, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();

    // Nose
    context.fillStyle = "#ff7a9c";
    context.beginPath();
    context.moveTo(cx - r * 0.09, cy + r * 0.18);
    context.lineTo(cx + r * 0.09, cy + r * 0.18);
    context.lineTo(cx, cy + r * 0.32);
    context.closePath();
    context.fill();

    // Border
    context.strokeStyle = "rgba(0,0,0,0.25)";
    context.lineWidth = 1;
    context.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);

    context.restore();
  }

  function drawBlock(context, x, y, color, size) {
    drawCatFace(context, x * size, y * size, size, color);
  }

  function getGhostY() {
    let gy = current.y;
    while (isValid(current.shape, current.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  function draw() {
    // Clear
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
      }
    }

    // Board
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) {
          drawBlock(ctx, c, r, COLORS[board[r][c]], BLOCK_SIZE);
        }
      }
    }

    if (current && !gameOver) {
      // Ghost piece
      const ghostY = getGhostY();
      for (let r = 0; r < current.shape.length; r++) {
        for (let c = 0; c < current.shape[r].length; c++) {
          if (!current.shape[r][c]) continue;
          ctx.fillStyle = "rgba(255,255,255,0.1)";
          ctx.fillRect(
            (current.x + c) * BLOCK_SIZE,
            (ghostY + r) * BLOCK_SIZE,
            BLOCK_SIZE,
            BLOCK_SIZE
          );
          ctx.strokeStyle = "rgba(255,255,255,0.2)";
          ctx.strokeRect(
            (current.x + c) * BLOCK_SIZE,
            (ghostY + r) * BLOCK_SIZE,
            BLOCK_SIZE,
            BLOCK_SIZE
          );
        }
      }

      // Current piece
      for (let r = 0; r < current.shape.length; r++) {
        for (let c = 0; c < current.shape[r].length; c++) {
          if (!current.shape[r][c]) continue;
          drawBlock(
            ctx,
            current.x + c,
            current.y + r,
            COLORS[current.type],
            BLOCK_SIZE
          );
        }
      }
    }
  }

  function drawNextPiece() {
    nextCtx.fillStyle = "#1a1a2e";
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPiece) return;
    const size = 25;
    const shape = nextPiece.shape;
    const offX = Math.floor((nextCanvas.width - shape[0].length * size) / 2);
    const offY = Math.floor((nextCanvas.height - shape.length * size) / 2);
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        drawCatFace(nextCtx, offX + c * size, offY + r * size, size, COLORS[nextPiece.type]);
      }
    }
  }

  function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = lines;
  }

  // --- Game actions ---
  function moveLeft() {
    if (isValid(current.shape, current.x - 1, current.y)) {
      current.x--;
      draw();
    }
  }

  function moveRight() {
    if (isValid(current.shape, current.x + 1, current.y)) {
      current.x++;
      draw();
    }
  }

  function moveDown() {
    if (isValid(current.shape, current.x, current.y + 1)) {
      current.y++;
      draw();
      return true;
    }
    placePiece();
    draw();
    return false;
  }

  function hardDrop() {
    while (isValid(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 2;
    }
    placePiece();
    updateUI();
    draw();
  }

  function rotatePiece() {
    const rotated = rotate(current.shape);
    // Wall kick: try original, then left/right offsets
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (isValid(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        draw();
        return;
      }
    }
  }

  // --- Timer ---
  function getSpeed() {
    const idx = Math.min(level - 1, LEVEL_SPEEDS.length - 1);
    return LEVEL_SPEEDS[idx];
  }

  function tick() {
    if (gameOver || paused) return;
    moveDown();
    dropTimer = setTimeout(tick, getSpeed());
  }

  function resetTimer() {
    clearTimeout(dropTimer);
    if (!gameOver && !paused && running) {
      dropTimer = setTimeout(tick, getSpeed());
    }
  }

  // --- Game flow ---
  function startGame() {
    board = createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    paused = false;
    running = true;
    current = null;
    nextPiece = null;
    updateUI();
    spawnPiece();
    draw();
    overlay.classList.add("hidden");
    resetTimer();
  }

  function endGame() {
    gameOver = true;
    running = false;
    clearTimeout(dropTimer);
    overlayText.textContent = "GAME OVER";
    btnStart.textContent = "RETRY";
    overlay.classList.remove("hidden");
    draw();
  }

  function togglePause() {
    if (gameOver || !running) return;
    paused = !paused;
    if (paused) {
      clearTimeout(dropTimer);
      overlayText.textContent = "PAUSED";
      btnStart.textContent = "RESUME";
      overlay.classList.remove("hidden");
    } else {
      overlay.classList.add("hidden");
      resetTimer();
    }
  }

  // --- Input ---
  document.addEventListener("keydown", (e) => {
    if (!running && e.key !== "Enter") return;

    if (e.key === "Enter" && !running) {
      startGame();
      return;
    }

    if (e.key === "p" || e.key === "P") {
      togglePause();
      return;
    }

    if (gameOver || paused) return;

    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        moveLeft();
        break;
      case "ArrowRight":
        e.preventDefault();
        moveRight();
        break;
      case "ArrowDown":
        e.preventDefault();
        moveDown();
        score += 1;
        updateUI();
        break;
      case "ArrowUp":
        e.preventDefault();
        rotatePiece();
        break;
      case " ":
        e.preventDefault();
        hardDrop();
        break;
    }
  });

  // Mobile controls
  btnStart.addEventListener("click", () => {
    if (paused) {
      togglePause();
    } else {
      startGame();
    }
  });

  document.getElementById("btn-left").addEventListener("click", () => {
    if (running && !paused && !gameOver) moveLeft();
  });
  document.getElementById("btn-right").addEventListener("click", () => {
    if (running && !paused && !gameOver) moveRight();
  });
  document.getElementById("btn-rotate").addEventListener("click", () => {
    if (running && !paused && !gameOver) rotatePiece();
  });
  document.getElementById("btn-down").addEventListener("click", () => {
    if (running && !paused && !gameOver) {
      moveDown();
      score += 1;
      updateUI();
    }
  });
  document.getElementById("btn-drop").addEventListener("click", () => {
    if (running && !paused && !gameOver) hardDrop();
  });

  // --- Initial draw ---
  draw();
  drawNextPiece();
})();
