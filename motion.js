// The glass is drawn in CSS pixels. The two cockpit photos have different horizons.
function createWindshield(canvas) {
  const ctx = canvas.getContext("2d");
  let width, height, horizon, portrait;
  let frame = 0;
  let lastTime = 0;
  let distance = 0;
  let rain = [];

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    portrait = width <= 600;
    horizon = height * (portrait ? .8 : .849);
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = width * density;
    canvas.height = height * density;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    rain = Array.from({ length: Math.min(135, Math.round(width / 9)) }, () => ({
      x: (Math.random() < .5 ? 1 : -1) * (.2 + Math.random() * .28),
      y: Math.random(),
      size: .45 + Math.random() ** 3 * 2.4,
      phase: Math.random() * Math.PI * 2
    }));
  }
  new ResizeObserver(resize).observe(canvas);

  function streak(x, y, endX, endY, color, thickness) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  function drawRoad() {
    const center = width * (portrait ? .497 : .506);
    // Perspective projection: lane markers and guardrail lights share a vanishing point.
    const span = portrait ? width * .51 : Math.max(width, height * 3.3) * .46;
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const far = ((distance + i * .08333) % 1);
        const t = .092 / (1.092 - far);
        const offset = (i % 3 - 1) * .035;
        const x = center + sign * span * t;
        const y = horizon + height * (offset - .052) * t;
        const length = (.045 + roadSpeed * .13) * t;
        ctx.globalAlpha = Math.min(1, (t - .08) * 3) * (1 - t ** 5);
        streak(x, y, x + sign * span * length, y + height * (offset - .052) * length,
          "#ff201d75", 7 * t);
        streak(x, y, x + sign * span * length, y + height * (offset - .052) * length,
          i % 4 ? "#ff5047" : "#c4dcff", 1.8 * t);
        const roadY = horizon + height * .16 * t;
        streak(x, roadY, x + sign * span * length, roadY + height * .16 * length,
          "#fff6ee8c", t * 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRain(dt, time) {
    for (const drop of rain) {
      // Larger beads run down the glass faster and drift sideways in the airflow.
      const speed = (.025 + .04 * drop.size ** 2) * dt;
      drop.y += speed * (.8 + .35 * Math.sin(time * 2 + drop.phase));
      drop.x *= 1 + speed * (.24 + roadSpeed);
      if (drop.y > 1 || Math.abs(drop.x) > .52) {
        drop.y = 0;
        drop.x = Math.sign(drop.x) * (.22 + Math.random() * .26);
      }
      const x = (.5 + drop.x) * width + Math.sin(drop.y * 15 + drop.phase) * 2;
      const y = drop.y * height;
      const r = drop.size;
      ctx.globalAlpha = Math.min(1, (1 - drop.y) * 8) * .85;
      streak(x, y, x - drop.x * r * 2, y - r * 4, "#c8e5ff22", r);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 1.48, -drop.x, 0, Math.PI * 2);
      ctx.fillStyle = "#030513aa";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, r, .25, 2.25);
      ctx.lineWidth = Math.max(.65, r * .42);
      ctx.strokeStyle = y > horizon - 22 ? "#ffb5a6" : "#ddecff";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - lastTime < 1000 / 45) return;
    const dt = Math.min(.05, (now - lastTime) / 1000);
    lastTime = now;
    distance += dt * (.21 + roadSpeed * .79);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    drawRoad();
    ctx.globalCompositeOperation = "source-over";
    drawRain(dt, now / 1000);
  }

  return active => {
    if (active && !frame) {
      resize();
      frame = requestAnimationFrame(draw);
    } else if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      ctx.clearRect(0, 0, width, height);
    }
  };
}

const setWindshield = createWindshield(cockpit.querySelector(".windshield"));
function syncWindshield() {
  setWindshield(motionEnabled && !document.hidden && cockpit.classList.contains("in-view"));
}
document.addEventListener("visibilitychange", syncWindshield);
window.addEventListener("pagehide", () => setWindshield(false));
window.addEventListener("pageshow", syncWindshield);

// Trigger each entrance once. Keep continuous effects local to visible sections.
const sceneObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    target.classList.toggle("in-view", isIntersecting);
    if (isIntersecting) target.classList.add("entered");
    if (target === cockpit) syncWindshield();
  }
});
document.querySelectorAll(`
  .cockpit, .section-heading, .step, .concierge-copy, .concierge-art, .feature-card,
  .benefit-card, .options-head, .option-row, .faq h2, .faq details, .outcome h2,
  .outcome-lead, .outcome-points span, .outcome .button, .site-footer
`).forEach(element => sceneObserver.observe(element));

let paused = false;
try {
  paused = localStorage.getItem("sous.motion") === "off";
} catch { /* Local files may not have storage access. */ }

function updateMotion() {
  motionEnabled = !paused && !reducedMotion.matches;
  document.documentElement.classList.toggle("motion", motionEnabled);
  motionControl.hidden = reducedMotion.matches;
  motionControl.title = motionEnabled ? "Отключить анимацию" : "Включить анимацию";
  motionControl.setAttribute("aria-label", motionControl.title);
  if (!motionEnabled) {
    cancelAnimationFrame(frame);
    clearTimeout(hold);
    display(0);
  }
  syncWindshield();
}

motionControl.addEventListener("click", () => {
  paused = !paused;
  try {
    localStorage.setItem("sous.motion", paused ? "off" : "on");
  } catch { /* A session-only preference still works. */ }
  updateMotion();
});
reducedMotion.addEventListener("change", updateMotion);
updateMotion();
if (motionEnabled) sweep(.84, 1250, true);
