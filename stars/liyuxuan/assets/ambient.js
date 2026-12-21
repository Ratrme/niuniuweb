/* 鲤鱼炫 · 蓝色鱼塘 —— 氛围层
   细碎上浮水泡、金箔色缓落花瓣和点击水面泛起的一圈涟漪。
   减少动态效果时整层不启动。 */
(function () {
  'use strict';

  var canvas = document.getElementById('lyAmbientCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (motion && motion.matches) return;

  var W = 0, H = 0, dpr = 1, raf = 0, last = 0;
  var bubbles = [], ripples = [], petals = [];
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  function makePetals() {
    petals = [];
    for (var i = 0; i < 4; i++) {
      petals.push({
        x: 0.16 + i * 0.22, y: Math.random(),
        vy: rand(0.00024, 0.00042), vx: rand(0.00012, 0.00024),
        rot: Math.random() * Math.PI * 2, phase: Math.random() * Math.PI * 2,
        size: rand(5.5, 9)
      });
    }
  }

  function initBubbles() {
    bubbles = [];
    for (var i = 0; i < 20; i++) {
      bubbles.push({
        x: Math.random() * W, y: Math.random() * H,
        r: 2 + Math.random() * 5, vy: 0.18 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2, alpha: 0.16 + Math.random() * 0.28
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnRipple(x, y, strong) {
    ripples.push({ x: x, y: y, r: 6, maxR: strong ? 120 : 80, alpha: strong ? 0.26 : 0.14 });
  }
  window.__lyAmbientRipple = spawnRipple;

  function drawBubbles(step) {
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      if (step) {
        b.y -= b.vy * step; b.phase += 0.02 * step;
        if (b.y < -12) { b.y = H + 12; b.x = Math.random() * W; }
      }
      var x = b.x + Math.sin(b.phase) * 7;
      ctx.beginPath();
      ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(215, 240, 248, ' + (b.alpha * 0.5).toFixed(3) + ')';
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (b.alpha + 0.3).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.fill(); ctx.stroke();
    }
  }

  function drawPetals(step) {
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (step) {
        p.y += p.vy * step;
        p.x += (p.vx + Math.sin(p.phase) * 0.00012) * step;
        p.phase += 0.015 * step; p.rot += 0.006 * step;
        if (p.y > 1.08 || p.x > 1.08) { p.y = -0.06; p.x = Math.random() * 0.85; }
      }
      ctx.save();
      ctx.translate(p.x * W, p.y * H);
      ctx.rotate(p.rot);
      ctx.fillStyle = document.body.classList.contains('ly-dark') ? 'rgba(223, 186, 122, 0.24)' : 'rgba(235, 186, 186, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRipples() {
    for (var i = ripples.length - 1; i >= 0; i--) {
      var rp = ripples[i];
      rp.r += 0.85; rp.alpha *= 0.985;
      if (rp.r >= rp.maxR || rp.alpha < 0.008) { ripples.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = document.body.classList.contains('ly-dark') ? 'rgba(223, 186, 122, ' + rp.alpha.toFixed(3) + ')' : 'rgba(74, 134, 165, ' + rp.alpha.toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    var dt = last ? Math.min(3, (now - last) / 16.6667) : 1;
    last = now;
    var step = dt;
    ctx.clearRect(0, 0, W, H);
    drawBubbles(step);
    drawRipples();
    drawPetals(step);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || document.hidden) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  window.addEventListener('resize', function () { resize(); initBubbles(); });
  window.addEventListener('click', function (event) {
    if (!event.target || !event.target.closest) return;
    if (event.target.closest('a,button,input,textarea,select,label,summary,dialog,[role="button"],[role="tab"]')) return;
    spawnRipple(event.clientX, event.clientY, false);
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });

  resize();
  initBubbles();
  makePetals();
  start();
})();
