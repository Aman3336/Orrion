const mounted = new WeakMap();

export function mountOrderCarousel(container, activeId) {
  const carousel = container.querySelector('.order-cylinder');
  if (!carousel) return;
  const viewport = carousel.querySelector('.cylinder-viewport');
  const slides = [...viewport.children];
  const panels = [...carousel.querySelectorAll('.cylinder-detail')];
  const previous = carousel.querySelector('[data-cylinder-direction="-1"]');
  const next = carousel.querySelector('[data-cylinder-direction="1"]');
  const count = carousel.querySelector('.cylinder-count');
  let current = 0;
  let start;
  const wraps = panels.length > 2;

  function select(index) {
    current = wraps ? (index + panels.length) % panels.length : Math.max(0, Math.min(index, panels.length - 1));
    slides.forEach((slide, slideIndex) => {
      let distance = slideIndex - current;
      if (wraps && Math.abs(distance) > panels.length / 2) {
        distance -= Math.sign(distance) * panels.length;
      }
      slide.dataset.position = Math.max(-2, Math.min(2, distance));
    });
    panels.forEach((panel, index) => { panel.hidden = index !== current; });
    if (previous && next) {
      previous.disabled = !wraps && current === 0;
      next.disabled = !wraps && current === panels.length - 1;
      count.textContent = `${current + 1} / ${panels.length}`;
    }
  }

  function show(id) {
    const index = panels.findIndex(panel => panel.id === id);
    if (index < 0) return null;
    select(index);
    return panels[index];
  }

  mounted.set(carousel, show);
  if (activeId) show(activeId);
  const move = direction => {
    select(current + direction);
    if (direction < 0 && previous.disabled) next.focus();
    if (direction > 0 && next.disabled) previous.focus();
  };
  previous?.addEventListener('click', () => move(-1));
  next?.addEventListener('click', () => move(1));
  carousel.addEventListener('keydown', event => {
    if (!event.target.closest('.cylinder-navigation') || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  viewport.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = {x:event.clientX,y:event.clientY,id:event.pointerId};
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointercancel', () => { start = undefined; });
  viewport.addEventListener('pointerup', event => {
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = undefined;
    if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy)) select(current + (dx < 0 ? 1 : -1));
  });
}

export function showCarouselOrder(container, id) {
  const carousel = container.querySelector('.order-cylinder');
  return mounted.get(carousel)?.(id);
}
