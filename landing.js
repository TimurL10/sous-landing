// Укажите номер счётчика Яндекс Метрики перед запуском рекламы.
const counterId = null;
const campaign = new URLSearchParams(location.search);

if (counterId) {
  window.ym = function () {
    (window.ym.a ||= []).push(arguments);
  };
  window.ym.l = Date.now();
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://mc.yandex.ru/metrika/tag.js";
  document.head.append(tag);
  window.ym(counterId, "init", { trackLinks: true, accurateTrackBounce: true });
}

for (const link of document.querySelectorAll("a[data-goal]")) {
  const destination = new URL(link.href);
  for (const [key, value] of campaign) {
    if (/^utm_/i.test(key) && !destination.searchParams.has(key)) {
      destination.searchParams.set(key, value);
    }
  }
  link.href = destination.href;
  link.addEventListener("click", () => {
    if (counterId) window.ym(counterId, "reachGoal", link.dataset.goal, {
      button: link.textContent.trim()
    });
  });
}

const menu = document.querySelector(".mobile-menu");
menu?.addEventListener("click", event => {
  if (event.target.closest("a")) menu.open = false;
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu?.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

document.addEventListener("click", event => {
  if (menu?.open && !menu.contains(event.target)) menu.open = false;
});

const cockpit = document.querySelector(".cockpit");
const ignition = cockpit.querySelector(".ignition");
const clock = cockpit.querySelector(".clock");
const lights = cockpit.querySelector(".lights");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionControl = cockpit.querySelector(".motion-control");
let motionEnabled = false;
let roadSpeed = 0;
const returnDash = document.querySelector(".return-dash");
const visibility = new IntersectionObserver(([entry]) => {
  returnDash.hidden = entry.isIntersecting;
});
visibility.observe(cockpit);

const aux = cockpit.querySelector(".auxiliary");
const statusLine = cockpit.querySelector(".status");
const speedDigits = cockpit.querySelector(".readout");
const trip = cockpit.querySelector(".trip");
const leds = cockpit.querySelectorAll(".shift i");
let infoTimer;
let infoMode;
let rpm = 1200;
let pressure = 1.8;
let distanceKm = 0;
let lastReading = null;

function updateClock() {
  const now = new Date();
  const time = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  clock.textContent = time;
  aux.querySelector(".dial-time").textContent = time;
  aux.querySelector(".dial-date").textContent = now.toLocaleDateString("ru-RU");
}
updateClock();
setInterval(updateClock, 10000);

function showInfo(mode) {
  clearTimeout(infoTimer);
  infoMode = mode;
  cockpit.classList.toggle("show-info", Boolean(mode));
  displayStatus();
  if (mode) infoTimer = setTimeout(() => showInfo(null), 2400);
}

function displayStatus() {
  if (infoMode === "temperature") statusLine.textContent = "Масло 95 °C";
  else if (infoMode === "pressure") statusLine.textContent = pressure.toFixed(1).replace(".", ",") + " бар";
  else if (cockpit.classList.contains("beams")) statusLine.textContent = "Свет вкл.";
  else statusLine.textContent = rpm + " об/мин";
}

function toggleLights() {
  const active = cockpit.classList.toggle("beams");
  lights.setAttribute("aria-pressed", active);
  aux.setAttribute("aria-pressed", active);
  showInfo(null);
}

lights.hidden = false;
lights.addEventListener("click", toggleLights);
aux.addEventListener("click", toggleLights);
cockpit.querySelector(".oil-heat").addEventListener("click", () => showInfo("temperature"));
cockpit.querySelector(".oil-pressure").addEventListener("click", () => showInfo("pressure"));

// Angles run clockwise from twelve o'clock. Each scale and its pointer
// share the same pivot, sweep and limits, including both half-dials.
function instrument(selector, { values, start, end, divisions = 5, pivot = [0, 0],
                                radius = 130, inset = 31, redFrom = 1 }) {
  const dial = cockpit.querySelector(selector);
  const angle = t => start + (end - start) * t;
  const ticks = divisions * (values.length - 1);
  let marks = "";
  const needleId = "hand-" + dial.querySelectorAll(".pointer").length;
  for (let i = 0; i <= ticks; i++) {
    const degrees = angle(i / ticks);
    const radians = degrees * Math.PI / 180;
    const major = i % divisions === 0;
    const length = major ? 14 : 7;
    const hot = i / ticks >= redFrom;
    if (hot && i < ticks) {
      marks += `<path class="danger" transform="rotate(${degrees})" d="M0 -${radius + 4}l${(end - start) * .018 * (radius + 4) / ticks} 0"/>`;
    }
    marks += `<path class="tick ${major ? "major" : ""}" transform="rotate(${degrees})" d="M0 -${radius}v${length}"/>`;
    if (major) {
      const x = (radius - inset) * Math.sin(radians);
      const y = -(radius - inset) * Math.cos(radians);
      marks += `<text class="digit" x="${x}" y="${y}" dy=".35em">${values[i / divisions]}</text>`;
    }
  }

  const layer = dial.querySelector(".marks");
  layer.insertAdjacentHTML("beforeend", `<g transform="translate(${pivot})">${marks}</g>`);
  dial.querySelector(".scale").insertAdjacentHTML("beforeend", `
    <g transform="translate(${pivot})">
      <g class="pointer ${needleId}">
        <path class="hand" d="M-3.1 3L-1.6 -${radius + 2}h3.2L3.1 3Z"/>
        <path class="hand-edge" d="M-1 0v-${radius}"/>
      </g>
      <circle class="hub" r="13"/>
      <circle class="hub-cap" r="10.5"/>
    </g>`);
  const needle = dial.querySelector("." + needleId);
  return t => needle.setAttribute("transform", "rotate(" + angle(t) + ")");
}

const revs = instrument(".tach", {
  values: ["",1,2,3,4,5,6,7,8,9], start: -139, end: 109, redFrom: 8 / 9
});
const speed = instrument(".speed", {
  values: [0,40,80,120,160,200,240,280], divisions: 4, start: -134, end: 46, inset: 30
});
const coolant = instrument(".auxiliary", {
  values: [40,90,140], start: -31, end: 41, pivot: [0,-15], radius: 112, redFrom: .9
});
const fuel = instrument(".auxiliary", {
  values: ["1","½","0"], start: 48, end: 131, pivot: [14,10], radius: 114, redFrom: .9
});
const oilHeat = instrument(".oil-heat", {
  values: [50,80,110,140,170], divisions: 3, start: -136, end: 16, redFrom: .9, inset: 34
});
const oilPressure = instrument(".oil-pressure", {
  values: [5,4,3,2,1,0], divisions: 2, start: -16, end: 137, redFrom: .9
});

oilHeat((95 - 50) / 120);
coolant(.5);
fuel(.29);

function display(throttle, rolling = false) {
  roadSpeed = rolling ? throttle : 0;
  const kmh = 230 * roadSpeed;
  rpm = Math.round(120 + 730 * throttle) * 10;
  pressure = 1.8 + throttle * 2.8;
  const now = performance.now();
  if (lastReading !== null) distanceKm += kmh * Math.min(now - lastReading, 100) / 3600000;
  lastReading = rolling && kmh > 0 ? now : null;
  trip.textContent = distanceKm.toFixed(2).padStart(6, "0");
  speedDigits.textContent = Math.round(kmh);
  revs(rpm / 9000);
  speed(kmh / 280);
  oilPressure(1 - pressure / 5);
  displayStatus();
  cockpit.classList.toggle("redline", rpm >= 8000);
  leds.forEach((lamp, index) => lamp.classList.toggle("lit", index <= Math.round(throttle * 8)));
}

for (const dial of cockpit.querySelectorAll(".gauge")) {
  dial.addEventListener("pointermove", event => {
    if (!motionEnabled || event.pointerType !== "mouse") return;
    const box = dial.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    dial.style.setProperty("--glint-x", (78 - x * 56) + "%");
    dial.style.setProperty("--glint-y", (32 - y * 24) + "%");
  });
  dial.addEventListener("pointerleave", () => {
    dial.style.removeProperty("--glint-x");
    dial.style.removeProperty("--glint-y");
  });
}

let frame;
let hold;
let navigation;
function sweep(peak, duration, rolling = false) {
  if (navigation) return;
  cancelAnimationFrame(frame);
  clearTimeout(hold);
  if (!motionEnabled) {
    display(peak, rolling);
    hold = setTimeout(() => display(0), duration);
    return;
  }
  let start;
  function draw(now) {
    start ??= now;
    const progress = Math.min(1, (now - start) / duration);
    display(peak * Math.sin(progress * Math.PI) ** 2, rolling);
    if (progress < 1) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}
display(0);
cockpit.querySelector(".tach").addEventListener("click", () => sweep(.73, 1100));
cockpit.querySelector(".speed").addEventListener("click", () => sweep(1, 1800, true));
ignition.addEventListener("pointerenter", event => {
  if (event.pointerType === "mouse" && motionEnabled) sweep(.48, 850);
});
ignition.addEventListener("focus", () => {
  if (ignition.matches(":focus-visible") && motionEnabled) sweep(.48, 850);
});

ignition.addEventListener("click", event => {
  if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      !motionEnabled) return;
  event.preventDefault();
  if (navigation) return;
  cockpit.classList.add("starting");
  sweep(1, 1150, true);
  navigation = setTimeout(() => location.assign(ignition.href), 580);
});

function resetIgnition() {
  clearTimeout(navigation);
  clearTimeout(hold);
  navigation = null;
  cockpit.classList.remove("starting");
  cancelAnimationFrame(frame);
  display(0);
}
window.addEventListener("pagehide", resetIgnition);
document.addEventListener("keydown", event => {
  if (navigation && event.key === "Escape") resetIgnition();
});
