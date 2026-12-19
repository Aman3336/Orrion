export function motionEnabled() {
  return Boolean(window.gsap) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function revealPageContent(elements, direction = 1) {
  if (!motionEnabled() || !elements.length) return;
  window.gsap.fromTo(elements, {y: 8 * direction, opacity: .64}, {
    y: 0, opacity: 1, duration: .4, stagger: .055, ease: 'power3.out',
    overwrite: true, clearProps: 'transform,opacity',
  });
}
