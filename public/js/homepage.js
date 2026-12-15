const slides = [...document.querySelectorAll('.slide')];
const toggle = document.querySelector('.toggle');
let current = 0;
let timer;

function advance(direction) {
  slides[current].hidden = true;
  current = (current + direction + slides.length) % slides.length;
  slides[current].hidden = false;
}

function autoplay(enabled) {
  clearInterval(timer);
  timer = enabled ? setInterval(() => advance(1), 5000) : null;
  toggle.textContent = enabled ? 'Пауза' : 'Пусни';
}

for (const [selector, direction] of [
  ['.prev', -1],
  ['.next', 1],
]) {
  document.querySelector(selector).addEventListener('click', () => {
    autoplay(false);
    advance(direction);
  });
}
toggle.addEventListener('click', () => autoplay(!timer));
autoplay(!matchMedia('(prefers-reduced-motion: reduce)').matches);
