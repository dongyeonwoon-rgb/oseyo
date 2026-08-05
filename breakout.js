(function () {
  "use strict";

  // --- Constants ---
  const BALL_RADIUS = 8;
  const PADDLE_WIDTH = 90;
  const PADDLE_HEIGHT = 14;
  const PADDLE_SPEED = 7;

  const BRICK_ROWS = 6;
  const BRICK_COLS = 8;
  const BRICK_PADDING = 6;
  const BRICK_OFFSET_TOP = 60;
  const BRICK_OFFSET_SIDE = 20;
  const BRICK_HEIGHT = 20;

  const ROW_COLORS = [
    "#f00000", // top row - highest value
    "#a000f0",
    "#00f000",
    "#f0f000",
    "#f0a000",
    "#0000f0",
    "#00f0f0",
  ];

  const BASE_BALL_SPEED = 4.2;
  const SPEED_PER_LEVEL = 0.45;

  // --- Canvas setup ---
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // --- DOM refs ---
  const scoreEl = document.getElementById("score");
  const levelEl = document.getElementById("level");
  const livesEl = document.getElementById("lives");
  const overlay = document.getElementById("overlay");
  const overlayText = document.getElementById("overlay-text");
  const btnStart = document.getElementById("btn-start");

  // --- Game state ---
  let bricks = [];
  let paddle = null;
  let ball = null;
  let score = 0;
  let level = 1;
  let lives = 3;
  let running = false;
  let paused = false;
  let gameOver = false;
  let waitingToLaunch = true;
  let rafId = null;

  const keys = { left: false, right: false };

  function brickWidth() {
    return (W - BRICK_OFFSET_SIDE * 2 - (BRICK_COLS - 1) * BRICK_PADDING) / BRICK_COLS;
  }

  function createBricks() {
    const bw = brickWidth();
    const arr = [];
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        arr.push({
          x: BRICK_OFFSET_SIDE + c * (bw + BRICK_PADDING),
          y: BRICK_OFFSET_TOP + r * (BRICK_HEIGHT + BRICK_PADDING),
          w: bw,
          h: BRICK_HEIGHT,
          color: ROW_COLORS[r % ROW_COLORS.length],
          points: (BRICK_ROWS - r) * 10,
          alive: true,
        });
      }
    }
    return arr;
  }

  function createPaddle() {
    return {
      x: W / 2 - PADDLE_WIDTH / 2,
      y: H - 30,
      w: PADDLE_WIDTH,
      h: PADDLE_HEIGHT,
    };
  }

  function ballSpeedForLevel() {
    return BASE_BALL_SPEED + (level - 1) * SPEED_PER_LEVEL;
  }

  function createBall(onPaddle) {
    const speed = ballSpeedForLevel();
    return {
      x: paddle.x + paddle.w / 2,
      y: paddle.y - BALL_RADIUS - 1,
      dx: onPaddle ? 0 : speed * (Math.random() < 0.5 ? -1 : 1),
      dy: onPaddle ? 0 : -speed,
      speed,
    };
  }

  // --- Drawing ---
  function drawBricks() {
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(b.x, b.y, b.w, 2);
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(b.x, b.y + b.h - 2, b.w, 2);
      ctx.strokeStyle = "rgba(0,0,0,0.2)";
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  }

  function drawPaddle() {
    ctx.fillStyle = "#00f0f0";
    ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(paddle.x, paddle.y, paddle.w, 3);
  }

  function drawBall() {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#f0f000";
    ctx.fill();
    ctx.closePath();
  }

  function draw() {
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, W, H);
    drawBricks();
    drawPaddle();
    drawBall();
  }

  // --- Update ---
  function movePaddleTo(centerX) {
    paddle.x = Math.min(Math.max(centerX - paddle.w / 2, 0), W - paddle.w);
    if (waitingToLaunch) {
      ball.x = paddle.x + paddle.w / 2;
    }
  }

  function updatePaddle() {
    if (keys.left) paddle.x -= PADDLE_SPEED;
    if (keys.right) paddle.x += PADDLE_SPEED;
    paddle.x = Math.min(Math.max(paddle.x, 0), W - paddle.w);
    if (waitingToLaunch) {
      ball.x = paddle.x + paddle.w / 2;
    }
  }

  function launchBall() {
    if (!waitingToLaunch) return;
    waitingToLaunch = false;
    const speed = ball.speed;
    ball.dx = speed * (Math.random() < 0.5 ? -1 : 1) * 0.6;
    ball.dy = -speed;
  }

  function resetBallOnPaddle() {
    ball = createBall(true);
    waitingToLaunch = true;
  }

  function allBricksCleared() {
    return bricks.every((b) => !b.alive);
  }

  function nextLevel() {
    level++;
    bricks = createBricks();
    resetBallOnPaddle();
    updateUI();
  }

  function loseLife() {
    lives--;
    updateUI();
    if (lives <= 0) {
      endGame();
      return;
    }
    resetBallOnPaddle();
  }

  function updateBall() {
    if (waitingToLaunch) return;

    ball.x += ball.dx;
    ball.y += ball.dy;

    // Walls
    if (ball.x - BALL_RADIUS < 0) {
      ball.x = BALL_RADIUS;
      ball.dx *= -1;
    } else if (ball.x + BALL_RADIUS > W) {
      ball.x = W - BALL_RADIUS;
      ball.dx *= -1;
    }
    if (ball.y - BALL_RADIUS < 0) {
      ball.y = BALL_RADIUS;
      ball.dy *= -1;
    }

    // Paddle collision
    if (
      ball.dy > 0 &&
      ball.y + BALL_RADIUS >= paddle.y &&
      ball.y + BALL_RADIUS <= paddle.y + paddle.h + 6 &&
      ball.x >= paddle.x - BALL_RADIUS &&
      ball.x <= paddle.x + paddle.w + BALL_RADIUS
    ) {
      ball.y = paddle.y - BALL_RADIUS;
      const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2); // -1..1
      const angle = hitPos * (Math.PI / 3); // up to 60 degrees
      const speed = ball.speed;
      ball.dx = speed * Math.sin(angle);
      ball.dy = -speed * Math.cos(angle);
    }

    // Bricks collision
    for (const b of bricks) {
      if (!b.alive) continue;
      if (
        ball.x + BALL_RADIUS > b.x &&
        ball.x - BALL_RADIUS < b.x + b.w &&
        ball.y + BALL_RADIUS > b.y &&
        ball.y - BALL_RADIUS < b.y + b.h
      ) {
        b.alive = false;
        score += b.points;
        updateUI();

        const overlapLeft = ball.x + BALL_RADIUS - b.x;
        const overlapRight = b.x + b.w - (ball.x - BALL_RADIUS);
        const overlapTop = ball.y + BALL_RADIUS - b.y;
        const overlapBottom = b.y + b.h - (ball.y - BALL_RADIUS);
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapLeft || minOverlap === overlapRight) {
          ball.dx *= -1;
        } else {
          ball.dy *= -1;
        }
        break;
      }
    }

    // Fell below paddle
    if (ball.y - BALL_RADIUS > H) {
      loseLife();
      return;
    }

    if (allBricksCleared()) {
      nextLevel();
    }
  }

  function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    livesEl.textContent = lives;
  }

  // --- Game loop ---
  function loop() {
    if (!running || paused || gameOver) return;
    updatePaddle();
    updateBall();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // --- Game flow ---
  function startGame() {
    score = 0;
    level = 1;
    lives = 3;
    gameOver = false;
    paused = false;
    running = true;
    bricks = createBricks();
    paddle = createPaddle();
    resetBallOnPaddle();
    updateUI();
    draw();
    overlay.classList.add("hidden");
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function endGame() {
    gameOver = true;
    running = false;
    cancelAnimationFrame(rafId);
    overlayText.textContent = "GAME OVER";
    btnStart.textContent = "RETRY";
    overlay.classList.remove("hidden");
    draw();
  }

  function togglePause() {
    if (gameOver || !running) return;
    paused = !paused;
    if (paused) {
      cancelAnimationFrame(rafId);
      overlayText.textContent = "PAUSED";
      btnStart.textContent = "RESUME";
      overlay.classList.remove("hidden");
    } else {
      overlay.classList.add("hidden");
      rafId = requestAnimationFrame(loop);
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
        keys.left = true;
        break;
      case "ArrowRight":
        e.preventDefault();
        keys.right = true;
        break;
      case " ":
        e.preventDefault();
        launchBall();
        break;
    }
  });

  document.addEventListener("keyup", (e) => {
    switch (e.key) {
      case "ArrowLeft":
        keys.left = false;
        break;
      case "ArrowRight":
        keys.right = false;
        break;
    }
  });

  // Mouse control
  canvas.addEventListener("mousemove", (e) => {
    if (!running || paused || gameOver) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    movePaddleTo((e.clientX - rect.left) * scaleX);
  });

  canvas.addEventListener("click", () => {
    if (running && !paused && !gameOver) launchBall();
  });

  // Touch control (drag on canvas)
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!running || paused || gameOver) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const touchX = e.touches[0].clientX - rect.left;
      movePaddleTo(touchX * scaleX);
    },
    { passive: false }
  );

  canvas.addEventListener("touchstart", () => {
    if (running && !paused && !gameOver) launchBall();
  });

  // Start / Resume button
  btnStart.addEventListener("click", () => {
    if (paused) {
      togglePause();
    } else {
      startGame();
    }
  });

  // Mobile buttons
  function bindHold(el, onDown, onUp) {
    el.addEventListener("mousedown", onDown);
    el.addEventListener("mouseup", onUp);
    el.addEventListener("mouseleave", onUp);
    el.addEventListener("touchstart", (e) => {
      e.preventDefault();
      onDown();
    });
    el.addEventListener("touchend", (e) => {
      e.preventDefault();
      onUp();
    });
  }

  bindHold(
    document.getElementById("btn-left"),
    () => (keys.left = true),
    () => (keys.left = false)
  );
  bindHold(
    document.getElementById("btn-right"),
    () => (keys.right = true),
    () => (keys.right = false)
  );
  document.getElementById("btn-launch").addEventListener("click", () => {
    if (running && !paused && !gameOver) launchBall();
  });

  // --- Initial draw ---
  bricks = createBricks();
  paddle = createPaddle();
  ball = createBall(true);
  draw();
})();
