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
