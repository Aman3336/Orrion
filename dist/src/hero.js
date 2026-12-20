const ROTATION_DELAY = 6500;
const LEAF_FLIGHT_DURATION = 1430;
// Impact points are measured as fractions of each banner's width.
const impactPoints = { spring: [.72, .55], shadow: [.73, .54], reactor: [.74, .56] };
const flightStyles = [
  { delay: 0, drift: -.025, roll: 1 },
  { delay: 75, drift: .032, roll: -1 },
  { delay: 145, drift: .023, roll: 1 },
  { delay: 195, drift: .042, roll: -1 },
  { delay: 250, drift: -.037, roll: -1 },
];

function flightKeyframes({ x, y, drift, roll }, width) {
  return Array.from({ length: 41 }, (_, frame) => {
    const t = frame / 40;
    const flutter = Math.sin(t * Math.PI * 4);
    const down = y * t ** 1.42 + drift * flutter * t * (1 - t) * 3;
    const across = x * (t + .12 * (Math.sin(Math.PI * t - Math.PI / 2) + 1 - 2 * t));
    const yaw = roll * (t * 184 + flutter * 21);
    const tilt = roll * (Math.sin(t * Math.PI * 3) * 24 + t * 16);
    return {
      transform: `translate3d(${across * width}px,${down * width}px,0) rotate(${tilt}deg) rotateY(${yaw}deg)`,
      opacity: t < .91 ? 1 : (1 - t) / .09,
    };
  });
}

class OrrionHero extends HTMLElement {
  connectedCallback() {
    this.gusts = [...this.querySelectorAll('.film-gust-layer')];
    this.scenes = [...this.querySelectorAll('.film-scene')];
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.events = new AbortController();
    const { signal } = this.events;
    let gesture;
    let suppressClickUntil = 0;

    const start = (id, x, y) => { gesture = { id, x, y }; };
    const finish = (id, x, y) => {
      if (!gesture || gesture.id !== id) return;
      const dx = x - gesture.x;
      const dy = y - gesture.y;
      gesture = undefined;
      if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      suppressClickUntil = performance.now() + 450;
      this.step(dx < 0 ? 1 : -1);
    };

    this.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0) {
        start(event.pointerId, event.clientX, event.clientY);
      }
    }, { signal, passive: true });
    window.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch') finish(event.pointerId, event.clientX, event.clientY);
    }, { signal, passive: true });
    window.addEventListener('pointercancel', () => { gesture = undefined; }, { signal, passive: true });

    this.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) { gesture = undefined; return; }
      const touch = event.changedTouches[0];
      start(touch.identifier, touch.clientX, touch.clientY);
    }, { signal, passive: true });
    window.addEventListener('touchend', event => {
      const touch = [...event.changedTouches].find(point => point.identifier === gesture?.id);
      if (touch) finish(touch.identifier, touch.clientX, touch.clientY);
    }, { signal, passive: true });
    window.addEventListener('touchcancel', () => { gesture = undefined; }, { signal, passive: true });
    this.addEventListener('dragstart', event => event.preventDefault(), { signal });
    this.addEventListener('click', event => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressClickUntil = 0;
      } else if (!event.target.closest('a, button')) {
        this.toggleRotation();
      }
    }, { signal, capture: true });
    this.addEventListener('keydown', event => {
      if (event.target !== this) return;
      if (event.key === ' ') {
        event.preventDefault();
        this.toggleRotation();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        this.step(event.key === 'ArrowRight' ? 1 : -1);
      }
    }, { signal });

    document.addEventListener('visibilitychange', () => this.scheduleRotation(), { signal });
    document.addEventListener('orrion-opening-end', () => this.scheduleRotation(), { signal });
    this.motion.addEventListener('change', () => this.scheduleRotation(), { signal });
    // Detached tabs are reused. Resume only when the banner is on screen.
    this.inView = false;
    this.visibility = new IntersectionObserver(([entry]) => {
      this.inView = entry.isIntersecting;
      this.scheduleRotation();
    });
    this.visibility.observe(this);
    this.showScene(this.sceneIndex ?? 0);
  }

  disconnectedCallback() {
    clearTimeout(this.rotationTimer);
    clearTimeout(this.swapTimer);
    this.leafAnimations?.forEach(animation => animation.cancel());
    this.visibility.disconnect();
    this.swapTimer = undefined;
    for (const layer of this.gusts) layer.hidden = true;
    this.classList.remove('film-gust','film-impact');
    this.events.abort();
  }

  toggleRotation() {
    this.rotationPaused = !this.rotationPaused;
    this.scheduleRotation();
  }

  scheduleRotation() {
    clearTimeout(this.rotationTimer);
    if (!this.inView || this.rotationPaused || this.motion.matches || document.hidden || document.documentElement.classList.contains('orrion-opening-active') || this.swapTimer !== undefined) return;
    this.rotationTimer = setTimeout(() => this.step(1), ROTATION_DELAY);
  }

  step(direction) {
    if (this.swapTimer !== undefined || this.scenes.length < 2) return;
    const next = (this.sceneIndex + direction + this.scenes.length) % this.scenes.length;
    clearTimeout(this.rotationTimer);
    this.classList.remove('film-impact');
    if (this.motion.matches) {
      this.showScene(next);
      return;
    }
    const theme = this.scenes[next].dataset.theme;
    const layer = this.gusts[next];
    const [targetX, targetY] = impactPoints[theme];
    const width = this.clientWidth;
    layer.hidden = false;
    this.leafAnimations = [...layer.querySelectorAll('.film-leaf')].map((leaf, index) => {
      const { delay, drift, roll } = flightStyles[index];
      const x = targetX - Number(leaf.dataset.x) * .0093 + (index % 3 - 1) * .021;
      const y = targetY - Number(leaf.dataset.y) * .0093 + (index % 2) * .027;
      leaf.style.setProperty('--delay', `${delay}ms`);
      return leaf.animate(flightKeyframes({x, y, drift, roll}, width), {
        delay,
        duration: LEAF_FLIGHT_DURATION - delay - 20,
        fill: 'both',
      });
    });
    this.classList.add('film-gust');
    this.swapTimer = setTimeout(() => {
      this.swapTimer = undefined;
      layer.hidden = true;
      this.leafAnimations.forEach(animation => animation.cancel());
      this.classList.remove('film-gust');
      this.classList.add('film-impact');
      this.showScene(next);
    }, LEAF_FLIGHT_DURATION);
  }

  showScene(index) {
    this.sceneIndex = index;
    this.scenes.forEach((scene, position) => { scene.hidden = position !== index; });
    this.scheduleRotation();
  }
}

customElements.define('orrion-hero', OrrionHero);
