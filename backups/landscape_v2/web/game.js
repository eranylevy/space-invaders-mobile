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
  const autoFireBtn = document.getElementById("autofire-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const btnLeft = document.getElementById("btn-left");
  const btnRight = document.getElementById("btn-right");
  const btnFire = document.getElementById("btn-fire");

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function vibrate(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  // Pre-render deep-space nebula + distant shaded planet once for 60fps mobile performance
  function createNebulaBackdrop() {
    const off = document.createElement("canvas");
    off.width = WIDTH;
    off.height = HEIGHT;
    const octx = off.getContext("2d");

    const bgGrad = octx.createLinearGradient(0, 0, 0, HEIGHT);
    bgGrad.addColorStop(0, "#040611");
    bgGrad.addColorStop(0.55, "#070c1e");
    bgGrad.addColorStop(1, "#0b1126");
    octx.fillStyle = bgGrad;
    octx.fillRect(0, 0, WIDTH, HEIGHT);

    const nebulae = [
      { x: 170, y: 140, r: 230, c0: "rgba(38, 92, 195, 0.16)", c1: "rgba(38, 92, 195, 0)" },
      { x: 640, y: 220, r: 260, c0: "rgba(130, 42, 165, 0.14)", c1: "rgba(130, 42, 165, 0)" },
      { x: 410, y: 460, r: 240, c0: "rgba(18, 125, 155, 0.11)", c1: "rgba(18, 125, 155, 0)" },
    ];
    for (const n of nebulae) {
      const grad = octx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      grad.addColorStop(0, n.c0);
      grad.addColorStop(1, n.c1);
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      octx.fill();
    }

    // Distant atmospheric planet in upper-right corner
    const px = 670;
    const py = 128;
    const pr = 56;
    const halo = octx.createRadialGradient(px - 10, py - 10, pr * 0.7, px, py, pr * 1.45);
    halo.addColorStop(0, "rgba(70, 145, 255, 0.16)");
    halo.addColorStop(1, "rgba(70, 145, 255, 0)");
    octx.fillStyle = halo;
    octx.beginPath();
    octx.arc(px, py, pr * 1.45, 0, Math.PI * 2);
    octx.fill();

    const pGrad = octx.createRadialGradient(px - 20, py - 20, 6, px + 8, py + 8, pr);
    pGrad.addColorStop(0, "#4d7ac7");
    pGrad.addColorStop(0.55, "#1f325c");
    pGrad.addColorStop(1, "#070b18");
    octx.fillStyle = pGrad;
    octx.beginPath();
    octx.arc(px, py, pr, 0, Math.PI * 2);
    octx.fill();

    return off;
  }

  const nebulaBackdrop = createNebulaBackdrop();

  class Starfield {
    constructor() {
      this.stars = [];
      const layers = [
        { count: 55, speed: 0.15, minR: 0.7, maxR: 1.2, alpha: 0.45 },
        { count: 35, speed: 0.35, minR: 1.0, maxR: 1.7, alpha: 0.72 },
        { count: 16, speed: 0.7, minR: 1.4, maxR: 2.2, alpha: 0.95 },
      ];
      for (const layer of layers) {
        for (let i = 0; i < layer.count; i++) {
          this.stars.push({
            x: Math.random() * WIDTH,
            y: Math.random() * HEIGHT,
            speed: layer.speed,
            r: randRange(layer.minR, layer.maxR),
            baseAlpha: layer.alpha,
            twinklePhase: Math.random() * Math.PI * 2,
            tint: Math.random() < 0.2 ? "#b8dcff" : Math.random() < 0.15 ? "#ffe7c2" : "#ffffff",
          });
        }
      }
    }

    update(parallaxDx) {
      for (const s of this.stars) {
        s.y += s.speed;
        s.x -= parallaxDx * s.speed * 0.25;
        s.twinklePhase += 0.04;
        if (s.y > HEIGHT + 2) {
          s.y = -2;
          s.x = Math.random() * WIDTH;
        }
        if (s.x < -2) s.x = WIDTH + 2;
        if (s.x > WIDTH + 2) s.x = -2;
      }
    }

    draw() {
      ctx.drawImage(nebulaBackdrop, 0, 0);
      for (const s of this.stars) {
        const twinkle = 0.72 + 0.28 * Math.sin(s.twinklePhase);
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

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

    playShoot(spread = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      sub.type = "sine";
      osc.frequency.setValueAtTime(spread ? 1080 : 920, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      sub.frequency.setValueAtTime(460, now);
      sub.frequency.exponentialRampToValueAtTime(140, now + 0.09);

      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      sub.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.09);
      sub.stop(now + 0.09);
    }

    playBarrierHit() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    playShieldAbsorb() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playPlayerHit() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.35);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    }

    playPowerUp() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const start = now + i * 0.045;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.1, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.12);
      });
    }

    playExplosion() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const duration = 0.42;

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + duration);
      oscGain.gain.setValueAtTime(0.15, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);

      const sampleCount = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const env = Math.pow(1 - i / sampleCount, 1.4);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + duration);
      const noiseGain = this.ctx.createGain();
      noise.buffer = buffer;
      noiseGain.gain.setValueAtTime(0.16, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(now);
    }

    playWaveClear() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        const start = now + idx * 0.07;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.16);
      });
    }
  }

  class PlayerShip {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 44;
      this.h = 24;
      this.speed = 5.5;
      this.vx = 0;
      this.tilt = 0;
      this.muzzleFlash = 0;
      this.hitFlash = 0;
      this.invulnTimer = 0;
      this.hasShield = false;
      this.spreadTimer = 0;
      this.rapidTimer = 0;
      this.thrusterPhase = 0;
    }

    hitbox() {
      // Slightly forgiving hitbox inset so wingtip grazes don't feel unfair
      return {
        x: this.x + 5,
        y: this.y + 3,
        w: this.w - 10,
        h: this.h - 5,
      };
    }

    move(left, right, dragTargetX = null) {
      let vx = 0;
      if (dragTargetX !== null) {
        const center = this.x + this.w / 2;
        const diff = dragTargetX - center;
        if (Math.abs(diff) > 2) {
          vx = Math.max(-this.speed * 1.4, Math.min(this.speed * 1.4, diff * 0.28));
        }
      } else {
        const dir = (right ? 1 : 0) - (left ? 1 : 0);
        vx = dir * this.speed;
      }

      this.vx = vx;
      this.x += this.vx;
      if (this.x < 6) {
        this.x = 6;
        this.vx = 0;
      }
      if (this.x + this.w > WIDTH - 6) {
        this.x = WIDTH - 6 - this.w;
        this.vx = 0;
      }

      const targetTilt = Math.max(-0.2, Math.min(0.2, (this.vx / this.speed) * 0.16));
      this.tilt += (targetTilt - this.tilt) * 0.25;
      this.thrusterPhase += 0.35;
      if (this.muzzleFlash > 0) this.muzzleFlash--;
      if (this.hitFlash > 0) this.hitFlash--;
      if (this.invulnTimer > 0) this.invulnTimer--;
      if (this.spreadTimer > 0) this.spreadTimer--;
      if (this.rapidTimer > 0) this.rapidTimer--;
      return this.vx;
    }

    draw() {
      // Blink slightly during post-hit invulnerability
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer / 4) % 2 === 1) {
        ctx.globalAlpha = 0.45;
      }

      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.tilt);

      // Twin engine plasma thrusters
      const thrustBoost = Math.abs(this.vx) > 0.2 ? 1.38 : 1.0;
      const flameLen = (9 + Math.sin(this.thrusterPhase) * 3.5) * thrustBoost;
      for (const offsetX of [-9, 9]) {
        const grad = ctx.createLinearGradient(offsetX, 10, offsetX, 10 + flameLen);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.35, this.rapidTimer > 0 ? "#ffb84d" : "#3cd8ff");
        grad.addColorStop(1, "rgba(0, 110, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(offsetX - 3.5, 9);
        ctx.lineTo(offsetX + 3.5, 9);
        ctx.lineTo(offsetX, 10 + flameLen);
        ctx.closePath();
        ctx.fill();
      }

      // Wingtip laser cannons
      ctx.fillStyle = this.spreadTimer > 0 ? "#7df9ff" : "#8ea6c9";
      ctx.fillRect(-20, -4, 3, 12);
      ctx.fillRect(17, -4, 3, 12);

      // Swept metallic fuselage & delta wings
      const hullGrad = ctx.createLinearGradient(-22, -12, 22, 12);
      if (this.hitFlash > 0) {
        hullGrad.addColorStop(0, "#ff9999");
        hullGrad.addColorStop(1, "#ff3344");
      } else {
        hullGrad.addColorStop(0, "#d8e6ff");
        hullGrad.addColorStop(0.5, "#6f8db8");
        hullGrad.addColorStop(1, "#354b6e");
      }
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(7, -3);
      ctx.lineTo(22, 7);
      ctx.lineTo(18, 12);
      ctx.lineTo(6, 9);
      ctx.lineTo(-6, 9);
      ctx.lineTo(-18, 12);
      ctx.lineTo(-22, 7);
      ctx.lineTo(-7, -3);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#9ec3ff";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Center nose cannon
      ctx.fillStyle = "#e6f2ff";
      ctx.fillRect(-1.5, -18, 3, 6);

      // Glowing glass cockpit canopy
      const canopyGrad = ctx.createLinearGradient(0, -8, 0, 4);
      canopyGrad.addColorStop(0, "#7df9ff");
      canopyGrad.addColorStop(1, "#0d4a7a");
      ctx.fillStyle = canopyGrad;
      ctx.beginPath();
      ctx.ellipse(0, -2, 4.2, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular glint on canopy
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      ctx.beginPath();
      ctx.ellipse(-1.2, -4.5, 1.3, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Muzzle flash when firing
      if (this.muzzleFlash > 0) {
        const flashR = 8 + this.muzzleFlash * 2.5;
        const mGrad = ctx.createRadialGradient(0, -19, 1, 0, -19, flashR);
        mGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        mGrad.addColorStop(0.45, "rgba(80, 225, 255, 0.7)");
        mGrad.addColorStop(1, "rgba(80, 225, 255, 0)");
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(0, -19, flashR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active deflector shield bubble
      if (this.hasShield) {
        const pulse = 0.45 + 0.25 * Math.sin(this.thrusterPhase * 0.4);
        ctx.strokeStyle = `rgba(75, 240, 255, ${pulse})`;
        ctx.fillStyle = "rgba(75, 240, 255, 0.08)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Impact ring flash
      if (this.hitFlash > 0) {
        ctx.strokeStyle = `rgba(255, 110, 110, ${this.hitFlash / 24})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  class Enemy {
    constructor(x, y, row, baseSpeedX = 1, wave = 1) {
      this.x = x;
      this.y = y;
      this.row = row;
      this.w = 32;
      this.h = 22;
      this.dir = 1;
      this.baseSpeedX = baseSpeedX;
      this.moveDownDist = 20;
      this.active = true;
      this.shootTimer = randInt(100, 320);
      this.phase = Math.random() * Math.PI * 2;
      this.hp = row === 0 && wave >= 3 ? 2 : 1;
      this.maxHp = this.hp;
      this.hitFlash = 0;
      this.points = (row === 0 ? 30 : row <= 2 ? 20 : 10) * (this.maxHp > 1 ? 1.5 : 1);
    }

    move(swarmMultiplier) {
      this.x += this.dir * this.baseSpeedX * swarmMultiplier;
      this.phase += 0.08;
      if (this.hitFlash > 0) this.hitFlash--;
    }

    moveDown() {
      this.y += this.moveDownDist;
      this.dir *= -1;
    }

    draw() {
      if (!this.active) return;
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2 + Math.sin(this.phase) * 1.4;
      const pulse = 0.7 + 0.3 * Math.sin(this.phase * 1.6);

      ctx.save();
      ctx.translate(cx, cy);

      if (this.row === 0) {
        const grad = ctx.createLinearGradient(0, -11, 0, 11);
        if (this.hitFlash > 0) {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(1, "#ffaa44");
        } else {
          grad.addColorStop(0, "#ff6859");
          grad.addColorStop(1, "#8a1224");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.lineTo(16, -2);
        ctx.lineTo(10, -10);
        ctx.lineTo(4, -6);
        ctx.lineTo(-4, -6);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-16, -2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = this.hp < this.maxHp ? "#ff5544" : "#ffb84d";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 235, 90, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.row <= 2) {
        const grad = ctx.createLinearGradient(-15, -10, 15, 10);
        grad.addColorStop(0, "#c874ff");
        grad.addColorStop(0.5, "#7430ad");
        grad.addColorStop(1, "#3b155e");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(-8, -9);
        ctx.lineTo(8, -9);
        ctx.lineTo(15, 0);
        ctx.lineTo(9, 9);
        ctx.lineTo(-9, 9);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#e0b3ff";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 120, 70, ${pulse})`;
        ctx.fillRect(-5, -2, 10, 4);
      } else {
        const grad = ctx.createLinearGradient(0, -10, 0, 10);
        grad.addColorStop(0, "#ff5566");
        grad.addColorStop(1, "#6b1122");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-14, -7);
        ctx.lineTo(-4, -10);
        ctx.lineTo(4, -10);
        ctx.lineTo(14, -7);
        ctx.lineTo(16, 4);
        ctx.lineTo(7, 10);
        ctx.lineTo(4, 4);
        ctx.lineTo(-4, 4);
        ctx.lineTo(-7, 10);
        ctx.lineTo(-16, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(255, 220, 100, ${pulse})`;
        ctx.fillRect(-7, -3, 4, 3);
        ctx.fillRect(3, -3, 4, 3);
      }

      ctx.restore();
    }
  }

  class MysteryUFO {
    constructor() {
      const fromLeft = Math.random() < 0.5;
      this.w = 46;
      this.h = 18;
      this.x = fromLeft ? -this.w : WIDTH + 4;
      this.y = 46;
      this.vx = fromLeft ? 2.4 : -2.4;
      this.active = true;
      this.phase = 0;
    }

    update() {
      this.x += this.vx;
      this.phase += 0.2;
      if (this.x < -this.w - 10 || this.x > WIDTH + 10) {
        this.active = false;
      }
    }

    draw() {
      if (!this.active) return;
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      ctx.save();
      ctx.translate(cx, cy);

      // Dome
      ctx.fillStyle = "#88f0ff";
      ctx.beginPath();
      ctx.ellipse(0, -4, 10, 6, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Saucer hull
      const hullGrad = ctx.createLinearGradient(-23, -4, 23, 6);
      hullGrad.addColorStop(0, "#ff55aa");
      hullGrad.addColorStop(0.5, "#ffd066");
      hullGrad.addColorStop(1, "#ff55aa");
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.ellipse(0, 1, 23, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Running lights
      for (let i = -2; i <= 2; i++) {
        const lit = Math.floor(this.phase + i + 5) % 2 === 0;
        ctx.fillStyle = lit ? "#ffffff" : "#80183c";
        ctx.beginPath();
        ctx.arc(i * 8, 1, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  class PowerUp {
    constructor(x, y, type) {
      this.x = x;
      this.y = y;
      this.w = 24;
      this.h = 24;
      this.type = type; // "spread" | "shield" | "rapid" | "repair"
      this.vy = 2.1;
      this.phase = 0;
      this.active = true;
    }

    update() {
      this.y += this.vy;
      this.phase += 0.14;
      if (this.y > HEIGHT + 20) this.active = false;
    }

    meta() {
      if (this.type === "spread") return { color: "#4fe3ff", label: "S" };
      if (this.type === "shield") return { color: "#68ff9e", label: "E" };
      if (this.type === "rapid") return { color: "#ffb84d", label: "R" };
      return { color: "#ff7499", label: "+" };
    }

    draw() {
      if (!this.active) return;
      const { color, label } = this.meta();
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = "rgba(10, 18, 36, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + Math.sin(this.phase) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 1);
      ctx.restore();
    }
  }

  class Barrier {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 64;
      this.h = 30;
      this.health = 4;
      this.scars = [];
    }

    damage(hitX, hitY) {
      this.health = Math.max(0, this.health - 1);
      const localX = Math.max(6, Math.min(this.w - 6, hitX - this.x));
      const localY = Math.max(5, Math.min(this.h - 5, hitY - this.y));
      this.scars.push({ x: localX, y: localY, r: randRange(4, 7) });
    }

    repair() {
      if (this.health > 0 && this.health < 4) {
        this.health = 4;
        this.scars = [];
      } else if (this.health === 0) {
        this.health = 2;
        this.scars = [];
      }
    }

    accentColor() {
      if (this.health >= 4) return "#27ff88";
      if (this.health === 3) return "#aaff33";
      if (this.health === 2) return "#ffd426";
      return "#ff5c26";
    }

    draw() {
      if (this.health <= 0) return;

      const { x, y, w, h } = this;
      ctx.save();
      const metalGrad = ctx.createLinearGradient(x, y, x, y + h);
      metalGrad.addColorStop(0, "#4c6180");
      metalGrad.addColorStop(0.5, "#2d3c52");
      metalGrad.addColorStop(1, "#192333");
      ctx.fillStyle = metalGrad;

      ctx.beginPath();
      ctx.moveTo(x + 10, y);
      ctx.lineTo(x + w - 10, y);
      ctx.lineTo(x + w, y + 10);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w - 16, y + h);
      ctx.lineTo(x + w - 20, y + h - 8);
      ctx.lineTo(x + 20, y + h - 8);
      ctx.lineTo(x + 16, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + 10);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = this.accentColor();
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = this.accentColor();
      ctx.fillRect(x + 14, y + 6, (w - 28) * (this.health / 4), 4);

      for (const scar of this.scars) {
        ctx.fillStyle = "rgba(8, 10, 18, 0.85)";
        ctx.beginPath();
        ctx.arc(x + scar.x, y + scar.y, scar.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 135, 50, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + scar.x - scar.r, y + scar.y - 2);
        ctx.lineTo(x + scar.x + scar.r, y + scar.y + 3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  class Bullet {
    constructor(x, y, speedY, isPlayer, speedX = 0) {
      this.x = x;
      this.y = y;
      this.speedX = speedX;
      this.speedY = speedY;
      this.isPlayer = isPlayer;
      this.radius = isPlayer ? 3.2 : 3.5;
      this.trail = [];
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
      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > 6) this.trail.shift();
      this.x += this.speedX;
      this.y += this.speedY;
    }

    isOffScreen() {
      return this.y < -10 || this.y > HEIGHT + 10 || this.x < -10 || this.x > WIDTH + 10;
    }

    draw() {
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        const alpha = ((i + 1) / (this.trail.length + 1)) * 0.55;
        ctx.fillStyle = this.isPlayer
          ? `rgba(70, 225, 255, ${alpha})`
          : `rgba(255, 85, 45, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, this.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      const glow = ctx.createRadialGradient(this.x, this.y, 1, this.x, this.y, this.radius * 3);
      if (this.isPlayer) {
        glow.addColorStop(0, "rgba(255, 255, 255, 1)");
        glow.addColorStop(0.45, "rgba(70, 225, 255, 0.8)");
        glow.addColorStop(1, "rgba(70, 225, 255, 0)");
      } else {
        glow.addColorStop(0, "rgba(255, 240, 180, 1)");
        glow.addColorStop(0.45, "rgba(255, 70, 40, 0.85)");
        glow.addColorStop(1, "rgba(255, 40, 20, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.radius * 0.7, this.radius * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.shake = 0;
      this.waveBannerTimer = 0;
      this.waveBannerText = "";
    }

    clear() {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.shake = 0;
      this.waveBannerTimer = 0;
    }

    addShake(amount) {
      this.shake = Math.min(14, this.shake + amount);
    }

    showWave(wave) {
      this.waveBannerText = `WAVE ${wave}`;
      this.waveBannerTimer = 95;
    }

    spawnExplosion(x, y, baseColor = "#ff6a33", count = 22) {
      this.rings.push({ x, y, r: 4, maxR: 36, life: 1, color: baseColor });
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = randRange(1.2, 5.2);
        const isDebris = i % 4 === 0;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: isDebris ? randRange(2.5, 4.5) : randRange(1.5, 3.2),
          life: 1,
          decay: randRange(0.02, 0.045),
          color: isDebris ? "#9fb3d1" : i % 2 === 0 ? "#ffe07d" : baseColor,
          isDebris,
          rot: Math.random() * Math.PI * 2,
          vrot: randRange(-0.2, 0.2),
        });
      }
    }

    spawnSparks(x, y, color = "#ffd266", count = 10) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = randRange(1.0, 3.8);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: randRange(1.2, 2.4),
          life: 1,
          decay: randRange(0.04, 0.08),
          color,
          isDebris: false,
          rot: 0,
          vrot: 0,
        });
      }
    }

    spawnPopup(x, y, text, color = "#ffe885") {
      this.popups.push({ x, y, text, color, life: 1 });
    }

    update() {
      if (this.shake > 0) this.shake *= 0.84;
      if (this.shake < 0.2) this.shake = 0;
      if (this.waveBannerTimer > 0) this.waveBannerTimer--;

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.r += (r.maxR - r.r) * 0.22;
        r.life -= 0.06;
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 + 0.04;
        p.rot += p.vrot;
        p.life -= p.decay;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y -= 0.65;
        pop.life -= 0.025;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
    }

    draw() {
      for (const r of this.rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life * 0.75);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        if (p.isDebris) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const pop of this.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = "bold 15px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      if (this.waveBannerTimer > 0) {
        const alpha = Math.min(1, this.waveBannerTimer / 25);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.fillStyle = "#8ce0ff";
        ctx.font = "bold 44px system-ui, sans-serif";
        ctx.fillText(this.waveBannerText, WIDTH / 2, HEIGHT / 2 - 40);
        ctx.restore();
      }
    }
  }

  const starfield = new Starfield();
  const sound = new SoundManager();
  const fx = new EffectsManager();

  let bestScore = Number(localStorage.getItem(BEST_KEY) || "0");
  bestLabel.textContent = `BEST: ${bestScore}`;

  const state = {
    mode: "menu", // "menu" | "playing"
    paused: false,
    autoFire: false,
    player: null,
    enemies: [],
    ufo: null,
    ufoSpawnTimer: 520,
    powerUps: [],
    bullets: [],
    enemyBullets: [],
    barriers: [],
    score: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    gameOver: false,
    fireCooldown: 0,
  };

  function createBarriers() {
    state.barriers = [];
    const barrierY = HEIGHT - 120;
    const spacing = Math.floor(WIDTH / 5);
    for (let i = 0; i < 4; i++) {
      state.barriers.push(new Barrier(spacing * (i + 1) - 32, barrierY));
    }
  }

  function createEnemies(wave) {
    state.enemies = [];
    const rows = 5;
    const cols = 10;
    const spacingX = 50;
    const spacingY = 40;
    const startX = Math.floor((WIDTH - cols * spacingX) / 2);
    const startY = 66;
    const baseSpeed = Math.min(2.8, 1 + (wave - 1) * 0.35);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        state.enemies.push(new Enemy(startX + c * spacingX, startY + r * spacingY, r, baseSpeed, wave));
      }
    }
  }

  function startGame() {
    sound.unlock();
    fx.clear();
    state.mode = "playing";
    state.paused = false;
    pauseBtn.textContent = "PAUSE";
    state.player = new PlayerShip(Math.floor(WIDTH / 2) - 22, HEIGHT - 54);
    state.ufo = null;
    state.ufoSpawnTimer = randInt(480, 780);
    state.powerUps = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.score = 0;
    state.lives = 3;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.gameOver = false;
    state.fireCooldown = 0;
    createEnemies(1);
    createBarriers();
    fx.showWave(1);
  }

  function setPaused(paused) {
    if (state.mode !== "playing" || state.gameOver) return;
    state.paused = paused;
    pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
  }

  function updateBestScore() {
    if (state.score > bestScore) {
      bestScore = state.score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      bestLabel.textContent = `BEST: ${bestScore}`;
    }
  }

  function playerShoot() {
    if (state.mode !== "playing" || state.paused || state.gameOver) return;
    const p = state.player;
    const isSpread = p.spreadTimer > 0;
    const maxBullets = isSpread ? 12 : p.rapidTimer > 0 ? 8 : 5;
    if (state.bullets.length >= maxBullets) return;

    const cx = p.x + p.w / 2;
    const topY = p.y - 6;
    if (isSpread) {
      state.bullets.push(new Bullet(cx, topY, -6.5, true, 0));
      state.bullets.push(new Bullet(cx - 8, topY + 2, -6.2, true, -1.2));
      state.bullets.push(new Bullet(cx + 8, topY + 2, -6.2, true, 1.2));
    } else {
      state.bullets.push(new Bullet(cx, topY, -6.4, true, 0));
    }
    p.muzzleFlash = 4;
    sound.playShoot(isSpread);
    vibrate(6);
  }

  function applyPowerUp(type) {
    const p = state.player;
    const px = p.x + p.w / 2;
    const py = p.y - 12;
    sound.playPowerUp();
    vibrate(18);

    if (type === "spread") {
      p.spreadTimer = 480; // 8 seconds
      fx.spawnPopup(px, py, "TRIPLE LASER!", "#4fe3ff");
    } else if (type === "shield") {
      p.hasShield = true;
      fx.spawnPopup(px, py, "SHIELD ACTIVE!", "#68ff9e");
    } else if (type === "rapid") {
      p.rapidTimer = 420; // 7 seconds
      fx.spawnPopup(px, py, "RAPID FIRE!", "#ffb84d");
    } else {
      if (state.lives < 4) {
        state.lives += 1;
        fx.spawnPopup(px, py, "+1 LIFE!", "#ff7499");
      } else {
        for (const b of state.barriers) b.repair();
        fx.spawnPopup(px, py, "BUNKERS REPAIRED!", "#ff7499");
      }
    }
  }

  function updateGame() {
    if (state.mode === "menu") {
      starfield.update(0.35);
      return;
    }

    if (state.paused) return;

    if (state.gameOver) {
      starfield.update(0);
      fx.update();
      return;
    }

    const left = input.left || keys.ArrowLeft || keys.KeyA;
    const right = input.right || keys.ArrowRight || keys.KeyD;
    const vx = state.player.move(left, right, input.dragX);
    starfield.update(vx);
    fx.update();

    if (state.comboTimer > 0) {
      state.comboTimer--;
      if (state.comboTimer === 0) state.combo = 0;
    }

    if (state.fireCooldown > 0) state.fireCooldown--;
    const wantsFire = input.fire || keys.Space || state.autoFire || input.dragX !== null;
    const fireInterval = state.player.rapidTimer > 0 ? 7 : 13;
    if (wantsFire && state.fireCooldown === 0) {
      playerShoot();
      state.fireCooldown = fireInterval;
    }

    // Mystery UFO spawns periodically
    if (!state.ufo) {
      state.ufoSpawnTimer--;
      if (state.ufoSpawnTimer <= 0) {
        state.ufo = new MysteryUFO();
        state.ufoSpawnTimer = randInt(700, 1150);
      }
    } else {
      state.ufo.update();
      if (!state.ufo.active) state.ufo = null;
    }

    // Power-up capsules
    for (let i = state.powerUps.length - 1; i >= 0; i--) {
      const pu = state.powerUps[i];
      pu.update();
      if (!pu.active) {
        state.powerUps.splice(i, 1);
        continue;
      }
      if (rectsOverlap(pu, state.player)) {
        applyPowerUp(pu.type);
        state.powerUps.splice(i, 1);
      }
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

      if (state.ufo && state.ufo.active && rectsOverlap(bRect, state.ufo)) {
        const ux = state.ufo.x + state.ufo.w / 2;
        const uy = state.ufo.y + state.ufo.h / 2;
        const bonus = 100;
        state.score += bonus;
        updateBestScore();
        fx.spawnExplosion(ux, uy, "#ff55aa", 30);
        fx.spawnPopup(ux, uy, `+${bonus} UFO!`, "#ffd066");
        fx.addShake(4);
        sound.playExplosion();
        const types = ["spread", "shield", "rapid", "repair"];
        state.powerUps.push(new PowerUp(ux - 12, uy, types[randInt(0, types.length - 1)]));
        state.ufo = null;
        state.bullets.splice(i, 1);
        continue;
      }

      for (const enemy of state.enemies) {
        if (enemy.active && rectsOverlap(bRect, enemy)) {
          state.bullets.splice(i, 1);
          enemy.hp -= 1;
          enemy.hitFlash = 6;
          consumed = true;

          if (enemy.hp <= 0) {
            enemy.active = false;
            state.combo = Math.min(3, state.combo + 1);
            state.comboTimer = 95;
            const gained = enemy.points + (state.combo > 1 ? (state.combo - 1) * 5 : 0);
            state.score += gained;
            updateBestScore();

            const ex = enemy.x + enemy.w / 2;
            const ey = enemy.y + enemy.h / 2;
            const burstColor = enemy.row === 0 ? "#ff9f43" : enemy.row <= 2 ? "#c874ff" : "#ff4d5a";
            fx.spawnExplosion(ex, ey, burstColor, 20);
            const label = state.combo > 1 ? `+${gained} x${state.combo}` : `+${gained}`;
            fx.spawnPopup(ex, ey - 6, label);
            fx.addShake(2.2);
            sound.playExplosion();

            if (Math.random() < 0.065) {
              const types = ["spread", "shield", "rapid", "repair"];
              state.powerUps.push(new PowerUp(ex - 12, ey, types[randInt(0, types.length - 1)]));
            }
          } else {
            fx.spawnSparks(bullet.x, bullet.y, "#ffd266", 8);
            sound.playBarrierHit();
          }
          break;
        }
      }

      if (!consumed) {
        for (const barrier of state.barriers) {
          if (barrier.health > 0 && rectsOverlap(bRect, barrier)) {
            barrier.damage(bullet.x, bullet.y);
            state.bullets.splice(i, 1);
            fx.spawnSparks(bullet.x, bullet.y, barrier.accentColor(), 8);
            sound.playBarrierHit();
            break;
          }
        }
      }
    }

    // Move enemy bullets
    const playerHitbox = state.player.hitbox();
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
          barrier.damage(bullet.x, bullet.y);
          state.enemyBullets.splice(i, 1);
          fx.spawnSparks(bullet.x, bullet.y, "#ff8844", 9);
          sound.playBarrierHit();
          hitBarrier = true;
          break;
        }
      }

      if (!hitBarrier && state.player.invulnTimer === 0 && rectsOverlap(bRect, playerHitbox)) {
        state.enemyBullets.splice(i, 1);
        if (state.player.hasShield) {
          state.player.hasShield = false;
          state.player.invulnTimer = 45;
          fx.spawnSparks(state.player.x + state.player.w / 2, state.player.y, "#68ff9e", 16);
          fx.spawnPopup(state.player.x + state.player.w / 2, state.player.y - 12, "SHIELD BROKEN!", "#68ff9e");
          fx.addShake(4);
          sound.playShieldAbsorb();
          vibrate(25);
        } else {
          state.lives -= 1;
          state.combo = 0;
          state.player.hitFlash = 24;
          state.player.invulnTimer = 90;
          fx.spawnExplosion(state.player.x + state.player.w / 2, state.player.y + state.player.h / 2, "#4fe3ff", 28);
          fx.addShake(8);
          sound.playPlayerHit();
          vibrate(state.lives <= 0 ? [40, 30, 80] : 45);
          if (state.lives <= 0) {
            state.gameOver = true;
          }
        }
      }
    }

    // Dynamic swarm speed increases smoothly as fewer aliens remain
    let activeCount = 0;
    for (const enemy of state.enemies) if (enemy.active) activeCount++;
    const swarmMultiplier = 1 + (1 - activeCount / 50) * 0.85;

    let moveDown = false;
    for (const enemy of state.enemies) {
      if (!enemy.active) continue;
      if (enemy.shootTimer > 0) enemy.shootTimer--;
      if (enemy.shootTimer <= 0) {
        state.enemyBullets.push(new Bullet(enemy.x + enemy.w / 2, enemy.y + enemy.h, 3.2, false));
        enemy.shootTimer = randInt(190, 480);
      }

      enemy.move(swarmMultiplier);
      if (enemy.x <= 8 || enemy.x + enemy.w >= WIDTH - 8) {
        moveDown = true;
      }

      for (const barrier of state.barriers) {
        if (barrier.health > 0 && rectsOverlap(enemy, barrier)) {
          barrier.health = 0;
          fx.spawnExplosion(barrier.x + barrier.w / 2, barrier.y + barrier.h / 2, "#ff8844", 16);
        }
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
        fx.addShake(9);
        vibrate([40, 30, 80]);
        break;
      }
    }

    if (activeCount === 0) {
      state.wave += 1;
      createEnemies(state.wave);
      fx.showWave(state.wave);
      sound.playWaveClear();
    }
  }

  function drawMiniLifeIcon(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(8, 5);
    ctx.lineTo(2, 3);
    ctx.lineTo(-2, 3);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHUD() {
    ctx.fillStyle = "rgba(8, 13, 28, 0.78)";
    ctx.fillRect(0, 0, WIDTH, 40);
    ctx.strokeStyle = "rgba(90, 145, 235, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(WIDTH, 40);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#e6f2ff";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(`SCORE: ${state.score}`, 16, 26);

    // Active power-up badges
    let badgeX = 165;
    if (state.player && state.player.spreadTimer > 0) {
      ctx.fillStyle = "#4fe3ff";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(`SPREAD ${Math.ceil(state.player.spreadTimer / 60)}s`, badgeX, 25);
      badgeX += 84;
    }
    if (state.player && state.player.rapidTimer > 0) {
      ctx.fillStyle = "#ffb84d";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(`RAPID ${Math.ceil(state.player.rapidTimer / 60)}s`, badgeX, 25);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#7cc7ff";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(`WAVE ${state.wave}`, WIDTH / 2, 26);

    ctx.textAlign = "right";
    ctx.fillStyle = "#9bb8e8";
    ctx.fillText("LIVES", WIDTH - 108, 26);
    for (let i = 0; i < state.lives; i++) {
      drawMiniLifeIcon(WIDTH - 86 + i * 22, 20);
    }
  }

  function drawMenu() {
    starfield.draw();

    ctx.textAlign = "center";
    ctx.fillStyle = "#7fd4ff";
    ctx.font = "bold 58px system-ui, sans-serif";
    ctx.fillText("SPACE INVADERS", WIDTH / 2, 210);

    ctx.fillStyle = "#b8dcff";
    ctx.font = "26px system-ui, sans-serif";
    ctx.fillText("Tap Screen or Press SPACE to Launch", WIDTH / 2, 300);

    ctx.fillStyle = "#7f9bc9";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Mobile: buttons below or drag ship on screen", WIDTH / 2, 375);
    ctx.fillText("Desktop: A/D or Arrows + SPACE  |  P to Pause", WIDTH / 2, 402);
  }

  function drawGame() {
    ctx.save();
    if (fx.shake > 0) {
      ctx.translate(randRange(-fx.shake, fx.shake), randRange(-fx.shake, fx.shake));
    }

    starfield.draw();
    for (const barrier of state.barriers) barrier.draw();
    if (state.ufo) state.ufo.draw();
    for (const pu of state.powerUps) pu.draw();
    state.player.draw();
    for (const enemy of state.enemies) enemy.draw();
    for (const bullet of state.bullets) bullet.draw();
    for (const bullet of state.enemyBullets) bullet.draw();
    fx.draw();

    ctx.restore();

    drawHUD();

    if (state.paused && !state.gameOver) {
      ctx.fillStyle = "rgba(4, 6, 15, 0.62)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.textAlign = "center";
      ctx.fillStyle = "#7fd4ff";
      ctx.font = "bold 52px system-ui, sans-serif";
      ctx.fillText("PAUSED", WIDTH / 2, HEIGHT / 2 - 12);
      ctx.fillStyle = "#ffffff";
      ctx.font = "22px system-ui, sans-serif";
      ctx.fillText("Tap Screen or Press P to Resume", WIDTH / 2, HEIGHT / 2 + 34);
    }

    if (state.gameOver) {
      ctx.fillStyle = "rgba(4, 6, 15, 0.65)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.textAlign = "center";
      ctx.fillStyle = "#ff4252";
      ctx.font = "bold 64px system-ui, sans-serif";
      ctx.fillText("GAME OVER", WIDTH / 2, HEIGHT / 2 - 28);

      ctx.fillStyle = "#cbe2ff";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(`Final Score: ${state.score}`, WIDTH / 2, HEIGHT / 2 + 16);

      ctx.fillStyle = "#ffffff";
      ctx.font = "22px system-ui, sans-serif";
      ctx.fillText("Tap Screen or Press R to Relaunch", WIDTH / 2, HEIGHT / 2 + 58);
    }
  }

  // Input handling: keyboard + multi-touch buttons + direct canvas drag steering
  const keys = Object.create(null);
  const input = { left: false, right: false, fire: false, dragX: null, dragPointerId: null };
  const buttonPointers = { left: new Set(), right: new Set(), fire: new Set() };

  function canvasXFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return WIDTH / 2;
    return ((e.clientX - rect.left) / rect.width) * WIDTH;
  }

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
    } else if (state.paused) {
      setPaused(false);
    } else if (state.fireCooldown === 0) {
      playerShoot();
      state.fireCooldown = state.player.rapidTimer > 0 ? 7 : 13;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (state.mode === "menu" || state.gameOver) {
      startGame();
      return;
    }
    if (state.paused) {
      setPaused(false);
      return;
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    input.dragPointerId = e.pointerId;
    input.dragX = canvasXFromEvent(e);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (input.dragPointerId === e.pointerId) {
      input.dragX = canvasXFromEvent(e);
    }
  });

  const endCanvasDrag = (e) => {
    if (input.dragPointerId === e.pointerId) {
      input.dragPointerId = null;
      input.dragX = null;
    }
  };
  canvas.addEventListener("pointerup", endCanvasDrag);
  canvas.addEventListener("pointercancel", endCanvasDrag);
  canvas.addEventListener("lostpointercapture", endCanvasDrag);

  muteBtn.addEventListener("click", () => {
    sound.unlock();
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
  });

  autoFireBtn.addEventListener("click", () => {
    sound.unlock();
    state.autoFire = !state.autoFire;
    autoFireBtn.textContent = state.autoFire ? "AUTO: ON" : "AUTO: OFF";
    autoFireBtn.classList.toggle("active-toggle", state.autoFire);
  });

  pauseBtn.addEventListener("click", () => {
    sound.unlock();
    if (state.mode === "playing" && !state.gameOver) {
      setPaused(!state.paused);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && state.mode === "playing" && !state.gameOver) {
      setPaused(true);
    }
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
      } else if (state.paused) {
        setPaused(false);
      } else if (!state.gameOver && !e.repeat) {
        playerShoot();
        state.fireCooldown = state.player.rapidTimer > 0 ? 7 : 13;
      }
    } else if (e.code === "KeyR" && state.gameOver) {
      startGame();
    } else if ((e.code === "KeyP" || e.code === "Escape") && state.mode === "playing" && !state.gameOver) {
      setPaused(!state.paused);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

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
