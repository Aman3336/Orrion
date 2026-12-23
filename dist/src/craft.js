// Keep native navigation, history and product flights independent.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const ease = 'cubic-bezier(.2,.76,.24,1)';
const routeEffects = new Set();
let activeSlide = null;
const tabOrder = ['Home','Categories','Products','Orders','Account'];
export function stopRouteMotion() {
  for (const effect of routeEffects) effect.cancel();
  routeEffects.clear();
}
addEventListener('pagehide',()=>{stopRouteMotion(); cancelRouteSlide(false);});
reduced.addEventListener('change',()=>{stopRouteMotion(); cancelRouteSlide();});

// Layered parallax fallback: surfaces at different depths travel different
// distances. Only visible blocks are animated; no whole catalogue layer.
export function revealRoute(elements, {direction = 1, vertical = false} = {}) {
  stopRouteMotion();
  if (activeSlide || reduced.matches || document.hidden ||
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
    const isArtwork = node.matches('.hero,.gallery,.profile-identity,.spring-categories,.history-list');
    const depth = isArtwork ? .48 : 1;
    const delay = Math.min(index,4) * 12;
    const x = vertical ? 0 : Math.round(Math.min(innerWidth * .10,52) * depth) * direction;
    const y = vertical ? Math.round(26 * depth) : 0;
    const effect = node.animate([
      {translate:`${x}px ${y}px`,opacity:.7},
      {translate:'0px 0px',opacity:1}
    ], {duration:310,delay,easing:'cubic-bezier(.25,.65,.16,1)',fill:'backwards'});
    routeEffects.add(effect);
    effect.finished.catch(()=>{}).finally(()=>routeEffects.delete(effect));
  }
}

// Native viewport snapshots give the old and new pages independent depths.
// On browsers without the API, the same route uses the lightweight reveal
// above. Never snapshot during the real shared-product image flight.
export function cancelRouteSlide(commit = true) {
  const slide = activeSlide;
  if (!slide) return;
  activeSlide = null;
  slide.transition?.skipTransition();
  root.classList.remove('orrion-parallax-active');
  if (commit) slide.commit();
  else slide.discard();
}
export function slideRoute(update, direction = 1, surface = 'sheet') {
  cancelRouteSlide();
  stopRouteMotion();
  if (reduced.matches || document.hidden ||
      root.classList.contains('orrion-product-flight-active') ||
      root.classList.contains('orrion-opening-active') ||
      typeof document.startViewTransition !== 'function') return update();
  let committed = false;
  const slide = {get committed() {return committed;}, discard() { committed = true; }, commit() {
    if (committed) return;
    committed = true;
    return update();
  }};
  activeSlide = slide;
  root.style.setProperty('--parallax-direction',String(direction < 0 ? -1 : 1));
  root.dataset.routeSurface = surface;
  root.classList.add('orrion-parallax-active');
  try {
    slide.transition = document.startViewTransition(()=>slide.commit());
    // Do not leave a pending animation or lock clicks on rapid navigation.
    slide.transition.ready.catch(()=>{});
    slide.transition.updateCallbackDone.catch(()=>{});
    slide.transition.finished.catch(()=>{}).finally(()=>{
      if (activeSlide === slide) {
        activeSlide = null;
        root.classList.remove('orrion-parallax-active');
      }
    });
    return slide.transition;
  } catch {
    activeSlide = null;
    root.classList.remove('orrion-parallax-active');
    return slide.commit();
  }
}
// Once the incoming DOM exists, any new touch immediately settles the slide.
// This avoids trapping a second tap behind an unfinished viewport snapshot.
document.addEventListener('pointerdown',()=>{
  if (activeSlide?.committed) cancelRouteSlide();
},{capture:true,passive:true});
export function changeTab(from, to, update, {back = false, force = false} = {}) {
  if (from === to && !force) return update();
  const direction = Math.sign(tabOrder.indexOf(to) - tabOrder.indexOf(from)) || (back ? -1 : 1);
  return slideRoute(update,direction,from === to ? 'sheet' : 'tab');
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
