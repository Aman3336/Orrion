// The keyboard changes the visual viewport, not the proportions of the
// reference artwork. Retain the pre-focus scene size across its animation.
export function nextAuthViewport(previous, {width, height, visibleHeight, editing}) {
  const rotated = previous && Math.abs(previous.width - width) > 40;
  let sceneHeight = previous && !rotated ? previous.height : height;
  const locked = Boolean(editing || (previous?.locked && !rotated && visibleHeight < sceneHeight - 24));
  if (!locked) sceneHeight = height;
  return {width, height:sceneHeight, locked};
}

export function watchAuthViewport(page) {
  const html = document.documentElement;
  const visual = window.visualViewport;
  let state, frame = 0;
  const sync = () => {
    frame = 0;
    // Do not affect the signed-in dashboard or password recovery forms.
    if (!['signin','signup'].includes(page.dataset.accountMode)) {
      state = undefined;
      html.style.removeProperty('--auth-viewport-height');
      html.style.removeProperty('--auth-visual-top');
      return;
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const unzoomed = visual && Math.abs(visual.scale - 1) < .05;
    const visibleHeight = unzoomed ? Math.min(height, visual.height) : height;
    const editing = page.contains(document.activeElement) &&
      document.activeElement.matches('input,textarea,[contenteditable="true"]');
    state = nextAuthViewport(state, {width,height,visibleHeight,editing});
    html.style.setProperty('--auth-viewport-height', state.height + 'px');
    // When a mobile browser pans the visual viewport to a focused input,
    // keep the fixed decorative photo aligned with its visible top edge.
    html.style.setProperty('--auth-visual-top',
      (state.locked && unzoomed ? Math.max(0, visual.offsetTop) : 0) + 'px');
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(sync);
  };
  window.addEventListener('resize',schedule,{passive:true});
  visual?.addEventListener('resize',schedule,{passive:true});
  visual?.addEventListener('scroll',schedule,{passive:true});
  // Capture focus before keyboard-induced viewport updates can arrive.
  page.addEventListener('focusin',sync);
  page.addEventListener('focusout',schedule);
  new MutationObserver(schedule).observe(page,{attributes:true,attributeFilter:['data-account-mode']});
  sync();
}
