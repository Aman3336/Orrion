// Keep native navigation, history and product flights independent.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const ease = 'cubic-bezier(.2,.76,.24,1)';
const routeEffects = new Set();
export function stopRouteMotion() {
  for (const effect of routeEffects) effect.cancel();
  routeEffects.clear();
}
addEventListener('pagehide',stopRouteMotion);
reduced.addEventListener('change',stopRouteMotion);

// The content itself glides in as a small sequence of visible surfaces.
// No veil, sweep, snapshots, or moving header/dock. Long product lists
// are never composited as one large layer.
export function revealRoute(elements, {direction = 1, vertical = false} = {}) {
  stopRouteMotion();
  if (reduced.matches || document.hidden ||
      root.classList.contains('orrion-product-flight-active') ||
      root.classList.contains('orrion-opening-active') ||
      typeof Element.prototype.animate !== 'function') return;
  const seen = new Set();
  const visible = [];
  for (const node of elements) {
    if (!node || seen.has(node)) continue;
    seen.add(node);
    const r = node.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.top >= innerHeight + 24 && visible.length) break;
    if (r.bottom > 0 && r.top < innerHeight + 24 &&
        r.right > 0 && r.left < innerWidth) visible.push(node);
    if (visible.length >= 12) break;
  }
  for (const [index, node] of visible.entries()) {
    const delay = Math.min(index,4) * 17;
    const x = vertical ? 0 : 15 * direction;
    const y = vertical ? 13 : 5;
    const effect = node.animate([
      {translate:`${x}px ${y}px`,opacity:.56},
      {translate:'0px 0px',opacity:1}
    ], {duration:285,delay,easing:'cubic-bezier(.19,.85,.24,1)',fill:'backwards'});
    routeEffects.add(effect);
    effect.finished.catch(()=>{}).finally(()=>routeEffects.delete(effect));
  }
}

// Commit navigation immediately; rapid switches cancel old motion rather
// than queueing frames or blocking taps on an outgoing screen.
export function changeTab(from, to, update) {
  stopRouteMotion();
  return update();
}
function accountTransition(event) { event.viewTransition?.skipTransition(); }
addEventListener('pageswap', accountTransition);
addEventListener('pagereveal', accountTransition);

export function pop(node) {
  if (!node?.animate || reduced.matches) return;
  node.animate([{scale:'.92'},{scale:'1.14',offset:.4},{scale:'1'}],{duration:320,easing:ease});
}
export function moveFilter(previous, next) {
  if (!previous || !next || reduced.matches || !next.animate) return;
  if (!window.KeyframeEffect || !('pseudoElement' in KeyframeEffect.prototype)) return;
  const rect = next.getBoundingClientRect();
  if (!rect.width || rect.left === previous.left) return;
  // Only the background moves. Text and hit targets stay anchored.
  next.animate([{transform:'translateX('+(previous.left-rect.left+(previous.width-rect.width)/2)+'px) scaleX('+previous.width/rect.width+')'},
    {transform:'none'}],{pseudoElement:'::before',duration:300,easing:ease});
}
document.addEventListener('click',event => {
  const eye = event.target.closest('.signin-reference-eye');
  if (eye) requestAnimationFrame(() => pop(eye.querySelector('svg')));
});
