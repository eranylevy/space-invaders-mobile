(() => {
  "use strict";

  const WIDTH = 800;
  const HEIGHT = 600;
  const FPS_MS = 1000 / 60;
  const BEST_KEY = "space_invaders_best_score";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const bestLabel = document.getElementById("best-label");
  const muteBtn = document.getElementById("mute-btn");
  const btnLeft = document.getElementById("btn-left");
  const btnRight = document.getElementById("btn-right");
  const btnFire = document.getElementById("btn-fire");

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playShoot() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(500, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playPlayerHit() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.linearRampToValueAtTime(800, now + 0.3);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    playExplosion() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const duration = 0.45;

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + duration);
      oscGain.gain.setValueAtTime(0.16, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);

      const sampleCount = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
      }
      const noise = this.ctx.createBufferSource();
      const noiseGain = this.ctx.createGain();
      noise.buffer = buffer;
      noiseGain.gain.setValueAtTime(0.12, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      noise.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(now);
    }
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  class PlayerShip {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 40;
      this.h = 20;
      this.speed = 5;
    }

    move(left, right) {
      if (left && this.x > 0) this.x -= this.speed;
      if (right && this.x + this.w < WIDTH) this.x += this.speed;
      if (this.x < 0) this.x = 0;
      if (this.x + this.w > WIDTH) this.x = WIDTH - this.w;
    }

    draw() {
      ctx.fillStyle = "#00ff00";
      ctx.fillRect(Math.floor(this.x), this.y, this.w, this.h);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.floor(this.x + this.w / 2 - 2), this.y - 5, 4, 5);
    }
  }

  class Enemy {
    constructor(x, y, speedX = 1) {
      this.x = x;
      this.y = y;
      this.w = 30;
      this.h = 20;
      this.speedX = speedX;
      this.moveDownDist = 20;
      this.active = true;
      this.shootTimer = randInt(100, 300);
    }

    move() {
      this.x += this.speedX;
    }

    moveDown() {
      this.y += this.moveDownDist;
      this.speedX *= -1;
    }

    draw() {
      if (!this.active) return;
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(Math.floor(this.x), Math.floor(this.y), this.w, this.h);
      ctx.fillStyle = "#ffff00";
      ctx.fillRect(Math.floor(this.x + this.w / 2 - 5), Math.floor(this.y), 10, 5);
    }
  }

  class Barrier {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 60;
      this.h = 30;
      this.health = 4;
    }

    color() {
      if (this.health >= 4) return "#00ff00";
      if (this.health === 3) return "#96ff00";
      if (this.health === 2) return "#ffff00";
      if (this.health === 1) return "#ff9600";
      return "#646464";
    }

    draw() {
      if (this.health <= 0) return;
      ctx.fillStyle = this.color();
      ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + this.h / 2);
      ctx.lineTo(this.x + this.w, this.y + this.h / 2);
      ctx.moveTo(this.x + this.w / 2, this.y);
      ctx.lineTo(this.x + this.w / 2, this.y + this.h);
      ctx.stroke();
    }
  }

  class Bullet {
    constructor(x, y, speedY, color = "#ffffff") {
      this.x = x;
      this.y = y;
      this.speedY = speedY;
      this.color = color;
      this.radius = 3;
    }

    rect() {
      return {
        x: this.x - this.radius,
        y: this.y - this.radius,
        w: this.radius * 2,
        h: this.radius * 2,
      };
    }

    move() {
      this.y += this.speedY;
    }

    isOffScreen() {
      return this.y < 0 || this.y > HEIGHT;
    }

    draw() {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const sound = new SoundManager();
  let bestScore = Number(localStorage.getItem(BEST_KEY) || "0");
  bestLabel.textContent = `BEST: ${bestScore}`;

  const state = {
    mode: "menu", // "menu" | "playing"
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    barriers: [],
    score: 0,
    lives: 3,
    wave: 1,
    gameOver: false,
    fireCooldown: 0,
  };

  function createBarriers() {
    state.barriers = [];
    const barrierY = HEIGHT - 120;
    const spacing = Math.floor(WIDTH / 5);
    for (let i = 0; i < 4; i++) {
      state.barriers.push(new Barrier(spacing * (i + 1) - 30, barrierY));
    }
  }

  function createEnemies(speedX = 1) {
    state.enemies = [];
    const rows = 5;
    const cols = 10;
    const spacingX = 50;
    const spacingY = 40;
    const startX = Math.floor((WIDTH - cols * spacingX) / 2);
    const startY = 50;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        state.enemies.push(new Enemy(startX + c * spacingX, startY + r * spacingY, speedX));
      }
    }
  }

  function startGame() {
    sound.unlock();
    state.mode = "playing";
    state.player = new PlayerShip(Math.floor(WIDTH / 2) - 20, HEIGHT - 50);
    state.bullets = [];
    state.enemyBullets = [];
    state.score = 0;
    state.lives = 3;
    state.wave = 1;
    state.gameOver = false;
    state.fireCooldown = 0;
    createEnemies(1);
    createBarriers();
  }

  function updateBestScore() {
    if (state.score > bestScore) {
      bestScore = state.score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      bestLabel.textContent = `BEST: ${bestScore}`;
    }
  }

  function playerShoot() {
    if (state.mode !== "playing" || state.gameOver) return;
    if (state.bullets.length < 5) {
      state.bullets.push(new Bullet(state.player.x + state.player.w / 2, state.player.y, -5, "#ffffff"));
      sound.playShoot();
    }
  }

  function updateGame() {
    if (state.mode !== "playing" || state.gameOver) return;

    const left = input.left || keys.ArrowLeft || keys.KeyA;
    const right = input.right || keys.ArrowRight || keys.KeyD;
    state.player.move(left, right);

    if (state.fireCooldown > 0) state.fireCooldown--;
    if ((input.fire || keys.Space) && state.fireCooldown === 0) {
      playerShoot();
      state.fireCooldown = 14;
    }

    // Move player bullets
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const bullet = state.bullets[i];
      bullet.move();
      if (bullet.isOffScreen()) {
        state.bullets.splice(i, 1);
        continue;
      }

      const bRect = bullet.rect();
      let consumed = false;

      for (const enemy of state.enemies) {
        if (enemy.active && rectsOverlap(bRect, enemy)) {
          enemy.active = false;
          state.bullets.splice(i, 1);
          state.score += 10;
          updateBestScore();
          sound.playExplosion();
          consumed = true;
          break;
        }
      }

      if (!consumed) {
        for (const barrier of state.barriers) {
          if (barrier.health > 0 && rectsOverlap(bRect, barrier)) {
            barrier.health -= 1;
            state.bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    // Move enemy bullets
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = state.enemyBullets[i];
      bullet.move();
      if (bullet.isOffScreen()) {
        state.enemyBullets.splice(i, 1);
        continue;
      }

      const bRect = bullet.rect();
      let hitBarrier = false;

      for (const barrier of state.barriers) {
        if (barrier.health > 0 && rectsOverlap(bRect, barrier)) {
          barrier.health -= 1;
          state.enemyBullets.splice(i, 1);
          hitBarrier = true;
          break;
        }
      }

      if (!hitBarrier && rectsOverlap(bRect, state.player)) {
        state.enemyBullets.splice(i, 1);
        state.lives -= 1;
        sound.playPlayerHit();
        if (state.lives <= 0) {
          state.gameOver = true;
        }
      }
    }

    // Update enemies
    let moveDown = false;
    for (const enemy of state.enemies) {
      if (!enemy.active) continue;
      if (enemy.shootTimer > 0) enemy.shootTimer--;
      if (enemy.shootTimer <= 0) {
        state.enemyBullets.push(new Bullet(enemy.x + enemy.w / 2, enemy.y + enemy.h, 3, "#ff0000"));
        enemy.shootTimer = randInt(200, 500);
      }

      enemy.move();
      if (enemy.x <= 0 || enemy.x + enemy.w >= WIDTH) {
        moveDown = true;
      }
    }

    if (moveDown) {
      for (const enemy of state.enemies) {
        if (enemy.active) enemy.moveDown();
      }
    }

    for (const enemy of state.enemies) {
      if (enemy.active && enemy.y + enemy.h >= HEIGHT - 60) {
        state.gameOver = true;
        break;
      }
    }

    if (!state.enemies.some((e) => e.active)) {
      state.wave += 1;
      createEnemies(1 + (state.wave - 1) * 0.5);
    }
  }

  function drawMenu() {
    ctx.fillStyle = "#0a0a1e";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.textAlign = "center";
    ctx.fillStyle = "#64c8ff";
    ctx.font = "bold 56px system-ui, sans-serif";
    ctx.fillText("SPACE INVADERS", WIDTH / 2, 230);

    ctx.fillStyle = "#96c8ff";
    ctx.font = "28px system-ui, sans-serif";
    ctx.fillText("Tap Screen or Press SPACE to Start", WIDTH / 2, 330);

    ctx.fillStyle = "#7a8fb8";
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("Mobile: use buttons below | Desktop: A/D or Arrows + SPACE", WIDTH / 2, 410);
  }

  function drawGame() {
    ctx.fillStyle = "#0a0a14";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (const barrier of state.barriers) barrier.draw();
    state.player.draw();
    for (const enemy of state.enemies) enemy.draw();
    for (const bullet of state.bullets) bullet.draw();
    for (const bullet of state.enemyBullets) bullet.draw();

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.fillText(`Score: ${state.score}`, 14, 30);
    ctx.fillText(`Lives: ${state.lives}`, 14, 60);
    ctx.fillText(`Wave: ${state.wave}`, 14, 90);

    if (state.gameOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.textAlign = "center";
      ctx.fillStyle = "#ff2a2a";
      ctx.font = "bold 64px system-ui, sans-serif";
      ctx.fillText("GAME OVER", WIDTH / 2, HEIGHT / 2 - 20);

      ctx.fillStyle = "#ffffff";
      ctx.font = "26px system-ui, sans-serif";
      ctx.fillText("Tap Screen or Press R to Restart", WIDTH / 2, HEIGHT / 2 + 40);
    }
  }

  // Input handling: keyboard + multi-touch pointer events
  const keys = Object.create(null);
  const input = { left: false, right: false, fire: false };
  const buttonPointers = { left: new Set(), right: new Set(), fire: new Set() };

  function syncButtonVisuals() {
    input.left = buttonPointers.left.size > 0;
    input.right = buttonPointers.right.size > 0;
    input.fire = buttonPointers.fire.size > 0;
    btnLeft.classList.toggle("active", input.left);
    btnRight.classList.toggle("active", input.right);
    btnFire.classList.toggle("active", input.fire);
  }

  function bindHoldButton(el, key, onPress) {
    const release = (e) => {
      if (buttonPointers[key].delete(e.pointerId)) {
        syncButtonVisuals();
      }
    };

    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
      buttonPointers[key].add(e.pointerId);
      syncButtonVisuals();
      if (onPress) onPress();
    });

    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
  }

  bindHoldButton(btnLeft, "left");
  bindHoldButton(btnRight, "right");
  bindHoldButton(btnFire, "fire", () => {
    if (state.mode === "menu" || state.gameOver) {
      startGame();
    } else if (state.fireCooldown === 0) {
      playerShoot();
      state.fireCooldown = 14;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (state.mode === "menu" || state.gameOver) {
      startGame();
    }
  });

  muteBtn.addEventListener("click", () => {
    sound.unlock();
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    sound.unlock();
    keys[e.code] = true;

    if (e.code === "Space") {
      if (state.mode === "menu") {
        startGame();
      } else if (!state.gameOver && !e.repeat) {
        playerShoot();
        state.fireCooldown = 14;
      }
    } else if (e.code === "KeyR" && state.gameOver) {
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Fixed 60 Hz simulation loop so 90/120Hz phones run at normal speed
  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const delta = Math.min(now - lastTime, 100);
    lastTime = now;
    accumulator += delta;

    while (accumulator >= FPS_MS) {
      updateGame();
      accumulator -= FPS_MS;
    }

    if (state.mode === "menu") {
      drawMenu();
    } else {
      drawGame();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
