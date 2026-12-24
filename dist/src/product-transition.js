// Only the viewport-sized curtain and two photo planes animate. No full-page
// snapshot or per-frame document layout, even thousands of pixels down a list.
let active = null;
const root = document.documentElement;
const dimensions = element => {
  const {left, top, width, height} = element.getBoundingClientRect();
  return {left, top, width, height};
};
const usable = r => r.width > 2 && r.height > 2;
const ready = img => img?.complete && img.naturalWidth > 0;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(.2,.65,.19,1)';
const duration = 335;
const revealDuration = 145;

function photoFor(control) {
  const card = control?.closest('.showcase-card, .basket-item');
  return control?.querySelector('img') || card?.querySelector('.showcase-photo > a > img, .basket-photo > img') || null;
}
function productPhotos(scope, id) {
  return [...new Set([...scope.querySelectorAll('[data-action="product"]')]
    .filter(control => control.dataset.value === id).map(photoFor).filter(Boolean))];
}
export function describeProductOrigin(control, scope) {
  const photo = photoFor(control);
  if (!photo) return null;
  const id = control.dataset.value;
  const index = productPhotos(scope, id).indexOf(photo);
  const rect = dimensions(photo);
  return index < 0 ? null : {id,index,src:photo.getAttribute('src'),top:rect.top,width:innerWidth};
}
export function resolveProductOrigin(scope, description) {
  if (!description) return null;
  const photos = productPhotos(scope, description.id);
  const exact = photos[description.index];
  if (exact && exact.getAttribute('src') === description.src) return exact;
  return photos.find(photo => photo.getAttribute('src') === description.src) || exact || null;
}
export function cardPhoto(control) { return photoFor(control); }
export function galleryPhotoElement(scope, frame = 0) {
  const track = scope.querySelector('.detail .track');
  return track?.children[frame]?.querySelector('img, video[poster]') || null;
}

function pixelRadius(value, rect) {
  const n = parseFloat(value) || 0;
  return value.includes('%') ? n * Math.min(rect.width,rect.height)/100 : n;
}
function snapshot(photo, fallback, allowOffscreen = false) {
  if (!photo) return null;
  let rect = dimensions(photo);
  const style = getComputedStyle(photo);
  const container = photo.closest('.gallery, .showcase-photo, .basket-photo') || photo.parentElement;
  const frame = dimensions(container);
  // Inventory photos without intrinsic dimensions get a provisional gallery
  // frame, rather than aborting the transition while waiting on the network.
  if (!usable(rect) && fallback && frame.width > 2) {
    rect = {...frame, height:frame.width * fallback.rect.height / fallback.rect.width};
  }
  if (!usable(rect)) return null;
  if (!allowOffscreen && (rect.left >= innerWidth || rect.left + rect.width <= 0 || rect.top >= innerHeight || rect.top + rect.height <= 0)) return null;
  // A back gesture from below the gallery should still return the product.
  // Bring the image into view from the nearest viewport edge, not from
  // thousands of pixels offscreen.
  rect.top = Math.max(-rect.height + 1,Math.min(innerHeight - 1,rect.top));
  rect.left = Math.max(-rect.width + 1,Math.min(innerWidth - 1,rect.left));
  const parentStyle = getComputedStyle(container);
  const radiusStyle = style.borderTopLeftRadius !== '0px' ? style : parentStyle;
  const radius = ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']
    .map(key => pixelRadius(radiusStyle[key],rect) + 'px').join(' ');
  const src = photo.tagName === 'VIDEO' ? photo.poster : photo.currentSrc || photo.src;
  const padding = [style.paddingTop,style.paddingRight,style.paddingBottom,style.paddingLeft].join(' ');
  return {rect,src:src || fallback?.src,fit:style.objectFit === 'contain' ? 'contain' : 'cover',
    position:style.objectPosition,radius,padding,
    background:parentStyle.backgroundColor,preview:style.backgroundImage};
}

// Each plane has a fixed size and a uniform scale. The animated clip tracks
// the live frame aspect ratio, so the product is never stretched.
function planeTransform(plane, frame) {
  const {rect,fit} = plane;
  const scale = fit === 'contain' ? Math.min(frame.width/rect.width,frame.height/rect.height)
    : Math.max(frame.width/rect.width,frame.height/rect.height);
  return 'translate3d(' + (frame.left+frame.width/2-rect.width*scale/2) + 'px,' +
    (frame.top+frame.height/2-rect.height*scale/2) + 'px,0) scale(' + scale + ')';
}
function makePlane(s) {
  const el = document.createElement('div');
  el.className = 'product-flight-plane';
  Object.assign(el.style,{width:s.rect.width+'px',height:s.rect.height+'px',background:s.background});
  const img = new Image();
  img.alt = '';
  img.decoding = 'sync';
  img.fetchPriority = 'high';
  img.draggable = false;
  Object.assign(img.style,{objectFit:s.fit,objectPosition:s.position,padding:s.padding,
    backgroundImage:s.preview === 'none' ? '' : s.preview,backgroundSize:'cover',backgroundPosition:'center'});
  if (s.src) img.src = s.src;
  el.append(img);
  return {el,img};
}
function clip(s,w,h) {
  const r = s.rect;
  return 'inset(' + r.top+'px '+(w-r.left-r.width)+'px '+(h-r.top-r.height)+'px '+r.left+'px round '+s.radius+')';
}
export function productTransitionRunning() { return Boolean(active); }
export function cancelProductTransition() { active?.cancel(); }

export function transitionProduct({source, update, target, reverse = false}) {
  cancelProductTransition();
  const start = !reduceMotion() && !document.hidden && snapshot(source,null,reverse);
  if (!start || !start.src || !Element.prototype.animate) { update(false); return; }

  if (source.tagName === 'IMG') { source.loading = 'eager'; source.fetchPriority = 'high'; }
  const veil = document.createElement('div');
  veil.className = 'product-flight-veil';
  const stage = document.createElement('div');
  stage.className = 'product-flight';
  stage.setAttribute('aria-hidden','true');
  veil.setAttribute('aria-hidden','true');
  const first = makePlane(start);
  first.el.style.transform = planeTransform(start,start.rect);
  stage.append(first.el);
  document.body.append(veil,stage);
  let w, h;
  root.classList.add('orrion-product-flight-active');
  root.classList.toggle('orrion-product-flight-back',reverse);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let cancelled = false, updated = false, timer, animations = [];
  let destination, next;
  function animate(el,frames,options) {
    const a = el.animate(frames,{fill:'both',...options});
    animations.push(a);
    // All cancellation rejections are handled, including when a browser Back
    // gesture arrives during the initial fade.
    a.finished.catch(()=>{});
    return a;
  }
  function clean() {
    if (cancelled) return;
    cancelled = true;
    clearTimeout(timer);
    for (const a of animations) a.cancel();
    destination?.classList.remove('flight-destination');
    stage.remove();
    veil.remove();
    window.removeEventListener('resize',onResize);
    document.removeEventListener('visibilitychange',onVisibility);
    motion.removeEventListener?.('change',interrupt);
    if (active?.cancel === clean) {
      active = null;
      root.classList.remove('orrion-product-flight-active','orrion-product-flight-back','orrion-product-flight-reveal');
      document.dispatchEvent(new Event('orrion-product-transition-end'));
    }
  }
  function interrupt() {
    const needsUpdate = !updated && !cancelled;
    if (needsUpdate) updated = true;
    clean();
    if (needsUpdate) update(false);
  }
  const onVisibility = () => { if (document.hidden) interrupt(); };
  active = {cancel:clean};
  const onResize = () => { if (stage.clientWidth !== w) interrupt(); };
  window.addEventListener('resize',onResize);
  document.addEventListener('visibilitychange',onVisibility);
  motion.addEventListener?.('change',interrupt);
  // Fade the old content and its dock on a viewport layer, without animating
  // thousands of DOM elements or taking a page-sized raster snapshot.
  veil.style.opacity = '1';
  timer = setTimeout(interrupt,2200);

  function reveal(delay = 0) {
    root.classList.add('orrion-product-flight-reveal');
    // Uncover the controls during the final stretch of the zoom. Never
    // hold the input-blocking layer open for an image request.
    const uncovered = animate(veil,[{opacity:1},{opacity:0}],{delay,duration:revealDuration,easing:'ease-out'});
    uncovered.finished.then(() => {
      if (cancelled) return;
      if (!reverse && destination?.tagName === 'IMG' && !ready(destination)) {
        // Keep the decoded listing photo in the real gallery until its
        // responsive image arrives, even on a slow cellular connection.
        const photo = destination;
        const original = photo.style.background;
        photo.style.background = 'center / cover no-repeat url("' + start.src + '")';
        const temporary = photo.style.background;
        const restore = () => {
          if (photo.style.background === temporary) photo.style.background = original;
        };
        photo.addEventListener('load',restore,{once:true});
        photo.addEventListener('error',restore,{once:true});
      }
      destination?.classList.remove('flight-destination');
      veil.style.pointerEvents = 'none';
      animate(stage,[{opacity:1},{opacity:0}],{duration:55,easing:'linear'}).finished.then(clean,()=>{});
    },()=>{});
  }

  function begin() {
    if (cancelled) return;
    updated = true;
    update(true);
    // Measure the fixed layer with the newly rendered gallery in one layout.
    w = stage.clientWidth;
    h = stage.clientHeight;
    stage.style.clipPath = clip(start,w,h);
    destination = target();
    if (!destination) { reveal(); return; }
    if (destination.tagName === 'IMG') {
      destination.loading = 'eager';
      destination.fetchPriority = 'high';
    }
    const end = snapshot(destination,start,true);
    if (!end) { reveal(); return; }
    // One uninterrupted transform. Retain the original pixels underneath
    // the decoded target so opacity blending cannot expose the curtain.
    destination.classList.add('flight-destination');
    const timing = {duration,easing:ease};
    const same = start.src === end.src && start.fit === end.fit &&
      start.padding === end.padding && start.position === end.position &&
      Math.abs(start.rect.width/start.rect.height-end.rect.width/end.rect.height) < .005;
    if (!same) {
      next = makePlane(end);
      next.el.style.opacity = '0';
      stage.append(next.el);
    }
    clearTimeout(timer);
    timer = setTimeout(interrupt,duration+revealDuration+650);
    const move = (el,photo) => animate(el,[{transform:planeTransform(photo,start.rect)},
      {transform:planeTransform(photo,end.rect)}],timing);
    move(first.el,start);
    const flight = animate(stage,[{clipPath:clip(start,w,h)},{clipPath:clip(end,w,h)}],timing);
    if (next) {
      move(next.el,end);
      const blend = () => {
        if (cancelled || flight.playState === 'finished') return;
        const elapsed = Number(flight.currentTime) || 0;
        const delay = Math.max(0,76-elapsed);
        if (duration-elapsed-delay < 55) return;
        animate(next.el,[{opacity:0},{opacity:1}],{duration:Math.min(170,duration-elapsed-delay),delay,easing:'ease-in-out'});
      };
      if (next.img.decode) next.img.decode().then(blend,()=>{});
      else if (ready(next.img)) blend();
      else next.img.addEventListener('load',blend,{once:true});
    }
    reveal(duration - revealDuration);
  }
  begin();
}
